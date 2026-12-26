import { WEAPONS } from '../shared/weaponData.js'

// Parts you can put on a gun, and what they do to its numbers. Only data: the menu, the player's guns, the view and the tests all read this.
// Every number in weaponData.js holds for the gun with its standard parts, so a gun without any choice is exactly the old gun.
//
// A sight: aim = seconds to raise it, fov = picture when aimed, move = added to the walking speed, moveAds / spreadAds = factors while aimed.
// Only the difference to the gun's own standard sight counts.
export const PARTS = {
  sight: {
    holo: { name: 'Holographic', text: 'A ring and a dot in a wide window. Easy to keep on a moving target.', aim: 0, fov: 45 },
    dot: { name: 'Red dot', text: 'One small dot in a short tube. Up a little sooner, with a little less zoom.', aim: -0.02, fov: 49 },
    iron: { name: 'Iron sights', text: 'Nothing in the way and nothing to carry. The fastest to raise, with the least zoom.', aim: -0.045, fov: 52, move: 0.015 },
    scope4: { name: '4x scope', text: 'Brings far targets close. Slow to raise, and you see little to the sides.', aim: 0.085, fov: 21, moveAds: 0.86, spreadAds: 0.55, lens: 'tube' },
    long: { name: 'Long scope', text: 'The most zoom there is. Hold Shift to hold your breath.', aim: 0.165, fov: 16, moveAds: 0.8, spreadAds: 0, lens: 'full', sway: true },
  },
  muzzle: {
    open: { name: 'Open', text: 'Full range. Everyone hears you, and enemies turn towards the sound.' },
    silencer: { name: 'Silencer', text: 'Enemies further away do not hear you and you make no mark on the map. Shorter range, a softer kick.', range: 0.74, recoil: 0.9, quiet: true },
  },
  mag: {
    std: { name: 'Standard', text: 'The magazine it was made for.' },
    big: { name: 'Bigger', text: 'More rounds before you must reload. Heavier: slower to reload, to raise and to run with.' },
  },
}
export const SLOTS = Object.keys(PARTS)

/** What fits on each gun. The first of every list is the standard part. big: what the bigger magazine changes. */
const FITS = {
  ar: { sight: ['holo', 'dot', 'iron', 'scope4'], muzzle: ['open', 'silencer'], mag: ['std', 'big'], big: { mag: 45, reserve: 180, reload: 0.35, aim: 0.035, move: -0.025 } },
  smg: { sight: ['dot', 'holo', 'iron'], muzzle: ['open', 'silencer'], mag: ['std', 'big'], big: { mag: 48, reserve: 192, reload: 0.35, aim: 0.035, move: -0.03 } },
  shotgun: { sight: ['iron', 'dot', 'holo'] },
  sniper: { sight: ['long', 'scope4'], muzzle: ['open', 'silencer'], mag: ['std', 'big'], big: { mag: 8, reserve: 32, reload: 0.4, aim: 0.05, move: -0.02 } },
  dmr: { sight: ['scope4', 'holo', 'dot', 'iron'], muzzle: ['open', 'silencer'], mag: ['std', 'big'], big: { mag: 22, reserve: 88, reload: 0.35, aim: 0.04, move: -0.02 } },
  lmg: { sight: ['iron', 'dot', 'holo', 'scope4'] },
  pistol: { sight: ['iron', 'dot'], muzzle: ['open', 'silencer'], mag: ['std', 'big'], big: { mag: 20, reserve: 60, reload: 0.25, aim: 0.025, move: -0.01 } },
}
/** The parts to choose from for one gun: { sight: [ids], muzzle: [ids], mag: [ids] }. A slot with nothing to choose is missing. */
export const optionsFor = (id) => Object.fromEntries(SLOTS.filter((s) => FITS[id]?.[s]?.length > 1).map((s) => [s, FITS[id][s]]))
/** A complete, valid set of parts. Unknown or missing parts become the standard ones. */
export function fitOf(id, parts) {
  const f = FITS[id] || {}, out = {}
  for (const s of SLOTS) { const all = f[s] || [{ sight: 'iron', muzzle: 'open', mag: 'std' }[s]]; out[s] = all.includes(parts?.[s]) ? parts[s] : all[0] }
  return out
}
export const isStandard = (id, parts) => { const a = fitOf(id, parts), b = fitOf(id); return SLOTS.every((s) => a[s] === b[s]) }

