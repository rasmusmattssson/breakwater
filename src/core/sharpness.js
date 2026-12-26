// Automatic resolution: draws fewer points when pictures take too long, more again when there is room. Nobody should notice it.
//
// What it goes by is the mean time between pictures, half a second at a time. As soon as the computer cannot keep up, that is exactly what a picture costs.
// While it does keep up on a 60 Hz screen, the time is 16.7 ms with much room and with none, so there it steps up on trial, and waits longer after every trial that failed.
// The graphics card's own clock (createCardClock) is only trusted for two things: "the card is hardly working, so fewer points will not help" and "there is room for certain".
// Its numbers are not times to add up: on Apple chips it says 24 ms at a steady 60 pictures a second, because the card slows down when it can and works on two pictures at once.
const GOAL = 1000 / 60, LATE = GOAL * 1.045, AIM = 16 // ms. AIM: what a picture may cost after a step down
const STEP = 0.9, FIXED = 0.4 // every step has 0.9 times the points of the one above; 0.4 of what a picture costs does not depend on them
const LOOK = 500, WAIT = 4000, LONGEST = 75000, NAP = 20000

/** Pure arithmetic, no clock and no graphics of its own, so it can be tested without a browser: tools/speed/logic.mjs */
export function createSharpness() {
  let level = 0, lowest = 9, total = 0, n = 0, slowest = 0, card = 0, cards = 0, quiet = 1500, strikes = 0, calm = 0, wait = WAIT, nap = NAP, now = 0, trial = false, held = false, raised = -1e9, first = null, ticks = 0, from = null, deaf = 0, room = 0 // from: the size before the last small steps, deaf: until then small misses are not looked at, room: how long there has clearly been room
  const share = (l) => Math.max(STEP ** l, floor * floor), empty = () => { total = n = slowest = card = cards = 0 }
  let floor = 0.625
  function to(l) { level = l; quiet = 250; strikes = ticks = calm = room = 0; empty(); return true }
  function down(mean) {
    const over = mean > LATE * 1.08
    if (trial && !over) { trial = held = false; wait = Math.min(LONGEST, wait * 2); return to(level + 1) } // the trial was one too many
    if (now - raised < 20000) wait = Math.min(LONGEST, wait * 2)
    trial = held = false
    if (first && share(level) < share(first.level) * 0.75 && first.mean - mean < first.mean * (1 - FIXED) * (1 - share(level) / share(first.level)) * 0.25) { // fewer points did not help: something else is slow, or the screen shows no more than this
      const l = first.level; first = null; to(l); quiet = nap; nap = Math.min(NAP * 8, nap * 2); return true
    }
    if (level >= lowest) { strikes = 0; return false }
    first ||= { level, mean }
    const most = share(level) * (AIM / mean - FIXED) / (1 - FIXED); let l = level + 1; while (l < lowest && share(l) > most) l++
    return to(l)
  }
  return {
    /** 1 = full size, 0.8 = 80 % of the points along each side. */
    get scale() { return Math.sqrt(share(level)) },
    get level() { return level }, get lowest() { return lowest }, get wait() { return wait },
    /** The smallest scale that still looks decent. */
    limit(f) { floor = Math.min(1, f); lowest = Math.max(0, Math.ceil(Math.log(floor * floor) / Math.log(STEP) - 1e-6)); if (level > lowest) level = lowest },
    /** Nothing that happens now says anything about speed (pause, film, menu, loading). Keeps the size and looks again a moment after. */
    rest(ms = 1500) { empty(); quiet = Math.max(quiet, ms); strikes = ticks = calm = room = 0; trial = false; first = from = null },
    /** Back to full size and forget everything. */
    reset() { level = 0; wait = WAIT; nap = NAP; raised = -1e9; quiet = deaf = 0; this.rest() },
    /** One picture: ms since the one before, and what the card's clock said (null when it said nothing). True when the scale has changed. */
    feed(gap, ms = null) {
      now += gap
      if (gap > 250) { this.rest(); return false }
      if (quiet > 0) { quiet -= gap; return false }
      total += gap; n++; if (gap > slowest) slowest = gap; if (ms !== null) { card += ms; cards++ }
      if (total < LOOK || n < 8) return false
      const alone = slowest > GOAL * 2.2, missed = !alone && slowest > GOAL * 1.5, mean = alone ? (total - slowest) / (n - 1) : total / n, busy = cards ? card / cards : null, time = total; empty() // one very slow picture does not count, two that came a tick late do
      ticks = missed && mean > GOAL * 1.01 ? ticks + 1 : Math.max(0, ticks - 0.5)
      const idle = busy !== null && busy < mean * 0.6
      if (mean > LATE && !idle) { calm = room = 0; return ++strikes >= 2 || mean > GOAL * 1.25 ? down(mean) : false }
      if (ticks >= 4 && !idle && now > deaf) { // one picture after another comes a tick too late: small, but the eye sees it
        if (from !== null && level >= from + 2) { const l = from; from = null; deaf = now + nap * 3; nap = Math.min(NAP * 8, nap * 2); return to(l) } // it was not the points
        from ??= level; return down(Math.max(mean, LATE))
      }
      strikes = 0; first = null; calm += time
      if (trial && calm >= 3000) { trial = false; held = true }
      if (calm >= 12000) from = null
      if (held && calm >= 30000) wait = WAIT
      if (!level) return false
      const more = share(level - 1) / share(level), sure = mean * (FIXED + (1 - FIXED) * more) < 15 || (busy !== null && busy * more < 13)
      room = sure ? room + time : 0
      if (trial || (calm < (held ? WAIT : wait) && room < (wait > WAIT ? wait / 2 : 1200))) return false // held: the step before went well, go on. Room that is only a look at a wall must not shorten the wait after a trial that failed
      raised = now; to(level - 1); trial = true; return true
    },
  }
}

/** The graphics card's own clock, where the browser has one (Chrome, Edge). Asks for every fifth picture. */
export function createCardClock(gl) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!ext) return null
  let q = null, state = 0, n = 0 // state 1: running, 2: waiting for the answer
  return {
    begin() { if (state === 0 && ++n % 5 === 0) { q ||= gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); state = 1 } },
    end() { if (state === 1) { gl.endQuery(ext.TIME_ELAPSED_EXT); state = 2 } },
    /** ms, or null while there is nothing new. */
    read() {
      if (state !== 2 || !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return null
      state = 0; return gl.getParameter(ext.GPU_DISJOINT_EXT) ? null : gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6
    },
  }
}
