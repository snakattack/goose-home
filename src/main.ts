import '@fontsource-variable/inter'
import { History } from './editor/history'
import { Editor } from './editor/panel'
import { World } from './scene/world'
import { el, shell } from './ui/shell'
import { notice, qualitySetting, resolve, Viewer } from './ui/viewer'

function start() {
  const canvas = el<HTMLCanvasElement>('scene')
  const loading = el('loading')
  const fail = (message: string) => {
    loading.hidden = false
    loading.querySelector('span')!.textContent = message
  }

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    fail('Восстанавливаем графику…')
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  if (
    !canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
  ) {
    fail('Для просмотра нужен WebGL 2. Включите аппаратное ускорение браузера и обновите страницу.')
    return
  }
  shell()
  const profile = qualitySetting()
  const history = new History(notice)
  const world = new World(canvas, el('stick'), history.current, resolve(profile))
  const viewer = new Viewer(world, profile)
  new Editor(world, history, viewer)
}
start()
