// Settings and match choices, kept in localStorage when the browser allows it.
import { PRIMARIES } from '../shared/weaponData.js'
import { MODES } from '../match/index.js'
const KEY = 'breakwater.v1'
export const LIMITS = { sensitivity: [0.2, 4], fov: [50, 78], volume: [0, 1] }
const CHOICES = { quality: ['auto', 'low', 'medium', 'high'], difficulty: ['recruit', 'regular', 'veteran'], mode: Object.keys(MODES), primary: PRIMARIES }

export function loadSettings(ctx) {
  // every mode has limits of its own. The old scoreLimit and timeLimit from before there were two modes are left alone
  const choice = { mode: 'hold', difficulty: 'regular', primary: ctx.loadout.primary, limits: {} }
  let raw = {}
  try { raw = JSON.parse(localStorage.getItem(KEY)) || {} } catch { /* private window or damaged data: use the defaults */ }
  for (const k in LIMITS) if (Number.isFinite(raw[k])) ctx.settings[k] = Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], raw[k]))
  if (typeof raw.invertY === 'boolean') ctx.settings.invertY = raw.invertY
  // a quality given in the address wins over the saved one
  if (CHOICES.quality.includes(raw.quality) && !new URLSearchParams(location.search).has('q')) ctx.settings.quality = raw.quality
  for (const k in choice) if (CHOICES[k]?.includes(raw[k])) choice[k] = raw[k]
  for (const id in MODES) {
    const { scoreLimit, timeLimit, limits, times } = MODES[id], was = raw.limits?.[id] || {}
    choice.limits[id] = { scoreLimit: limits.includes(was.scoreLimit) ? was.scoreLimit : scoreLimit, timeLimit: times.includes(was.timeLimit) ? was.timeLimit : timeLimit }
  }
  return choice
}
export function saveSettings(ctx, choice) {
  const { sensitivity, fov, volume, invertY, quality } = ctx.settings
  try { localStorage.setItem(KEY, JSON.stringify({ sensitivity, fov, volume, invertY, quality, ...choice })) } catch { /* nothing to do: they last until the page closes */ }
}
/** The camera uses a vertical angle; players know the horizontal one on a 16:9 screen. */
export const toHorizontal = (v) => Math.round((2 * Math.atan(Math.tan((v * Math.PI) / 360) * (16 / 9)) * 180) / Math.PI)
export const toVertical = (hz) => (2 * Math.atan(Math.tan((hz * Math.PI) / 360) * (9 / 16)) * 180) / Math.PI
