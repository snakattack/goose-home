import { readFileSync, readdirSync } from 'node:fs'
import { posix } from 'node:path'
import { defineConfig } from 'vite'

const mime: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.glb': 'model/gltf-binary',
  '.hdr': 'application/octet-stream',
  '.svg': 'image/svg+xml',
}

function files(folder: string) {
  return readdirSync(`public/${folder}`, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${folder}/${entry.name}`)
    .sort()
}

function dataUrl(path: string) {
  const type = mime[posix.extname(path)]
  if (!type) throw new Error(`Неизвестный формат ресурса ${path}`)
  return `data:${type};base64,${readFileSync(`public/${path}`, 'base64')}`
}

function script(type: string, source: string, id?: string) {
  const safe = source.replace(/<\/script/gi, (tag) => '<\\/' + tag.slice(2))
  return `<script type="${type}"${id ? ` id="${id}"` : ''}>${safe}</script>`
}

export default defineConfig({
  base: './',
  build: {
    outDir: 'portable',
    copyPublicDir: false,
    reportCompressedSize: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
  plugins: [
    {
      name: 'goose-portable',
      enforce: 'post',
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const index = bundle['index.html']
          if (index?.type !== 'asset') this.error('Не найден index.html')
          const paths = ['goose.svg', ...files('models'), ...files('textures')]
          const assets = new Map(paths.map((path) => [path, dataUrl(path)]))
          const blocks = [...assets].map(([path, url]) =>
            script('application/octet-stream', url, 'asset:' + path),
          )
          blocks.push(script('text/plain', readFileSync('CREDITS.md', 'utf8'), 'credits'))
          for (const path of files('licenses')) {
            blocks.push(
              script(
                'text/plain',
                readFileSync('public/' + path, 'utf8'),
                'license:' + posix.basename(path),
              ),
            )
          }

          // Follow Vite's emitted URLs so names and hashes can change. Public URLs
          // in CSS bypass assetsInlineLimit, unlike imported fonts.
          const html = String(index.source)
            .replaceAll('./goose.svg', () => assets.get('goose.svg')!)
            .replace(/<link\b[^>]*\bhref="([^"]+\.css)"[^>]*>/g, (_, href: string) => {
              const path = posix.normalize(href)
              const style = bundle[path]
              if (style?.type !== 'asset') this.error(`Не найден стиль ${path}`)
              const css = String(style.source).replace(
                /url\((["']?)([^"')]+)\1\)/g,
                (token, _quote, url: string) => {
                  if (url.startsWith('data:') || url.startsWith('#')) return token
                  const asset = assets.get(posix.resolve('/', posix.dirname(path), url).slice(1))
                  if (!asset) this.error(`Не найден ресурс стиля ${url}`)
                  return `url("${asset}")`
                },
              )
              delete bundle[path]
              return `<style>${css}</style>`
            })
            .replace(/<script\b[^>]*\bsrc="([^"]+\.js)"[^>]*>\s*<\/script>/g, (_, src: string) => {
              const path = posix.normalize(src)
              const chunk = bundle[path]
              if (chunk?.type !== 'chunk') this.error(`Не найден модуль ${path}`)
              delete bundle[path]
              return script('module', chunk.code)
            })
            .replace(/<\/body>\s*<\/html>\s*$/, (tail) => blocks.join('\n') + '\n' + tail)
          delete bundle['index.html']
          const remaining = Object.keys(bundle)
          if (remaining.length) this.error(`Не встроены файлы: ${remaining.join(', ')}`)
          this.emitFile({ type: 'asset', fileName: 'Goose-Home.html', source: html })
        },
      },
    },
  ],
})
