export default async ({ run }) => console.log((await run(() => {
  const g = window.__game, V = g.THREE.Vector3, ph = g.physics, zones = { yard: [-25, -9], middle: [-8, 8], quay: [9, 19], barge: [21, 27] }, out = [], pts = {}
  for (const [n, [a, b]] of Object.entries(zones)) { pts[n] = []; for (let x = -34; x <= 34; x += 1) for (let z = a; z <= b; z += 1) { if (n === 'middle' && Math.abs(x) < 13.3) continue; if (n === 'barge' && Math.abs(x) > 16) continue; const y = n === 'barge' ? 0.9 : 0; if (ph.bodyFits(new V(x, y, z), 1.8, 0.3)) pts[n].push(new V(x, y + 1, z)) } }
  for (const el of [22, 25, 28]) for (const az of [30, 38, 46, 54]) { const e = el * Math.PI / 180, a = az * Math.PI / 180, d = new V(-Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); out.push(`el ${el} az ${az}: ` + Object.keys(zones).map((n) => `${n} ${Math.round(100 * pts[n].filter((p) => !ph.raycast(p, d, 120, 'blocksBullets')).length / pts[n].length)}%`).join(' ')) }
  return out
})).join('\n'))
