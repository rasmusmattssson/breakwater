// The decisions of the automatic resolution, on a pretend computer: node tools/speed/logic.mjs   (no browser, a second)
// cost(t) = ms for a picture at full size at second t; 0.4 of it does not depend on the size. The pretend screen shows at most `hz` pictures a second.
import { createSharpness, createCardClock } from '../../src/core/sharpness.js'
const ok = (n, v, x = '') => { if (!v) process.exitCode = 1; console.log(v ? 'PASS' : 'FAIL', n, x) }
function play(seconds, cost, { hz = 60, card = null, each, s = createSharpness(), floor = 0.625, noise = 0.4 } = {}) {
  s.limit(floor); let t = 0, debt = 0, i = 0, seed = 7; const log = [], frame = 1000 / hz, rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, slow = []
  while (t < seconds) {
    const c = cost(t) * (0.4 + 0.6 * s.scale ** 2) * (1 + (rnd() - 0.5) * 0.06); debt += c // like a real screen: pictures appear at whole ticks, work that is late piles up a little
    let gap = frame * Math.max(1, Math.ceil(debt / frame - 0.98)); debt = Math.max(0, debt - gap); gap += (rnd() - 0.5) * noise; if (each) gap = each(t, i, gap, s) ?? gap
    t += gap / 1000; i++; const was = s.scale; if (s.feed(gap, card ? card(c, gap) : null)) log.push({ t: +t.toFixed(1), from: +was.toFixed(3), to: +s.scale.toFixed(3) }); slow.push(gap)
  }
  const last = slow.slice(-Math.round(5000 / (slow.slice(-60).reduce((a, b) => a + b) / 60))); return { s, log, fps: 1000 / (last.reduce((a, b) => a + b) / last.length) }
}
const show = (r) => `${r.log.length} changes, ends at ${r.s.scale.toFixed(2)}, ${r.fps.toFixed(1)} fps   ${r.log.slice(0, 8).map((l) => `${l.t}s ${l.to}`).join(', ')}`
let r = play(120, () => 14); ok('enough speed: nothing happens in two minutes', !r.log.length, show(r))
r = play(30, () => 19); ok('a little too slow: a small step, 60 fps again', r.s.scale < 1 && r.s.scale > 0.82 && r.fps > 58.8 && r.log[0].t < 4, show(r))
r = play(30, () => 26); ok('far too slow: down quickly', r.fps > 58.8 && r.log[0].t < 3 && r.log.length <= 6, show(r))
r = play(30, () => 60); ok('hopeless: stops at the lowest size', Math.abs(r.s.scale - 0.625) < 1e-6, show(r))
r = play(90, (t) => (t < 10 ? 20 : 12)); ok('the load goes away: full size again', r.s.scale === 1 && r.log.at(-1).t < 60, show(r))
r = play(200, (t) => (t < 100 ? 20 : 12)); ok('the load goes away after a long time: full size within 80 s', r.s.scale === 1 && r.log.at(-1).t < 180, show(r))
const CLOCKS = { 'no clock': null, 'the clock of an Apple chip': (c) => (c > 15.4 ? 42 : c * 1.75), 'an honest clock': (c) => c }
for (const [k, card] of Object.entries(CLOCKS).slice(1)) { r = play(200, (t) => (t < 100 ? 20 : 12), { card }); ok(`  the same with ${k}`, r.s.scale === 1 && r.log.at(-1).t < 180, `at ${r.log.at(-1).t} s`) }
r = play(600, () => 19); const late = r.log.filter((l) => l.t > 300); ok('ten minutes at the edge: does not swing', r.log.length < 30 && late.length <= 8, `${show(r)}   in the last five minutes: ${late.length}`)
for (const [v, f] of Object.entries({ 'heavy and light views by turns every 9 s': (t) => (Math.sin(t / 3) > 0 ? 19 : 13), 'every 3 s, far apart': (t) => (Math.sin(t) > 0 ? 21 : 9), 'a wall for a moment every 11 s': (t) => (t % 11 < 2.5 ? 8 : 20), 'ever changing': (t) => 17 + 3 * Math.sin(t / 2.1) + 3 * Math.sin(t / 5.3 + 1) + 2 * Math.sin(t / 13) })) for (const [k, card] of Object.entries(CLOCKS)) {
  r = play(600, f, { card }); const n = r.log.filter((l) => l.t > 300).length; ok(`${v}, ${k}: calms down`, n <= 15 && r.fps > 57, `${n} changes in the last five minutes, ends at ${r.s.scale.toFixed(2)}`)
}
r = play(60, () => 14, { each: (t, i, g) => (i % 240 === 100 ? 180 : g) }); ok('single slow pictures are ignored', !r.log.length, show(r))
r = play(300, () => 10, { each: (t, i, g) => (i % 38 === 0 ? 33.3 : g) }); ok('small misses that have nothing to do with the size: goes back up and leaves it', r.s.scale === 1 && r.log.length <= 9, show(r))
r = play(60, () => 14, { each: (t, i, g) => (i === 900 ? 9000 : i === 1500 ? 700 : g) }); ok('coming back to the tab is ignored', !r.log.length, show(r))
{ let p = false; r = play(60, (t) => 14, { each: (t, i, g, s) => { if (t > 20 && t < 30) { s.rest(); return 40 } } }); ok('a pause with slow pictures is ignored', !r.log.length, show(r)) }
r = play(200, () => 8, { hz: 30 }); ok('a screen or browser that shows only 30: gives up and stays sharp', r.s.scale === 1 && r.log.length <= 8, show(r))
r = play(200, () => 8, { hz: 30, card: () => 8 }); ok('  with the card\'s clock it does not even try', !r.log.length, show(r))
r = play(200, () => 12, { hz: 50 }); ok('a 50 Hz screen: the same', r.s.scale === 1 && r.log.length <= 8, show(r))
r = play(60, () => 13, { hz: 120 }); ok('a 120 Hz screen at 77 fps: not made smaller to reach 120', !r.log.length, show(r))
r = play(60, (t) => (t < 10 ? 19 : 14.5)); ok('room just enough: finds it on trial', r.s.scale === 1, show(r))
r = play(60, (t) => (t < 10 ? 19 : 11), { hz: 120 }); ok('120 Hz: goes up without waiting, the room can be seen', r.s.scale === 1 && r.log.at(-1).t < 25, show(r))
r = play(60, (t) => (t < 10 ? 19 : 9), { card: (c) => c }); ok('with the card\'s clock: goes up without waiting', r.s.scale === 1 && r.log.at(-1).t < 22, show(r))
r = play(120, () => 15, { card: (c, g) => (c > 15.4 ? 42 : c * 1.75) }); ok('the clock of an Apple chip (24 ms at a steady 60) does not fool it', !r.log.length, show(r))
{ const s = createSharpness(); s.limit(1); r = play(30, () => 40, { s, floor: 1 }); ok('a small window has a floor of its own', s.scale === 1 && !r.log.length) }
ok('no clock in this browser: says so', createCardClock({ getExtension: () => null }) === null)
