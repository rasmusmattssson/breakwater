import * as THREE from 'three'
import { h, setText, setHTML, setOn, setStyle, show, bar, clamp, clock, createTweens, envelope, easeOut } from './dom.js'
import { icon } from './icons.js'
import { SIDES } from '../match/night.js'
import { createKing } from '../soldiers/king.js'

// What you see of the mode The Long Night (match/night.js). At the top the presents, the wave and how many of them are left; under the map the three
// friends; over everybody who is down a red ring that runs out, with the seconds in it, on the edge of the picture while you look elsewhere; a chapter
// line for every wave with where they come from; the King's life; and when you are down yourself, how long you have and who is on the way.
const RING = 2 * Math.PI * 21, EDGE = 92
/** Where the mark of a side hangs in the world. */
const SPOT = { west: [-36, 5, -5], east: [36, 5, -5], woods: [0, 6, -44], village: [0, 8, -66], ship: [0, 8, 24] }
const SHORT = { west: 'West', east: 'East', woods: 'Woods', village: 'Village', ship: 'Ship' }
const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`)
const from = (sides) => (sides.length > 3 ? 'From every side' : `From ${and(sides.map((s) => SIDES[s]))}`)

export function createNightHud(ctx, hud, before, { covered, play }) {
  const player = ctx.player.actor, { events } = ctx, tw = createTweens(), v = new THREE.Vector3(), eye = new THREE.Vector3()
  const marks = h(null, 'marks off'); hud.insertBefore(marks, before)
  // the panel at the top, as wide as the score of the other modes
  const top = h(hud, 'vigil off'), pres = h(top, 'pres', `<span>Santa's\npresents</span>${icon('present').repeat(3)}<div class="track"><div class="fill"></div></div>`), gifts = [...pres.querySelectorAll('.ico')], steal = pres.querySelector('.fill')
  const mid = h(top, 'wv', '<div class="n"><b></b><i>/10</i></div><div class="limit">Wave</div>'), waveN = mid.querySelector('b'), foe = h(top, 'foes'), foeN = h(foe, 'n'), foeT = h(foe, 'tn', '', 'span')
  const king = h(hud, 'boss off', `<div class="nm">${icon('all')}<b>The Nutcracker King</b></div><div class="track"><div class="late"></div><div class="fill"></div></div>`), kingBar = king.querySelector('.fill'), kingLate = king.querySelector('.late')
  const tale = h(hud, 'tale'), taleN = h(tale, 'nm'), taleL = h(tale, 'ln'), taleS = h(tale, 'sd'); tale.style.opacity = 0
  const crew = h(hud, 'crew off'), rows = new Map()
  const shade = h(null, 'fallen off'), panel = h(hud, 'floor off', `<div class="clock"><svg viewBox="0 0 48 48"><circle class="rim" cx="24" cy="24" r="21"/><circle class="part" cx="24" cy="24" r="21"/></svg><b></b></div><div class="words"><div class="line"></div><div class="track"><div class="fill"></div></div><div class="note"></div></div>`)
  hud.prepend(shade); const lowN = panel.querySelector('b'), lowP = panel.querySelector('.part'), lowT = panel.querySelector('.line'), lowB = panel.querySelector('.fill'), lowTrack = panel.querySelector('.track'), lowNote = panel.querySelector('.note')
  const work = h(hud, 'undo off'), workT = h(work, 'line'), workB = h(h(work, 'track candy'), 'fill')
  const pins = new Map(), sides = []; let late = 1, on = false, hurry = null
  ctx.match.king = createKing(ctx) // his crown and gold. Here and not in the match, because the match also runs in plain Node, without any bodies

  // ---- the chapter line ----
  function tell(name, line, where, time, delay = 0) { tw.run('tale', time + delay, (p) => { const t = p * (time + delay) - delay; if (t < 0) { tale.style.opacity = 0; return } if (tale.dataset.k !== name + line + where) { tale.dataset.k = name + line + where; taleN.textContent = name; taleL.textContent = line; taleS.textContent = where } tale.style.opacity = envelope(t / time, 0.06, 0.14); taleN.style.letterSpacing = `${(0.05 * (1 - easeOut(Math.min(1, t * 1.6)))).toFixed(3)}em` }) }
  const coming = () => { const n = ctx.match.night; tell(`Wave ${n.wave}: ${n.name}`, n.line, from(n.sides), 6.5, n.wave > 1 ? 3.2 : 4.5) } // also asked for by reset(): the countdown wipes the screen after the first pause has begun
  events.on('night:calm', coming)
  events.on('night:wave', ({ sides: s, wave, name }) => tell(`Wave ${wave}`, 'They are coming', from(s), 3.4))
  events.on('night:side', ({ side }) => tell(`Wave ${ctx.match.night.wave}`, 'Some of them went round', from([side]), 3.4))
  events.on('night:last', ({ left }) => ctx.match.announce(left === 1 ? 'The last one. It is marked on your map' : `The last ${left}. They are marked on your map`, 'info'))
  events.on('night:over', ({ wave }) => { if (wave < 10) ctx.match.announce(`Wave ${wave} beaten. Your pockets are full again`, 'good') })
  events.on('night:king', () => { late = 1 })

  // ---- marks in the world: on the edge of the picture while one looks elsewhere ----
  function put(m, x, y, z, u, near) {
    const cam = ctx.camera, W = innerWidth, H = innerHeight, k = H / 2 / Math.tan((cam.fov * Math.PI) / 360); v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse)
    const d = -v.z, hw = W / 2 - EDGE * u, hh = H / 2 - EDGE * 1.25 * u; let px = v.x, py = -v.y, out = d < 0.3
    if (!out) { px = (px / d) * k; py = (py / d) * k; out = (px / hw) ** 2 + (py / hh) ** 2 > 1 }
    if (out) { if (d < 0.3 && Math.abs(py) < 0.4 * Math.abs(d)) py = Math.abs(d) * 0.4; const q = 1 / Math.max(1e-4, Math.hypot(px / hw, py / hh)); px *= q; py *= q }
    const sx = W / 2 + px; let sy = H / 2 + py; if (out && sx < 262 * u && sy < 414 * u) sy = 414 * u // below the map and the friends
    m.e.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`; setOn(m.e, 'out', out); if (out) setStyle(m.way, 'transform', `rotate(${Math.atan2(py, px).toFixed(2)}rad) translateX(${(27 * u).toFixed(1)}px)`)
    const aim = Math.hypot(px, py) / u; setStyle(m.e, 'opacity', (out ? 1 : near * clamp((aim - 10) / 60, 0.45, 1) * (1 - 0.6 * ctx.player.ads)).toFixed(2)); return covered(sx / u, sy / u, W / u, H / u)
  }
  const pin = (cls, inner) => { const e = h(marks, `mark ${cls}`, `<div class="box"><svg viewBox="0 0 48 48"><circle class="rim" cx="24" cy="24" r="21"/><circle class="part" cx="24" cy="24" r="21"/></svg>${inner}</div><i class="way"></i><span></span>`); return { e, way: e.querySelector('.way'), part: e.querySelector('.part'), num: e.querySelector('b'), txt: e.querySelector('span') } }
  function fallen(n, u) {
    for (const [a, m] of pins) if (!n.downs.has(a)) { m.e.remove(); pins.delete(a) }
    for (const [a, d] of n.downs) {
      if (a === player || d.fresh) continue
      let m = pins.get(a); if (!m) pins.set(a, (m = pin('mate', '<b></b>')))
      const l = Math.hypot(a.position.x - eye.x, a.position.z - eye.z), hid = put(m, a.position.x, a.position.y + 1.05 + 0.5 * clamp((l - 4) / 16), a.position.z, u, 1); show(m.e, !hid || m.e.classList.contains('out'))
      const s = Math.ceil(d.left); setText(m.num, s); setOn(m.e, 'soon', d.left < 9 && !d.helper); setOn(m.e, 'helped', !!d.helper); setStyle(m.part, 'stroke-dashoffset', (RING * (1 - (d.helper ? d.help : d.left / n.rules.down))).toFixed(1))
      setText(m.txt, d.helper && d.helper !== player ? `${d.helper.name} helps ${a.name}` : l < 3 ? a.name : `${a.name}, ${Math.round(l)} m`)
    }
  }
  function where(n, u) {
    const want = (n.state === 'calm' && n.rest < 11) || (n.state === 'wave' && n.since < 7) ? n.sides : n.state === 'wave' && n.round && ctx.time.now - n.round.at < 6 ? [n.round.side] : []
    for (let i = 0; i < Math.max(want.length, sides.length); i++) {
      const m = sides[i] || (sides[i] = pin('side', icon('red'))), s = want[i]; if (!s) { show(m.e, false); continue }
      setText(m.txt, SHORT[s]); const p = SPOT[s]; show(m.e, !put(m, p[0], p[1], p[2], u, 0.9) || m.e.classList.contains('out')); setStyle(m.part, 'stroke-dashoffset', n.state === 'calm' ? (RING * clamp(n.rest / 11)).toFixed(1) : '0')
    }
  }
  /** Hands on the presents while you are outside: this way. */
  function thisWay(n, u) { if (!n.stealing || n.inside(player) || !player.alive) return void (hurry && show(hurry.e, false)); hurry ??= pin('side gift', icon('present')); setText(hurry.txt, `Presents, ${Math.round(Math.hypot(eye.x, eye.z))} m`); show(hurry.e, !put(hurry, 0, 2.6, 0, u, 1) || hurry.e.classList.contains('out')); setStyle(hurry.part, 'stroke-dashoffset', (RING * clamp(n.steal / n.rules.steal)).toFixed(1)) }
  function friends(n) {
    const list = n.us; if (rows.size && ![...rows.keys()].every((a) => list.includes(a))) { rows.clear(); crew.textContent = '' }
    for (const a of list) {
      if (a === player) continue
      let r = rows.get(a); if (!r) { const e = h(crew, 'man', `<b>${a.name}</b><span></span><div class="track"><div class="fill"></div></div>`); rows.set(a, (r = { e, t: e.querySelector('span'), b: e.querySelector('.fill') })) }
      const d = n.downs.get(a); setOn(r.e, 'down', !!d); setOn(r.e, 'gone', !a.alive); setText(r.t, d ? (d.helper ? 'Getting up' : `Down ${Math.ceil(d.left)}`) : a.alive ? '' : 'Out'); bar(r.b, d ? d.left / n.rules.down : a.alive ? a.health / a.maxHealth : 0)
    }
  }
  /** You, on the ground. */
  function me(n) {
    const d = n.downs.get(player), is = !!d && player.alive; show(shade, is); show(panel, is); setOn(hud, 'floored', is); if (!is) return
    const s = Math.ceil(d.left); setText(lowN, s); setStyle(lowP, 'stroke-dashoffset', (RING * (1 - d.left / n.rules.down)).toFixed(1)); setOn(panel, 'soon', d.left < 9 && !d.helper); setOn(panel, 'helped', !!d.helper); setStyle(shade, 'opacity', (0.55 + 0.45 * (1 - d.left / n.rules.down)).toFixed(2))
    let who = null; for (const [a, b] of ctx.ai.brains || []) if (b.errand?.help === player && n.up(a)) who = a
    show(lowTrack, !!d.helper); bar(lowB, d.help)
    setText(lowT, d.helper ? `${d.helper.name} is helping you up` : who ? `${who.name} is coming, ${Math.round(Math.hypot(who.position.x - player.position.x, who.position.z - player.position.z))} m` : 'You are down')
    setText(lowNote, d.helper ? 'Hold on' : 'You still have your pistol. Crawl towards your friends')
  }
  /** The sun comes up: the picture grows lighter while the last word is on the screen. Whatever comes next begins in the dark again. */
  function dawn(n, dt) {
    const r = ctx.renderer, is = n?.state === 'won' && ctx.match.state !== 'playing'; if (!is) { if (dark) { r.toneMappingExposure = dark; dark = morning = 0 } return }
    if (!dark) dark = r.toneMappingExposure; morning = Math.min(1, morning + dt / 2.6); r.toneMappingExposure = dark * (1 + 0.55 * morning * morning * (3 - 2 * morning))
  }
  function helping(n) { let o = null; for (const [a, d] of n.downs) if (d.helper === player) o = a; show(work, !!o); if (o) { setText(workT, `Helping ${o.name} up`); bar(workB, n.downs.get(o).help) } }

  // ---- out: you look over the shoulder of a friend until the wave is over ----
  const at = new THREE.Vector3(), back = new THREE.Vector3(); let mate = null, yaw = 0, wait = 0, morning = 0, dark = 0
  events.on('kill', ({ victim }) => { if (victim === player) { mate = null; wait = 2.2 } }); events.on('spawn', ({ actor }) => { if (actor === player) mate = null })
  /** Called by the player's camera while they are out. False: not yet, or nobody left to follow. */
  function watch(dt, cam) {
    const n = ctx.match.night; if (!n || ctx.match.state !== 'playing' || (wait -= dt) > 0) return false
    const list = n.us.filter((a) => a !== player && a.alive); if (!list.length) return false
    const next = ctx.input.active && ['interact', 'use', 'fire'].some((k) => ctx.input.pressed(k))
    if (!mate || !mate.alive || (mate.down && list.some(n.up)) || next) { const l = list.some(n.up) ? list.filter(n.up) : list, i = l.indexOf(mate); mate = l[(i + 1) % l.length]; yaw = mate.yaw; at.copy(mate.position) }
    yaw += Math.atan2(Math.sin(mate.yaw - yaw), Math.cos(mate.yaw - yaw)) * Math.min(1, dt * 3.5); at.lerp(mate.position, Math.min(1, dt * 9))
    v.set(at.x, at.y + (mate.lying ? 0.9 : 1.75), at.z); back.set(v.x + Math.sin(yaw) * 2.7 + Math.cos(yaw) * 0.55, v.y + 0.45, v.z + Math.cos(yaw) * 2.7 - Math.sin(yaw) * 0.55)
    const hit = ctx.physics.raycast(v, eye.subVectors(back, v).normalize(), v.distanceTo(back) + 0.25, 'blocksMove'); if (hit) back.copy(v).addScaledVector(eye, Math.max(0.3, hit.distance - 0.25))
    cam.position.copy(back); cam.rotation.set(-0.13, yaw, 0, 'YXZ'); if (Math.abs(cam.fov - ctx.settings.fov) > 0.01) { cam.fov = ctx.settings.fov; cam.updateProjectionMatrix() } cam.updateMatrixWorld(); return true
  }

  return {
    watch, get mate() { return ctx.match.night && !player.alive ? mate : null },
    over: (x, y, W, H) => on && ((x < 262 && y < 384) || (!panel.classList.contains('off') && y > H - 160 && Math.abs(x - W / 2) < 230) || (!king.classList.contains('off') && y < 134 && Math.abs(x - W / 2) < 250) || (tw.has('tale') && +tale.style.opacity > 0.1 && y > 80 && y < 204 && Math.abs(x - W / 2) < 330) || (!work.classList.contains('off') && Math.abs(x - W / 2) < 150 && Math.abs(y - H * 0.6) < 40)),
    reset() { tw.clear(); tale.style.opacity = 0; if (ctx.match.night?.state === 'calm') coming(); for (const m of pins.values()) m.e.remove(); pins.clear(); rows.clear(); crew.textContent = ''; for (const m of sides) show(m.e, false); if (hurry) show(hurry.e, false); mate = null; for (const e of [shade, panel, work, king]) show(e, false) },
    update(dt, u, live) {
      const n = ctx.match.night; on = !!n; setOn(hud, 'night', on); show(top, on); show(crew, on); show(marks, on && live); if (!n) { for (const e of [shade, panel, work, king]) show(e, false); setOn(hud, 'floored', false); setOn(hud, 'king', false); dawn(null, dt); return }
      dawn(n, dt); n.watch = watch; n.mate = player.alive ? null : mate; tw.update(dt); ctx.camera.getWorldPosition(eye)
      gifts.forEach((e, i) => { setOn(e, 'gone', i >= n.presents); setOn(e, 'going', i === n.presents - 1 && n.stealing) }); bar(steal, n.steal / n.rules.steal); setOn(pres, 'theft', n.stealing)
      setText(waveN, n.wave || 1); const calm = n.state === 'calm'; setText(foeN, calm ? Math.ceil(n.rest) : n.left); setText(foeT, calm ? 'seconds\nof rest' : 'of them\nleft'); setOn(foe, 'calm', calm)
      const k = n.king, up = !!k?.alive; show(king, up); setOn(hud, 'king', up); if (up) { const p = k.health / k.maxHealth; late = Math.max(p, late - dt * 0.22); bar(kingBar, p); bar(kingLate, late) }
      friends(n); if (live) { fallen(n, u); where(n, u); thisWay(n, u) } me(n); helping(n)
    },
  }
}

/** The end of the night: what is told beside the table of the four. */
export function nightStory(m) {
  const n = m.night, you = (a) => (a.isPlayer ? 'You' : a.name), count = new Map(); for (const q of n.helps) { const k = `${you(q.by)} helped ${q.actor.isPlayer ? 'you' : q.actor.name}`; count.set(k, (count.get(k) || 0) + 1) }
  const helped = [...count].sort((a, b) => b[1] - a[1]), dots = Array.from({ length: n.waves }, (_, i) => `<i class="${i < n.done ? 'done' : i === n.wave - 1 && n.done < n.waves ? (n.state === 'lost' ? 'lost' : 'now') : ''}">${i + 1}</i>`).join('')
  return `<section class="tbl story"><header>${icon('comeback')}<b>The night</b><span>${n.done} of ${n.waves}</span></header><div class="row"><span>Waves beaten</span><div class="dots">${dots}</div></div><div class="row"><span>Presents left</span><div class="bag">${[0, 1, 2].map((i) => icon('present', i < n.presents ? '' : 'gone')).join('')}</div></div><div class="row"><span>Time</span><b>${clock(n.time)}</b></div><div class="row who"><span>Helped up</span><div>${helped.length ? helped.slice(0, 6).map(([k, c]) => `<em>${k}${c > 1 ? `, ${c} times` : ''}</em>`).join('') : '<em>Nobody this time</em>'}</div></div></section>`
}
