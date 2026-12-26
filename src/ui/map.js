import { clamp } from './dom.js'
import { tacticalView, toMapX, toMapY } from '../match/tactical.js'

// The port from above, painted once from the colliders. The minimap turns a ready picture; the
// tactical map (airstrike) is painted again at screen size, so its lines stay sharp.
const RANGE = 27          // metres from the player to the edge of the minimap
const FIRED = 2.2         // seconds an enemy stays on the map after firing
const BLUE = '#86cdfc', RED = '#ff5a55', WHITE = '#fffaf0', GOLD = '#f0c05a'
const NIGHT = '#0f1c38', EDGE = 'rgba(5,11,26,.92)'

function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list) => {
    const out = []
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = [out[out.length - 2], out[out.length - 1]]
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-6) break
        out.pop()
      }
      out.push(p)
    }
    out.pop()
    return out
  }
  return half(pts).concat(half(pts.slice().reverse()))
}

export function createMap(ctx) {
  const { world, events } = ctx
  const player = ctx.player.actor, b = world.bounds
  const base = world.spawns?.blue?.[0]?.position.y ?? 0
  let shapes = null
  const seen = new Map() // enemy -> { x, z, t } where they last fired
  events.on('shot', ({ shooter }) => {
    if (shooter.team === player.team || shooter.silenced) return // a silenced shot leaves no mark
    const howl = ctx.weather?.storm || 0; if (howl > 0.01 && shooter.position.distanceTo(player.position) > 55 * (1 - 0.72 * howl)) return // in the blizzard a shot is marked no farther away than one can see: 15 m at full strength
    let s = seen.get(shooter); if (!s) seen.set(shooter, (s = {}))
    s.x = shooter.position.x; s.z = shooter.position.z; s.t = ctx.time.now
  })
  events.on('match:state', ({ state }) => { if (state !== 'ended') seen.clear() })

  function build() {
    shapes = []
    const decks = world.colliders.filter((c) => c.data?.floor) // floors above the ground: the ship's deck, the wagons
    for (const c of world.colliders) {
      const tilt = 1 - 2 * (c.quat.x ** 2 + c.quat.z ** 2), way = c.half.y < 0.3 && tilt < 0.995 && tilt > 0.75 && c.surface !== 'dirt' && c.surface !== 'glass' // stairs and gangways
      if (c.minimap === false && !way) continue
      const pts = [], e = c.center.clone()
      for (let i = 0; i < 8; i++) {
        e.set(i & 1 ? c.half.x : -c.half.x, i & 2 ? c.half.y : -c.half.y, i & 4 ? c.half.z : -c.half.z).applyQuaternion(c.quat).add(c.center)
        pts.push([+e.x.toFixed(3), +e.z.toFixed(3)])
      }
      const under = decks.find((d) => d !== c && Math.abs(c.center.x - d.center.x) < d.half.x && Math.abs(c.center.z - d.center.z) < d.half.z && c.aabb.min.y > d.aabb.max.y - 0.15 && c.aabb.min.y < d.aabb.max.y + 2.3), floor = under ? under.aabb.max.y : base
      const top = c.aabb.max.y - floor, bottom = c.aabb.min.y - floor
      const kind = c.surface === 'water' ? 'water' : c.data?.floor ? 'deck' : way ? (c.aabb.max.y - base > 3.6 ? 'over' : 'way') : bottom > 2.3 ? 'over' : top < 0.3 ? 'ground' : c.surface === 'dirt' ? 'snow' : top < 1.25 ? 'low' : 'wall'
      shapes.push({ pts: hull(pts), top, kind, order: { water: 0, ground: 1, snow: 2, deck: 2, way: 3, low: 4, wall: 4, over: 5 }[kind] })
    }
    shapes.sort((p, q) => p.order - q.order || p.top - q.top)
  }
  /** g already maps metres to pixels. px = metres per pixel. */
  function paint(g, px) {
    if (!shapes) build()
    g.lineJoin = 'round'
    for (const s of shapes) {
      g.beginPath()
      s.pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)))
      g.closePath()
      if (s.kind === 'over') { g.strokeStyle = 'rgba(196,216,246,.24)'; g.lineWidth = px * 1.2; g.stroke(); continue }
      if (s.kind === 'water') g.fillStyle = '#0b2a52'
      else if (s.kind === 'ground') g.fillStyle = '#2b3b5c'
      else if (s.kind === 'snow') g.fillStyle = '#43577d' // banks and the ridge in the woods: you walk over them
      else if (s.kind === 'deck') g.fillStyle = '#374e6e'
      else if (s.kind === 'way') g.fillStyle = '#56709a'
      else {
        const k = clamp(s.top / 6.5), l = s.kind === 'low' ? 92 : 118 + k * 78 // snow on the roofs: the higher, the whiter
        g.fillStyle = `rgb(${l * 0.88 | 0},${l * 0.99 | 0},${Math.min(255, l * 1.14) | 0})`
      }
      g.fill()
      if (s.kind === 'low' || s.kind === 'wall') { g.strokeStyle = 'rgba(5,11,26,.75)'; g.lineWidth = px * 1.2; g.stroke() }
    }
  }

  // --- minimap ---------------------------------------------------------------
  const mini = document.createElement('canvas'), mg = mini.getContext('2d')
  const PPM = Math.min(10, 2048 / Math.max(b.max.x - b.min.x + 8, b.max.z - b.min.z + 8)), ox = b.min.x - 4, oz = b.min.z - 4
  let sheet = null, size = 0, dpr = 1
  function sheetOnce() {
    sheet = document.createElement('canvas')
    sheet.width = Math.ceil((b.max.x - b.min.x + 8) * PPM); sheet.height = Math.ceil((b.max.z - b.min.z + 8) * PPM)
    const g = sheet.getContext('2d')
    g.setTransform(PPM, 0, 0, PPM, -ox * PPM, -oz * PPM)
    paint(g, 1.4 / PPM)
  }
  function resize(cssSize) {
    dpr = Math.min(2, devicePixelRatio || 1); size = Math.round(cssSize * dpr)
    if (mini.width !== size) mini.width = mini.height = size
  }
  function arrow(g, x, y, a, r, color, edge = EDGE) {
    const c = Math.cos(a), s = Math.sin(a), q = (px, py) => [x + px * c - py * s, y + px * s + py * c]
    g.beginPath(); g.moveTo(...q(0, -r)); g.lineTo(...q(r * 0.78, r * 0.85)); g.lineTo(...q(0, r * 0.42)); g.lineTo(...q(-r * 0.78, r * 0.85)); g.closePath()
    g.fillStyle = color; g.strokeStyle = edge; g.lineWidth = r * 0.28; g.stroke(); g.fill()
  }
  function dot(g, x, y, r, color, alpha = 1) {
    g.globalAlpha = alpha; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = color; g.strokeStyle = EDGE; g.lineWidth = r * 0.45; g.stroke(); g.fill(); g.globalAlpha = 1
  }
  /** Where to draw an enemy, or null while hidden. */
  const spot = { x: 0, z: 0, alpha: 1 }
  function visibleEnemy(a) {
    if (!a.alive || a.team === player.team) return null
    if (ctx.match.uavUntil[player.team] > ctx.time.now) { spot.x = a.position.x; spot.z = a.position.z; spot.alpha = 1; return spot }
    const s = seen.get(a), age = s ? ctx.time.now - s.t : 99
    if (age > FIRED) return null
    spot.x = s.x; spot.z = s.z; spot.alpha = clamp((FIRED - age) / 0.9)
    return spot
  }
  /** The places of the mode Hold: their ground tinted, and the letter on a ball in the colour of whoever has them. Out of the picture it sits on the rim. */
  const GLASS = { blue: ['#2f7fc4', 'rgba(80,170,240,.3)'], red: ['#c22f38', 'rgba(240,70,70,.32)'], none: ['#56698c', 'rgba(200,220,255,.2)'] }
  function drawPlaces(g, X, Y, r, S, pad) {
    const h = ctx.match.hold; if (!h) return
    for (const p of h.places) {
      const b = p.box, c = GLASS[p.owner || 'none']; g.beginPath(); for (const [x, z] of [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]]) g.lineTo(X(x, z), Y(x, z)); g.closePath()
      g.fillStyle = c[1]; g.fill(); g.strokeStyle = p.contested ? GOLD : c[0]; g.lineWidth = r * 0.16; g.stroke()
    }
    for (const p of h.places) {
      let x = X(p.center.x, p.center.z), y = Y(p.center.x, p.center.z); const out = S && (x < pad || y < pad || x > S - pad || y > S - pad), q = out ? r * 0.82 : r
      if (S) { x = clamp(x, pad, S - pad); y = clamp(y, pad, S - pad) }
      g.beginPath(); g.arc(x, y, q, 0, 6.2832); g.fillStyle = GLASS[p.owner || 'none'][0]; g.fill(); g.strokeStyle = EDGE; g.lineWidth = q * 0.34; g.stroke()
      if (p.contested || p.taking) { g.beginPath(); g.arc(x, y, q * 1.04, -Math.PI / 2, -Math.PI / 2 + (p.contested ? 6.2832 : 6.2832 * Math.abs(p.level) || 0.01)); g.strokeStyle = p.contested ? GOLD : p.level > 0 ? BLUE : RED; g.lineWidth = q * 0.26; g.stroke() }
      g.font = `800 ${Math.round(q * 1.42)}px "Avenir Next Condensed","Arial Narrow",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = WHITE; g.fillText(p.letter, x, y + q * 0.08)
    }
  }
  /** A supply drop: the same for both teams. A ring closes in on the place while it falls; out of the picture it sits on the rim. */
  function drawDrop(g, X, Y, r, S, pad) {
    const d = ctx.match.drops?.live; if (!d) return
    let x = X(d.ground.x, d.ground.z), y = Y(d.ground.x, d.ground.z); const now = ctx.time.now, out = S && (x < pad || y < pad || x > S - pad || y > S - pad); if (S) { x = clamp(x, pad, S - pad); y = clamp(y, pad, S - pad) }
    const left = d.landAt - now; g.beginPath(); g.arc(x, y, left > 0 ? r * (1.5 + 2.2 * clamp(left / 17)) : r * (1.5 + (now * 0.8 % 1) * 1.1), 0, 6.2832); g.globalAlpha = left > 0 ? 0.9 : 1 - (now * 0.8 % 1); g.strokeStyle = GOLD; g.lineWidth = r * 0.2; g.stroke(); g.globalAlpha = 1
    gift(g, x, y, out ? r * 0.78 : r, GOLD)
  }
  /** The Long Night: red wedges on the rim where they come from, and whoever of us is down. */
  const COMING = { west: [-1, 0], east: [1, 0], woods: [0, -0.8], village: [0, -1], ship: [0, 1] }
  function drawNight(g, X, Y, S, pad) {
    const n = ctx.match.night; if (!n) return; const c = Math.cos(player.yaw), s = Math.sin(player.yaw), beat = 0.6 + 0.4 * Math.sin(ctx.time.now * 7)
    for (const k of n.state === 'calm' || n.since < 9 ? n.sides : n.round && ctx.time.now - n.round.at < 9 ? [n.round.side] : []) {
      const [wx, wz] = COMING[k], x = wx * c - wz * s, y = wx * s + wz * c, t = (S / 2 - S * 0.02) / Math.max(Math.abs(x), Math.abs(y)); g.save(); g.translate(S / 2 + x * t, S / 2 + y * t); g.rotate(Math.atan2(y, x)); g.globalAlpha = beat
      g.beginPath(); g.moveTo(-S * 0.105, 0); g.lineTo(0, -S * 0.1); g.lineTo(0, S * 0.1); g.closePath(); g.fillStyle = RED; g.fill(); g.lineWidth = dpr * 1.2; g.strokeStyle = 'rgba(5,11,26,.9)'; g.stroke(); g.restore()
    }
    for (const [a] of n.downs) { if (a === player) continue; const x = clamp(X(a.position.x, a.position.z), pad, S - pad), y = clamp(Y(a.position.x, a.position.z), pad, S - pad), q = S * 0.042; g.fillStyle = RED; g.strokeStyle = WHITE; g.lineWidth = dpr * 1.6; g.beginPath(); g.arc(x, y, q * (0.85 + 0.25 * beat), 0, 6.2832); g.fill(); g.stroke(); g.fillStyle = WHITE; g.fillRect(x - q * 0.5, y - q * 0.15, q, q * 0.3); g.fillRect(x - q * 0.15, y - q * 0.5, q * 0.3, q) }
  }
  function drawMini() {
    if (!sheet) sheetOnce()
    const g = mg, S = size, yaw = player.yaw, k = S / 2 / RANGE, cx = S / 2, cy = S * 0.6
    const cos = Math.cos(yaw), sin = Math.sin(yaw), px = player.position.x, pz = player.position.z
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.fillStyle = NIGHT; g.fillRect(0, 0, S, S)
    // rotate(+yaw) puts the way you look at the top
    const s = k / PPM
    g.setTransform(cos * s, sin * s, -sin * s, cos * s, cx, cy)
    g.drawImage(sheet, -(px - ox) * PPM, -(pz - oz) * PPM)
    g.setTransform(1, 0, 0, 1, 0, 0)
    // the cone you see
    g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, S * 0.95, -Math.PI / 2 - 0.72, -Math.PI / 2 + 0.72); g.closePath(); g.fillStyle = 'rgba(247,242,230,.1)'; g.fill()
    const X = (x, z) => cx + ((x - px) * cos - (z - pz) * sin) * k, Y = (x, z) => cy + ((x - px) * sin + (z - pz) * cos) * k
    drawPlaces(g, X, Y, S * 0.058, S, S * 0.066)
    for (const s of ctx.match.guns?.shells || []) { g.beginPath(); g.arc(X(s.x, s.z), Y(s.x, s.z), s.radius * k * 0.7, 0, 6.2832); g.fillStyle = 'rgba(240,192,90,.32)'; g.fill(); g.strokeStyle = GOLD; g.lineWidth = dpr; g.stroke() }
    for (const m of ctx.match.bombs || []) { g.beginPath(); g.arc(X(m.x, m.z), Y(m.x, m.z), (m.radius || 8) * k * 0.6, 0, 6.2832); g.fillStyle = 'rgba(240,192,90,.32)'; g.fill(); g.strokeStyle = GOLD; g.lineWidth = dpr; g.stroke() }
    const r = S * 0.032, pad = r * 1.6; drawDrop(g, X, Y, S * 0.036, S, S * 0.066)
    for (const a of ctx.actors.list) {
      if (a === player) continue
      if (a.team === player.team) { if (a.alive && !a.down) arrow(g, X(a.position.x, a.position.z), Y(a.position.x, a.position.z), yaw - a.yaw, r, BLUE); continue }
      const e = visibleEnemy(a)
      if (!e) continue
      let x = X(e.x, e.z), y = Y(e.x, e.z)
      const uav = e.alpha === 1 && ctx.match.uavUntil[player.team] > ctx.time.now, out = x < pad || y < pad || x > S - pad || y > S - pad
      if (out && !uav) continue
      x = clamp(x, pad, S - pad); y = clamp(y, pad, S - pad)
      dot(g, x, y, out ? r * 0.62 : r * 0.82, RED, e.alpha * (out ? 0.8 : 1))
    }
    drawNight(g, X, Y, S, pad)
    arrow(g, cx, cy, 0, r * 1.25, WHITE)
    // north on the rim
    const nx = sin, ny = -cos, half = S / 2 - S * 0.055, t = half / Math.max(Math.abs(nx), Math.abs(ny))
    g.font = `700 ${Math.round(S * 0.068)}px "Avenir Next Condensed","Arial Narrow",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillStyle = 'rgba(5,11,26,.8)'; g.beginPath(); g.arc(S / 2 + nx * t, S / 2 + ny * t, S * 0.046, 0, 6.2832); g.fill()
    g.fillStyle = GOLD; g.fillText('N', S / 2 + nx * t, S / 2 + ny * t + S * 0.004)
  }

  // --- tactical map ------------------------------------------------------------
  const plan = document.createElement('canvas'), over = document.createElement('canvas'), og = over.getContext('2d'), v = {}
  plan.className = 'plan'; over.className = 'over'
  let planKey = ''
  function openTactical() {
    tacticalView(b, innerWidth, innerHeight, v)
    const d = Math.min(2, devicePixelRatio || 1), key = `${innerWidth}x${innerHeight}@${d}`
    if (key !== planKey) {
      planKey = key
      for (const c of [plan, over]) { c.width = Math.round(v.w * d); c.height = Math.round(v.h * d); c.style.width = v.w + 'px'; c.style.height = v.h + 'px' }
      const g = plan.getContext('2d'), s = v.scale * d, W = plan.width / 2, H = plan.height / 2
      g.fillStyle = NIGHT; g.fillRect(0, 0, plan.width, plan.height)
      if (v.flip) g.setTransform(0, -s, s, 0, W - v.cz * s, H + v.cx * s); else g.setTransform(s, 0, 0, s, W - v.cx * s, H - v.cz * s)
      paint(g, 1.4 / s)
    }
    return v
  }
  /** A small present: where one of them lands. */
  function gift(g, x, y, r, color) {
    g.fillStyle = EDGE; g.fillRect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2); g.fillStyle = color; g.fillRect(x - r, y - r, 2 * r, 2 * r)
    g.fillStyle = '#a3242b'; g.fillRect(x - r * 0.24, y - r, r * 0.48, 2 * r); g.fillRect(x - r, y - r * 0.24, 2 * r, r * 0.48); g.fillStyle = color
  }
  function drawTactical(t, bombs, gap, radius) {
    const d = over.width / v.w, g = og, r = 8.5 * d * Math.max(0.86, innerHeight / 900)
    const X = (x, z) => over.width / 2 + toMapX(v, x, z) * d, Y = (x, z) => over.height / 2 + toMapY(v, x, z) * d
    const turn = v.flip ? -Math.PI / 2 : 0 // the picture's own rotation
    g.clearRect(0, 0, over.width, over.height)
    const dx = Math.cos(t.angle), dz = Math.sin(t.angle), color = t.danger ? RED : GOLD, half = ((bombs - 1) * gap) / 2
    g.strokeStyle = color; g.fillStyle = color
    for (let i = 0; i < bombs; i++) {
      const k = (i - (bombs - 1) / 2) * gap, x = X(t.x + dx * k, t.z + dz * k), y = Y(t.x + dx * k, t.z + dz * k)
      g.globalAlpha = 0.2; g.beginPath(); g.arc(x, y, radius * v.scale * d, 0, 6.2832); g.fill()
      g.globalAlpha = 1; gift(g, x, y, 5.2 * d, color)
    }
    const ax = X(t.x - dx * (half + 9), t.z - dz * (half + 9)), ay = Y(t.x - dx * (half + 9), t.z - dz * (half + 9)), bx = X(t.x + dx * (half + 9), t.z + dz * (half + 9)), by = Y(t.x + dx * (half + 9), t.z + dz * (half + 9))
    g.lineWidth = 2 * d; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke()
    arrow(g, bx, by, Math.atan2(by - ay, bx - ax) + Math.PI / 2, r, color)
    drawPlaces(g, X, Y, r * 1.2); drawDrop(g, X, Y, r)
    const cx = X(t.x, t.z), cy = Y(t.x, t.z)
    g.lineWidth = 2 * d; g.beginPath(); g.arc(cx, cy, r * 1.7, 0, 6.2832); g.moveTo(cx - r * 2.6, cy); g.lineTo(cx - r, cy); g.moveTo(cx + r, cy); g.lineTo(cx + r * 2.6, cy); g.moveTo(cx, cy - r * 2.6); g.lineTo(cx, cy - r); g.moveTo(cx, cy + r); g.lineTo(cx, cy + r * 2.6); g.strokeStyle = WHITE; g.stroke()
    for (const a of ctx.actors.list) {
      if (a !== player && a.team === player.team) { if (a.alive) arrow(g, X(a.position.x, a.position.z), Y(a.position.x, a.position.z), turn - a.yaw, r * 0.85, BLUE); continue }
      const e = visibleEnemy(a)
      if (e) dot(g, X(e.x, e.z), Y(e.x, e.z), r * 0.7, RED, e.alpha)
    }
    arrow(g, X(player.position.x, player.position.z), Y(player.position.x, player.position.z), turn - player.yaw, r * 1.15, WHITE)
  }
  /** The map for the ship's guns: where the shells may not go, the three places, and three rings where they come down. */
  const at = {}
  function drawGuns(t, guns) {
    const d = over.width / v.w, g = og, r = 8.5 * d * Math.max(0.86, innerHeight / 900), k = v.scale * d
    const X = (x, z) => over.width / 2 + toMapX(v, x, z) * d, Y = (x, z) => over.height / 2 + toMapY(v, x, z) * d, turn = v.flip ? -Math.PI / 2 : 0
    g.clearRect(0, 0, over.width, over.height)
    // one path for all of it, so that circles that overlap do not get darker
    g.save(); g.beginPath(); for (const s of guns.spawns) { g.moveTo(X(s.x, s.z) + guns.far * k, Y(s.x, s.z)); g.arc(X(s.x, s.z), Y(s.x, s.z), guns.far * k, 0, 6.2832) }
    { const x0 = X(b.min.x - 9, guns.quay), y0 = Y(b.min.x - 9, guns.quay), x1 = X(b.max.x + 9, b.max.z + 9), y1 = Y(b.max.x + 9, b.max.z + 9); g.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)) }
    g.clip(); g.fillStyle = 'rgba(150,24,34,.34)'; g.fillRect(0, 0, over.width, over.height); g.strokeStyle = 'rgba(255,96,90,.34)'; g.lineWidth = 1.6 * d; g.beginPath(); for (let i = -over.height; i < over.width; i += 11 * d) { g.moveTo(i, over.height); g.lineTo(i + over.height, 0) } g.stroke(); g.restore()
    drawPlaces(g, X, Y, r * 1.35); drawDrop(g, X, Y, r)
    const color = t.ok ? GOLD : RED; g.strokeStyle = g.fillStyle = color
    for (let i = 0; i < 3; i++) { guns.offset(i, at); const x = X(t.x + at.x, t.z + at.z), y = Y(t.x + at.x, t.z + at.z); g.globalAlpha = 0.2; g.beginPath(); g.arc(x, y, guns.radius * k, 0, 6.2832); g.fill(); g.globalAlpha = 1; g.lineWidth = 1.6 * d; g.stroke(); g.beginPath(); g.arc(x, y, 3.2 * d, 0, 6.2832); g.fill() }
    const cx = X(t.x, t.z), cy = Y(t.x, t.z)
    g.lineWidth = 2 * d; g.beginPath(); g.moveTo(cx - r * 2.6, cy); g.lineTo(cx - r * 0.6, cy); g.moveTo(cx + r * 0.6, cy); g.lineTo(cx + r * 2.6, cy); g.moveTo(cx, cy - r * 2.6); g.lineTo(cx, cy - r * 0.6); g.moveTo(cx, cy + r * 0.6); g.lineTo(cx, cy + r * 2.6); g.strokeStyle = WHITE; g.stroke()
    for (const a of ctx.actors.list) {
      if (a !== player && a.team === player.team) { if (a.alive) arrow(g, X(a.position.x, a.position.z), Y(a.position.x, a.position.z), turn - a.yaw, r * 0.85, BLUE); continue }
      const e = visibleEnemy(a); if (e) dot(g, X(e.x, e.z), Y(e.x, e.z), r * 0.7, RED, e.alpha)
    }
    arrow(g, X(player.position.x, player.position.z), Y(player.position.x, player.position.z), turn - player.yaw, r * 1.15, WHITE)
  }
  return { mini, plan, over, resize, drawMini, openTactical, drawTactical, drawGuns }
}
