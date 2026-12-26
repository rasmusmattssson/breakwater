import { MEDALS } from '../match/medals.js'
import { h, setText, setHTML, setOn, setStyle, show, bar, clamp, easeOut } from './dom.js'
import { weaponIcon, icon, bow } from './icons.js'
import { lettering, garland, snowCap } from './draw.js'
import { createFall } from './snow.js'
import { present } from './menus.js'
import { weaponName, sourceOf, TEAMS, OWN, NOBODY, RESULT, MODE } from './names.js'
import { ball, setBall, heldStrip } from './hold.js'
import { nightStory } from './night.js'

/** One team's table. rows come from ctx.match.table(). */
function teamTable(rows, team, score, label, hold, night) {
  const list = rows.filter((r) => r.team === team), cols = [['Score', 'score'], ['Kills', 'kills'], ...(night ? [['Down', 'downs'], ['Helped', 'helped']] : [['Deaths', 'deaths']]), ...(night ? [] : hold ? [['Taken', 'takes'], ['Guarded', 'guards']] : [['Assists', 'assists']])]
  return `<section class="tbl ${team}${hold ? ' five' : ''}"><header>${icon(team)}<b>${label}</b><span>${score}</span></header><table><thead><tr><th>Name</th><th></th>${cols.map(([t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>`
    + list.map((r) => `<tr class="${r.isPlayer ? 'me' : ''}${r.alive ? '' : ' down'}"><td>${r.name}</td><td class="g">${weaponIcon(r.weaponId)}</td>${cols.map(([, k]) => `<td>${r[k]}</td>`).join('')}</tr>`).join('') + '</tbody></table></section>'
}

