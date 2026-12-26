import { Vector3 } from 'three'

// The mode "Hold": three places, and the team that stands in one alone takes it. Rules only: no drawing, no sound, no input, so plain Node can test them.
//
//   A place has a `level` from -1 (red) to 1 (blue). A team that is alone in it pulls the level its way, faster with more people. At the end of the
//   scale the place is theirs; on the way through 0 it stops being the other team's. With both teams inside the level stands still.
//   Left empty it slides back to whoever has it, or to nobody. Every held place gives its team one point every `tick` seconds.
//
// step(dt, soldiers) returns what happened, in order: { type, place, team, by }
//   'taking'   team began to pull a place that is not theirs          'lost'   team no longer has it (nobody does)
//   'taken'    team has it now, `by`: the soldiers inside             'contested' / 'clear'   both teams inside, or no longer
export const RULES = {
  take: 8,                          // seconds for one soldier to take a place nobody has; a place of the other team takes twice that
  crowd: [0, 1, 1.45, 1.75, 1.95],    // how much faster two, three, four or more are
  back: 14,                         // seconds for a half-taken place to slide back when nobody is there
  tick: 3.7,                        // seconds between two points from one place
}
export const other = (team) => (team === 'blue' ? 'red' : 'blue')
const FEET = 0.2 // boots stand on the floor, and the floor is the edge of the box: measure a little above it

export function createHold(zones, rules = RULES) {
  const places = zones.map((z, i) => ({
    i, id: z.id, letter: z.letter || 'ABC'[i], name: z.name, box: z.box, center: z.box.getCenter(new Vector3()),
    owner: null, level: 0, blue: 0, red: 0, inside: [], contested: false, taking: null, heldFor: 0, time: { blue: 0, red: 0 }, // seconds each team has had it
  }))
  const h = { places, rules, points: { blue: 0, red: 0 }, reset, move, step, at, held, seconds: { blue: 0, red: 0 } }
  const p = new Vector3(), out = []

  function reset() {
    for (const q of places) { q.owner = q.taking = null; q.level = q.blue = q.red = q.heldFor = 0; q.contested = false; q.inside.length = 0; q.time.blue = q.time.red = 0 }
    h.points.blue = h.points.red = h.seconds.blue = h.seconds.red = 0
  }
  /** Place C can lie somewhere else (zone.other: the village square instead of the gate). Before a match: true takes the other one. */
  function move(there) { for (const q of places) { const z = zones[q.i], s = there && z.other || z; if (q.box === s.box) continue; q.name = s.name; q.box = s.box; s.box.getCenter(q.center) } }
  /** The place a pair of boots stands in, or null. */
  function at(position) { p.copy(position); p.y += FEET; for (const q of places) if (q.box.containsPoint(p)) return q; return null }
  function held(team) { let n = 0; for (const q of places) if (q.owner === team) n++; return n }
  const tell = (type, place, team) => out.push({ type, place, team, by: type === 'taken' || type === 'lost' ? place.inside.filter((a) => a.team !== (type === 'lost' ? team : other(team))) : null })

  function step(dt, soldiers) {
    out.length = 0
    for (const q of places) { q.blue = q.red = 0; q.inside.length = 0 }
    for (const a of soldiers) if (a.alive) { const q = at(a.position); if (q) { q[a.team]++; q.inside.push(a) } }
    // everybody is counted before anything moves, so no team is ever first
    for (const q of places) {
      const both = q.blue > 0 && q.red > 0, alone = both ? null : q.blue ? 'blue' : q.red ? 'red' : null
      if (both !== q.contested) { q.contested = both; tell(both ? 'contested' : 'clear', q, q.owner) }
      if (q.owner) { q.heldFor += dt; q.time[q.owner] += dt }
      if (alone) {
        const s = alone === 'blue' ? 1 : -1, before = q.level, pace = rules.crowd[Math.min(q[alone], rules.crowd.length - 1)] / rules.take
        if (q.owner !== alone && q.taking !== alone) { q.taking = alone; tell('taking', q, alone) }
        q.level = Math.max(-1, Math.min(1, before + s * pace * dt))
        if (q.owner === other(alone) && q.level * s >= 0) { const was = q.owner; q.owner = null; q.heldFor = 0; tell('lost', q, was) }
        if (q.level * s >= 1) { q.taking = null; if (q.owner !== alone) { q.owner = alone; q.heldFor = 0; tell('taken', q, alone) } }
      } else if (!both) {
        const home = q.owner === 'blue' ? 1 : q.owner === 'red' ? -1 : 0, d = home - q.level, k = dt / rules.back
        q.level = Math.abs(d) <= k ? home : q.level + Math.sign(d) * k
        if (q.level === home) q.taking = null
      }
    }
    for (const team of ['blue', 'red']) { const n = held(team); h.points[team] += n * dt / rules.tick; h.seconds[team] += n * dt }
    return out
  }
  return h
}
