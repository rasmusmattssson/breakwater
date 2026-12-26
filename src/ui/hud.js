import { canSee } from '../match/sight.js'
import * as THREE from 'three'
import { isLow, onBack } from '../core/physics.js'
import { WEAPONS, OTHER_WEAPONS } from '../shared/weaponData.js'
import { BOMBS, BOMB_GAP, UAV_TIME } from '../match/streaks.js'
import { h, setText, setHTML, setOn, setStyle, show, bar, clock, clamp, createTweens, envelope, easeOut } from './dom.js'
import { weaponIcon, icon, bow } from './icons.js'
import { snowCap, wreath } from './draw.js'
import { weaponName, sourceOf, TEAMS, MODE } from './names.js'
import { createMap } from './map.js'
import { createHoldHud } from './hold.js'
import { createDropHud } from './drops.js'
import { createNightHud } from './night.js'

const HIT = { body: 1, head: 2, kill: 3, headkill: 4 }
const FEED = 5, FEED_TIME = 6.5
const NADE_RANGE = 9.5

// Everything on screen while you play. update(dt) reads the game and touches the page only when something changed.
export function createHud(ctx, root, deco) {
  const { events } = ctx, player = ctx.player.actor, tw = createTweens(), map = createMap(ctx)
  const play = (n) => ctx.audio.play(n)
  const hud = h(root, 'hud off')
  let u = 1

  // --- score ---
  const score = h(hud, 'score')
  const side = (t) => { const e = h(score, `side ${t}`, `<div class="tn">${icon(t)}<span>${TEAMS[t].replace(/ (?=\S+$)/, '\n')}</span></div>`); return { e, n: h(e, 'n', '0'), bar: h(h(e, 'track'), 'fill') } }
  const blue = side('blue'), time = h(score, 'time'), red = side('red')
  score.insertBefore(time, red.e)
  const timeN = h(time, 'n', '0:00'), timeL = h(time, 'limit')

  // --- minimap ---
  const mini = h(hud, 'mini fr'); h(mini, 'glass').append(map.mini); map.mini.className = 'map'
  const radar = h(hud, 'radar off'), radarBar = h(h(radar, 'track'), 'fill'), radarT = h(h(radar, 'label', icon('uav')), '', '', 'span')

  // --- crosshair and hits ---
  const cross = h(hud, 'cross'), bars = ['t', 'r', 'b', 'l'].map((s) => h(cross, 'bar ' + s)), ring = h(cross, 'ring'), pip = h(cross, 'pip')
  const hitEl = h(hud, 'hit', `<svg viewBox="-50 -50 100 100">${['k ', ''].map((k) => `<g class="${k}x"><path d="M-30-30L-13-13M30-30L13-13M-30 30L-13 13M30 30L13 13"/></g><g class="${k}h"><path d="M0-40V-29M0 40V29M-40 0H-29M40 0H29"/></g>`).join('')}</svg>`)
  const arcs = Array.from({ length: 4 }, () => ({ e: h(hud, 'arc', '<svg viewBox="-200 -200 400 400"><path d="M-74-150A167 167 0 0 1 74-150L63-134Q0-153-63-134Z"/></svg>'), x: 0, z: 0, by: null, t: 9 }))
  const nades = Array.from({ length: 3 }, () => { const e = h(hud, 'nade off'); return { e, arrow: h(e, 'turn', '<i></i>'), pic: h(e, 'pic', weaponIcon('frag')) } })

  // --- names in the world ---
  const names = h(hud, 'names'), plates = new Map(), places = createHoldHud(ctx, hud, names, { covered }), drops = createDropHud(ctx, hud, names, { covered, foeAt: places.foeAt }), night = createNightHud(ctx, hud, names, { covered, play })
  // --- messages ---
  const feed = h(hud, 'feed'), call = h(hud, 'call'), medal = h(hud, 'medal'), pts = h(hud, 'pts'), ptsN = h(pts, 'n'), ptsL = h(pts, 'list'), hint = h(hud, 'hint off'), offer = h(hud, 'hint off')
  offer.style.top = '63%' // above the hint about ammunition, so that both can be read
  // --- bottom corners ---
  const vital = h(hud, 'vital', `<div class="row"><span class="cls"></span><span class="hp">100</span></div>`), hpBar = h(h(vital, 'track'), 'fill'), hpN = vital.querySelector('.hp'), clsN = vital.querySelector('.cls')
  const streaks = h(hud, 'streaks')
  const tiles = ctx.match.streaks?.map?.((s) => { const e = h(streaks, 'tile', `${icon(s.id)}<kbd>${s.key}</kbd><div class="name">${s.name}</div><div class="pips">${'<i></i>'.repeat(s.kills)}</div>`); return { s, e, pips: [...e.querySelectorAll('.pips i')], bar: h(h(e, 'track'), 'fill') } }) || []
  const ammo = h(hud, 'ammo'), line = h(ammo, 'line'), nadeN = h(line, 'frags'), gunN = h(line, 'gunname'), num = h(ammo, 'num'), mag = h(num, 'mag'), res = h(num, 'res'), ticks = h(ammo, 'ticks'), rel = h(h(ammo, 'track rel candy off'), 'fill')
  // --- overlays ---
  const count = h(hud, 'count off', `<div class="ring"><div class="n"></div>${bow('red')}</div><div class="words"><div class="mode">${TEAMS.blue} against the ${TEAMS.red}</div><div class="goal"></div></div>`), countN = count.querySelector('.n'), goal = count.querySelector('.goal')
  const tac = h(hud, 'tac off'), tacHead = h(tac, 'head'), field = h(tac, 'field')
  field.append(map.plan, map.over)
  const tacKeys = h(tac, 'keys'), MOVE = '<span><kbd>Trackpad</kbd> or <kbd>Mouse</kbd> Move the target</span>', KEYS = '<span><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or <kbd>Trackpad</kbd> Move the target</span>', TAC = {
    strike: [`${icon('airstrike')}<b>Where should Santa drop the presents?</b><span class="warn"></span>`, `${MOVE}<span><kbd>Q</kbd> <kbd>R</kbd> or <kbd>Wheel</kbd> Turn the line</span><span><kbd>F</kbd> or <kbd>Click</kbd> Send the sleigh</span><span><kbd>E</kbd> Cancel</span>`],
    guns: [`${weaponIcon('shipguns')}<b>Where should the shells come down?</b><span class="warn"></span>`, `${KEYS}<span><kbd>F</kbd> or <kbd>Click</kbd> Fire</span><span><kbd>E</kbd> or <kbd>X</kbd> Cancel</span><span class="soft">Not in the red. Roofs stop the shells.</span>`],
  }

  // --- snow and fir, painted once ---
  const cap = (e, w, seed, o) => deco.add(e, 'cap', (s) => snowCap(w, 22, 13, s, { seed, depth: 6.5, hang: 0.55, ...o }), 0, -13)
  cap(score, 468, 3, { gaps: 26, from: 3, to: 465 }); cap(mini, 196, 8, { from: 12, to: 184, depth: 7.5 })
  tiles.forEach(({ e }, i) => cap(e, 92, 11 + i * 3, { depth: 5.5 }))
  deco.add(count.querySelector('.ring'), 'fir', (s) => wreath(380, s, 142, { seed: 6, size: 1.45, balls: 105, lights: 34, frost: 0.34 }), -40, -40)

  // --- events -------------------------------------------------------------------
  let hit = 0
  events.on('damage', (d) => {
    if (d.attacker === player && d.victim !== player && d.victim.team !== player.team) hit = Math.max(hit, d.killed ? (d.part === 'head' ? HIT.headkill : HIT.kill) : d.part === 'head' ? HIT.head : HIT.body)
    if (d.victim === player && d.amount > 0 && d.weaponId !== 'fall') {
      const l = Math.hypot(d.dir.x, d.dir.z)
      if (l < 0.05) return
      let a = arcs.find((q) => q.t < 1.2 && q.by === d.attacker) || arcs.reduce((p, q) => (q.t > p.t ? q : p))
      a.x = -d.dir.x / l; a.z = -d.dir.z / l; a.by = d.attacker; a.t = 0
    }
  })
  function hitMark() {
    const k = hit; hit = 0
    hitEl.className = `hit ${k >= HIT.kill ? 'kill' : ''} ${k === HIT.head || k === HIT.headkill ? 'head' : ''}`
    tw.run('hit', k >= HIT.kill ? 0.5 : 0.26, (p) => { hitEl.style.opacity = p < 0.45 ? 1 : (1 - p) / 0.55; hitEl.style.transform = `scale(${(k >= HIT.kill ? 1.18 : 0.92) + 0.4 * (1 - easeOut(Math.min(1, p * 4)))})` })
    play(k >= HIT.kill ? 'kill' : k === HIT.head ? 'headshot' : 'hitmarker')
    if (k === HIT.headkill) play('headshot') // the best shot of all rings twice
  }

  const rows = []
  const who = (a) => `<span class="${a.team}${a === player ? ' me' : ''}">${a.name}</span>`
  events.on('kill', ({ victim, attacker, weaponId, headshot }) => {
    const by = sourceOf(ctx.match, weaponId)
    const e = h(null, `item${attacker === player || victim === player ? ' mine' : ''}`, `${attacker ? who(attacker) : ''}${weaponIcon(by, by === 'airstrike' || by === 'broadside' || by === 'shipguns' ? 'big' : '')}${headshot ? icon('headshot') : ''}${who(victim)}`)
    feed.append(e); rows.push({ e, t: 0 })
    while (rows.length > FEED) rows.shift().e.remove()
  })

  let sum = 0
  function addPoints(points, label, big) {
    if (!tw.has('pts')) { sum = 0; ptsL.textContent = '' }
    sum += points
    setText(ptsN, `+${sum}`)
    h(ptsL, big ? 'big' : '', label); while (ptsL.children.length > 4) ptsL.firstChild.remove()
    tw.run('pts', 2.3, (p) => { pts.style.opacity = envelope(p, 0.03, 0.2); ptsN.style.transform = `scale(${1 + 0.35 * (1 - easeOut(Math.min(1, p * 12)))})` })
  }
  events.on('match:points', ({ actor, points, reason, victim }) => { if (actor === player) addPoints(points, reason === 'assist' ? `Assist, ${victim.name}` : victim.name, reason === 'kill') })
  const medals = []
  events.on('match:medal', ({ actor, medal: id, name, text, points }) => { if (actor === player) { addPoints(points, name); medals.push({ id, name, text }) } })
  function nextMedal() {
    if (tw.has('medal') || !medals.length) return
    const m = medals.shift()
    medal.innerHTML = `<div class="badge">${icon(m.id)}</div><b>${m.name}</b><span>${m.text || ''}</span>`
    const badge = medal.firstChild, time = medals.length > 1 ? 0.75 : 1.8
    // it swings on its hook and comes to rest
    tw.run('medal', time, (p) => { medal.style.opacity = envelope(p, 0.06, 0.2); const t = p * time; badge.style.transform = `rotate(${(17 * Math.exp(-3.2 * t) * Math.cos(11 * t)).toFixed(2)}deg) scale(${(1 + 0.4 * (1 - easeOut(Math.min(1, t * 5)))).toFixed(3)})` })
  }
  const calls = []
  events.on('announce', ({ text, kind }) => { calls.push({ text, kind }); if (calls.length > 4) calls.shift() })
  let callT = 9
  function nextCall(dt) {
    callT += dt
    if (!calls.length || (tw.has('call') && callT < 1.1)) return
    const c = calls.shift(); callT = 0
    call.innerHTML = `<div class="plate ${c.kind}">${icon('star')}${c.text}${icon('star')}</div>`
    const e = call.firstChild
    tw.run('call', 2.8, (p) => { call.style.opacity = envelope(p, 0.05, 0.16); e.style.transform = `translateY(${-10 * u * (1 - easeOut(Math.min(1, p * 9)))}px)` })
  }
  events.on('streak:ready', ({ actor }) => { if (actor === player) play('streak') })

  // --- grenades: the weapons module may show the live ones, otherwise follow throw and bounce ---
  const thrown = []
  events.on('grenade:throw', ({ actor, position }) => { if (position) thrown.push({ owner: actor, position: position.clone(), t: 0 }); if (thrown.length > 12) thrown.shift() })
  const nearest = (p, max) => { let b = null, bd = max; for (const g of thrown) { const d = g.position.distanceTo(p); if (d < bd) { bd = d; b = g } } return b }
  events.on('grenade:bounce', ({ position }) => nearest(position, 40)?.position.copy(position))
  events.on('explosion', ({ position, weaponId }) => { if (weaponId === 'frag') { const g = nearest(position, 40); if (g) thrown.splice(thrown.indexOf(g), 1) } })
  let aside = false // the points stand further right while a grenade warning is on that side
  function grenades(dt) {
    for (let i = thrown.length; i--;) if ((thrown[i].t += dt) > OTHER_WEAPONS.frag.fuse + 1) thrown.splice(i, 1)
    const live = Array.isArray(ctx.weapons.live) ? ctx.weapons.live : thrown
    let n = 0, right = false
    if (player.alive) for (const g of live) {
      if (n >= nades.length || !g.position || (g.owner && g.owner !== player && g.owner.team === player.team) || (g.owner === player && (g.t ?? OTHER_WEAPONS.frag.fuse - (g.fuse ?? 0)) < 0.7)) continue
      const x = g.position.x - player.position.x, z = g.position.z - player.position.z, d = Math.hypot(x, z)
      if (d > NADE_RANGE || Math.abs(g.position.y - player.position.y) > 5) continue
      const m = nades[n++], a = bearing(x, z), R = 128 * u
      if (Math.sin(a) > 0.4 && Math.cos(a) < 0.55) right = true
      m.e.style.transform = `translate(${(Math.sin(a) * R).toFixed(1)}px,${(-Math.cos(a) * R).toFixed(1)}px) scale(${(1.15 - (d / NADE_RANGE) * 0.35).toFixed(3)})`
      m.arrow.style.transform = `rotate(${a.toFixed(3)}rad)`
      setOn(m.e, 'near', d < OTHER_WEAPONS.frag.radius)
    }
    // heavy shells on their way down here: the same warning, with the turret on it
    const shells = ctx.match.guns?.shells; let near = null, nd = 14
    if (player.alive && shells) for (const s of shells) if (s.fired && (s.attacker === player || s.attacker.team !== player.team)) { const d = Math.hypot(s.x - player.position.x, s.z - player.position.z); if (d < nd) { nd = d; near = s } }
    if (near && n < nades.length) { const m = nades[n++], a = bearing(near.x - player.position.x, near.z - player.position.z), R = 128 * u; if (Math.sin(a) > 0.4 && Math.cos(a) < 0.55) right = true; m.e.style.transform = `translate(${(Math.sin(a) * R).toFixed(1)}px,${(-Math.cos(a) * R).toFixed(1)}px) scale(1.25)`; m.arrow.style.transform = `rotate(${a.toFixed(3)}rad)`; setOn(m.e, 'near', nd < near.radius) }
    nades.forEach((m, i) => { show(m.e, i < n); if (i < n) setHTML(m.pic, near && i === n - 1 ? weaponIcon('shipguns') : weaponIcon('frag')) })
    setOn(pts, 'aside', (aside = right))
  }
  /** Angle on screen, clockwise from straight ahead, of a world direction. */
  function bearing(x, z) { const s = Math.sin(player.yaw), c = Math.cos(player.yaw); return Math.atan2(x * c - z * s, -x * s - z * c) }

  // --- names ----------------------------------------------------------------------
  const v = new THREE.Vector3(), eye = new THREE.Vector3(), dir = new THREE.Vector3()
  let aim = null, aimSince = 9, scan = 0
  events.on('actor:remove', ({ actor }) => { plates.get(actor)?.e.remove(); plates.delete(actor); if (aim === actor) aim = null })
  function findAim(dt) {
    aimSince += dt; scan -= dt
    if (scan > 0) return
    scan = 0.08
    const cam = ctx.camera; cam.getWorldPosition(eye); cam.getWorldDirection(dir)
    let best = null, ba = 1
    if (player.alive) for (const a of ctx.actors.list) {
      if (!a.alive || a.team === player.team) continue
      if (isLow(a)) onBack(a, 0.35, 0.22, v); else v.copy(a.position).y += a.crouching ? 0.85 : 1.3
      const d = v.sub(eye).length()
      if (d > 110 || d < 0.2) continue
      const ang = Math.acos(clamp(v.dot(dir) / d, -1, 1)), room = Math.atan(0.65 / d) + 0.008
      if (ang < room && ang / room < ba) { ba = ang / room; best = a }
    }
    // clear sight to the chest or the head
    if (best) { if (isLow(best)) onBack(best, 0.35, 0.22, v); else v.copy(best.position).y += best.crouching ? 0.8 : 1.25; if (!canSee(ctx.weather?.storm || 0, eye, v)) best = null; else if (!ctx.physics.lineClear(eye, v, 'blocksSight') && !ctx.physics.lineClear(eye, best.eye(v), 'blocksSight')) best = null }
    if (best) { aim = best; aimSince = 0 } else if (aimSince > 0.45) aim = null
  }
  /** A name here (in units) would be cut off by the edge or lie on the map, score, feed, health or ammo. */
  function covered(x, y, W, H) {
    if (places.over(x, y, W, H) || drops.over(x, y, W, H) || night.over(x, y, W, H)) return true
    if (offered && Math.abs(x - W / 2) < 150 && Math.abs(y - H * 0.65) < 44) return true
    if (x < 40 || x > W - 40 || y < 24 || y > H - 4) return true
    if (ctx.match.state === 'countdown' && y < 545 && Math.abs(x - W / 2) < 350) return true // the wreath
    if (y < 290 && x < 262) return true
    if (y < 98 && Math.abs(x - W / 2) < 276) return true
    if (rows.length && x > W - 270 && y < 54 + rows.length * 33) return true
    if (tw.has('pts') && y > H / 2 - 42 && y < H / 2 + 100 && x > W / 2 + (aside ? 146 : 62) && x < W / 2 + (aside ? 346 : 262)) return true // points are being counted there
    return y > H - 72 && x < 298 || y > H - 240 && x > W - 350
  }
  function nameplates(on) {
    const cam = ctx.camera, W = innerWidth, H = innerHeight, k = H / 2 / Math.tan((cam.fov * Math.PI) / 360)
    for (const a of ctx.actors.list) {
      if (a === player) continue
      let p = plates.get(a)
      const want = on && a.alive && a.team === player.team && !a.down && a !== night.mate // never the enemy: no names above them
      if (!want) { if (p) show(p.e, false); continue }
      if (!p) { const e = h(names, `np ${a.team} off`, `<b>${a.name}</b><i></i>`); plates.set(a, (p = { e })) }
      v.copy(a.position).y += (a.lying ? 1.8 - 1.2 * a.lieT : a.crouching ? 1.25 : 1.8) + 0.28
      v.applyMatrix4(cam.matrixWorldInverse)
      const z = -v.z, x = W / 2 + (v.x / z) * k, y = H / 2 - (v.y / z) * k
      const vis = z > 0.4 && !covered(x / u, y / u, W / u, H / u)
      show(p.e, vis)
      if (!vis) continue
      p.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
      const nearAim = Math.hypot(x - W / 2, y - H / 2) < 70 * u && player.ads > 0.5
      setStyle(p.e, 'opacity', nearAim ? '0.35' : z > 30 ? '0.8' : '1')
    }
  }

  // --- the frame -------------------------------------------------------------------
  let gunId = '', gap = 12, tickEls = [], reload = null, lastCount = 0, hintKey = '', asked = '', offered = false
  /** A key that does something right here, for example prompt('X', 'Zipline'). Call it every frame while it applies; the last call in a frame wins. */
  function prompt(key, text) { asked = (key ? `<kbd>${key}</kbd> ` : '') + text }
  events.on('reload', ({ actor, weaponId, phase, empty }) => { if (actor === player && phase === 'start') { const w = ctx.weapons.stats?.id === weaponId ? ctx.weapons.stats : WEAPONS[weaponId]; reload = { at: ctx.time.now, dur: w ? (empty ? w.reloadEmpty : w.reload) : 2, shells: !!w?.perShell } } })
  function crosshair(w, d, dt, on) {
    const k = innerHeight / 2 / Math.tan((ctx.camera.fov * Math.PI) / 360)
    gap += (Math.max(3 * u, Math.tan(w.spread || 0) * k) - gap) * Math.min(1, dt * 22)
    const vis = on ? clamp(1 - ctx.player.ads * 2.2) * (1 - 0.75 * (ctx.player.sprintAmount || 0)) : 0
    setStyle(cross, 'opacity', vis.toFixed(2))
    if (vis <= 0) return
    const g = gap.toFixed(1), shot = d?.pellets > 1
    setOn(cross, 'shot', shot); setOn(cross, 'foe', !!aim && aimSince < 0.15)
    setStyle(bars[0], 'transform', `translateY(-${g}px)`); setStyle(bars[1], 'transform', `translateX(${g}px)`); setStyle(bars[2], 'transform', `translateY(${g}px)`); setStyle(bars[3], 'transform', `translateX(-${g}px)`)
    if (shot) { setStyle(ring, 'width', `${2 * g}px`); setStyle(ring, 'height', `${2 * g}px`) }
  }
  function weapon(w, d) {
    const key = w.id + (d?.mag || 0) // the same gun with another magazine gets new marks
    if (key !== gunId) {
      gunId = key; setText(gunN, weaponName(w.id)); reload = null
      ticks.textContent = ''; tickEls = d && d.mag <= 45 ? Array.from({ length: d.mag }, () => h(ticks, '', '', 'i')) : []
    }
    const low = w.mag < (d?.mag || 30) && w.mag <= Math.max(1, Math.ceil((d?.mag || 30) * 0.25)) // one rocket of one is full, not low
    setText(mag, w.mag); setText(res, w.reserve); setOn(num, 'low', low && w.mag > 0); setOn(num, 'empty', w.mag === 0); setOn(res, 'none', w.reserve === 0)
    tickEls.forEach((e, i) => setOn(e, 'gone', i >= w.mag))
    setHTML(nadeN, ctx.weapons.grenades > 0 ? weaponIcon('frag').repeat(Math.min(4, ctx.weapons.grenades)) + '<kbd>G</kbd>' : '')
    const p = w.reloading && reload && !reload.shells ? clamp((ctx.time.now - reload.at) / reload.dur) : 0
    show(rel.parentNode, w.reloading && !!reload && !reload.shells); bar(rel, p)
    // one hint at a time
    let t = ''
    if (ctx.match.state === 'playing' && player.alive && !ctx.match.targeting) {
      if (w.reloading) t = ''
      else if (w.mag === 0 && w.reserve === 0) t = '<b class="bad">No ammo</b><kbd>Q</kbd> Swap weapon'
      else if (w.mag === 0) t = '<b class="bad">Empty</b><kbd>R</kbd> Reload'
      else if (low && w.reserve > 0) t = '<kbd>R</kbd> Reload'
      else if (low) t = '<b class="warn">Low ammo</b>'
    }
    if (t !== hintKey) { hintKey = t; if (t) hint.innerHTML = t; show(hint, !!t) }
  }
  function streakTiles() {
    for (const { s, e, bar: b, pips } of tiles) {
      const m = ctx.match, left = s.id === 'uav' ? m.uavUntil[player.team] - ctx.time.now : 0
      const active = left > 0 || (s.id === 'broadside' && !!m.salvo) || (s.id === 'airstrike' && m.bombs.length > 0)
      setOn(e, 'ready', s.ready); setOn(e, 'active', active)
      if (active) bar(b, left > 0 ? left / UAV_TIME : s.id === 'broadside' ? m.salvo.left / m.salvo.total : 1)
      const lit = s.ready || s.earned ? s.kills : player.alive ? player.streak : 0
      for (let i = 0; i < pips.length; i++) setOn(pips[i], 'on', i < lit)
    }
  }

  function reset() {
    places.reset(); drops.reset(); night.reset(); tw.clear(); calls.length = medals.length = thrown.length = 0; hit = 0; aim = null; reload = null; callT = 9
    for (const r of rows) r.e.remove(); rows.length = 0
    for (const e of [hitEl, medal, pts, call]) e.style.opacity = 0
    for (const a of arcs) { a.t = 9; setStyle(a.e, 'opacity', '0') }
    ptsL.textContent = ''
  }
  events.on('spawn', ({ actor }) => { if (actor === player) { for (const a of arcs) a.t = 9; reload = null } })

  return {
    el: hud, reset, map, addPoints, prompt,
    resize(unit) { u = unit; map.resize(196 * u); if (ctx.match.targeting) map.openTactical() },
    update(dt) {
      const m = ctx.match, live = m.state === 'playing' || m.state === 'countdown'
      if (ctx.ui && !ctx.ui.prompt) ctx.ui.prompt = prompt // for everyone: ctx.ui.prompt(key, text)
      if (!ctx.paused) { if (asked) setHTML(offer, asked); offered = !!asked && m.state === 'playing' && player.alive; show(offer, offered); asked = '' }
      show(hud, m.state !== 'menu')
      if (m.state === 'menu') return
      setOn(hud, 'paused', ctx.paused)
      if (ctx.paused) dt = 0
      const alive = player.alive && live, aiming = !!m.targeting
      setOn(hud, 'dead', !alive); setOn(hud, 'ended', m.state === 'ended'); setOn(hud, 'tactical', aiming); setOn(hud, 'counting', m.state === 'countdown'); setOn(hud, 'tabbed', live && ctx.input.down('scoreboard'))
      if (dt) tw.update(dt)
      if (hit) hitMark()
      nextMedal(); nextCall(dt)
      for (let i = rows.length; i--;) { const r = rows[i]; r.t += dt; if (r.t > FEED_TIME) { r.e.remove(); rows.splice(i, 1) } else if (r.t > FEED_TIME - 0.6) setStyle(r.e, 'opacity', ((FEED_TIME - r.t) / 0.6).toFixed(2)) }

      setText(blue.n, m.scores.blue); setText(red.n, m.scores.red)
      setStyle(blue.bar, 'transform', `translateX(${((1 - clamp(m.scores.blue / m.scoreLimit)) * 100).toFixed(1)}%)`); bar(red.bar, m.scores.red / m.scoreLimit)
      setText(timeN, clock(m.timeLeft)); setText(timeL, `First to ${m.scoreLimit}`); setOn(time, 'soon', m.timeLeft <= 30 && m.state === 'playing')

      if (live && !aiming) map.drawMini()
      const ours = m.uavUntil.blue - ctx.time.now, theirs = m.uavUntil.red - ctx.time.now, up = live && (ours > 0 || theirs > 0)
      show(radar, up)
      if (up) { const foe = theirs > 0 && !(ours > theirs); setOn(radar, 'foe', foe); setText(radarT, foe ? 'Enemy star: they see you' : 'Guiding Star'); bar(radarBar, (foe ? theirs : ours) / UAV_TIME) }

      const w = ctx.weapons.current, d = ctx.weapons.stats || WEAPONS[w.id] // the gun in hand with its parts
      findAim(dt)
      crosshair(w, d, dt, alive && m.state === 'playing' && !aiming)
      weapon(w, d); streakTiles(); grenades(dt)
      nameplates(live && !aiming); places.update(dt, u, live && !aiming); drops.update(dt, u, live && !aiming); night.update(dt, u, live && !aiming)
      for (const a of arcs) {
        if (a.t > 1.6) { setStyle(a.e, 'opacity', '0'); continue }
        a.t += dt
        setStyle(a.e, 'opacity', clamp((1.6 - a.t) / 0.9).toFixed(2))
        a.e.style.transform = `rotate(${bearing(a.x, a.z).toFixed(3)}rad)`
      }
      const hp = Math.max(0, Math.round((player.health / player.maxHealth) * 100))
      setText(hpN, hp); bar(hpBar, hp / 100); setOn(vital, 'low', hp <= 35)
      setText(clsN, m.loadoutName ?? (m.classes?.find((c) => c.id === ctx.loadout.primary)?.name || ''))

      show(count, m.state === 'countdown')
      if (m.state === 'countdown') {
        const n = Math.max(1, Math.ceil(m.countdown))
        setText(goal, m.night ? `${MODE.night.start}. Ten waves` : `${MODE[m.modeId].start ? MODE[m.modeId].start.replace('{third}', m.hold?.places[2]?.name.toLowerCase()) + '. ' : ''}First to ${m.scoreLimit} ${MODE[m.modeId].unit} saves Christmas`)
        if (n !== lastCount) { lastCount = n; setText(countN, n); play('countdown'); tw.run('count', 0.5, (p) => { countN.style.transform = `scale(${1 + 0.4 * (1 - easeOut(p))})` }) }
      } else lastCount = 0

      show(tac, aiming)
      if (aiming) {
        const t = m.targeting, guns = t.kind === 'guns'; if (t.keys) { for (const a of t.keys) ctx.input.set(a, true); t.keys = null }
        if (!tac.open) { tac.open = true; map.openTactical(); const [a, b] = TAC[t.kind || 'strike']; setHTML(tacHead, a); setHTML(tacKeys, b) }
        setText(tacHead.querySelector('.warn'), guns && !t.ok ? 'Not there: too close to a spawn or the ship' : 'Too close to you'); setOn(tac, 'danger', t.danger || !t.ok && guns); setOn(tac, 'refused', guns && ctx.time.now - t.refused < 0.35)
        if (guns) map.drawGuns(t, m.guns); else map.drawTactical(t, BOMBS, BOMB_GAP, OTHER_WEAPONS.airstrike.radius * 0.5)
      } else tac.open = false
    },
  }
}