// Death screen, scoreboard (Tab) and the end of the match.
export function createScreens(ctx, root, deco, { onAgain, onMenu, freeMouse, onClass, mix }) {
  const { events, match } = ctx, player = ctx.player.actor

  // --- death ---
  const death = h(root, 'death fr off'), by = h(death, 'by'), pick = h(death, 'respick')
  const cards = (match.classes || []).map((c, i) => { const e = h(pick, 'opt', `<kbd>${i + 1}</kbd>${weaponIcon(c.id)}<b>${c.name}</b>${bow('red')}`); return { c, e } })
  // the fifth card is your own mix, once you have made one
  const fifth = h(pick, 'opt fifth off', `<kbd>5</kbd><i></i><b>Your mix</b>${bow('red')}`), fifthGun = fifth.querySelector('i')
  deco.add(death, 'cap', (s) => snowCap(660, 30, 17, s, { seed: 31, depth: 9, from: 12, to: 648, gaps: 0 }), 0, -17)
  const wait = h(death, 'wait', '<div class="track candy"><div class="fill"></div></div><span class="t"></span><span class="now"><kbd>F</kbd> Respawn now</span>'), waitBar = wait.querySelector('.fill'), waitT = wait.querySelector('.t'), now = wait.querySelector('.now')
  let diedFor = 9, full = 1
  events.on('kill', ({ victim, attacker, weaponId, headshot }) => {
    if (victim !== player) return
    diedFor = 0; full = 0
    const source = sourceOf(match, weaponId), [what, joke] = OWN[source] || NOBODY
    const far = attacker ? attacker.position.distanceTo(player.position) : 0
    by.innerHTML = attacker
      ? `<span class="k">${match.night ? 'Brought down by' : 'Killed by'}</span><b class="${attacker.team}">${attacker.name}</b><div class="with">${weaponIcon(source)}<span>${weaponName(source)}${headshot ? ', headshot' : ''}</span>${match.night ? '' : `<span>${far.toFixed(0)} m</span>`}${attacker.alive && !match.night ? `<span>${Math.max(1, Math.round(attacker.health))} health left</span>` : ''}</div>`
      : `<span class="k">Killed by</span><b>${what}</b><div class="with">${weaponIcon(source)}<em>${joke}</em></div>`
  })

  // --- scoreboard ---
  const board = h(root, 'board off'), bh = h(board, 'bh')
  deco.add(board, 'garland', (s) => garland(1240, 84, 28, s, { swags: 6, sag: 9, size: 1.25, balls: 120, lights: 38, seed: 12 }), -30, -34)
  const bt = h(board, 'tables')
  let boardKey = '', boardT = 0
  function drawBoard(dt) {
    boardT -= dt
    if (boardT > 0) return
    boardT = 0.25
    const rows = match.table ? match.table() : []
    const key = JSON.stringify([rows, match.scores, match.night && Math.floor(match.night.time), match.hold?.places.map((p) => [p.owner, p.contested, Math.round(p.level * 8)])])
    if (key === boardKey) return
    boardKey = key
    const hold = match.hold; if (match.night) { bh.innerHTML = `<b>${match.mode}</b><span>Wave ${match.night.wave} of ${match.night.waves}</span>`; bt.innerHTML = teamTable(rows, 'blue', '', TEAMS.blue, null, true) + nightStory(match); return }
    bh.innerHTML = `<b>${match.mode}</b>${hold ? `<div class="who">${hold.places.map((p) => `<div>${ball(p.letter)}<span>${p.name}</span></div>`).join('')}</div>` : ''}<span>First to ${match.scoreLimit} ${MODE[match.modeId].unit}</span>`
    if (hold) [...bh.querySelectorAll('.ball')].forEach((e, i) => setBall(e, hold.places[i]))
    bt.innerHTML = teamTable(rows, 'blue', match.scores.blue, TEAMS.blue, hold) + teamTable(rows, 'red', match.scores.red, TEAMS.red, hold)
  }

  // --- end of match ---
  let result = ''
  const words = () => RESULT[match.night?.reason] || RESULT[result || 'win'] // The Long Night has words of its own
  const end = h(root, 'end off'), fall = createFall(end), banner = h(end, 'banner'), rays = h(banner, 'rays'), crest = h(banner, 'crest'), word = h(banner, 'word', '<span class="sr"></span>'), wordT = word.firstChild, why = h(banner, 'why')
  // the word is painted when the match ends: gold with lights, coal, or ice
  const sign = (cls, size) => deco.add(word, cls, (s) => { const r = words(); return lettering(r.word, s, { size, face: r.face, lights: r.face === 'gold', depth: 4 + size * 0.055, seed: 17, icicles: r.face === 'gold' ? 0.6 : 1.1 }) }, 0, 0, true)
  const signs = [sign('big', 176), sign('small', 74)]
  const sheet = h(end, 'sheet off'), et = h(sheet, 'tables'), held = h(sheet, 'held off'), own = h(sheet, 'own'), facts = h(own, 'facts'), won = h(own, 'won'), hooks = h(won, 'hooks'), btns = h(sheet, 'btns')
  deco.add(won, 'garland', (s) => garland(610, 60, 21, s, { swags: 5, sag: 6, size: 0.95, balls: 0, lights: 30, seed: 23 }), -13, -26)
  const again = h(btns, 'btn main', 'Play again', 'button'), menu = h(btns, 'btn', 'Main menu', 'button')
  present(deco, again, 270, 41)
  // the result is on screen and no button has the focus: Enter starts the next match
  addEventListener('keydown', (e) => { if (e.code === 'Enter' && !e.repeat && opened && match.state === 'ended' && !e.target.closest?.('button')) { ctx.audio.play('ui.click'); onAgain() } })
  again.onclick = onAgain; menu.onclick = onMenu
  let opened = false, endT = 0
  function fillEnd() {
    const rows = match.finalTable || [], me = rows.find((r) => r.isPlayer) || {}, s = match.stats || { medals: {} }
    const hold = match.hold, all = rows.map((r) => ({ ...r, alive: true }))
    if (match.night) et.innerHTML = teamTable(all, 'blue', '', TEAMS.blue, null, true) + nightStory(match); else et.innerHTML = teamTable(all, 'blue', match.scores.blue, TEAMS.blue, hold) + teamTable(all, 'red', match.scores.red, TEAMS.red, hold)
    show(held, !!hold); if (hold) held.innerHTML = heldStrip(hold)
    const list = [['Accuracy', s.shots ? `${Math.round((s.hits / s.shots) * 100)}%` : '0%'], ['Kills per death', (me.kills / Math.max(1, me.deaths) || 0).toFixed(2)], ['Best streak', s.bestStreak], ['Headshots', s.headshots], ['Longest kill', s.longest ? `${Math.round(s.longest)} m` : 'None'], ['Damage dealt', Math.round(s.damage)]]
    if (match.night) list.splice(1, 1, ['Helped up', me.helped || 0]); if (hold) list.splice(4, 2, ['Places taken', me.takes || 0], ['Kills on guard', me.guards || 0])
    const got = Object.keys(MEDALS).filter((id) => s.medals[id])
    facts.innerHTML = list.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')
    setOn(won, 'many', got.length > 8)
    hooks.innerHTML = got.length ? got.map((id) => `<div class="m"><div class="badge">${icon(id)}</div><b>${s.medals[id]}</b><span>${MEDALS[id].name}</span></div>`).join('') : '<p>No baubles this time. Santa still believes in you.</p>'
  }
  events.on('match:state', ({ state }) => {
    opened = false; endT = 0; diedFor = 9; boardKey = ''
    show(end, state === 'ended'); show(sheet, false); setOn(end, 'open', false)
    if (state !== 'ended') return
    result = match.winner === null ? 'draw' : match.winner === player.team ? 'win' : 'loss'
    setText(wordT, words().word); setText(why, words()[match.endReason === 'time' ? 'time' : 'score'])
    crest.innerHTML = icon(result === 'win' ? 'star' : result === 'loss' ? 'red' : 'first')
    for (const s of signs) s.redo()
    fall.set(result === 'win' ? 'gold' : result === 'loss' ? 'ash' : 'snow'); fall.update(0)
    for (const r of ['win', 'loss', 'draw']) setOn(end, r, r === result)
    ctx.audio.play(result === 'loss' ? 'defeat' : 'victory')
  })

  return {
    get endOpen() { return opened },
    resize(u) { fall.resize(u) },
    update(dt) {
      const playing = match.state === 'playing' || match.state === 'countdown', paused = ctx.paused
      // death
      const dead = match.state === 'playing' && !player.alive && !paused
      if (dead) diedFor += dt
      const tab = playing && !paused && ctx.input.down('scoreboard')
      show(death, dead && diedFor > 0.5 && !tab)
      if (dead) {
        setStyle(death, 'opacity', clamp((diedFor - 0.5) / 0.25).toFixed(2))
        full = Math.max(full, match.respawnIn)
        bar(waitBar, 1 - match.respawnIn / (full || 1))
        const night = match.night, mate = night?.mate; setOn(death, 'night', !!night); setOn(death, 'slim', !!mate)
        if (night) { const l = night.us.filter(night.up).length; setHTML(waitT, mate ? `You are out until the wave is over. With <b>${mate.name}</b><kbd>X</kbd> next friend` : `Out until the wave is over. ${l === 1 ? 'One friend is' : `${l} friends are`} standing`) } else setText(waitT, `Back in the snow in ${match.respawnIn.toFixed(1)}`)
        setOn(now, 'can', match.canRespawn)
        ;['weapon1', 'weapon2', 'streak1', 'streak2'].forEach((a, i) => { if (cards[i] && ctx.input.pressed(a)) { match.setClass(cards[i].c.id); onClass(cards[i].c.id); ctx.audio.play('ui.click') } })
        const own = mix?.(); show(fifth, !!own?.made); setOn(pick, 'five', !!own?.made)
        if (own?.made) { setHTML(fifthGun, weaponIcon(own.mix.primary)); if (ctx.input.pressed('streak3')) { own.use(); onClass(own.mix.primary); ctx.audio.play('ui.click') } }
        const l = match.nextLoadout ?? ctx.loadout // a mix is not the ready-made class with the same gun
        for (const { c, e } of cards) setOn(e, 'on', !l.own && c.id === l.primary)
        setOn(fifth, 'on', !!l.own)
      }
      // scoreboard
      show(board, tab)
      if (tab) drawBoard(dt); else boardT = 0
      // end: the word first, then the full sheet
      if (match.state === 'ended') {
        endT += dt; fall.update(Math.min(dt, 0.05))
        const p = easeOut(clamp(endT / 0.5))
        setStyle(word, 'transform', opened ? 'none' : `scale(${(1.25 - 0.25 * p).toFixed(3)})`); setStyle(banner, 'opacity', p.toFixed(2))
        if (!opened && match.endedFor > 2.4) { opened = true; fillEnd(); signs[1].show(); setOn(end, 'open', true); show(sheet, true); freeMouse() }
        if (opened) setStyle(sheet, 'opacity', clamp((match.endedFor - 2.4) / 0.3).toFixed(2))
      }
    },
  }
}
