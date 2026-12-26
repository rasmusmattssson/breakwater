import * as THREE from 'three'
import { h, setText, setHTML, setOn, setStyle, show, bar, clamp } from './dom.js'
import { weaponIcon, icon } from './icons.js'
import { weaponName } from './names.js'
import { WEAPONS } from '../shared/weaponData.js'

// What you see of a supply drop (match/drops.js): a small present over the place where it comes down, with the seconds until it lands and then the metres to it.
// It stays on the edge of the picture while you look elsewhere, and shows how far somebody has got with opening it. Then a bar while you open it, and a card with what you got.
const HOW = { firework: 'Step back: it needs nine metres', snowball: 'Hold the trigger, aim a little high' }
const EDGE = 92 // units from the edge of the picture, for the mark of a present you do not look at

export function createDropHud(ctx, hud, before, { covered, foeAt }) {
  const marks = h(null, 'marks off'), m = h(marks, 'mark gift', `<div class="box"><svg viewBox="0 0 48 48"><circle class="rim" cx="24" cy="24" r="21"/><circle class="part" cx="24" cy="24" r="21"/></svg>${icon('present')}</div><i class="way"></i><span></span>`)
  const part = m.querySelector('.part'), way = m.querySelector('.way'), far = m.querySelector('span')
  hud.insertBefore(marks, before)
  const work = h(hud, 'undo off'), workT = h(work, 'line'), fill = h(h(work, 'track candy'), 'fill')
  const prize = h(hud, 'prize off')
  const player = ctx.player.actor, v = new THREE.Vector3(), eye = new THREE.Vector3(), RING = 2 * Math.PI * 21
  let alpha = 0, cardT = 99, look = 0, foe = false
  ctx.events.on('drop:taken', ({ actor, weaponId, drop }) => {
    if (actor !== player) return
    prize.innerHTML = `<div class="pic">${weaponIcon(weaponId)}</div><div><b>${weaponName(weaponId)}</b><em>${WEAPONS[weaponId].kind}, ${drop.rounds} ${drop.unit}</em><span>${HOW[weaponId] || ''}</span></div>`; cardT = 0
  })
  ctx.events.on('match:state', ({ state }) => { if (state === 'menu' || state === 'countdown') cardT = 99 })
  ctx.events.on('kill', ({ victim }) => { if (victim === player) cardT = 99 })

  function mark(d, dt, u) {
    const cam = ctx.camera, W = innerWidth, H = innerHeight, k = H / 2 / Math.tan((cam.fov * Math.PI) / 360), now = ctx.time.now; cam.getWorldPosition(eye)
    const air = d.state === 'coming' || d.state === 'air', dist = Math.hypot(d.ground.x - eye.x, d.ground.z - eye.z)
    v.copy(d.position).y += d.state === 'coming' ? 0 : 1.75
    if (d.state === 'landed') v.y += 0.9 * clamp((dist - 6) / 20)
    v.applyMatrix4(cam.matrixWorldInverse)
    const z = -v.z, hw = W / 2 - EDGE * u, hh = H / 2 - EDGE * u; let x = v.x, y = -v.y, out = z < 0.3
    if (!out) { x = (x / z) * k; y = (y / z) * k; const q = (x / hw) ** 2 + (y / hh) ** 2; out = q > 1 }
    if (out) { if (z < 0.3 && Math.abs(y) < 0.4 * Math.abs(z)) y = Math.abs(z) * 0.4; const q = 1 / Math.max(1e-4, Math.hypot(x / hw, y / hh)); x *= q; y *= q }
    const sx = W / 2 + x, sy = H / 2 + y, near = d.state === 'landed' && dist < 3, hid = near || covered(sx / u, sy / u, W / u, H / u)
    show(m, !hid); if (hid) { alpha = 0; return }
    if ((look -= dt) <= 0) { look = 0.1; foe = !out && foeAt(sx, sy, u, k, W, H) }
    const aim = Math.hypot(x, y) / u, to = foe ? 0.05 : out ? 0.85 : 0.96 * clamp((aim - 14) / 70, 0.4, 1) * (1 - 0.6 * ctx.player.ads); alpha = to < alpha ? to : Math.min(to, alpha + dt * 2.5)
    m.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`; setStyle(m, 'opacity', alpha.toFixed(2)); setOn(m, 'out', out); setOn(m, 'air', air)
    if (out) setStyle(way, 'transform', `rotate(${Math.atan2(y, x).toFixed(2)}rad) translateX(${(24 * u).toFixed(1)}px)`)
    setText(far, air ? `${Math.max(0, Math.ceil(d.landAt - now))} s` : `${Math.round(dist)} m`)
    // the rim runs down while it falls, and fills in the colour of whoever opens it
    const p = air ? clamp((d.landAt - now) / (d.landAt - d.startAt + 4)) : d.progress, who = d.opener?.team
    setOn(m, 'ours', who === 'blue'); setOn(m, 'theirs', who === 'red'); setStyle(part, 'stroke-dashoffset', (RING * (1 - p)).toFixed(1))
  }
  return {
    over: (x, y, W, H) => (!work.classList.contains('off') && Math.abs(x - W / 2) < 150 && Math.abs(y - H * 0.6) < 40) || (cardT < 6 && y > H - 190 && Math.abs(x - W / 2) < 210),
    reset() { cardT = 99; alpha = 0; show(marks, false); show(work, false); show(prize, false) },
    update(dt, u, on) {
      const d = ctx.match.drops?.live; show(marks, !!d && on); if (d && on) mark(d, dt || 0, u); else alpha = 0
      const mine = !!d && d.opener === player && on; show(work, mine); if (mine) { setText(workT, 'Opening the present'); bar(fill, d.progress) }
      cardT += dt; const c = on && player.alive && cardT < 6; show(prize, c); if (c) { const e = clamp(cardT * 5), o = clamp((6 - cardT) / 0.5); setStyle(prize, 'opacity', Math.min(e, o).toFixed(2)); setStyle(prize, 'transform', `translateY(${((1 - e) ** 3 * 26 * u).toFixed(1)}px)`) }
    },
  }
}
