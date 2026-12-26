// More things for the close look (bench.mjs): WHAT=figure O='{"kind":"snowman"}'   WHAT=wraps O='{"list":[["g0",x,y,z,yaw,print,sheet,band],...],"lite":0}'
export default ({ T, g, mesh, group, o, info, tri, port }) => ({
  async figure() {
    const { loadModel } = await import('/src/shared/models.js'), B = await import('/src/world/baked.js'), F = await loadModel('figures'), parts = B.partsOf(F.parts), world = g.world.firWorld; info.push(Object.keys(parts).join(' '))
    const kinds = o.kind ? [o.kind] : ['snowman', 'nutcracker']; kinds.forEach((k, i) => { const geo = parts[k + (o.lite ? 'lite' : '')], m = B.bakedMaterial(B.pictures(F, k), world); info.push(`${k} ${tri(geo)}`); mesh(geo, (i - (kinds.length - 1) / 2) * 1.6, 0, m, null) })
  },
  async wraps() {
    const { loadModel } = await import('/src/shared/models.js'), B = await import('/src/world/baked.js'), W = await import('/src/world/wraps.js'), F = await loadModel('gifts'), kinds = W.wrapKinds(F, g.world.firWorld); for (const k in kinds) if (o.lite) kinds[k].full = kinds[k].lite
    const list = (o.list || [['g0', 0, 0, 0, 0, 0, 0, 0], ['bow', 0, 0.575, 0, 0.6, 0, 0, 0]]).map(([kind, x, y, z, yaw, print, sheet, band, s = 1], i) => ({ kind, look: [print, sheet, band, (i * 0.37) % 1], at: new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), new T.Vector3(s, s, s)) }))
    const q = B.createThings(list, kinds); q.group.traverse((m) => { if (m.isMesh) { if (m.name.endsWith('casting shadows')) m.layers.enable(0), m.visible = false; m.castShadow = true } }); q.update({ position: new T.Vector3(0, 1, 0), fov: 62 }); group.add(q.group); for (const k in kinds) info.push(`${k} ${tri(kinds[k].full)}/${tri(kinds[k].lite)}`)
  },
})
