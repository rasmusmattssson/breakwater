import * as THREE from 'three'
import { buildLayout } from './layout.js'
import { createRng } from '../core/rng.js'
import { bakeSurfaces, bakeNoise } from './bake.js'
import { createSurface, HAZE } from './surface.js'
import { Blocks } from './blocks.js'
import { createSky, createSun } from './sky.js'
import { createSigns } from './signs.js'
import { createFir } from './fir.js'
import { createContainers } from './containers.js'
import { bakeLight } from './gi.js'
import { unpack, unpackModels } from './pictures.js'
import { createGround } from './ground.js'
import { createWater } from './water.js'
import { createMirror, MIRROR_LAYER } from './mirror.js'
import { createHalos } from './backdrop.js'
import { createTop, createSnowfall } from './snow.js'
import { createBulbs } from './xmas.js'
import { createTrees } from './trees.js'
import { createWoodTrees, YOUNG } from './woods.js'
import { gateKind } from './gate.js'
import { buildFloor, floorMaterial } from './floor.js'
import { Builder } from './geo.js'
import { createThings, bakedMaterial, pictures, partsOf } from './baked.js'
import { createDeer } from './deer.js'
import { createGarlands } from './garlands.js'
import { createPrints } from './prints.js'
import { wrapKinds } from './wraps.js'
import { MODELS } from '../shared/models.js'
import { menuCamera } from './menu.js'
import { SUN, ARENA, VILLAGE } from './const.js'
import { createGlass } from './glass.js'
import { uStorm, createStormLook } from './storm.js'

/** Kind of surface and distances to the edges in half the bytes: with the village there is much more of both in the card's memory. */
const lighter = (g) => { if (globalThis.Float16Array) for (const k of ['aSurf', 'aEdge']) g.setAttribute(k, new THREE.BufferAttribute(new Float16Array(g.attributes[k].array), 4)) }

/** Everything that has its own baked pictures: shapes, material and how near the fine one is used. */
function thingKinds(world) {
  const out = wrapKinds(MODELS.gifts, world)
  for (const [key, names] of [['figures', ['snowman', 'nutcracker']], ['bear', ['teddy']]]) {
    const m = MODELS[key]; if (!m?.parts) continue; const parts = partsOf(m.parts)
    for (const n of names) if (parts[n]) out[n] = { full: parts[n], lite: parts[n + 'lite'], near: n === 'teddy' ? 5 : 10, thin: n === 'teddy' ? 0.035 : 0.06, material: bakedMaterial(pictures(m, n), world, n === 'teddy' ? { fuzz: 0.5 } : {}) }
  }
  for (const n of ['nutcracker', 'teddy']) if (out[n]) out[n + ' small'] = { ...out[n], full: out[n].lite, lite: out[n].lite, near: 0, far: 24, shadow: false, mirror: false } // on the shelves of the stalls
  for (const k of Object.keys(out)) if (/^g\d$/.test(k)) out[k + ' small'] = { ...out[k], near: 2.6, far: 26, shadow: false, mirror: false }
  const gate = gateKind(MODELS.portGate, world); if (gate) out.gate = gate
  if (out.bow) out['bow small'] = { ...out.bow, near: 2.4, far: 22 }
  return out
}

