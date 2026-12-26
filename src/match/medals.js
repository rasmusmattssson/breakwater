// Medals and score. Core already gives 100 for a kill and 40 for an assist; medals add a bonus on top.
// Every soldier is scored by the same rules, so the table is fair. The UI only shows the player's own.
export const KILL_POINTS = 100, ASSIST_POINTS = 40
/** `text` says in plain words what the medal is for. The UI shows it under the name. */
export const MEDALS = {
  first: { name: 'First Snow', text: 'First kill of the match', points: 50 },
  double: { name: 'Double Jingle', text: '2 quick kills', points: 50 },
  triple: { name: 'Triple Jingle', text: '3 quick kills', points: 75 },
  multi: { name: 'Jingle All the Way', text: '4 or more quick kills', points: 100 },
  headshot: { name: 'Headshot', text: 'Hit in the head', points: 25 },
  long: { name: 'Long Shot', text: 'A kill from far away', points: 25 },
  revenge: { name: 'Returned Gift', text: 'You got your killer back', points: 25 },
  ender: { name: 'Lights Out', text: 'You ended a kill streak', points: 50 },
  comeback: { name: 'Christmas Miracle', text: 'A kill after 3 deaths', points: 50 },
  nut: { name: 'Hard Nut', text: 'You brought down a nutcracker', points: 50 },
  // the mode Hold only
  take: { name: 'Lights On', text: 'You took a place', points: 150 },
  guard: { name: 'Night Watch', text: 'You defended a place', points: 50 },
  clear: { name: 'Chimney Sweep', text: 'You cleared an enemy place', points: 50 },
  all: { name: 'Three Kings', text: 'Your team holds all three', points: 100 },
  // The Long Night only
  help: { name: 'Helping Hand', text: 'You got a friend back up', points: 100 },
}
const CHAIN = 4                 // seconds between kills that still count as one chain
const ENDER = 3                 // the victim's streak that is worth ending
const COMEBACK = 3              // deaths in a row without a kill
const LONG = { ar: 38, smg: 24, shotgun: 14, sniper: 48, dmr: 48, lmg: 40, pistol: 24, revolver: 28, snowball: 26 } // metres, guns only

export function createMedals(ctx) {
  const { events } = ctx
  let states = new Map(), first = false
  const of = (a) => { let s = states.get(a); if (!s) states.set(a, (s = { chain: 0, lastKill: -99, deaths: 0, killer: null, ended: 0 })); return s }
  // core clears the victim's streak before it sends `kill`, so remember it one event earlier
  events.on('damage', ({ victim, killed }) => { if (killed) of(victim).ended = victim.streak })

  function give(actor, id) {
    const m = MEDALS[id]
    actor.score += m.points
    events.emit('match:medal', { actor, medal: id, name: m.name, text: m.text, points: m.points })
  }
  return {
    give,
    reset() { states = new Map(); first = false },
    onKill({ victim, attacker, assists, weaponId, headshot, distance }) {
      const v = of(victim), now = ctx.time.now
      for (const a of assists) events.emit('match:points', { actor: a, points: ASSIST_POINTS, reason: 'assist', victim })
      if (attacker) {
        const s = of(attacker)
        events.emit('match:points', { actor: attacker, points: victim.worth || KILL_POINTS, reason: 'kill', victim }) // a nutcracker is worth more (kinds.js), and core has given just that
        s.chain = now - s.lastKill <= CHAIN ? s.chain + 1 : 1
        s.lastKill = now
        if (!first) { first = true; give(attacker, 'first') }
        if (s.chain > 1) give(attacker, s.chain === 2 ? 'double' : s.chain === 3 ? 'triple' : 'multi')
        if (victim.kind === 'nutcracker') give(attacker, 'nut')
        if (headshot) give(attacker, 'headshot')
        if (distance >= (LONG[weaponId] ?? Infinity)) give(attacker, 'long')
        if (s.killer === victim) { s.killer = null; give(attacker, 'revenge') }
        if (v.ended >= ENDER) give(attacker, 'ender')
        if (s.deaths >= COMEBACK) give(attacker, 'comeback')
        s.deaths = 0
        v.killer = attacker
      }
      v.deaths++; v.ended = 0
    },
  }
}
