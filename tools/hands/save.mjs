// Collects what fit.mjs found (shots/hands/fit/*.json) into src/weapons/hand-holds.js.   node tools/hands/save.mjs
import fs from 'node:fs'
const dir = 'shots/hands/fit', all = {}
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !f.includes('~'))) { const [id, n] = f.slice(0, -5).split('-'); (all[id] ??= {})[n] = JSON.parse(fs.readFileSync(`${dir}/${f}`)) }
const pose = (p) => `{ fingers: [${p.fingers.map((x) => `[${x.join(', ')}]`).join(', ')}], thumb: [${p.thumb.join(', ')}] }`, order = ['ar', 'smg', 'shotgun', 'sniper', 'pistol', 'dmr', 'lmg']
let s = `// Written by tools/hands/fit.mjs + save.mjs: how each hand takes hold of each gun, found by closing the glove round the real parts until it
// touches. After a gun has changed shape: fit again, save, look. Palm point, where the fingers point, where the back of the hand faces
// ([right, up, forward] in the gun's space), then the finger joints in degrees as in POSES (hands.js).
export const FIT = {\n`
for (const id of order) if (all[id]) s += `  ${id}: {\n` + Object.entries(all[id]).map(([n, h]) => `    ${n}: ['${h.on}', [${h.palm.join(', ')}], [${h.fingers.join(', ')}], [${h.back.join(', ')}], ${pose(h.pose)}],\n`).join('') + '  },\n'
s += `}\n\n/** Poses round things that lie in the hand: the grenade, the knife, a shotgun shell. */\nexport const FIT_POSES = {\n` + Object.entries(all.thing || {}).map(([n, h]) => `  ${n}: ${n === 'fist' ? pose(h.pose).replace(' }', `, at: [[${h.palm.join(', ')}], [${h.fingers.join(', ')}], [${h.back.join(', ')}]] }`) : pose(h.pose)},\n`).join('') + '}\n'
fs.writeFileSync('src/weapons/hand-holds.js', s); console.log('hand-holds.js', s.length, 'bytes', Object.entries(all).map(([k, v]) => `${k}: ${Object.keys(v).join(' ')}`).join(' | '))
