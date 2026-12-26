import * as THREE from 'three'
import { tacticalView } from './tactical.js'
import { surfaceY as ground } from './ground.js'
import { createShipGuns } from './shipguns.js'

// Killstreaks. Each is earned once per life and kept until used, also through death.
//   uav        Guiding Star: every enemy on the minimap for 15 s
//   airstrike  Santa's Sleigh: pick a place and a direction on the tactical map, then a line of presents
//   broadside  Bauble Barrage: the ship offshore ranges in on living enemies and fires six glass baubles, one
//              at a time. The aim is fixed a second before impact and they burst on roofs, so running or
//              getting indoors saves you, and standing in the open does not.
export const STREAKS = [
  { id: 'uav', name: 'Guiding Star', kills: 3, key: '3', action: 'streak1' },
  { id: 'airstrike', name: "Santa's Sleigh", kills: 5, key: '4', action: 'streak2' },
  { id: 'broadside', name: 'Bauble Barrage', kills: 7, key: '5', action: 'streak3' },
]
export const UAV_TIME = 15, BOMBS = 7, BOMB_GAP = 4.5
const LINE_DELAY = 3.4, LINE_STEP = 0.13 // the sleigh needs time to be seen
const SHELLS = 6, SHELL_FLIGHT = 1.1, SHELL_GAP = 0.85, SHELL_RADIUS = 6.5, SAFE = 8.5
const BOT_UAV_PAUSE = 50, TURN = Math.PI / 12
const MOVES = ['forward', 'back', 'left', 'right', 'sprint']

