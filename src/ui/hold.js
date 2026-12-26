import { canSee } from '../match/sight.js' // in the blizzard a mark must not say more than the eye
import * as THREE from 'three'
import { isLow, onBack } from '../core/physics.js'
import { h, setText, setOn, setStyle, show, bar, clamp, clock } from './dom.js'
import { weaponIcon } from './icons.js'

// What you see of the mode Hold: three glass baubles under the score, the same ones over the places in the world, and a bar while you stand in one.
// A bauble is clear glass while nobody has the place, blue when it is ours, red when it is theirs. It fills from below while somebody takes it.
const SIDE = { blue: 'ours', red: 'theirs' }
export const ball = (letter, cls = '') => `<div class="ball ${cls}"><i class="${cls}"></i><b>${letter}</b></div>`
/** Paint one bauble. */
export function setBall(e, place) {
  const l = place.level, full = Math.abs(l) > 0.999
  setOn(e, 'ours', place.owner === 'blue'); setOn(e, 'theirs', place.owner === 'red'); setOn(e, 'fight', place.contested)
  // while a place changes hands the glass shows how far: the colour of whoever the level leans to, from below
  const i = e.firstChild; setOn(i, 'ours', l > 0); setOn(i, 'theirs', l < 0); setStyle(i, 'clip-path', full ? 'none' : `inset(${((1 - Math.abs(l)) * 100).toFixed(1)}% 0 0 0)`)
}

