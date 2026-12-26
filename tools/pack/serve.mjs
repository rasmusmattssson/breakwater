// A plain file server for trying dist-web/ on this computer:   node tools/pack/serve.mjs dist-web 5230      (only reachable from this computer)
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.bin': 'application/octet-stream', '.css': 'text/css' }
export const serve = (dir, port = 0) => new Promise((ok) => {
  const root = path.resolve(dir), s = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'content-length': fs.statSync(f).size, 'cache-control': f.includes(path.sep + 'assets' + path.sep) ? 'public, max-age=31536000, immutable' : 'no-cache' }); fs.createReadStream(f).pipe(r) })
  s.listen(port, '127.0.0.1', () => ok({ port: s.address().port, close: () => s.close() }))
})
if (process.argv[1]?.endsWith('serve.mjs')) { const s = await serve(process.argv[2] || 'dist-web', Number(process.argv[3] || 5230)); console.log(`http://localhost:${s.port}/`) }
