import * as THREE from 'three'
import { SoldierSkeleton, B, BIND } from './rig.js'
import { buildSoldier, VARIANTS } from './outfit.js'
import { createDetailTexture, createCamoTexture } from './textures.js'
import { createSoldierMaterial } from './material.js'
import { blenderLooks, blenderScout, closed } from './blender.js'
import { createWornMaterial } from './worn.js'
import { blenderHeads, createHeadMaterial, Face, PEOPLE } from './head.js'
import { loadWeapons, gunSpec } from './gun.js'
import { Animator } from './anim.js'
import { Ragdoll } from './ragdoll.js'
import { createNutcrackerBodies } from './nutcracker.js'
import { createGlints } from './glint.js'
import { WEAPONS } from '../shared/weaponData.js'

const IDLE = { aim: 0, tense: 0, alive: true }
const NEAR = 3 // metres within which a face casts its own fine shadow
const LITE = 12, FULL = 10.5, SWAP = 0.25 // metres where the light version takes over and gives back (at the normal field of view), seconds to cross over
const WHO = { blue: [0, 2, 1, 5, 3, 4], red: [1, 3, 5, 4, 2, 0] } // who comes first in each team (PEOPLE, head.js): men and women, light and dark skin on both sides
const MAX_CORPSES = 7, CORPSE_TIME = 8, FADE = 0.9, LIVE = 11

