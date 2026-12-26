import { createDsp } from './dsp.js'
import { createKit } from './kit.js'
import { GUNS, shot, tail, far } from './guns.js'
import { quietShot, quietTail } from './silencer.js'
import { lmgPart } from './lmg.js'
import { addLaunchers } from './launchers.js'
import { addNutcracker } from './nutcracker.js'
import { addWeather } from './weather.js'
import { addVillage } from './village.js'
import { addCrawl } from './crawl.js'
import * as F from './foley.js'
import * as B from './blasts.js'
import * as U from './interface.js'
import * as A from './ambience.js'
import * as W from './snow.js'
import * as Z from './sleigh.js'
import * as C from './carols.js'
import * as K from './climbing.js'
import * as S from './shipguns.js'
import * as H from './hold.js'
import { NIGHT_SOUNDS } from './night.js'
import * as P from './glass.js'

// Every sound in the game: name -> [recipe, loudness in dB, variants, options]. Loudness is the loudest 100 ms, weighted for the ear, at full
// closeness; the player's own rifle sets the scale. `rate` halves the memory of dull sounds. `late` = not needed in the first seconds.
// `lane`: long pieces of music are made by workers of their own (1, 2), so that nothing has to wait for them.
const L = {}
const add = (name, level, n, make, o = {}) => { L[name] = { name, level, n, make, rate: 48000, ...o } }
add('ui.hover', -35, 4, U.hover); add('ui.click', -27, 3, U.click); add('hitmarker', -21.5, 3, U.hitmarker); add('headshot', -21, 2, U.headshot); add('kill', -20, 1, U.kill); add('countdown', -21, 1, (d, k) => U.countdown(d, k, false)); add('countdown.last', -18.5, 1, (d, k) => U.countdown(d, k, true))
const NEAR = { ar: -11, smg: -13, shotgun: -8, sniper: -7, pistol: -12, dmr: -9, lmg: -10, revolver: -8.5 }, AUTO = { ar: 1, smg: 1, lmg: 1 }
for (const [id, g] of Object.entries(GUNS)) { add(`gun.${id}`, NEAR[id], AUTO[id] ? 5 : 3, (d, k) => shot(d, k, g)); add(`gun.${id}.tail`, NEAR[id] - 9, AUTO[id] ? 2 : 1, (d, k) => tail(d, k, g), { rate: 32000 }); add(`gun.${id}.far`, NEAR[id] - 8, 2, (d, k) => far(d, k, g), { rate: 24000 }) }
for (const id of ['ar', 'smg', 'sniper', 'pistol', 'dmr']) { add(`gun.${id}.quiet`, NEAR[id] - 7, 3, (d, k) => quietShot(d, k, GUNS[id])); add(`gun.${id}.quiet.tail`, NEAR[id] - 20, 1, (d, k) => quietTail(d, k, GUNS[id]), { rate: 24000 }) } // with a silencer
add('explosion', -4, 3, (d, k) => B.explosion(d, k, false)); add('explosion.tail', -14, 1, (d, k) => B.blastTail(d, k, false), { rate: 32000 }); add('explosion.far', -14, 2, (d, k) => B.blastFar(d, k, false), { rate: 24000 })
add('step.snow', -19, 7, W.snowStep); add('step.snow.run', -19, 7, W.snowRun); add('land.snow', -18.5, 3, W.snowLand); add('slide.snow', -20, 2, W.snowSlide); add('bodyfall.snow', -22, 3, W.snowFall); add('hit.snow', -21, 4, W.snowHit); add('bounce.snow', -20, 3, W.snowDrop)
for (const s of F.SURFACES) { add(`step.${s}`, -22, 5, (d, k) => F.step(d, k, s)); add(`land.${s}`, -20, 2, (d, k) => F.land(d, k, s)) }
add('gear', -30, 4, F.gear); add('cloth', -34, 3, (d, k) => F.cloth(d, k)); add('slide', -21, 2, (d, k) => F.slide(d, k, false)); add('slide.metal', -20, 1, (d, k) => F.slide(d, k, true))
for (const id of ['ar', 'smg', 'pistol', 'sniper', 'shotgun', 'dmr']) {
  for (const p of id === 'shotgun' ? ['shell', 'open', 'close', 'dry', 'equip'] : id === 'sniper' ? ['magout', 'magin', 'bolt', 'open', 'close', 'dry', 'equip'] : ['magout', 'magin', 'bolt', 'dry', 'equip']) add(`${p}.${id}`, { dry: -27, equip: -26, shell: -23, open: -21, close: -20, bolt: -21, magin: -21, magout: -24 }[p], p === 'shell' || p === 'open' || p === 'close' ? 3 : 2, (d, k) => F.part(d, k, id, p))
}
for (const [p, level, n] of [['open', -21, 2], ['close', -18, 2], ['beltout', -25, 2], ['belt', -22, 2], ['magout', -23, 2], ['magin', -19, 2], ['bolt', -20, 2], ['dry', -26, 2], ['equip', -24, 2]]) add(`${p}.lmg`, level, n, (d, k) => lmgPart(d, k, p))
addLaunchers(add) // the revolver's handling, the snowball and the firework launcher
addNutcracker(add) // the wooden giant and its gun
addWeather(add)   // the blizzard, and the present on its parachute
addVillage(add)   // the bell in the church tower
addCrawl(add)     // lying down, and dragging oneself along
add('case.small', -34, 3, (d, k) => F.casing(d, k, 'small')); add('case.rifle', -33, 4, (d, k) => F.casing(d, k, 'rifle')); add('case.big', -31, 2, (d, k) => F.casing(d, k, 'big')); add('case.shell', -31, 3, (d, k) => F.casing(d, k, 'shell'))
for (const s of ['concrete', 'metal', 'wood', 'dirt', 'sandbag', 'water', 'glass']) add(`hit.${s}`, s === 'metal' ? -18 : -20, s === 'concrete' || s === 'metal' ? 5 : 3, (d, k) => F.impact(d, k, s))
add('ricochet', -22, 5, F.ricochet); add('whizz', -20, 4, F.whizz); add('crack', -17, 4, F.crack); add('flesh', -21, 4, F.flesh); add('bodyfall', -23, 3, F.bodyfall)
add('knife', -22, 2, (d, k) => F.knife(d, k, false)); add('knife.hit', -18, 2, (d, k) => F.knife(d, k, true)); add('pin', -24, 1, F.pin); add('toss', -28, 2, F.toss); add('bounce', -21, 4, (d, k) => F.bounce(d, k, false)); add('bounce.metal', -20, 2, (d, k) => F.bounce(d, k, true))
for (let w = 0; w < 5; w++) { add(`hurt.${w}`, -20, 3, (d, k) => F.grunt(d, k, 'hurt', w)); add(`death.${w}`, -20, 1, (d, k) => F.grunt(d, k, 'death', w)) }
add('pane', -14.5, 4, (d, k) => P.paneBreak(d, k)); add('pane.big', -12.5, 2, (d, k) => P.paneBreak(d, k, 1.8)); add('pane.land', -21, 3, P.paneLand)
add('climb.rung', -26, 5, K.rung); add('climb.boot', -24, 5, K.boot); add('climb.grab', -22, 3, (d, k) => K.grab(d, k, false)); add('climb.grab.metal', -21, 3, (d, k) => K.grab(d, k, true)); add('climb.haul', -25, 3, K.haul)
add('zip.on', -20, 2, (d, k) => K.clank(d, k, false)); add('zip.off', -23, 2, (d, k) => K.clank(d, k, true)); add('zip.run', -22, 1, (d, k) => K.whine(d, k), { rate: 32000 })
add('heartbeat', -20, 1, F.heartbeat); add('ringing', -29, 1, B.ringing, { rate: 24000 })
add('streak', -20, 1, U.streak, { rate: 32000 }); add('call.good', -25, 1, (d, k) => U.call(d, k, true)); add('call.bad', -26, 1, (d, k) => U.call(d, k, false)); add('star.good', -21, 1, (d, k) => Z.star(d, k, true), { rate: 32000 }); add('star.bad', -22, 1, (d, k) => Z.star(d, k, false), { rate: 32000 }); add('medal', -30, 1, U.medal)
add('wind', -41, 1, A.wind, { rate: 24000, loop: true }); add('water', -40, 1, A.water, { rate: 24000, loop: true }); add('hum', -46, 1, A.hum, { rate: 12000, loop: true })
add('start', -17, 1, U.start, { rate: 32000 })
add('blast', -2, 2, (d, k) => B.explosion(d, k, true)); add('blast.tail', -11, 1, (d, k) => B.blastTail(d, k, true), { rate: 32000 }); add('blast.far', -11, 1, (d, k) => B.blastFar(d, k, true), { rate: 24000 }); add('rain', -26, 2, B.rain)
// the sleigh, the baubles of the ship. SANTA: 'laugh' or 'hornCall', if the voice does not convince
export const SANTA = 'laugh'
add('sleigh.bells', -12, 1, (d, k) => Z.gallop(d, k), { rate: 32000, late: true }); add('sleigh.wake', -15, 1, (d, k) => Z.wake(d, k), { rate: 24000, late: true }); add('sleigh.dust', -19, 1, Z.dust, { rate: 32000, late: true }); add('sleigh.santa', -11.5, 1, Z[SANTA], { rate: 32000, late: true })
add('gifts', -18, 1, Z.gifts, { late: true }); add('confetti', -15, 4, Z.confetti, { rate: 44100, late: true }); add('glassfall', -15, 2, Z.glassFall, { late: true }); add('glassburst', -9, 3, Z.glassBurst, { rate: 44100, late: true }); add('shipgun', -17, 1, Z.shipGun, { rate: 12000, late: true })
add('sleighs', -37, 1, A.sleighs, { rate: 24000, late: true }); add('church', -35, 1, A.church, { rate: 16000, late: true }); add('horn', -33, 2, (d, k, v) => A.horn(d, k, v), { rate: 12000, late: true }); add('creak', -35, 4, (d, k, v) => A.creak(d, k, v), { rate: 24000, late: true }); add('clink', -38, 4, A.clink, { late: true })
// the mode Hold, and the guns of the warship
for (const [n, [level, f]] of Object.entries(NIGHT_SOUNDS)) add('night.' + n, level, 1, f, { rate: 32000 })
add('hold.taken', -20, 1, H.taken, { rate: 32000 }); add('hold.theirs', -21, 1, H.theirs, { rate: 32000 }); add('hold.attacked', -23, 1, H.attacked, { rate: 32000 }); add('hold.clash', -27, 1, H.clash, { rate: 32000 }); add('hold.step', -31, 1, H.step, { rate: 32000 })
add('guns.shot', -4, 2, (d, k) => S.cannon(d, k), { rate: 32000, late: true }); add('guns.thunder', -13, 1, (d, k) => S.cannonTail(d, k), { rate: 16000, late: true }); add('guns.fall', -10, 3, S.shellFall, { rate: 24000, late: true }); add('guns.turn', -17, 1, S.turret, { rate: 24000, late: true }); add('guns.horn', -17, 1, S.warning, { rate: 16000, late: true }); add('guns.loaded', -23, 1, S.loaded, { rate: 32000, late: true })
// music. Bells need 32 kHz: the browser's simple resampling makes them rough below that
add('theme', -19, 1, (d, k) => C.menu(d, k), { rate: 32000, lane: 1 }); add('defeat', -16, 1, C.defeat, { rate: 32000, lane: 2 }); add('victory', -14, 1, C.victory, { rate: 32000, lane: 2 })
export const RUSH = { bells: -26, strings: -28, calm: -26, high: -28, wild: -24 }                       // the last minute: five layers of one 16-second round
for (const [part, level] of Object.entries(RUSH)) add(`rush.${part}`, level, 1, (d, k) => C.rush(d, k, part), { rate: part === 'bells' || part === 'high' ? 32000 : 24000, lane: 2 })
// the echo of the port for everything that has no tail of its own: fed to a convolver
add('port', -20, 1, (d, k) => { const x = d.buf(0.01); x[0] = 1; return k.port(x, 1.5, { t60: 1.15, bright: 3400, wash: 0.8 }) }, { rate: 48000 })
export const LIBRARY = L
const seedOf = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0 }

