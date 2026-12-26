// The village north of the woods. ?village=0 in the address gives the map without it.
export const VILLAGE = new URLSearchParams(globalThis.location?.search || '').get('village') !== '0'
// Half width, north edge of the woods, the fence between woods and port, the quay edge, the sea.
export const ARENA = { x: 45, n: VILLAGE ? -85 : -53, fence: -33, quay: 19, water: -1.7 }
/** The warship: half length, sides, heights of its three decks, where it starts to narrow (taper) and half its width at the ends (tip). */
export const SHIP = { x: 40, z0: 20.5, z1: 32.5, y: 2.2, up: 4.9, bridge: 7.4, taper: 31, tip: 2.5 }
/** Trees that stand where people walk, and the two small gaps in the fence. */
export const WOODS = { n: -53, trees: 46, gaps: [-32, 32] }
/** The village: wall and hedge between it and the woods (z), the ways through (middle of each, half as wide), the ice. */
export const TOWN = { wall: -54.2, back: -56, gates: [-24.5, 0, 24.5], half: 2.2, slope: 1.7, ice: { x: 8, z0: -67.6, z1: -58.6 } }
export const WH = { x: 13, z: 8, eaves: 5.8, ridge: 7.5, floor2: 3.3 } // half sizes of the warehouse
// Christmas Eve, blue hour. The light with shadows is the moon, over the sea in the south-east;
// the last warm strip of the day lies along the horizon in the west, at the far end of the quay.
const el = 33 * Math.PI / 180, az = 47 * Math.PI / 180, dusk = 160 * Math.PI / 180
export const SUN = { dir: [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)], dusk: [Math.cos(dusk), Math.sin(dusk)], color: [0.60, 0.78, 1], intensity: 1.35, get power() { return this.color.map((c) => c * this.intensity) } }
/** The area of the map that is looked at from straight above: how high the highest thing is, so snow knows where it can fall. */
export const TOP = VILLAGE ? { x: -50, z: -89, w: 100, d: 126, cut: 11, slim: true } : { x: -50, z: -57, w: 100, d: 94, cut: 11 }