export default async function createSoldiers(ctx) {
  const { scene, events } = ctx, t0 = performance.now()
  await loadWeapons()
  const detail = createDetailTexture(), camo = { blue: createCamoTexture('blue'), red: createCamoTexture('red') }
  const cloth = (o) => made ? createWornMaterial({ ...o, camo: camo[o.team], baked: made.baked }) : createSoldierMaterial({ ...o, detail, camo: camo[o.team] })
  const bare = new URLSearchParams(location.search).has('bare') // ?bare: nothing on the heads, to look at the faces
  const faces = blenderHeads({ bare }), made = faces && blenderLooks({ bare }), looks = made?.looks || {}; if (!made) for (const team of ['blue', 'red']) looks[team] = VARIANTS[team].map((_, i) => buildSoldier(team, i))
  const white = made && blenderScout({ bare }), snow = white && createCamoTexture('snow') // the marksman in the woods (actor.kind 'scout') has clothes of his own
  const root = new THREE.Group(); root.name = 'soldiers'; scene.add(root)
  scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) o.shadow.camera.layers.enable(2) }) // the real map does this itself, the stand-in yard does not
  const pool = [], bodies = [], live = new Map(), corpses = [], count = { blue: 0, red: 0 }
  const stats = { ms: 0, updates: 0 }

  // ---------- bodies: skeleton + skinned mesh + gun + animator + ragdoll, reused for ever ----------
  function makeBody() {
    const skel = new SoldierSkeleton(), mats = {}
    for (const team of ['blue', 'red']) mats[team] = cloth({ team, seed: bodies.length + 1, tint: 0.94 + (bodies.length * 0.37 % 1) * 0.12 })
    mats.red.userData.u.uFade = mats.blue.userData.u.uFade // one fade per soldier, body and head
    const mesh = new THREE.SkinnedMesh(looks.blue[0], mats.blue); mesh.bind(skel, new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true
    mesh.matrixAutoUpdate = false; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.35); mesh.visible = false
    if (made) mesh.onBeforeRender = () => closed(mesh.geometry, b.fist) // b.fist = true: the left hand is a fist. In the game both hands stay on the gun, so only the film may want it
    let head = null, face = null
    if (faces && made) { // the head is a mesh of its own on the same skeleton, a child of the body: hidden, moved and faded together
      head = new THREE.SkinnedMesh(faces.heads[0], createHeadMaterial(faces, mats.blue.userData.u)); head.bind(skel, new THREE.Matrix4()); head.matrixAutoUpdate = false
      head.boundingSphere = mesh.boundingSphere; head.castShadow = head.receiveShadow = true; head.name = 'head'; mesh.add(head)
      head.onBeforeShadow = () => head.geometry.setDrawRange(0, head.geometry.userData.skin); head.onAfterShadow = () => head.geometry.setDrawRange(0, Infinity) // hair and lashes would cast solid strips
      face = new Face(head.material, bodies.length * 0.61)
    }
    let lite = null
    if (head) { // few triangles: seen far away, and always the one that casts the shadow (layer 2 is seen by shadows only)
      const fadeIn = { value: 0 }, m = {}; for (const team of ['blue', 'red']) { m[team] = cloth({ team }); Object.assign(m[team].userData.u, mats[team].userData.u, { uFade: fadeIn }) }
      const part = (g, mat, name) => { const o = new THREE.SkinnedMesh(g, mat); o.bind(skel, new THREE.Matrix4()); o.matrixAutoUpdate = false; o.boundingSphere = mesh.boundingSphere; o.castShadow = o.receiveShadow = true; o.name = name; o.layers.set(2); mesh.add(o); return o }
      const hm = createHeadMaterial(faces, mats.blue.userData.u); Object.assign(hm.userData.u, head.material.userData.u, { uFade: fadeIn })
      lite = { mats: m, fade: fadeIn, body: part(made.lite.blue[0], m.blue, 'lite'), head: part(faces.lite[0], hm, 'lite head'), far: false, x: 0 }
    }
    const gun = new THREE.Group(); gun.visible = false; root.add(mesh, gun)
    const b = { mesh, head, face, lite, who: 0, skel, mats, gun, spec: null, anim: new Animator(skel, bodies.length * 0.61), rag: new Ragdoll(skel), actor: null, skip: 0, owed: 0, age: 0 }
    bodies.push(b)
    return b
  }
  for (let i = 0; i < LIVE + MAX_CORPSES; i++) pool.push(makeBody())
  const nuts = createNutcrackerBodies(ctx, root) // for one life a bot may be a nutcracker (actor.kind): another body, nothing of a soldier in it
  const glints = createGlints(ctx, root) // the light in a sniper's scope
  /** Which person this is. */
  function wear(b, who) { if (!b.head) return; b.who = who % faces.heads.length; b.head.geometry = faces.heads[b.who]; b.lite.head.geometry = faces.lite[b.who]; b.head.material.userData.u.uIris.value.set(PEOPLE[b.who].iris) }
  /** Full or light version, by how large the soldier is on the screen. They cross over dot by dot, so nothing jumps. */
  function detailFor(b, dt, at, now = false) {
    const l = b.lite; if (!l) return
    const cam = ctx.camera, d = at.distanceTo(cam.position) * Math.tan(cam.fov * Math.PI / 360) / 0.7; l.far = d > (l.far ? FULL : LITE)
    l.near = d < (l.near ? NEAR + 0.5 : NEAR); l.x = now ? +l.far : THREE.MathUtils.clamp(l.x + (l.far ? dt : -dt) / SWAP, 0, 1); show(b, l.x, 0)
  }
  function show(b, x, gone) { // x: 0 full .. 1 light; gone: how much of a body has dissolved
    const l = b.lite, u = b.mesh.material.userData.u; u.uFade.value = gone || x; l.fade.value = gone || (x > 0 && x < 1 ? x - 1 : 0)
    b.mesh.layers.mask = b.head.layers.mask = x < 1 ? 1 : 0; l.body.layers.mask = l.head.layers.mask = x > 0 ? 5 : 4
    if (!gone) { b.head.castShadow = !!l.near; l.head.castShadow = !l.near } // seen from close by, the face shades itself: the light one has corners
  }
  /** The materials for the white cape, made when a body wears it for the first time. They fade and tint together with the ordinary ones. */
  function whites(b, team) {
    b.white ||= {}; if (b.white[team]) return b.white[team]
    const make = (like) => { const m = createWornMaterial({ team, baked: made.baked, camo: snow, cape: white.maps }), u = m.userData.u, o = like.userData.u; for (const k of ['uFade', 'uGirth', 'uTint', 'uRim', 'uCamoOff']) u[k] = o[k]; return m }
    return (b.white[team] = { full: make(b.mats[team]), lite: make(b.lite.mats[team]) })
  }
  // Drawn for two frames far under the ground, right after loading: shader and pictures of the white clothes are on the card before the first marksman comes into view.
  let warm = white && bodies[0].lite ? 3 : 0; const first = []
  function warmUp() {
    if (--warm === 2) { const skel = new SoldierSkeleton(); skel.pos.forEach((p, i) => p.copy(BIND[i]).setY(BIND[i].y - 60)); skel.dirty = true
      for (const team of ['blue', 'red']) { const w = whites(bodies[0], team); for (const [g, m] of [[white.looks[team], w.full], [white.lite[team], w.lite]]) { const o = new THREE.SkinnedMesh(g, m); o.bind(skel, new THREE.Matrix4()); o.matrixAutoUpdate = o.frustumCulled = false; o.receiveShadow = true; root.add(o); first.push(o) } } }
    if (!warm) for (const o of first.splice(0)) root.remove(o)
  }
  function hold(b, id) {
    if (b.spec?.id === id) return
    b.spec = gunSpec(id)
    b.spec.meshes.forEach((m, i) => {
      let g = b.gun.children[i]; if (!g) { g = new THREE.Mesh(m.geometry, m.material); g.castShadow = g.receiveShadow = true; b.gun.add(g) }
      g.geometry = m.geometry; g.material = m.material; g.visible = true
    })
    for (let i = b.spec.meshes.length; i < b.gun.children.length; i++) b.gun.children[i].visible = false
    const w = WEAPONS[id]; b.spec.reloadTime = w ? (w.perShell ? w.reload : w.reload) : 2; b.spec.perShell = !!w?.perShell
  }
  function release(b) { b.mesh.visible = b.gun.visible = false; b.actor = null; b.rag.asleep = true; pool.push(b) }
  function take(rec) {
    if (!pool.length) { const old = corpses.shift(); if (old) release(old); else pool.push(makeBody()) }
    const b = pool.pop(), a = rec.actor
    b.actor = a; b.mesh.geometry = looks[a.team][rec.look]; b.mesh.material = b.mats[a.team]; b.mesh.material.userData.u.uFade.value = 0
    b.mesh.material.userData.u.uCamoOff.value.set(rec.id * 0.37 % 1, rec.id * 0.73 % 1); b.anim.seed = rec.id * 0.61; b.anim.style = rec.style; b.mesh.material.userData.u.uGirth.value = made ? rec.girth : 0; b.rag.back = made ? 0.17 : { assault: 0.29, roll: 0.25, hydro: 0.21 }[VARIANTS[a.team][rec.look].pack] || 0.18
    if (b.lite) { b.lite.body.geometry = made.lite[a.team][rec.look]; b.lite.body.material = b.lite.mats[a.team]; b.lite.body.castShadow = b.lite.head.castShadow = true; b.lite.head.material.userData.u.uRim.value.copy(b.mesh.material.userData.u.uRim.value) }
    b.kind = a.kind; if (a.kind === 'scout' && white && b.lite) { const w = whites(b, a.team); b.mesh.geometry = white.looks[a.team]; b.mesh.material = w.full; b.lite.body.geometry = white.lite[a.team]; b.lite.body.material = w.lite }
    wear(b, rec.who); if (b.head) { b.head.castShadow = false; b.head.material.userData.u.uRim.value.copy(b.mesh.material.userData.u.uRim.value) }
    b.mesh.castShadow = !b.lite; b.mesh.visible = b.gun.visible = true; b.skip = 0; b.owed = 0; rec.body = b
    hold(b, a.weaponId); b.anim.reset(a); pose(b, 1 / 60); detailFor(b, 0, a.position, true)
    return b
  }
  // Aiming a long gun: the head leans over the stock, turning about the eye so that the sight picture stays.
  const eye = new THREE.Vector3(), axis = new THREE.Vector3(), was = new THREE.Vector3(), roll = new THREE.Quaternion()
  function cheek(b) {
    const an = b.anim, k = an.aim * (1 - an.sprint) * (1 - an.reload), P = b.skel.pos, R = b.skel.quat; if (k < 0.02) return
    axis.set(0, 0, -1).applyQuaternion(an.gunQuat); roll.setFromAxisAngle(axis, 0.17 * k)
    eye.set(0.030, 0.085, -0.088).applyQuaternion(R[B.head]).add(P[B.head]); was.copy(P[B.head]).sub(P[B.neck])
    P[B.head].sub(eye).applyQuaternion(roll).add(eye).addScaledVector(axis, 0.016 * k); R[B.head].premultiply(roll)
    eye.copy(P[B.head]).sub(P[B.neck]); roll.setFromUnitVectors(was.normalize(), eye.normalize()); R[B.neck].premultiply(roll) // the neck follows
  }
  /** The middle of the body. Whoever lies reaches 1.5 m back from under his eyes. */
  const middle = (a, out) => { const k = a.lying ? a.lieT : 0; out.copy(a.position); out.y += 0.9 - 0.65 * k; if (k) { out.x += Math.sin(a.prone.yaw) * 0.6 * k; out.z += Math.cos(a.prone.yaw) * 0.6 * k } return out }
  function pose(b, dt) {
    b.anim.update(b.actor, dt, b.spec, ctx.physics); b.gun.position.copy(b.anim.gunPos); b.gun.quaternion.copy(b.anim.gunQuat)
    b.fist = b.anim.low.on && b.anim.fist; if (b.head && !b.spec.pistol) cheek(b)
    if (b.face) b.face.update(dt, { aim: b.anim.aim * (1 - b.anim.sprint), tense: b.anim.shotAge < 0.45 ? 1 : 0 })
    middle(b.actor, b.mesh.boundingSphere.center); stats.updates++
  }

  /**
   * A soldier outside the match, for films and menus. Add mesh and gun to any scene and pose him yourself:
   *   skel.pos[i], skel.quat[i]  world position and rotation of bone i (names in B, rest pose in BIND, rig.js); then skel.dirty = true
   *   anim.update(actorLike, dt, spec, physics)  or the game's own animation, from { position velocity yaw pitch crouching sprinting ads reloading grounded alive weaponId }
   *   rag  the falling-down physics
   *   face.update(dt, { aim, tense, alive, look: [yaw, pitch] })  eyes, lids and brow; call it every frame, or the face stands still (head.js)
   */
  let figures = 0
  const cast = { blue: 0, red: 0 } // film figures that name no person get the next face of their team
  function figure({ team = 'blue', look = 0, who = WHO[team][cast[team]++ % 6], weaponId = 'ar' } = {}) {
    const b = makeBody(); bodies.pop(); root.remove(b.mesh, b.gun)
    b.mesh.geometry = looks[team][look % looks[team].length]; b.mesh.material = b.mats[team]; b.mesh.visible = b.gun.visible = true; b.mesh.frustumCulled = false; if (b.head) { b.head.frustumCulled = false; b.lite.body.visible = b.lite.head.visible = false } wear(b, who); hold(b, weaponId)
    if (b.face) { // whoever films it may move the face; if nobody does, it looks about and blinks by itself
      const face = b.face, clock = () => ctx.intro?.playing ? ctx.intro.film.time : ctx.time.now; let seen = clock(), told = -1e9 // never the real time: a video of the film is drawn slower than it plays
      face.next = 0.6 + (figures++ * 1.37) % 3 // not all at once
      face.update = (dt, o) => { told = clock(); Face.prototype.update.call(face, dt, o) }
      b.head.onBeforeRender = () => { const t = clock(), dt = Math.min(0.1, t - seen); seen = t; if (dt > 0 && Math.abs(t - told) > 0.4) Face.prototype.update.call(face, dt, IDLE) }
    }
    return b
  }

  // ---------- actors ----------
  function add(a) {
    if (a.isPlayer || live.has(a)) return
    const n = count[a.team]++, rec = { actor: a, id: n + (a.team === 'red' ? 20 : 0), look: n % looks[a.team].length, who: WHO[a.team][n % 6], girth: ((n * 0.43 + 0.2) % 1) * 0.013 - 0.003, body: null, style: { lean: ((n * 0.37) % 1 - 0.5) * 0.05, blade: ((n * 0.61) % 1 - 0.5) * 0.14, stance: 0.94 + ((n * 0.23) % 1) * 0.16 } }
    live.set(a, rec)
    const base = a.muzzle
    a.muzzle = (out = new THREE.Vector3()) => {
      const m = nuts.muzzle(a) || rec.body?.anim.muzzleLocal; if (!m) return base(out)
      const s = Math.sin(a.yaw), c = Math.cos(a.yaw)
      return out.set(m.x * c + m.z * s + a.position.x, m.y + a.position.y, -m.x * s + m.z * c + a.position.z)
    }
  }
  ctx.actors.list.forEach(add)
  events.on('actor:add', ({ actor }) => add(actor))
  events.on('actor:remove', ({ actor }) => {
    const rec = live.get(actor); if (rec?.body) release(rec.body); live.delete(actor); if (actor.kind) for (const b of nuts.all) if (b.actor === actor) { nuts.live.delete(actor); b.actor = null; b.mesh.visible = b.lite.visible = false }
    for (let i = corpses.length - 1; i >= 0; i--) if (corpses[i].actor === actor) release(corpses.splice(i, 1)[0])
    if (!live.size) count.blue = count.red = 0
  })
  events.on('spawn', ({ actor }) => { const rec = live.get(actor); if (!rec) return; if (actor.kind === 'nutcracker') { if (rec.body) { release(rec.body); rec.body = null } nuts.take(actor); return } if (rec.body && rec.body.kind !== actor.kind) { release(rec.body); rec.body = null } if (rec.body) { hold(rec.body, actor.weaponId); rec.body.anim.reset(actor); pose(rec.body, 1 / 60) } else take(rec) })
  events.on('shot', ({ shooter }) => { const b = live.get(shooter)?.body; if (b) b.anim.shot(b.spec) })
  events.on('damage', ({ victim, dir, part, amount, killed }) => { const b = live.get(victim)?.body; if (b && !killed) b.anim.hit(dir, part, amount) })
  events.on('kill', (info) => {
    if (info.victim.kind === 'nutcracker') return nuts.die(info.victim, info)
    const rec = live.get(info.victim), b = rec?.body; if (!b) return
    if (b.owed) pose(b, b.owed)
    rec.body = null; b.rag.start(b.anim, info.victim, b.spec, info); b.age = 0; b.fade = 0; corpses.push(b)
    let lying = 0, oldest = null; for (const c of corpses) if (c.age < CORPSE_TIME) { lying++; oldest ||= c } // those already fading do not count
    if (lying > MAX_CORPSES) oldest.age = CORPSE_TIME // the oldest leaves early
  })

  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.2)
  function update(dt) {
    const t = performance.now(), cam = ctx.camera; stats.updates = 0
    if (warm && dt) warmUp()
    cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, pv.copy(cam.matrixWorld).invert()))
    let i = 0
    for (const rec of live.values()) {
      const a = rec.actor; i++
      if (!a.alive) { if (rec.body) { release(rec.body); rec.body = null } continue }
      if (a.kind === 'nutcracker') { if (!nuts.has(a)) nuts.take(a); continue }
      const b = rec.body || take(rec); hold(b, a.weaponId)
      // off screen or far away: fewer updates. Shadows of soldiers behind you still move.
      middle(a, ball.center); const seen = frustum.intersectsSphere(ball), d = ball.center.distanceToSquared(cam.position)
      detailFor(b, dt, a.position)
      const every = seen ? (d > 60 * 60 ? 2 : 1) : d > 25 * 25 ? 4 : 2
      b.owed += dt; if ((ctx.time.frame + i) % every) continue
      pose(b, Math.min(b.owed, 0.1)); b.owed = 0
    }
    nuts.update(dt, frustum); glints.update(live, cam, ctx.time.now)
    const floor = ctx.world.bounds.min.y - 4
    for (let k = corpses.length - 1; k >= 0; k--) {
      const b = corpses[k]; b.age += dt
      b.rag.update(dt, ctx.physics, floor); b.face?.update(dt, { alive: false }); b.gun.position.copy(b.rag.gunPos); b.gun.quaternion.copy(b.rag.gunQuat); b.mesh.boundingSphere.center.copy(b.rag.center); if (!b.fade) detailFor(b, dt, b.rag.center)
      if (b.age > CORPSE_TIME || b.rag.lost) { // dissolve, then back to the pool
        b.fade += dt / FADE; if (b.lite) show(b, +b.lite.far, Math.min(1, b.fade)); else b.mesh.material.userData.u.uFade.value = Math.min(1, b.fade)
        if (b.fade > 0.5) { b.mesh.castShadow = b.gun.visible = false; if (b.lite) b.lite.body.castShadow = b.lite.head.castShadow = false }
        if (b.fade >= 1 || b.rag.lost) { corpses.splice(k, 1); release(b) }
      }
    }
    stats.ms = performance.now() - t
  }
  console.info(`[soldiers] ${Math.round(performance.now() - t0)} ms, ${looks.blue[0].index.count / 3} triangles each${made ? `, ${made.lite.blue[0].index.count / 3 + faces.lite[0].index.count / 3} in the light version` : ''}`)
  return { update, nuts, figure, wear, people: PEOPLE, stats, bodies, corpses, live, looks, lite: made?.lite, root, gunSpec }
}
