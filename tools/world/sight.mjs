// Do the big Christmas things block the bots' view the way they block yours? Rays at 1.0 and 1.5 m through each of them.
//   node tools/shot.mjs --port 5211 --query "only=world&manual=1" --script tools/world/sight.mjs
export default async ({ run }) => {
  const out = await run(() => {
    const g = window.__game, V = g.THREE.Vector3, r = [], T = { 'nutcracker door': [-10.35, 0, 8.72], snowman: [-30.4, 0, 5.1], 'snowman yard': [-15, 0, -10.2], 'big gift': [17, 0, 10.7], 'big gift barge': [0.9, 0.9, 23], 'gift pile': [-18.4, 0, 12.2], 'gift pile inside': [9.4, 0, -4.4], 'cocoa stall': [-28.7, 0, 0.2], 'gingerbread stall': [28.7, 0, 1.2], 'tree container': [-0.4, 0, 12.1] }
    for (const [n, [x, y, z]] of Object.entries(T)) { const row = []; for (const h of [0.5, 1.0, 1.5]) { let stop = 0, k = 0; for (let a = 0; a < 6.28; a += 0.3927) { const d = new V(Math.cos(a), 0, Math.sin(a)), L = 2.2, o = new V(x, y + h, z).addScaledVector(d, -L), hit = g.physics.raycast(o, d, L, 'blocksSight'); k++; if (hit) stop++ } row.push(`${h} m ${stop}/${k}`) } r.push(n.padEnd(20) + row.join('   ')) }
    return r })
  console.log('rays towards the middle that are stopped\n' + out.join('\n'))
}