export function createStreaks(ctx, m) {
  const { events, input, physics } = ctx
  const player = ctx.player.actor
  const bombs = []                       // { x, y, z, at, radius, damage, attacker }
  const p = new THREE.Vector3(), f = new THREE.Vector3()
  const seaward = new THREE.Vector3(0.62, 0, -0.78).normalize()
  const view = {}
  let salvo = null, botUavAt = {}
  m.streaks = STREAKS.map((s) => ({ ...s, ready: false, earned: false }))
  m.targeting = null; m.bombs = bombs; m.salvo = null
  m.blast = null // while one of these goes off: 'airstrike', 'broadside' or 'shipguns'. All send weaponId 'airstrike', so the UI reads the right name here

  const guns = m.guns = createShipGuns(ctx, m)
  const surfaceY = (x, z) => ground(ctx, x, z)
  const drop = (x, z, delay, radius, damage) => bombs.push({ x, y: surfaceY(x, z), z, at: ctx.time.now + delay, radius, damage, attacker: player })

  function reset() {
    bombs.length = 0; salvo = m.salvo = null; m.targeting = null; botUavAt = { blue: -99, red: -99 }
    m.uavUntil.blue = m.uavUntil.red = 0
    for (const s of m.streaks) s.ready = s.earned = false
    guns?.reset()
  }
  function uav(team, actor) {
    m.uavUntil[team] = Math.max(ctx.time.now, m.uavUntil[team]) + UAV_TIME
    events.emit('streak:used', { actor, streak: 'uav' })
    if (team === player.team) m.announce(actor === player ? 'Guiding Star: enemies on the map' : `${actor.name} sent up a Guiding Star`, 'good')
    else m.announce('Enemy star overhead. They see you', 'bad')
  }
  function earn(s) {
    s.earned = true
    if (s.ready) return // still holding the last one
    s.ready = true
    events.emit('streak:ready', { actor: player, streak: s.id })
    m.announce(`${s.name} ready. Press ${s.key}`, 'good')
  }

  /** kind: 'strike' for the sleigh, 'guns' for the warship. Same map, same keys. */
  function openTargeting(kind = 'strike') {
    // start where the player is aiming, with the line across the view
    player.eye(p); player.forward(f)
    const hit = physics.raycast(p, f, 60, 'blocksSight')
    const d = hit ? hit.distance : 30, b = ctx.world.bounds
    m.targeting = {
      x: THREE.MathUtils.clamp(p.x + f.x * d, b.min.x + 2, b.max.x - 2), z: THREE.MathUtils.clamp(p.z + f.z * d, b.min.z + 2, b.max.z - 2),
      angle: Math.atan2(-Math.sin(player.yaw), Math.cos(player.yaw)), danger: false, kind, ok: true, refused: -9,
    }
    if (kind === 'guns') aimGuns(m.targeting, true)
  }
  /** Runs before the player and the gun read the input, and takes the mouse away from both. */
  function aimStrike() {
    const t = m.targeting, b = ctx.world.bounds
    if (!player.alive || (t.kind === 'guns' && (!guns.can(player) || !guns.near(player)))) { m.targeting = null; return }
    const fire = input.pressed('fire'), cancel = input.pressed('ads') || (t.kind === 'guns' ? input.pressed('interact') : input.pressed('streak2'))
    const turn = (input.wheel + (input.pressed('reload') ? 1 : 0) - (input.pressed('swap') ? 1 : 0)) * TURN
    tacticalView(b, innerWidth, innerHeight, view)
    const mx = input.lookX / view.scale, my = input.lookY / view.scale
    const held = MOVES.filter((a) => input.down(a)) // you can keep walking while you aim
    input.clear(); input.wheel = 0
    // at the console you stand still, so there the same keys move the target. The player must not see them: the display hands them back at the end of the picture
    const keys = t.kind === 'guns' && !cancel && !(fire && t.ok); if (keys) steer(t, held); else for (const a of held) input.set(a, true)
    if (cancel) { m.targeting = null; return }
    t.x = THREE.MathUtils.clamp(t.x + (view.flip ? -my : mx), b.min.x, b.max.x)
    t.z = THREE.MathUtils.clamp(t.z + (view.flip ? mx : my), b.min.z, b.max.z)
    t.angle += turn
    if (t.kind === 'guns') { aimGuns(t); if (fire && t.ok) { m.targeting = null; guns.order(player, t.x, t.z) } else if (fire) t.refused = ctx.time.now; return }
    const dx = Math.cos(t.angle), dz = Math.sin(t.angle), half = ((BOMBS - 1) * BOMB_GAP) / 2
    const along = THREE.MathUtils.clamp((player.position.x - t.x) * dx + (player.position.z - t.z) * dz, -half, half)
    t.danger = Math.hypot(player.position.x - t.x - dx * along, player.position.z - t.z - dz * along) < SAFE
    if (fire) callStrike(t.x, t.z, dx, dz)
  }
  /** The target by key: slow at first for exact aiming, then quicker; with Shift twice as fast. */
  function steer(t, held) {
    t.keys = held; const on = (a) => (held.includes(a) ? 1 : 0), x = on('right') - on('left'), y = on('back') - on('forward'), dt = ctx.time.dt; if (!x && !y) { t.push = 0; return }
    t.push = Math.min(1, (t.push || 0) + dt * 1.6); const d = (7 + 27 * t.push) * (on('sprint') ? 2 : 1) * dt / Math.hypot(x, y), b = ctx.world.bounds
    t.x = THREE.MathUtils.clamp(t.x + (view.flip ? -y : x) * d, b.min.x, b.max.x); t.z = THREE.MathUtils.clamp(t.z + (view.flip ? x : y) * d, b.min.z, b.max.z)
  }
  /** first: start somewhere useful, at the nearest place that is not ours and may be fired at. */
  function aimGuns(t, first) {
    if (first) { t.x = 0; t.z = 0; let bd = 1e9; for (const q of m.hold.places) if (q.owner !== player.team && guns.allowed(q.center.x, q.center.z)) { const d = surfaceY(q.center.x, q.center.z) > q.box.max.y ? 99 : 0; if (d < bd) { bd = d; t.x = q.center.x; t.z = q.center.z } } }
    t.ok = guns.allowed(t.x, t.z); t.danger = Math.hypot(player.position.x - t.x, player.position.z - t.z) < guns.far - 3
  }
  function callStrike(x, z, dx, dz) {
    m.targeting = null
    m.streaks[1].ready = false
    for (let i = 0; i < BOMBS; i++) {
      const k = (i - (BOMBS - 1) / 2) * BOMB_GAP, side = (Math.random() - 0.5) * 1.6
      drop(x + dx * k - dz * side, z + dz * k + dx * side, LINE_DELAY + i * LINE_STEP, undefined, undefined)
    }
    events.emit('streak:used', { actor: player, streak: 'airstrike' })
    events.emit('airstrike:incoming', { position: new THREE.Vector3(x, surfaceY(x, z), z), direction: new THREE.Vector3(dx, 0, dz), delay: LINE_DELAY, kind: 'line', count: BOMBS, gap: BOMB_GAP, interval: LINE_STEP, attacker: player })
    m.announce("Santa's sleigh inbound", 'good')
  }

  /** Standing at the console on the bridge. */
  function atConsole() {
    if (guns.can(player)) { ctx.ui.prompt?.('X', "Fire the ship's guns"); if (input.pressed('interact') && !ctx.player.handsBusy) openTargeting('guns') }
    else if (guns.owner !== player.team) ctx.ui.prompt?.('', 'Take the warship to fire its guns')
    else ctx.ui.prompt?.('', `The guns are being loaded, ${Math.ceil(guns.wait)} s`)
  }
  function broadside() {
    m.streaks[2].ready = false
    salvo = m.salvo = { left: SHELLS, total: SHELLS, next: ctx.time.now + 1.2, done: new Set(), giveUp: ctx.time.now + 16 }
    events.emit('streak:used', { actor: player, streak: 'broadside' })
    m.announce('Bauble Barrage on its way', 'good')
  }
  function fireShell() {
    const now = ctx.time.now
    if (now > salvo.giveUp || salvo.left <= 0) { salvo = m.salvo = null; return }
    let best = null, bs = -Infinity
    for (const a of ctx.actors.list) {
      if (a.team === player.team || !a.alive || a.protectedUntil > now + SHELL_FLIGHT * 0.5) continue
      if (player.alive && Math.hypot(a.position.x - player.position.x, a.position.z - player.position.z) < SAFE) continue
      const open = surfaceY(a.position.x, a.position.z) < a.position.y + 1 ? 1 : 0
      const s = open * 100 - (salvo.done.has(a) ? 60 : 0) - Math.hypot(a.velocity.x, a.velocity.z) * 3 + Math.random() * 5
      if (s > bs) { bs = s; best = a }
    }
    if (!best) { salvo.next = now + 0.3; return } // nobody to shoot at: wait
    salvo.done.add(best); salvo.left--; salvo.next = now + SHELL_GAP
    const x = best.position.x + best.velocity.x * 0.6 + (Math.random() - 0.5) * 1.5, z = best.position.z + best.velocity.z * 0.6 + (Math.random() - 0.5) * 1.5
    drop(x, z, SHELL_FLIGHT, SHELL_RADIUS, 170)
    const b = bombs[bombs.length - 1]; b.shell = true
    events.emit('airstrike:incoming', { position: new THREE.Vector3(x, b.y, z), direction: seaward.clone(), delay: SHELL_FLIGHT, kind: 'shell', attacker: player })
  }

  events.on('spawn', ({ actor }) => { if (actor === player) for (const s of m.streaks) s.earned = false })
  events.on('kill', ({ victim }) => { if (victim === player) m.targeting = null })

  return {
    reset,
    stop() { bombs.length = 0; guns?.stop(); salvo = m.salvo = null; m.targeting = null },
    onKill({ attacker }) {
      if (!attacker || !attacker.alive) return // a grenade after death does not start a streak
      if (attacker === player) { for (const s of m.streaks) if (!s.earned && player.streak >= s.kills) earn(s) }
      else if (attacker.streak === 3 && ctx.time.now - botUavAt[attacker.team] > BOT_UAV_PAUSE && ctx.time.now > m.uavUntil[attacker.team]) {
        botUavAt[attacker.team] = ctx.time.now
        uav(attacker.team, attacker)
      }
    },
    /** Called by the match before anything else reads the input. */
    update() {
      if (m.targeting) aimStrike()
      else if (player.alive && input.active) {
        for (const s of m.streaks) { // two keys can land in one slow frame, so look at all three
          if (!s.ready || !input.pressed(s.action)) continue
          if (s.id === 'uav') { s.ready = false; uav(player.team, player) }
          else if (s.id === 'airstrike') { if (m.drops?.flying) m.announce(`A present is in the air, the sleigh waits ${Math.ceil(m.drops.wait)} s`, 'info'); else openTargeting() } // never two things in the sky at once
          else broadside()
        }
        if (!m.targeting && m.hold && guns?.near(player)) atConsole()
      }
      if (salvo && ctx.time.now >= salvo.next) fireShell()
      if (m.hold && guns) { guns.update(); if (m.state !== 'playing') return }
      for (let i = 0; i < bombs.length; i++) {
        const b = bombs[i]
        if (ctx.time.now < b.at) continue
        bombs.splice(i--, 1)
        m.blast = b.shell ? 'broadside' : 'airstrike'
        ctx.combat.explode({ position: new THREE.Vector3(b.x, b.y, b.z), attacker: b.attacker, weaponId: 'airstrike', radius: b.radius, maxDamage: b.damage })
        m.blast = null
        if (m.state !== 'playing') return // that blast won the match
      }
    },
  }
}