/** Loudest stretch of 100 ms in dB, after the two filters of the broadcast loudness standard. */
export function loudness(d, ch) {
  const w = Math.min(d.len(0.1), ch[0].length), sum = new Float64Array(ch[0].length)
  for (const c of ch) { const y = d.eq(d.eq(Float32Array.from(c), 'hs', 1700, 0.707, 4), 'hp', 38, 0.5); for (let i = 0; i < y.length; i++) sum[i] += y[i] * y[i] / ch.length }
  let e = 0, m = 0; for (let i = 0; i < sum.length; i++) { e += sum[i]; if (i >= w) e -= sum[i - w]; if (e > m) m = e } return 10 * Math.log10(m / d.len(0.1) + 1e-12)
}
/** One variant, ready to play: channels with peak 0.95 and the gain that brings it to its place in the mix. As a generator it pauses inside long pieces. */
export function* steps(name, v = 0) {
  const s = L[name], d = createDsp(s.rate, seedOf(name) + v * 7919), k = createKit(d); let out = s.make(d, k, v); if (typeof out.next === 'function') out = yield* out; if (!Array.isArray(out)) out = [out]
  d.norm(out, 0.95); yield; const l = loudness(d, out)
  return { name, v, rate: s.rate, ch: out, gain: 10 ** ((s.level - l) / 20), loud: 10 ** (l / 20) }
}
export function render(name, v = 0) { const g = steps(name, v); let r; while (!(r = g.next()).done); return r.value }
/** The order in which the sounds are made: what the first seconds need comes first. lane: only what that worker makes. */
export const LANES = 3
export const order = (lane = null) => { const a = []; for (const late of [false, true]) for (const s of Object.values(L)) if (!!s.late === late && (lane === null || (s.lane || 0) === lane)) for (let v = 0; v < s.n; v++) a.push([s.name, v]); return a }
