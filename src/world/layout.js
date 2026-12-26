import * as THREE from 'three'
import { createKit } from './kit.js'
import { installProps } from './props.js'
import { installIndustry } from './industry.js'
import { installWoods } from './woods.js'
import { installShip } from './ship.js'
import { ARENA, SHIP, WH, VILLAGE } from './const.js'
import { buildBackdrop } from './backdrop.js'
import { dress } from './dress.js'
import { PAPER } from './xmas.js'

// Where everything stands. x runs along the lanes (blue in the west, red in the east),
// z runs across them: a strip of woods in the north, then the port with rail siding, container yard, warehouse and quay,
// and a warship you can board beyond the quay edge.
//
//   z -53 ┌ woods: hill, sunken path, ridge ────────────┐
//   z -33 ├─ gap ────────── blown-open gate ───── gap ──┤
//         │ rail siding, watchtowers                    │
//
//   z -25 │ yard                                        │
//         │ row A containers (two are tunnels)          │
//         │ main corridor                               │
//         │ row B containers                            │
//   z  -8 │ office ─ connector ┌ warehouse ┐ connector ─ tank farm
//   z   8 │                    └───────────┘            │
//         │ quay (long lane)                            │
//   z  19 ├─ gangway ─ gangway ─ warship ─ gangway ─ gangway ─┤
export { ARENA, WH }
const H = Math.PI / 2

