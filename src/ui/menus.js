import { WEAPONS } from '../shared/weaponData.js'
import { DIFFICULTIES, MODES, OFFERED } from '../match/index.js'
import { h, setText, setOn, show, bar, clamp } from './dom.js'
import { weaponIcon, icon, bow } from './icons.js'
import { lettering, garland, snowCap } from './draw.js'
import { createFall } from './snow.js'
import { weaponName, TITLE, SUB, PAUSED, HINTS, MODE } from './names.js'
import { LIMITS, toHorizontal, toVertical } from './settings.js'
import { createMix, createMixPage, partsText } from './loadout.js'

// keys first: everything works without a mouse button
const CONTROLS = [
  ['W A S D', 'Move'], ['Trackpad  Mouse', 'Look around'], ['F  Left Option  Click', 'Fire'], ['E  Right click', 'Aim (tap E to stay aimed)'],
  ['Shift', 'Sprint'], ['Space', 'Jump'], ['C  Ctrl', 'Crouch, or slide from a sprint'], ['Z', 'Lie down and crawl, or get up'], ['R', 'Reload'],
  ['Q  1  2  Wheel', 'Swap weapon'], ['G', 'Throw a grenade'], ['V', 'Knife'], ["X", "Zipline, ship's guns, help a friend up"], ['F', 'Respawn sooner, when you are down'], ['Tab', 'Scoreboard'], ['Esc', 'Pause'],
]
const GIFTS = { uav: 'Shows every enemy on the map for 15 seconds.', airstrike: 'You pick a line on the map. Presents fall on it and explode.', broadside: 'The ship shoots six giant glass baubles at the enemy.' }

/** The main button: a present with a ribbon, a bow and snow on top. w = its width in u. */
export function present(deco, el, w, seed) {
  h(el, 'band', '', 'span'); el.insertAdjacentHTML('beforeend', bow('gold'))
  return deco.add(el, 'cap', (s) => snowCap(w, 30, 17, s, { seed, depth: 9, hang: 0.75, from: 2, to: w - 2 }), 0, -17)
}

/** Bars for the class cards, worked out from the weapon numbers so they follow any tuning. */
function bars(d) {
  return [
    ['Damage', Math.pow(Math.min(1, (d.damage[0] * Math.min(5, d.pellets)) / 100), 0.6)],
    ['Fire rate', Math.pow(d.rpm / 950, 0.7)],
    ['Range', Math.pow((d.range[0] + d.range[1]) / 180, 0.6)],
    ['Hip fire', 1 - d.spreadHip / 0.1],
    ['Mobility', (d.move * 0.6 + d.moveAds * 0.4 - 0.6) / 0.4],
  ].map(([k, v]) => [k, clamp(v, 0.06, 1)])
}

