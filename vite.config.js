import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { pack } from './tools/pack/glb.js'

// npx vite build              dist/index.html       one file with everything in it, works by double click (file://)
// npx vite build --mode web   dist-web/             the version for a web server: small files with a fingerprint in their names, so a browser can keep them for ever; only what is needed is fetched
const port = Number(process.env.PORT || 5204)
/** Built versions carry the shapes packed (tools/pack/glb.js), every number unchanged. The dev server gives out the .glb files as they are. */
const packShapes = (web) => ({
  name: 'pack-shapes', apply: 'build', enforce: 'pre',
  load(id) {
    const [file, q] = id.split('?'); if (!file.endsWith('.glb') || q !== 'url') return null
    const small = pack(fs.readFileSync(file)); if (!web) return `export default "data:application/octet-stream;base64,${small.toString('base64')}"`
    return `export default import.meta.ROLLUP_FILE_URL_${this.emitFile({ type: 'asset', name: path.basename(file).replace('.glb', '.bin'), source: small })}`
  },
})
export default defineConfig(({ mode }) => ({
  base: './',
  // No hot reload, a match would not survive it: reload by hand.
  // One dependency cache per port, so several dev servers can run at once.
  cacheDir: `node_modules/.vite-${port}`,
  server: { port, strictPort: true, hmr: false },
  plugins: mode === 'web' ? [packShapes(true)] : [packShapes(false), viteSingleFile()],
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, ...(mode === 'web' ? { outDir: 'dist-web', assetsInlineLimit: 2048, modulePreload: { polyfill: false } } : {}) },
}))