export function createHoldHud(ctx, hud, before, { covered }) {
  const row = h(null, 'places off'), marks = h(null, 'marks off'), take = h(null, 'take off')
  hud.insertBefore(marks, before); hud.append(row, take)
  const who = h(take, 'who'), words = h(take, 'words'), line = h(words, 'line'), track = h(words, 'track'), fill = h(track, 'fill'), note = h(words, 'note')
  const player = ctx.player.actor, v = new THREE.Vector3(), eye = new THREE.Vector3(), way = new THREE.Vector3()
  let list = [], hold = null, quiet = 9, where = null, look = 0
  const seen = new Map() // enemy -> is there a clear line to them right now? Asked about ten times a second, only for those near a marker

  function build() {
    hold = ctx.match.hold; row.textContent = marks.textContent = ''; list = []
    for (const p of hold?.places || []) {
      const e = h(row, 'spot', ball(p.letter)), m = h(marks, 'mark', `${ball(p.letter)}<span></span>`)
      list.push({ p, ball: e.firstChild, e, m, mball: m.firstChild, far: m.lastChild, a: 0 })
    }
  }
  const lines = (a, y) => canSee(ctx.weather?.storm || 0, eye, v.set(a.position.x, a.position.y + y, a.position.z)) && ctx.physics.lineClear(eye, v, 'blocksSight')
  /** Is an enemy the player can see close to this point of the screen? Those behind walls do not count: a fading marker must not give them away. */
  function foeAt(x, y, u, k, W, H, fresh) {
    const cam = ctx.camera
    for (const a of ctx.actors.list) {
      if (!a.alive || a.team === player.team) continue
      (isLow(a) ? onBack(a, 0.6, 0.2, v) : v.set(a.position.x, a.position.y + 0.95, a.position.z)).applyMatrix4(cam.matrixWorldInverse); const z = -v.z; if (z < 0.4) continue
      const sx = W / 2 + (v.x / z) * k, sy = H / 2 - (v.y / z) * k, hx = (0.5 / z) * k + 30 * u, hy = (1.05 / z) * k + 36 * u
      if (Math.abs(sx - x) > hx || Math.abs(sy - y - 10 * u) > hy) continue
      if (fresh || !seen.has(a)) seen.set(a, lines(a, isLow(a) ? 0.4 : a.crouching ? 0.95 : 1.55) || lines(a, 0.95) || lines(a, 0.3))
      if (seen.get(a)) return true
    }
    return false
  }
  function markers(dt, u) {
    const cam = ctx.camera, W = innerWidth, H = innerHeight, k = H / 2 / Math.tan((cam.fov * Math.PI) / 360); cam.getWorldPosition(eye)
    const fresh = (look -= dt) <= 0; if (fresh) look = 0.1
    for (const s of list) {
      const p = s.p, b = p.box, dx = Math.max(b.min.x - eye.x, 0, eye.x - b.max.x), dz = Math.max(b.min.z - eye.z, 0, eye.z - b.max.z), dy = Math.max(b.min.y - eye.y, 0, eye.y - 1.7 - b.max.y), d = Math.hypot(dx, dz, dy)
      // far away it hangs over the roof, close by it comes down to the door, so that it stays in view
      way.copy(p.center).y = b.max.y + 3.4 * clamp((d - 8) / 26) - 0.5
      v.copy(way).applyMatrix4(cam.matrixWorldInverse); const z = -v.z, x = W / 2 + (v.x / z) * k, y = H / 2 - (v.y / z) * k
      const vis = z > 0.5 && d > 0.6 && !covered(x / u, y / u, W / u, H / u, 26); show(s.m, vis); if (!vis) { s.a = 0; continue }
      const aim = Math.hypot(x - W / 2, y - H / 2) / u; let to = 0.95 * clamp((aim - 34) / 90, 0.16, 1) * (1 - 0.6 * ctx.player.ads); if (foeAt(x, y, u, k, W, H, fresh)) to = 0.05
      s.a = to < s.a ? to : Math.min(to, s.a + dt * 2.5) // gone at once, back softly
      s.m.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; setStyle(s.m, 'opacity', s.a.toFixed(2)); setBall(s.mball, p); setText(s.far, `${Math.round(d)} m`)
    }
    if (fresh && seen.size > 16) seen.clear()
  }
  /** The bar at the bottom: what happens to the place you stand in. */
  function standing(dt) {
    const p = player.alive ? hold.at(player.position) : null, us = player.team
    if (p !== where) { where = p; quiet = 0; if (p) who.innerHTML = ball(p.letter) }
    const ours = p?.owner === us && !p.contested && p.level * (us === 'blue' ? 1 : -1) > 0.999; quiet = ours ? quiet + dt : 0
    const on = !!p && quiet < 2.6; show(take, on); if (!on) return
    const name = p.name.toLowerCase(), n = p[us], foe = p.owner && p.owner !== us, mine = p.level * (us === 'blue' ? 1 : -1)
    setBall(who.firstChild, p); setOn(take, 'fight', p.contested); setStyle(take, 'opacity', ours ? clamp((2.6 - quiet) / 0.5).toFixed(2) : '1')
    setText(line, p.contested ? `Fight for the ${name}` : ours ? `The ${name} is ours` : foe ? `Taking it from the ${us === 'blue' ? 'Naughty List' : 'Guard'}` : p.owner === us ? `Winning the ${name} back` : `Taking the ${name}`)
    setOn(fill, 'ours', p.level > 0); setOn(fill, 'theirs', p.level < 0); bar(fill, Math.abs(p.level))
    setText(note, p.contested ? 'Nobody gets further while both teams are here' : ours ? 'It gives points as long as you hold it' : n > 1 ? `${n} of you, so it goes faster` : foe && mine < 0 ? 'First it has to be nobody\'s' : 'Stay inside. More of you are faster')
  }
  return {
    /** Is an enemy you can see at this point of the screen? For other marks: they make way as well. Ask it about ten times a second at most. */
    foeAt(x, y, u, k, W, H) { ctx.camera.getWorldPosition(eye); return foeAt(x, y, u, k, W, H, true) },
    /** Lines for covered(): is this point (in units) under the row of baubles or the bar? */
    over(x, y, W, H) { return !!hold && ((y < 122 && Math.abs(x - W / 2) < 96) || (!take.classList.contains('off') && y > H - 176 && Math.abs(x - W / 2) < 210)) },
    reset() { hold = null; where = null; seen.clear() },
    update(dt, u, on) {
      if (hold !== ctx.match.hold) build()
      setOn(hud, 'hold', !!hold); show(row, !!hold); show(marks, !!hold && on); show(take, !!hold && !!where && on)
      if (!hold) return
      const mine = player.alive ? hold.at(player.position) : null
      for (const s of list) { setBall(s.ball, s.p); setOn(s.e, 'here', s.p === mine) }
      if (!on) { take.classList.contains('off') || show(take, false); where = null; return }
      if (dt) markers(dt, u); standing(dt)
    },
  }
}
/** Who had which place for how long: a strip of three for the end of the match. */
export function heldStrip(hold) {
  return hold.places.map((p) => { const { blue, red } = p.time, sum = Math.max(1, blue + red); return `<div class="had">${ball(p.letter, p.owner ? SIDE[p.owner] : '')}<div><header><b>${p.name}</b><span><em class="blue">${clock(blue)}</em><em class="red">${clock(red)}</em></span></header><div class="share"><i class="blue" style="flex:${(blue / sum).toFixed(3)}"></i><i class="red" style="flex:${(red / sum).toFixed(3)}"></i></div></div></div>` }).join('')
}
export const gunsIcon = () => weaponIcon('shipguns')
