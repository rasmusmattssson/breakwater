// Repeatable deaths (own random numbers per case): how much do hips, chest and head rise once the body is down? A dead body must not arch its back.
// SEED shifts the cases, N is how many, PICS=1 saves six frames of the four worst to shots/soldiers/hunch-*.jpg
import { writeFileSync } from 'node:fs'
import { setup } from './lib.mjs'
export default async (t) => {
  await setup(t); const n = Number(process.env.N || 66), seed = Number(process.env.SEED || 0), pics = !!process.env.PICS
  const o = await t.run(async ([n, seed, pics]) => {
    const g = window.__game, H = window.__h, V = g.THREE.Vector3, B = (await import('/src/soldiers/rig.js')).B
    const die = (k) => { let s = (k + 1) * 7919 + 13; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; H.clear(); g.step(1, 1 / 60); const an = k * 2.4, a = H.place(k % 11, { x: 0, z: 16, yaw: k * 1.7 }); g.step(0.3, 1 / 60); g.combat.damage(a, 500, { weaponId: ['ar', 'smg', 'pistol', 'shotgun', 'frag'][k % 5], part: 'torso', dir: new V(Math.sin(an), 0.1, Math.cos(an)), point: new V(a.position.x, 1.25, a.position.z) }); return g.soldiers.corpses.at(-1) }
    const row = (k) => { const c = die(k), low = {}, up = { hips: 0, chest: 0, head: 0 }, at = {}, down = {}; for (let f = 0; f < 420; f++) { g.soldiers.update(1 / 60); for (const n of ['hips', 'chest', 'head']) { const y = c.skel.pos[B[n]].y; if (!down[n]) { if (y < 0.4 && f > 20) { down[n] = f; low[n] = y } continue } if (y < low[n]) low[n] = y; if (y - low[n] > up[n]) { up[n] = y - low[n]; at[n] = +(f / 60).toFixed(1) } } } return { k, w: k % 5, pack: c.rag.back, ...up, at } }
    const out = []; for (let i = 0; i < n; i++) out.push(row(seed + i))
    const shots = []; if (pics) for (const r of [...out].sort((a, b) => b.hips - a.hips).slice(0, 4)) { const c = die(r.k), T = r.at.hips; let f = 0; for (const u of [T - 0.75, T - 0.5, T - 0.3, T - 0.15, T, T + 0.6]) { while (f < u * 60) { g.soldiers.update(1 / 60); f++ } const q = c.skel.pos[B.hips], side = c.skel.pos[B.chest].clone().sub(q).setY(0).normalize(); H.cam([q.x - side.z * 3.6, 0.9, q.z + side.x * 3.6], [q.x, 0.35, q.z], 40); g.step(1 / 600, 1 / 60); shots.push(document.querySelector('canvas').toDataURL('image/jpeg', 0.7)) } }
    const s = (n) => { const q = out.map((r) => r[n]).sort((a, b) => a - b); return `${n}: median ${(q[q.length >> 1] * 100).toFixed(1)}, 9 of 10 under ${(q[Math.floor(q.length * 0.9)] * 100).toFixed(1)}, max ${(q.at(-1) * 100).toFixed(1)} cm` }
    return { text: [s('hips'), s('chest'), s('head'), 'hips over 8 cm: ' + out.filter((r) => r.hips > 0.08).map((r) => `#${r.k} w${r.w} pack ${r.pack}: ${(r.hips * 100).toFixed(0)} cm at ${r.at.hips} s`).join('; ')], shots }
  }, [n, seed, pics])
  console.log(o.text.join('\n')); o.shots.forEach((p, i) => writeFileSync(`shots/soldiers/hunch-${String(i).padStart(2, '0')}.jpg`, Buffer.from(p.split(',')[1], 'base64')))
}
