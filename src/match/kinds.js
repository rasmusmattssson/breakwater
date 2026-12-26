// Who comes back as what. One field, actor.kind, decided just before a spawn (src/core/actors.js calls dress) and kept through death:
//   undefined      a soldier
//   'nutcracker'   a wooden giant, one of the eight of a team for one life. Both teams get theirs in the same instant, and it is announced
//   'scout'        the marksman of a team: snow camouflage, keeps to the woods and high places (src/ai/scout.js)
// actor.armour says what gets through (src/core/combat.js), actor.stealth how much longer others need to notice it (src/ai/senses.js), actor.worth its points.
// Events: 'nutcracker:call' {} a few seconds before, 'nutcracker:come' { actors }, 'nutcracker:part' { actor, part } when a piece breaks off.
// ?kinds=0 in the address (or KINDS=0 in Node) plays without both, ?kinds=nut or ?kinds=scout with one of them.
export const NUT = {
  step: { len: 0.72, time: 0.50 }, slow: { len: 0.50, time: 0.66 }, // metres and seconds of one step: 1.44 m/s, and 0.76 while it fires
  health: 820, first: 75, again: 80, tries: 14, // seconds: into the match, after the last of the two has fallen, how long the first one waits for the other team
  // what share of the damage gets through. The key in its back is the weak spot; blasts and heavy bullets split wood, small ones stick in it
  armour: { all: 0.5, part: { key: 3 }, by: { frag: 2.3, firework: 1.7, airstrike: 2, sniper: 1.1, dmr: 0.8, revolver: 0.85, shotgun: 0.75, knife: 0.8, snowball: 0.5, fall: 9 } },
  parts: [['plume', 0.82], ['epauletL', 0.66], ['epauletR', 0.52], ['foreL', 0.36], ['beard', 0.24], ['hat', 0.13]], // what breaks off, at what share of its health
}

const wish = globalThis.process?.env?.KINDS ?? new URLSearchParams(globalThis.location?.search || '').get('kinds')
export const ON = { nutcracker: wish == null || wish === '1' || wish === 'nut', scout: wish == null || wish === '1' || wish === 'scout' }

export function createKinds(ctx, m) {
  const { events } = ctx, next = new Set(), pick = { blue: null, red: null }
  let nextAt = Infinity, calling = 0, began = 0
  const k = { NUT, ON, /** whoever is in here comes back as a nutcracker */ next, dress, holds, update, reset, marching: [], rounds: 0, get calling() { return calling > 0 }, get nextAt() { return nextAt }, call }

  function reset() { nextAt = Infinity; calling = began = 0; pick.blue = pick.red = null; next.clear(); k.marching.length = 0; k.rounds = 0 }
  /** Just before a spawn: what this one is for the life that begins. */
  function dress(a) {
    if (a.kind === 'nutcracker') { a.weaponId = a.soldierGun; a.maxHealth = 100; a.worth = a.armour = null; const i = k.marching.indexOf(a); if (i >= 0) k.marching.splice(i, 1) }
    a.kind = undefined; a.stealth = 1
    if (a.isPlayer) return
    if (next.delete(a)) {
      a.kind = 'nutcracker'; a.soldierGun = a.weaponId; a.weaponId = 'crank'; a.maxHealth = NUT.health; a.armour = NUT.armour; a.worth = 300; a.broken = 0; k.marching.push(a)
    } else if (ON.scout && a.weaponId === 'sniper') a.kind = 'scout'
  }
  /** Somebody who waits for the other team's: the match leaves them out a few seconds longer. */
  function holds(a) { return calling > 0 && (pick.blue === a || pick.red === a) }
  /** They come as soon as one more bot of each team has fallen. */
  function call() { calling = ctx.time.now + NUT.tries; pick.blue = pick.red = null; events.emit('nutcracker:call', {}) }

  events.on('kill', ({ victim }) => {
    if (calling > 0 && victim.isBot && victim.kind === undefined && victim.weaponId !== 'sniper' && !pick[victim.team]) pick[victim.team] = victim
    if (victim.kind === 'nutcracker') { const i = k.marching.indexOf(victim); if (i >= 0) k.marching.splice(i, 1); if (!k.marching.length) nextAt = ctx.time.now + NUT.again }
  })
  events.on('damage', ({ victim: a }) => {
    if (a.kind !== 'nutcracker') return
    while (a.broken < NUT.parts.length && a.health <= NUT.parts[a.broken][1] * a.maxHealth && a.health > 0) events.emit('nutcracker:part', { actor: a, part: NUT.parts[a.broken++][0] })
  })

  /** Runs while a match is on, before the match lets anybody spawn. */
  function update() {
    if (!ON.nutcracker) return
    const now = ctx.time.now
    if (!began) { began = now || 1e-6; nextAt = now + NUT.first }
    if (calling > 0) {
      const { blue, red } = pick
      if (blue && red) {
        if (now - blue.diedAt < 4.05 || now - red.diedAt < 4.05) return // by now the match would have let both back in: they come in the same instant
        calling = 0; nextAt = Infinity; k.rounds++; next.add(blue); next.add(red); pick.blue = pick.red = null
        m.announce('A nutcracker marches with each team', 'info'); events.emit('nutcracker:come', { actors: [blue, red] })
      } else if (now > calling && (blue || red)) { calling = 0; pick.blue = pick.red = null; nextAt = now + 6 } // nobody of the other team has fallen: this one has waited long enough
    } else if (now >= nextAt && m.timeLeft > 40) { nextAt = Infinity; call() }
  }
  return k
}
