// The blizzard: once a match, somewhere in the middle. It is felt coming for a while, stands at full strength for half a minute, and dies down softly.
// ctx.weather.storm (0..1) is the one switch that the world, the effects, the sound, the bots and the screen read; nobody else writes it.
//   storm:coming { full }   storm:full { until }   storm:passing {}   storm:over {}
export const STORM = {
  from: 0.45, to: 0.54,        // somewhere between these shares of the match (m.progress)
  rise: 16, full: 32, fall: 14 // seconds
}
const ease = (x) => x * x * (3 - 2 * x)

export function createStorm(ctx, m) {
  const { events } = ctx, off = new URLSearchParams(globalThis.location?.search || '').get('storm') === '0', W = (ctx.weather ??= { storm: 0 })
  let at = 0.5, t0 = 0, state = 'clear', done = false, stars = { blue: 0, red: 0 }
  const g = {
    rules: STORM, reset, stop, update, begin,
    get state() { return state }, /** From the first gust to the last. */ get busy() { return state !== 'clear' && state !== 'over' },
    /** Seconds until it is as thick as it gets, for the screen. */ get left() { return state === 'full' ? t0 + STORM.rise + STORM.full - ctx.time.now : 0 },
  }
  function reset() { state = 'clear'; done = false; W.storm = 0; stars.blue = stars.red = 0; at = STORM.from + (STORM.to - STORM.from) * Math.random() }
  /** The match is over: it dies down while the table is on the screen. */
  function stop() { if (g.busy && state !== 'passing') { state = 'passing'; t0 = ctx.time.now - STORM.rise - STORM.full; events.emit('storm:passing', {}) } }
  function begin() { if (g.busy) return; done = true; state = 'coming'; t0 = ctx.time.now; m.announce('A blizzard is coming in', 'info'); events.emit('storm:coming', { full: t0 + STORM.rise }) }

  /** Nobody sees the enemy from above through this: a Guiding Star waits behind the clouds and shines on afterwards. */
  function star() {
    const U = m.uavUntil, now = ctx.time.now
    if (W.storm > 0.35 && state !== 'over') { for (const t in U) if (U[t] > now) { stars[t] += U[t] - now; U[t] = 0; if (t === ctx.player.actor.team) m.announce('The star waits behind the clouds', 'info') } }
    else for (const t in stars) if (stars[t] > 0) { U[t] = Math.max(now, U[t]) + stars[t]; stars[t] = 0; if (t === ctx.player.actor.team) m.announce('The Guiding Star is back', 'good') }
  }
  function update() {
    if (state === 'clear') { if (!off && !done && !m.night && m.state === 'playing' && m.progress >= at && !m.drops?.live) begin(); return }
    if (state === 'over') return
    const t = ctx.time.now - t0, { rise, full, fall } = STORM
    if (t < rise) W.storm = ease(t / rise); else if (t < rise + full) { W.storm = 1; if (state === 'coming') { state = 'full'; events.emit('storm:full', { until: t0 + rise + full }) } }
    else { if (state === 'full') { state = 'passing'; m.announce('The blizzard is passing', 'info'); events.emit('storm:passing', {}) } W.storm = 1 - ease(Math.min(1, (t - rise - full) / fall)); if (t >= rise + full + fall) { W.storm = 0; state = 'over'; events.emit('storm:over', {}) } }
    if (m.state === 'playing') star()
  }
  return g
}