/** town: buildVillage of village.js, or nothing. */
export function buildLayout(rng, town = null) {
  const K = createKit(rng), P = installProps(K)
  installIndustry(K, P); installWoods(K, P); installShip(K, P)
  const { x: AX, n: AN, quay: AQ, water } = ARENA

  // --- ground, water and the edges of the playable space -------------------
  const back = VILLAGE ? 102 : 70; K.col(0, -0.5, (AQ - back) / 2, 190, 1, AQ + back, 'concrete', { minimap: false })
  K.col(0, water - 0.5, AQ + 60, 400, 1, 120, 'water', { minimap: false, blocksMove: false }) // whoever falls in is lost, not stuck
  K.col(0, -1.4, AQ - 0.25, 190, 1.6, 0.5, 'concrete', { minimap: false })
  P.perimeter()

  // --- container yard ------------------------------------------------------
  P.container({ x: -21.5, z: -21.4, len: 40, open: true }); P.container({ x: -24.4, z: -21.4, y: 2.6, len: 20 })
  P.container({ x: -10.5, z: -21.4, len: 20 }); P.container({ x: -10.3, z: -21.5, y: 2.6, len: 20, yaw: 0.03, gift: 3, tint: PAPER[1] })
  P.container({ x: 0, z: -21.4, len: 20, open: true })
  P.container({ x: 9.5, z: -20, len: 20, gift: 1, tint: PAPER[1] }) // never red paper at ground level: the enemy wears red
  P.container({ x: 21, z: -20, len: 40, open: true }); P.container({ x: 23.6, z: -20.05, y: 2.6, len: 20, gift: 2, tint: PAPER[2] })
  P.container({ x: -22.5, z: -14.4, len: 20 }); P.container({ x: -22.4, z: -14.4, y: 2.6, len: 20, gift: 4, tint: PAPER[0] })
  P.container({ x: -10.8, z: -14.4, len: 40 }); P.container({ x: -7.9, z: -14.35, y: 2.6, len: 20 })
  P.container({ x: 0, z: -14.4, len: 20, yaw: H, open: true })
  P.container({ x: 7.4, z: -13.6, len: 20, gift: 3, tint: PAPER[3] })
  P.container({ x: 19.1, z: -13.6, len: 40 }); P.container({ x: 22.1, z: -13.55, y: 2.6, len: 20, yaw: 0.02, gift: 5, tint: PAPER[1] })
  P.substation(0, -23.8, 0)
  P.crateStack(-13.9, -16.4, 0); P.x.giftPile(-8.6, -19.5, 0); P.palletGoods(-6.2, -16.3, 0, 1.0)
  P.crateStack(12.4, -15.6, 0); P.x.giftPile(5.6, -15.5, 0); P.x.giftPile(8.4, -18.1, 0, 1.0)
  P.barrels(-17.2, -16.4, 3); P.barrels(16.7, -18.1, 3)
  P.palletGoods(-19.6, -23.12, 0, 1.0); P.x.bigGift(-8.2, -24.1, 1.1, 0.3); P.palletGoods(13.6, -23.8, 0.2, 1.05); P.crateStack(7.4, -23.6, 0); P.x.bigGift(20.5, -23.9, 1.1, 0.2)
  P.drum(-6, -11.4, 0.5); P.drum(5.2, -10.9, 0); P.pallets(18.6, -10.7, 5, -0.2)
  P.lightMast(-4.6, -24.6); P.lightMast(24.6, -15.5); P.lightMast(-18.2, -12.4)

  // --- warehouse -----------------------------------------------------------
  P.warehouse(WH)
  P.rack(-4, 1.0, 0, 3); P.rack(5, -1.6, 0, 3)
  P.crateStack(-9.6, -2.6, 0.05); P.x.bigGift(-10.9, -1.2, 1.1, 0.2); P.x.giftPile(-7.8, 4.4, 0.1)
  P.crateStack(1.2, 3.9, 0.1); P.forklift(6.8, 2.6, 2.5)
  P.x.giftPile(9.4, -4.4, 0); P.x.bigGift(-0.6, -4.2, 1.1, 0.15); P.crateStack(0.9, -6.2, 0); P.palletGoods(-9.9, -6.4, 0.1, 1.05); P.barrels(9.6, 4.9, 3)
  P.crate(-2, -5.6, 1, 0.1, 3.3); P.x.giftPile(4.4, -6.9, 0, 0.95, 3.3)

  // --- west side: blue ------------------------------------------------------
  P.container({ x: -29, z: -11.6, len: 40, yaw: H }); P.container({ x: -29.05, z: -14.5, y: 2.6, len: 20, yaw: H })
  P.x.stall(-28.7, 0.2, 0, { name: 'cocoa', shop: 'shop1' })
  P.container({ x: -28.6, z: 9.2, len: 20, yaw: H, gift: 2, tint: PAPER[3] })
  P.trailer(-19.8, -3.6, 0.1, 1)
  P.jersey(-24, -8.4, 0.2); P.jersey(-24.2, 5.4, H - 0.1); P.crateStack(-16.4, 4.8, 0.15); P.x.giftPile(-15, -7, 0.1)
  P.drum(-23.4, 9.7, 1.2); P.barrels(-31.2, -4.8, 4); P.jersey(-33.4, 14.6, 0)

  // --- east side: red -------------------------------------------------------
  P.container({ x: 29, z: -10.2, len: 40, yaw: H }); P.container({ x: 29.05, z: -7.2, y: 2.6, len: 20, yaw: H })
  P.x.stall(28.7, 1.2, Math.PI, { name: 'ginger', shop: 'shop2', stripe: 0x1d5a3c })
  P.container({ x: 28.6, z: 10.1, len: 20, yaw: H })
  P.pipes(18.9, -3.6, 0.08); P.container({ x: 21.6, z: 4.9, len: 20, yaw: 0.06, gift: 1, tint: PAPER[1] })
  P.jersey(24, -7.6, -0.2); P.crateStack(24.6, -2.6, 0.1); P.x.giftPile(16.2, 6, 0.1); P.jersey(26.4, 6.6, H + 0.1)
  P.palletGoods(16, -7, -0.1, 1.05); P.drum(23.2, 10, 0.3); P.barrels(31.4, -3, 4); P.jersey(33.4, 15, 0)

  // --- quay ------------------------------------------------------------------
  P.craneQuay(-20.6, { z0: 6.9, z1: 17.4 }); P.craneQuay(20.6, { z0: 6.9, z1: 17.4, side: 1, label: 'qc2', color: 0xb8861c })
  P.container({ x: -0.4, z: 12.1, len: 20, gift: 3, tint: PAPER[4] }) // the big tree stands on this one (dress.js)
  P.jersey(-13.8, 13.2, H + 0.15); P.drum(-9.4, 16.1, 0.4); P.x.giftPile(-6, 14.2, 0.2, 1.05, 0, true)
  P.jersey(8.8, 14.6, H); P.crateStack(6.6, 13.9, 0.1); P.forklift(13.6, 12.2, -0.7)
  P.drum(18.3, 15.3, 1.1); P.jersey(23.6, 14.4, H - 0.1); P.x.giftPile(-18.4, 12.2, 0.1); P.crateStack(-24.6, 13.8, 0.05); P.x.bigGift(17, 10.7, 1.1, 0.3)
  P.lightMast(10.6, 9.4); P.lightMast(-13.4, 9.3)
  P.quayEdge()

  // --- the new ends of the port ------------------------------------------------
  // west: harbour office, log piles. east: tank farm, pipes. Containers and huts keep the spawns out of sight.
  P.fence(); P.track(); P.boxcar(-25, 0x6a5a3c); P.boxcar(25, 0x4a6a5c); P.flatWagon(-13.2, 0x2b4a78); P.tankWagon(13.2); P.buffer(-41.4, -1); P.buffer(41.4, 1)
  P.watchtower(-20.2, -31.35, -1); P.watchtower(20.2, -31.35, 1)
  P.office(); P.tankFarm()
  P.logs(-38.65, -31.68, 0.04); P.logs(-36.2, -24.6, 0.1); P.pipes(38.65, -31.68, H + 0.04); P.pipes(36.2, -24.6, H + 0.1)
  P.container({ x: -36.2, z: -17.6, len: 20, yaw: H }); P.container({ x: 36.2, z: -17.6, len: 20, yaw: H })
  P.hut(-36.8, 5.4, 0); P.hut(36.8, 5.4, Math.PI); P.container({ x: -37, z: 13.4, len: 20, yaw: H }); P.container({ x: 37, z: 13.4, len: 20, yaw: H })
  P.jersey(-36.6, -12.6, 0.1); P.jersey(36.6, -13.9, -0.1); P.jersey(-32.4, -20.6, H); P.jersey(32.4, -20.6, H); { const z = VILLAGE ? 13.1 : 13.6; P.jersey(-31.6, z, H - 0.2); P.jersey(31.6, z, H + 0.2) } // half a metre more to the lamp post: a body did not fit between them
  // behind the gate. With the village on they stand evenly, so that both teams walk equally far to place C (46 m; the steel leaves of the gate itself are turned, not mirrored).
  // Mind the bots' grid: at x 2.0 the west found no way between them and the pillar and walked 9 m further
  if (VILLAGE) { P.jersey(-1.6, -28.4, -0.25); P.jersey(1.6, -28.4, 0.25) } else { P.jersey(-1.6, -27.4, 0.3); P.jersey(1.6, -30.6, 0.25) }
  // tall things that cut the two long lanes beside the rails, so nobody sees from one end of the map to the other
  for (const s of [-1, 1]) { P.relay(s * 5.9, -30.9, 0, 2.3, 2.5); P.relay(s * 4.9, -26.1, 0, 2.2, 2.2, 2.2, false); P.relay(s * 5.2, 17.8, 0, 2.0, 1.9, 2.1, false) }
  for (const s of [-1, 1]) P.palletGoods(s * 15.6, 18.33, 0, 1.0) // fills the pocket between crane foot, quay edge and gangway: nobody could walk out of it
  P.cranePlatform(-20.6, -1); P.cranePlatform(20.6, 1)

  P.woods(); P.ship()
  for (const [x, z] of [[33.4, -14.9], [16.6, -24.8], [23.6, 0.6], [33.6, 10.4], [11.4, 16.9], [8.6, -25.6]]) for (const s of [-1, 1]) K.hooks.drops.push(new THREE.Vector3(s * x, 0, z))
  // the other two places to hold, on the same middle line as the ship (ship.js adds its own)
  const zone = (id, letter, name, x, z0, z1, y) => K.hooks.zones.push({ id, letter, name, box: new THREE.Box3(new THREE.Vector3(-x, -0.3, z0), new THREE.Vector3(x, y, z1)) })
  zone('warehouse', 'B', 'Warehouse', 6.5, -4.5, 4.5, 3); zone('gate', 'C', 'Forest gate', 6.5, -37.5, -28.5, 3)
  P.lanterns([[4.6, -40.6], [10, -43.2], [23.5, -42], [32, -36.2], [38.2, -46.4], [17, -50.2]])

  buildBackdrop(K, P); dress(K, P)

  // --- spawns ------------------------------------------------------------------
  // the direction is the one with the longest view (tools/world/yaws.mjs), so nobody starts with their nose against a container
  const list = [[-28.4, 1.57], [-22.4, 1.48], [-16.4, 0.61], [-11.4, 0.3], [-5, 0.2], [1.8, 2.88], [7.4, 2.88], [13, 0.2]]
  const at = (s) => list.map(([z, yaw]) => ({ position: new THREE.Vector3(s * 42.9, 0, z), yaw: s * yaw }))
  const spawns = { blue: at(-1), red: at(1) }
  const village = town?.() // after everything else, with a kit of its own: nothing above moves
  if (village) {
    for (const k of ['colliders', 'containers', 'lamps', 'glows', 'covers', 'woods', 'things', 'deer', 'bulbs', 'garlands', 'garlandBalls', 'firs']) for (const o of village.K[k] || []) K[k].push(o)
    for (const k of ['ladders', 'ziplines', 'drops']) K.hooks[k].push(...village.K.hooks[k]); for (const k of ['boxes', 'banks']) K.lie[k].push(...village.K.lie[k]); K.lie.inside = village.K.lie.inside; K.sprigs.push(...(village.K.sprigs || []))
    for (const t of ['blue', 'red']) spawns[t].push(...village.spawns[t]); K.hooks.zones.find((z) => z.id === 'gate').other = village.square; K.hooks.bell = village.look.bell
  }
  return { K, colliders: K.colliders, containers: K.containers, geo: K.g, lamps: K.lamps, glows: K.glows, P, village, spawns, hooks: K.hooks, bounds: new THREE.Box3(new THREE.Vector3(-AX - 0.4, -2, AN), new THREE.Vector3(AX + 0.4, 9, SHIP.z1)) }
}
