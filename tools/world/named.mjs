// The whole map from above with the names of the places on it (for reports and plans).   shots/world/map-names.png
//   node tools/shot.mjs --port 5221 --query "auto=1&manual=1&god=1&bots=0&seed=7" --script tools/world/named.mjs --size 1600x1200
import { helpers } from './lib.mjs'
const NAMES = [['Woods', -20, -46], ['Woods path', 21, -48], ['C  Forest gate', 0, -33, 1], ['Rail siding', -20, -28.4], ['Rail siding', 20, -28.4], ['Container yard', 0, -16.5], ['Office', -37, -4], ['Tank farm', 37.5, -5], ['B  Warehouse', 0, 0, 1], ['Crane', -20.6, 6], ['Crane', 20.6, 6], ['Quay', -31, 15.5], ['Quay', 31, 15.5], ['A  Warship', 0, 26.5, 1], ['Front gun', -21, 26.5], ['Rear gun', 21, 26.5], ['Blue starts', -41.5, 6, 2], ['Red starts', 41.5, 6, 3]]
export default async (t) => {
  await t.run(() => { const g = window.__game; g.scene.fog.density = 0.0004 })
  await helpers(t).view('map-names', [0, 84, -9.2], [0, 0, -10], 60)
  await t.run((names) => { const g = window.__game, V = g.THREE.Vector3, box = document.createElement('div'); box.id = 'names'; box.style.cssText = 'position:fixed;inset:0;z-index:99999;font:600 21px system-ui'
    const at = (x, y, z) => { const v = new V(x, y, z).project(g.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight] }
    for (const z of g.world.zones) { const b = z.box, y = Math.max(0, b.min.y), [l, u] = at(b.min.x, y, b.min.z), [r, d] = at(b.max.x, y, b.max.z), e = document.createElement('div'); e.style.cssText = `position:absolute;left:${l}px;top:${u}px;width:${r - l}px;height:${d - u}px;border:3px solid #ffd35c;background:#ffd35c22;box-sizing:border-box`; box.append(e) }
    for (const [n, x, z, k] of names) { const [l, u] = at(x, 3, z), e = document.createElement('div'); e.textContent = n; e.style.cssText = `position:absolute;left:${l}px;top:${u}px;transform:translate(-50%,-50%);padding:4px 11px;border-radius:6px;white-space:nowrap;color:${k === 1 ? '#1c1608' : '#fff'};background:${['#10192acc', '#ffd35c', '#2563c9', '#c22f2f'][k || 0]}`; box.append(e) }
    document.body.append(box) }, NAMES)
  await t.page.screenshot({ path: 'shots/world/map-names.png' })
}
