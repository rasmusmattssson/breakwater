// The arms in the real map: with the sun from behind, against the sun, in the shade outdoors and indoors.
//   GUN=ar SET=hip,ads,reload@.4 AT=sun,shade DIR=shots/hands/wip node tools/shot.mjs --port 5214 --size 1200x675 --dpr 2 --query "auto=1&manual=1&bots=0&god=1" --script tools/hands/light.mjs
import base from '../weapons/fp.mjs'
const PLACE = { sun: [-10.2, 0, 11, 0.75], against: [-10.2, 0, 11, -2.4], shade: [-18.2, 0, -4.2, 0.4], inside: [4.2, 0, 1.4, 0.4] }
export default async (api) => {
  const dir = process.env.DIR || 'shots/hands/wip'
  for (const at of (process.env.AT || 'sun,shade').split(',')) {
    // the same pictures as fp.mjs, but every spawn lands on this spot
    await api.run((p) => { const g = window.__game, a = g.actors, s = (a.__spawn ??= a.spawn.bind(a)); a.spawn = (who, o = {}) => (who === g.player.actor ? s(who, { ...o, position: new g.THREE.Vector3(p[0], p[1], p[2]), yaw: p[3] }) : s(who, o)); document.getElementById('ui').style.visibility = 'hidden' }, PLACE[at])
    process.env.TAG = `-${at}`; process.env.DIR = dir; await base(api)
  }
}