export default async function createWorld(ctx) {
  const t0 = performance.now(), marks = [], mark = (n) => marks.push(`${n} ${Math.round(performance.now() - t0)}`)
  const pics = unpackModels(['ship', 'portGate', 'woodFloor', 'fir', 'bear', 'gifts', 'figures']), port = MODELS.portSurfaces, skin = port?.color && { color: unpack(port.color.image), normal: unpack(port.normal.image), data: unpack(port.data.image) }; await pics.started; mark('pictures')
  const { renderer, scene } = ctx, rng = createRng(4242), root = new THREE.Group(); root.name = 'world'
  const signs = createSigns(); mark('signs')
  const lay = buildLayout(rng, VILLAGE ? (await import('./village.js')).buildVillage : null), town = lay.village; mark('layout')
  const tex = bakeSurfaces(renderer, port, 1024, skin); tex.noise = bakeNoise(renderer); tex.signs = signs; tex.fir = createFir(); mark('textures')
  const sky = createSky(renderer, SUN, tex.noise); mark('sky')
  scene.environment = sky.env; scene.environmentIntensity = 1; scene.fog = new THREE.FogExp2(0x31425f, 0.0065)
  tex.prints = createPrints()
  const top = createTop(renderer, lay.colliders, lay.K.covers), shared = { uHaze: { value: 0.0062 }, uTime: { value: 0 }, uTop: { value: top.texture }, uStorm, uBlow: { value: new THREE.Vector4() } }, surf = createSurface(tex, SUN, shared)

  const grid = bakeLight(renderer, SUN, lay.colliders, lay.lamps, top.texture, VILLAGE ? { min: [-46, -1.15, 34 - 102 * 88 / 72], max: [46, 10.35, 34], cells: [76, 10, 102], floor: 0.15 } : { min: [-46, -1.15, -54], max: [46, 10.35, 34], cells: [76, 10, 72], floor: 0.15 }) // the card works on it while the shapes are built; grid.next() twice

  const add = (name, geo, mat, { cast = false, receive = true, layer } = {}) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = cast; m.receiveShadow = receive; if (layer !== undefined) m.layers.set(layer); m.matrixAutoUpdate = false; root.add(m); return m }
  const main = surf.make(), G = lay.geo
  const blocky = surf.make(), blocks = (name, b, o) => { const m = new Blocks(b, blocky, o); if (VILLAGE) lighter(m.geometry); m.name = name; m.receiveShadow = true; root.add(m); return m }
  const solid = blocks('solid', G.solid), detail = blocks('detail', G.detail); solid.castShadow = true; solid.layers.enable(MIRROR_LAYER); const far = blocks('far', G.far, { cell: 40, mirrorFar: 1e9 }); far.receiveShadow = false; far.layers.enable(MIRROR_LAYER)
  const near = town && [blocks('village', town.K.g.solid), blocks('village detail', town.K.g.detail)]; if (near) { near[0].castShadow = true; const g = town.K.g.shadow.build(); add('village casting shadows', g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), { cast: true, receive: false, layer: 2 }); near[2] = blocks('village from afar', town.K.g.far, { cell: 40 }) }
  if (lay.K.lie) { const m = new Blocks(buildFloor(lay.K, new Builder()), floorMaterial(surf, MODELS.woodFloor), { cell: 12 }); m.name = 'floor of the woods'; m.receiveShadow = true; root.add(m) }
  const boxes = createContainers(lay.containers, surf, rng, !!MODELS.gifts?.parts); root.add(boxes.group)
  const cast = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); for (const [n, b] of [['props', G.shadow], ['containers', boxes.shadow]]) { const g = b.build(); add(n + ' casting shadows', g, cast, { cast: true, receive: false, layer: 2 }); add(n + ' in reflections', g, main, { layer: MIRROR_LAYER }) }
  const glass = createGlass(lay.colliders); root.add(glass.mesh); ctx.events.on('glass:break', glass.crack); ctx.events.on('glass:mend', glass.mend)
  mark('meshes')
  const puddles = createMirror(renderer, scene, 0, 0.5), sea = createMirror(renderer, scene, ARENA.water, 0.4)
  const ground = createGround(renderer, tex, SUN, shared, puddles, lay.colliders), water = createWater(renderer, tex, SUN, shared, sea); root.add(ground, water)
  const bulbs = createBulbs(lay.K.bulbs, shared); bulbs.layers.enable(MIRROR_LAYER)
  root.add(createHalos(lay.glows, shared), bulbs); sky.dome.layers.enable(MIRROR_LAYER); mark('ground')
  const sun = createSun(SUN, new THREE.Box3(new THREE.Vector3(-36, -1.7, -26), new THREE.Vector3(36, 9, 28))); root.add(sun, sun.target, sky.dome); const area = new THREE.Box3(new THREE.Vector3(-46, -1.7, VILLAGE ? -88 : -54), new THREE.Vector3(46, 9, 34)) // everything that throws a shadow worth seeing
  grid.next(); root.add(grid); mark('light')
  const firWorld = { sun: SUN, shared, haze: HAZE, noise: tex.noise, prints: tex.prints }, trees = createTrees(lay.K.firs, MODELS.fir, firWorld), woods = createWoodTrees(lay.K.woods, MODELS.fir, firWorld), young = createWoodTrees(lay.K.sprigs || [], MODELS.fir, firWorld, YOUNG); root.add(trees.group, woods.group, young.group); mark('trees')
  const garlands = createGarlands(lay.K.garlands, lay.K.garlandBalls, lay.K.bulbs, MODELS.fir, firWorld); root.add(garlands.group); mark('garlands')
  const things = createThings(lay.K.things, thingKinds(firWorld)); const deer = createDeer(lay.K.deer, firWorld, renderer, ctx.camera, scene); root.add(things.group, deer.group); mark('things')
  const life = town && (await import('./village-live.js')).mountVillage({ root, surf, shared, noise: tex.noise, ctx, look: town.look })
  await pics.ready; mark('unpacked')
  lay.hooks.ship?.mount?.({ root, surf, world: firWorld, tex, grid, top, renderer, scene, camera: ctx.camera, settings: ctx.settings }); mark('ship') // the warship's own meshes (ship-look.js)
  grid.next(); root.add(createSnowfall(rng, SUN, shared, grid)); mark('light again') // the flakes read the finished light
  if (trees.balls) { // the glass balls mirror the port as it is seen from the quay, all its lights included
    const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cube = new THREE.CubeCamera(0.3, 300, rt), pm = new THREE.PMREMGenerator(renderer); cube.position.set(-0.3, 4.6, 16.6); root.add(cube); trees.group.visible = false
    const old = renderer.shadowMap.autoUpdate, wipe = renderer.autoClear; renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; scene.add(root); root.updateMatrixWorld(true); cube.update(renderer, scene); scene.remove(root); renderer.shadowMap.autoUpdate = old; renderer.autoClear = wipe; trees.group.visible = true; root.remove(cube); const env = pm.fromCubemap(rt.texture).texture; rt.dispose(); pm.dispose(); for (const m of [...trees.balls, ...(garlands.balls || [])]) { m.envMap = env; m.envMapIntensity = 1.25 } mark('mirror balls')
  }
  renderer.toneMappingExposure = 1.62

  // the gun in your hands gets the same moon, and sky light that dims when you walk indoors
  const vs = new THREE.DirectionalLight(sun.color, SUN.intensity); vs.position.set(...SUN.dir).multiplyScalar(10); vs.name = 'sun'
  const fill = new THREE.HemisphereLight(0x8fb0e0, 0x6f86ac, 0.35); ctx.viewScene.add(vs, vs.target, fill)
  const storm = createStormLook(ctx, { sun, hand: vs, shared })
  const here = [0, 0, 0]; let seen = 1, tick = false
  const lightGun = (dt) => {
    const p = ctx.camera.position; if (!grid.boundingBox.containsPoint(p)) return
    grid.lightAt(p, here); const l = (here[0] + here[1] + here[2]) / 3; seen += (THREE.MathUtils.clamp(l / 0.55, 0.3, 1.5) - seen) * (1 - Math.exp(-dt * 6))
    ctx.viewScene.environmentIntensity = seen; const m = Math.max(here[0], here[1], here[2], 1e-3); fill.color.setRGB(here[0] / m, here[1] / m, here[2] / m); fill.intensity = 0.3 + l * 1.1
  }
  /** One small picture of everything there is, wherever it stands: shaders, shapes and pictures are ready before the match, or the first turn of the head would wait for them. */
  const warm = () => {
    const t = performance.now(), kept = [], rt = new THREE.WebGLRenderTarget(64, 40, { type: THREE.HalfFloatType }), old = renderer.getRenderTarget(), clear = renderer.autoClear
    root.traverse((o) => { kept.push([o, o.visible, o.frustumCulled, o.count, o.all]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh) o.count = Math.max(1, o.count); if (o.isBatchedMesh) o.all = true })
    puddles.refresh(); sea.refresh(); renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.render(scene, ctx.camera); renderer.setRenderTarget(old); renderer.autoClear = clear; rt.dispose()
    for (const [o, v, f, c, a] of kept) { o.visible = v; o.frustumCulled = f; if (o.isInstancedMesh) o.count = c; if (o.isBatchedMesh) o.all = a }
    pics.done(); console.info(`[world] everything drawn once in ${Math.round(performance.now() - t)} ms`)
  }
  /** Nobody pays for what the wood hides: from the port the village is plain boxes (its fine parts come back in a scope), and from its streets the small parts of the port go sooner. */
  const aside = (eye) => { const scope = ctx.camera.projectionMatrix.elements[5] > 2.6, fine = eye.z < -37 || scope && eye.z < 0; near[1].visible = fine; near[2].visible = !fine; life.group.children[0].visible = life.bell.visible = fine; down = eye.z < -56.5 && eye.y < 4.4 && !scope; detail.keen = down ? 0.45 : 1; north = fine ? -1e9 : -54.5; south = down ? -48 : 1e9; for (const m of garlands.group.children) { m.north = north; m.south = south } }
  let down = false, north = -1e9, south = 1e9
  let cold = true
  console.info(`[world] ${Math.round(performance.now() - t0)} ms (${marks.join(', ')}), ${lay.colliders.length} colliders, solid ${G.solid.triangles}, detail ${G.detail.triangles}, far ${G.far.triangles}, shadow ${G.shadow.triangles + boxes.shadow.triangles} tris, ${lay.lamps.length} lamps`)
  return { root, firWorld, trees, colliders: lay.colliders, bounds: lay.bounds, spawns: lay.spawns, ...lay.hooks, sun, grid, snowAt: top.snowAt, star: new THREE.Vector3(-0.35, 17.8, 12.12), update(dt) { if (cold && root.parent) { cold = false; warm() } shared.uTime.value += dt; storm.update(dt); sky.uniforms.uTime.value += dt; tick = !tick; const low = ctx.settings.quality === 'low'; const eye = ctx.camera.position; if (near) aside(eye); sun.follow(ctx.camera, area); if ((tick || !low) && eye.z > -36) puddles.refresh(); if (!down && (low ? !tick : tick || eye.z > 9)) sea.refresh(); lightGun(dt); trees.update(ctx.camera); woods.update(ctx.camera); young.update(ctx.camera); things.update(ctx.camera, north, south); boxes.update(ctx.camera); deer.update(ctx.camera); lay.hooks.ship?.update?.(dt, ctx.camera); life?.update(dt) }, menuCamera }
}