const round = (v, n = 1e4) => Math.round(v * n) / n
/**
 * The numbers of a gun with these parts on it: every field of WEAPONS[id], and
 *   fit    the parts        lens  'full' (scope picture over the whole screen), 'tube' (a scope you look through) or null
 *   scope  true when the picture sways and the breath can be held        quiet  true with a silencer
 */
export function statsOf(id, parts) {
  const b = WEAPONS[id], fit = fitOf(id, parts), own = PARTS.sight[fitOf(id).sight], s = PARTS.sight[fit.sight], same = s === own
  const d = { ...b, damage: b.damage, range: b.range, recoil: b.recoil, fit, lens: s.lens || null, scope: same ? !!b.scope : !!s.sway, quiet: false }
  if (!same) {
    d.adsTime = Math.max(0.09, b.adsTime + s.aim - own.aim); d.adsFov = s.fov
    d.move = b.move + (s.move || 0) - (own.move || 0); d.moveAds = b.moveAds * (s.moveAds ?? 1) / (own.moveAds ?? 1)
    d.spreadAds = own.spreadAds === 0 ? 0.0006 : b.spreadAds * (s.spreadAds ?? 1) / (own.spreadAds ?? 1)
  }
  const m = PARTS.muzzle[fit.muzzle]
  if (m.range) d.range = b.range.map((r) => round(r * m.range, 10))
  if (m.recoil) d.recoil = b.recoil.map((r) => r * m.recoil)
  d.quiet = !!m.quiet
  if (fit.mag === 'big') { const g = FITS[id].big; d.mag = g.mag; d.reserve = g.reserve; d.reload += g.reload; d.reloadEmpty += g.reload; d.adsTime += g.aim; d.move += g.move }
  for (const k of ['adsTime', 'move', 'moveAds', 'spreadAds', 'reload', 'reloadEmpty']) d[k] = round(d[k])
  return d
}

const c01 = (v) => Math.min(1, Math.max(0.05, v))
/** What a player wants to know about a gun: [name, 0..1 for a bar, the number in words]. More is always better. */
export function facts(d) {
  const near = d.damage[0] * d.pellets, kick = d.recoil[0] * d.rpm ** 0.6
  return [
    ['Damage', c01(Math.pow(Math.min(1, (d.damage[0] * Math.min(5, d.pellets)) / 100), 0.6)), d.pellets > 1 ? `up to ${near}` : `${d.damage[0]}`],
    ['Fire rate', c01(Math.pow(d.rpm / 950, 0.7)), d.auto ? `${(d.rpm / 60).toFixed(0)} a second` : `${(d.rpm / 60).toFixed(1)} a second`],
    ['Range', c01(Math.pow((d.range[0] + d.range[1]) / 190, 0.6)), `full to ${Math.round(d.range[0])} m`],
    ['Steadiness', c01(1.14 - kick * (1.02 - (d.steady || 0) * 0.5) - Math.min(0.1, d.spreadAds * 6)), d.steady ? 'Best crouched' : ''],
    ['Aiming speed', c01(1 - (d.adsTime - 0.06) / 0.5), `${d.adsTime.toFixed(2)} s`],
    ['Moving speed', c01((d.move * 0.6 + d.moveAds * 0.4 - 0.5) / 0.47), `${Math.round(d.move * 100)}%`],
    ['Reload', c01(1 - ((d.perShell ? d.reload * d.mag : d.reload) - 1) / 5.4), `${(d.perShell ? d.reload * d.mag : d.reload).toFixed(1)} s`],
    ['Magazine', c01(Math.pow(d.mag / 100, 0.5)), `${d.mag} rounds`],
  ]
}
