import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  // The standalone HTML is a build product with embedded assets, not a dev entry.
  optimizeDeps: { entries: ['index.html'] },
  server: { watch: { ignored: ['**/portable/**'] } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/build/three.core.js')) return 'three-core'
          if (id.includes('/three/build/')) return 'three-renderer'
          if (id.includes('/three/examples/')) return 'three-addons'
        },
      },
    },
  },
  test: { include: ['src/**/*.test.ts'] },
})
