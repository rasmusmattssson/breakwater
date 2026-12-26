// Placeholder match: team deathmatch with instant respawns after 3 seconds.
const NAMES = ['Holm', 'Vega', 'Okafor', 'Brandt', 'Sato', 'Ruiz', 'Kask', 'Doyle', 'Imani', 'Petrov', 'Lund', 'Adler']
export default function createMatch(ctx) {
  const { events, actors } = ctx
  const player = ctx.player.actor
  const m = {
    state: 'menu', mode: 'Team Deathmatch', scores: { blue: 0, red: 0 }, scoreLimit: 50, timeLeft: 600, countdown: 0, winner: null,
    respawnIn: 0, streaks: [], uavUntil: { blue: 0, red: 0 }, config: { difficulty: 'regular' },
    start(config = {}) {
      Object.assign(m.config, config)
      for (const a of [...actors.list]) if (a.isBot) actors.remove(a)
      const n = ctx.params.bots ?? 15
      for (let i = 0; i < n; i++) { const a = actors.create({ name: NAMES[i], team: i < Math.floor(n / 2) ? 'blue' : 'red' }); a.damageScale = 0.5; a.weaponId = ctx.rng.pick(['ar', 'ar', 'smg']) }
      for (const a of actors.list) { Object.assign(a, { kills: 0, deaths: 0, assists: 0, score: 0, alive: false }) }
      for (const a of actors.list) actors.spawn(a, actors.pickSpawn(a.team, a))
      m.scores.blue = m.scores.red = 0; m.timeLeft = 600; m.winner = null; set('playing')
    },
    toMenu() { for (const a of [...actors.list]) if (a.isBot) actors.remove(a); player.alive = false; set('menu') },
    update(dt) {
      if (m.state !== 'playing') return
      m.timeLeft -= dt
      for (const a of actors.list) if (!a.alive && ctx.time.now - a.diedAt > 3) actors.spawn(a, actors.pickSpawn(a.team, a))
      m.respawnIn = player.alive ? 0 : Math.max(0, 3 - (ctx.time.now - player.diedAt))
      if (m.timeLeft <= 0 || Math.max(m.scores.blue, m.scores.red) >= m.scoreLimit) { m.winner = m.scores.blue === m.scores.red ? null : m.scores.blue > m.scores.red ? 'blue' : 'red'; set('ended') }
    },
  }
  function set(state) { m.state = state; events.emit('match:state', { state }) }
  events.on('kill', ({ attacker }) => { if (attacker) m.scores[attacker.team]++ })
  return m
}
