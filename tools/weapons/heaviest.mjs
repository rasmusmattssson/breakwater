// The heaviest views of the whole map, 15 soldiers in front of the camera, with the heaviest gun in the hands.   GUN=lmg PART=0/2
//   node tools/shot.mjs --port 5223 --query "auto=1&manual=1&seed=7&god=1&bots=15" --script tools/weapons/heaviest.mjs
import flight from '../world/flight.mjs'
export default async (t) => {
  console.log('in the hands: ' + await t.run((id) => { const g = window.__game; if (id === 'snowball' || id === 'firework') g.weapons.giveSpecial(id); else g.weapons.setLoadout({ primary: id, secondary: 'pistol', parts: { [id]: { sight: 'scope4' } }, own: true }); g.step(2); let n = 0; g.weapons.view.rig.traverseVisible((o) => { if (o.isMesh) n += (o.geometry.index || o.geometry.attributes.position).count / 3 * (o.isInstancedMesh ? o.count : 1) }); return `${g.weapons.current.id}, ${Math.round(n)} triangles with hands` }, process.env.GUN || 'lmg'))
  await flight(t)
}