// Main menu and pause menu: the same shell with other buttons.
export function createMenus(ctx, root, deco, { choice, onPlay, onFilm, onResume, onQuit, onSettings }) {
  const { match, settings } = ctx
  const shell = h(root, 'shell off')
  shell.tabIndex = -1
  const left = h(shell, 'left'), brand = h(left, 'brand')
  const title = h(brand, 'title', '<span class="sr"></span>', 'h1'), titleT = title.firstChild, sub = h(brand, 'sub', '', 'p')
  deco.add(title, 'word', (s) => lettering(TITLE, s, { face: 'ivory', maxW: 600, depth: 12 }))
  const paused = deco.add(title, 'paused', (s) => lettering('Paused', s, { face: 'ivory', depth: 12, seed: 9 }), 0, 0, true)
  const nav = h(left, 'nav', '', 'nav')
  const go = h(left, 'btn main go', '<span></span><i class="wait track candy"><i class="fill"></i></i>', 'button'), goT = go.querySelector('span'), goBar = go.querySelector('.fill')
  present(deco, go, 300, 21)
  const film = h(left, 'btn quit film', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.2v17.6L20.5 12z"/></svg>Watch the opening film', 'button')
  const quit = h(left, 'btn quit', 'Quit match', 'button')
  const panel = h(shell, 'panel')
  deco.add(panel, 'garland', (s) => garland(innerWidth <= 1100 ? 760 : innerWidth <= 1420 ? 800 : 860, 92, 30, s, { swags: 4, sag: 12, size: 1.35, balls: 112, lights: 36, seed: 4 }), -30, -38)
  const fall = createFall(shell); fall.set('snow')
  let mode = 'menu', tab = 'match', sure = 0
  const refresh = [] // functions that bring the controls in line with the settings

  const seg = (parent, label, options, get, set, note) => {
    const r = h(parent, 'set', `<label>${label}</label>`), box = h(r, note ? 'seg two' : 'seg'), n = note && h(r.firstChild, 'note', '', 'span')
    const bs = options.map(([v, t]) => { const b = h(box, '', t, 'button'); b.onclick = () => { set(v); sync() }; return [v, b] })
    refresh.push(() => { for (const [v, b] of bs) { setOn(b, 'on', v === get()); b.setAttribute('aria-pressed', v === get()) } if (n) setText(n, note(get())) })
    return r
  }
  const slider = (parent, label, min, max, stepBy, get, set, fmt) => {
    const r = h(parent, 'set', `<label>${label}</label>`), i = h(r, '', '', 'input'), out = h(r, 'val')
    Object.assign(i, { type: 'range', min, max, step: stepBy }); i.setAttribute('aria-label', label)
    const paint = () => { setText(out, fmt(get())); i.style.setProperty('--p', `${((i.value - min) / (max - min)) * 100}%`) }
    i.oninput = () => { set(Number(i.value)); paint(); onSettings(false) }
    i.onchange = () => onSettings(true)
    refresh.push(() => { i.value = get(); paint() })
  }

  // --- pages ---
  const pages = {}, page = (id, name, hidden) => { const e = h(panel, `page ${id} off`, `<h2>${name}</h2>`), b = hidden ? null : h(nav, '', icon('star') + name, 'button'); if (b) b.onclick = () => open(id); pages[id] = { e, b }; return e }
  const pm = page('match', 'Match')
  const about = h(pm, 'later')
  seg(pm, 'Mode', OFFERED.map((id) => MODES[id]).map((o) => [o.id, `${o.name}<small>${MODE[o.id].small}</small>`]), () => choice.mode, (v) => { choice.mode = v; onSettings(true) }, (v) => MODE[v].note)
  seg(pm, 'Enemies', Object.entries(DIFFICULTIES).map(([k, d]) => [k, `${d.name}<small>${d.level}</small>`]), () => choice.difficulty, (v) => { choice.difficulty = v; onSettings(true) }, (v) => HINTS[v])
  // each mode keeps limits of its own; only those of the chosen one are shown
  for (const o of Object.values(MODES)) {
    if (!o.limits.length) continue // the Long Night ends when it ends
    const l = choice.limits[o.id], rows = [
      seg(pm, 'Score limit', o.limits.map((n) => [n, `${n}`]), () => l.scoreLimit, (v) => { l.scoreLimit = v; onSettings(true) }),
      seg(pm, 'Time limit', o.times.map((n) => [n, `${n / 60} min`]), () => l.timeLimit, (v) => { l.timeLimit = v; onSettings(true) })]
    refresh.push(() => rows.forEach((r) => show(r, choice.mode === o.id)))
  }
  refresh.push(() => setText(about, MODE[choice.mode].later))
  const mine = h(pm, 'carry', '', 'button'); mine.onclick = () => open(mix.used ? 'mix' : 'class')
  const mix = createMix(ctx)

  const pc = page('class', 'Class'), later = h(pc, 'later'), grid = h(pc, 'grid')
  const cards = (match.classes || []).map((c) => {
    const d = WEAPONS[c.id], e = h(grid, 'card', `<i class="wrap"></i>${bow('red')}<header><b>${c.name}</b><span>${c.text}</span></header>${weaponIcon(c.id)}<div class="gunline"><b>${weaponName(c.id)}</b><span>${d.mag} rounds</span></div><div class="bars">${bars(d).map(([k, v]) => `<span>${k}</span><div class="track"><div class="fill" style="transform:translateX(${((v - 1) * 100).toFixed(1)}%)"></div></div>`).join('')}</div>`, 'button')
    e.onclick = () => { choice.primary = c.id; match.setClass(c.id); onSettings(true); sync() }
    return [c, e]
  })
  // the fifth one is yours: the card carries it, the button on it opens the page where it is made
  const own = h(pc, 'yours'), ownUse = h(own, 'card', '', 'button'), ownEdit = h(own, 'btn', '', 'button')
  ownUse.onclick = () => { if (mix.made) { mix.use(); choice.primary = mix.mix.primary; onSettings(true); sync() } else ownEdit.click() }
  ownEdit.onclick = () => {
    const l = match.nextLoadout ?? ctx.loadout; if (!mix.made) mix.set({ primary: l.primary, secondary: l.secondary }); else mix.use() // the first time it starts as what you carry now
    choice.primary = mix.mix.primary; onSettings(true); open('mix')
  }
  h(pc, 'kit', `Every class also carries the ${weaponName('pistol')} pistol. Two frag grenades and a knife are always with you.`)

  const px = page('mix', 'Your own mix', true), mixPage = createMixPage(ctx, px, { store: mix, onChange() { choice.primary = mix.mix.primary; onSettings(true); sync() } })

  const ps = page('settings', 'Settings')
  slider(ps, 'Look sensitivity', ...LIMITS.sensitivity, 0.05, () => settings.sensitivity, (v) => { settings.sensitivity = v }, (v) => v.toFixed(2))
  slider(ps, 'Field of view', toHorizontal(LIMITS.fov[0]), toHorizontal(LIMITS.fov[1]), 1, () => toHorizontal(settings.fov), (v) => { settings.fov = toVertical(v) }, (v) => `${v}°`)
  slider(ps, 'Volume', 0, 100, 1, () => Math.round(settings.volume * 100), (v) => { settings.volume = v / 100 }, (v) => `${v}%`)
  seg(ps, 'Vertical look', [[false, 'Normal'], [true, 'Inverted']], () => settings.invertY, (v) => { settings.invertY = v; onSettings(true) })
  seg(ps, 'Picture quality', [['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], () => settings.quality, (v) => { settings.quality = v; onSettings(true) })

  const pk = page('controls', 'Controls')
  h(pk, 'keys', CONTROLS.map(([k, t]) => `<div><span>${k.split('  ').map((x) => `<kbd>${x}</kbd>`).join(' ')}</span><span>${t}</span></div>`).join(''))
  h(pk, 'gifts', `<p>Presents for kills in one life</p>${(match.streaks || []).map((s) => `<div>${icon(s.id)}<b>${s.name}</b><kbd>${s.key}</kbd><i>${s.kills} kills</i><span>${GIFTS[s.id]}</span></div>`).join('')}`)

  // --- behaviour ---
  go.onclick = () => (mode === 'menu' ? onPlay() : onResume())
  film.onclick = () => onFilm()
  quit.onclick = () => { if (sure > 0) { sure = 0; onQuit() } else { sure = 3; setText(quit, 'Quit? Press again') } }
  shell.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && tab === 'mix') { open('class'); ownEdit.focus({ focusVisible: false }) } else if (e.code === 'Escape' && tab !== first()) open(first())
    if (e.code.startsWith('Arrow') && !(e.target.type === 'range' && /Left|Right/.test(e.code))) walk(e)
    if (e.code === 'Enter' && e.target === shell) go.click()
  })
  /** Arrow keys go to the nearest button that way, so the whole menu works from the keyboard. */
  function walk(e) {
    e.preventDefault()
    const all = [...shell.querySelectorAll('button,input')].filter((b) => b.offsetParent), here = all.includes(e.target) ? e.target : null
    if (!here) { (pages[tab].b || pages[tab].e.querySelector('.on') || pages[tab].e.querySelector('button')).focus({ focusVisible: true }); return }
    const a = here.getBoundingClientRect(), side = /Left|Right/.test(e.code), way = /Right|Down/.test(e.code) ? 1 : -1; let best = null, least = 1e9
    for (const b of all) {
      const r = b.getBoundingClientRect(); if (b === here) continue
      const [a0, a1, r0, r1, p0, p1, q0, q1] = side ? [a.left, a.right, r.left, r.right, a.top, a.bottom, r.top, r.bottom] : [a.top, a.bottom, r.top, r.bottom, a.left, a.right, r.left, r.right]
      const ahead = way > 0 ? r0 - a1 : a0 - r1; if (ahead < -4) continue
      const apart = Math.max(0, q0 - p1, p0 - q1), off = Math.abs((q0 + q1) / 2 - (p0 + p1) / 2), cost = Math.max(0, ahead) + apart * 3 + off * 0.2
      if (cost < least) { least = cost; best = b }
    }
    best?.focus({ focusVisible: true })
  }
  const first = () => (mode === 'menu' ? 'match' : 'class')
  function open(id) { tab = id; for (const k in pages) { show(pages[k].e, k === id); if (pages[k].b) setOn(pages[k].b, 'on', k === (id === 'mix' ? 'class' : id)) } sync(); if (document.activeElement !== shell && !document.activeElement?.offsetParent) shell.focus({ preventScroll: true }) } // the button that was pressed may be gone now
  function sync() {
    for (const f of refresh) f(); if (mode === 'menu') setText(sub, SUB[choice.mode] || SUB.hold)
    const l = match.nextLoadout ?? ctx.loadout, yours = mix.used, now = yours ? '' : l.primary, m = mix.mix
    for (const [c, e] of cards) { setOn(e, 'on', c.id === now); e.setAttribute('aria-pressed', c.id === now) }
    const c = match.classes?.find((x) => x.id === now)
    if (c) mine.innerHTML = `${weaponIcon(c.id)}<span><b>${c.name}</b>${weaponName(c.id)} and ${weaponName('pistol')}</span><em>Change class</em>`
    if (yours) mine.innerHTML = `${weaponIcon(l.primary)}<span><b>Your own mix</b>${weaponName(l.primary)} and ${weaponName(l.secondary)}</span><em>Change it</em>`
    setOn(ownUse, 'on', yours); ownUse.setAttribute('aria-pressed', yours); setOn(ownUse, 'empty', !mix.made); setText(ownEdit, mix.made ? 'Change it' : 'Put it together')
    ownUse.innerHTML = `<i class="wrap"></i>${bow('red')}<header><b>Your own mix</b><span>${mix.made ? 'Kept until next time' : 'Any main gun, any side arm, and the parts you like'}</span></header>` + (mix.made ? [m.primary, m.secondary].map((id) => `<div class="one">${weaponIcon(id)}<span><b>${weaponName(id)}</b>${partsText(id, m.parts[id])}</span></div>`).join('') : '')
    mixPage.sync(tab === 'mix')
    setText(later, mode === 'pause' && match.nextLoadout ? 'You get this at your next spawn.' : 'Pick your present. You can change it again after every life.')
  }
  return {
    mix,
    get mode() { return shell.classList.contains('off') ? null : mode },
    open(m) {
      mode = m
      setOn(shell, 'pause', m === 'pause'); show(shell, true); show(pages.match.b, m === 'menu'); show(quit, m === 'pause'); show(film, m === 'menu' && !!ctx.intro?.available)
      setText(titleT, m === 'menu' ? TITLE : 'Paused'); if (m === 'pause') paused.show(); setText(goT, m === 'menu' ? 'Play' : 'Resume')
      setText(sub, m === 'menu' ? SUB[choice.mode] || SUB.hold : PAUSED)
      sure = 0; setText(quit, 'Quit match'); open(first()); shell.focus({ preventScroll: true })
    },
    close() { show(shell, false) },
    focus() { shell.focus({ preventScroll: true }) },
    /** 0..1 while the browser still refuses the mouse, null otherwise. */
    waiting(p) { setOn(go, 'busy', p !== null); setText(goT, p !== null ? (mode === 'menu' ? 'Starting' : 'Resuming') : mode === 'menu' ? 'Play' : 'Resume'); bar(goBar, p ?? 0) },
    resize(u) { fall.resize(u); mixPage.resize() },
    update(dt) { if (shell.classList.contains('off')) return; fall.update(Math.min(dt, 0.05)); if (mode === 'menu') show(film, !!ctx.intro?.available); if (sure > 0 && (sure -= dt) <= 0) setText(quit, 'Quit match') },
  }
}
