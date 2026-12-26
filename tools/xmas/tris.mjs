// What the map costs, part by part, from the places in PEEK="name:x,y,z:x,y,z:fov;..." (layer 0 = the picture, 2 = shadows, mirror layer = puddles)
import { helpers } from '../world/lib.mjs'
export default async (t) => {
  const { view } = helpers(t); for (const s of process.env.PEEK.split(';')) {
    const [n, p, q, f] = s.split(':'), r = await view(n, p.split(',').map(Number), q.split(',').map(Number), Number(f || 62))
    const list = await t.page.evaluate(() => { const sc = window.__game.scene, o = {}; sc.traverseVisible((m) => { if (!m.isMesh) return; const g = m.geometry, c = (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : g.isInstancedBufferGeometry ? g.instanceCount : 1), k = (m.name || '?').replace(/[0-9]+$/, '') + ' L' + m.layers.mask; o[k] = (o[k] || 0) + Math.round(c) }); return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 40).map((e) => e.join(': ')) })
    console.log(n, JSON.stringify(r), '\n ', list.join('\n  '))
  }
}
