// Puts freshly fitted holds (shots/hands/fit/<gun>-<hold>.json, from tools/hands/fit.mjs) into src/weapons/hand-holds.js and leaves every other gun as it is.
//   node tools/weapons/add-holds.mjs dmr
import fs from 'node:fs'
const file = 'src/weapons/hand-holds.js', dir = 'shots/hands/fit'
const pose = (p) => `{ fingers: [${p.fingers.map((x) => `[${x.join(', ')}]`).join(', ')}], thumb: [${p.thumb.join(', ')}] }`
for (const id of process.argv.slice(2)) {
  let s = fs.readFileSync(file, 'utf8'); const { FIT } = await import(`data:text/javascript,${encodeURIComponent(s)}`), old = FIT[id] || {}
  for (const f of fs.readdirSync(dir)) { const m = f.match(new RegExp(`^${id}-([A-Za-z]+)\\.json$`)); if (m) { const h = JSON.parse(fs.readFileSync(`${dir}/${f}`)); old[m[1]] = [h.on, h.palm, h.fingers, h.back, h.pose] } }
  if (!old.right || !old.left) { console.log(id, 'needs a right and a left hold first: nothing written'); continue } // the game reads this file while others test
  const block = `  ${id}: {\n` + Object.entries(old).map(([n, h]) => `    ${n}: ['${h[0]}', [${h[1].join(', ')}], [${h[2].join(', ')}], [${h[3].join(', ')}], ${pose(h[4])}],\n`).join('') + '  },\n'
  const at = new RegExp(`^  ${id}: \\{\\n(    .*\\n)*  \\},\\n`, 'm'); s = at.test(s) ? s.replace(at, () => block) : s.replace(/^}\n/m, () => block + '}\n')
  fs.writeFileSync(file, s); console.log(id, Object.keys(old).join(' '))
}
