// Faces close up in the real map or the yard, with chosen light.
//   WHO=0,1 V=front,quarter,side,back LIGHT=neutral,warm,cold,world DIST=1.5 AIM=0 node tools/shot.mjs --port 5213 --query "only=soldiers&auto=1&manual=1&seed=7&bare" --script tools/soldiers/faces.mjs
// Every picture is a sheet: one row per person (WHO) or per soldier (I=0,1,.. blue, 5,6,.. red), one column per view. Views may also be a turn in radians. Extra: DY=height of the camera BLINK=1 GAZE=x,y TENSE=1 FOV=.. AT=height OUT=name
import fs from 'node:fs'
import { setup, P } from './lib.mjs'
const E = process.env
export default async (t) => {
  const { run, step } = t; await setup(t)
  const bots = (E.I || '0').split(',').map(Number), who = (E.WHO || bots.map(() => 0).join(',')).split(',').map(Number), views = (E.V || 'front,quarter,side').split(','), lights = (E.LIGHT || 'warm,cold').split(','), dist = +(E.DIST || 1.5), w = +(E.W || 640), h = +(E.H || 760)
  for (const light of lights) {
    const url = await run(async (o) => {
      const g = window.__game, T = g.THREE, Hh = window.__h, W = g.world, Z = 13, S = g.soldiers, src = g.renderer.domElement
      Hh.clear(); g.step(0.1)
      if (o.light !== 'world') { // the light is replaced: a low warm sun with blue sky light, or a cold overcast one with a warm lamp from the side
        if (!Hh.rig) { g.scene.traverse((q) => { if (q.isLight) q.visible = false }); const k = new T.DirectionalLight(0xffffff, 1), f = new T.DirectionalLight(0xffffff, 1), a = new T.HemisphereLight(0xffffff, 0xffffff, 1); k.castShadow = true; k.shadow.camera.layers.enable(2); k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -2.2, right: 2.2, top: 2.4, bottom: -2.4, near: 0.5, far: 30 }); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.006; g.scene.add(k, k.target, f, f.target, a); Hh.rig = { k, f, a } }
        const { k, f, a } = Hh.rig, y = 1.6, R = { // key colour, strength, place; fill; sky, ground, strength; background
          neutral: [0xfff6ec, 2.5, [-4, 4, 6], 0xe8eefc, 0.55, [6, 1.5, 3], 0xdfe6ee, 0x8f8b86, 1.05, 0x77797c],
          warm: [0xffc487, 3.4, [-6, 5, 6], 0x8fb0e6, 0.5, [6, 2, 1], 0x9db8e0, 0x8a7a6c, 1.0, 0x8b8f98],
          cold: [0xb9d0f4, 1.1, [3, 9, 4], 0xff9a48, 1.7, [-7, 1.2, 2], 0x9fb9e6, 0x8794a8, 1.15, 0x4c5a72] }[o.light]
        k.color.set(R[0]); k.intensity = R[1]; k.position.set(R[2][0], y + R[2][1], Z + R[2][2]); f.color.set(R[3]); f.intensity = R[4]; f.position.set(R[5][0], y + R[5][1], Z + R[5][2]); a.color.set(R[6]); a.groundColor.set(R[7]); a.intensity = R[8]
        k.target.position.set(0, y, Z); f.target.position.set(0, y, Z); k.target.updateMatrixWorld(); f.target.updateMatrixWorld()
        g.scene.background = new T.Color(R[9]); g.scene.environmentIntensity = 0.25; g.scene.fog = null; Hh.bare(true)
      }
      const c = document.createElement('canvas'); c.width = o.views.length * o.w; c.height = o.who.length * o.h; const x = c.getContext('2d')
      for (let r = 0; r < o.who.length; r++) for (let v = 0; v < o.views.length; v++) {
        Hh.clear(); g.step(0.05); const [name, extra] = o.views[v].split(':'), yaw = { front: 0, quarter: 0.62, leftq: -0.62, side: Math.PI / 2, left: -Math.PI / 2, back: Math.PI, down: 0.3, up: 0.3 }[name] ?? +name
        Hh.cam([o.px, o.at, o.pz - o.dist], [o.px, o.at, o.pz], o.fov) // close from the start, so the light version is not on its way out in the picture
        const act = Hh.place(o.bots[r % o.bots.length], { x: o.px, z: o.pz, y: 0, yaw: Math.PI + yaw + o.turn, ads: o.aim, crouch: o.crouch, weapon: o.weapon })
        g.step(1.0); const b = S.live.get(act).body; if (b.head && o.whoSet) S.wear?.(b, o.who[r])
        g.step(o.wait ?? 0.4); const B = 4, hp = b.skel.pos[B], hq = b.skel.quat[B], eye = new T.Vector3(0, o.at - 1.555, -0.05).applyQuaternion(hq).add(hp)
        if (b.face) { const u = b.face.u; b.face.update = () => {}; u.uFace.value.set(o.blink, o.tense * 0.8, o.tense, o.tense); u.uGaze.value.set(o.gaze[0], o.gaze[1]) }
        const dy = name === 'down' ? 0.7 : name === 'up' ? -0.5 : o.dy, dir = new T.Vector3(Math.sin(o.turn), dy, Math.cos(o.turn)).normalize()
        const target = o.body ? new T.Vector3(act.position.x, o.at, act.position.z) : eye; const pos = target.clone().addScaledVector(dir, o.dist); Hh.cam([pos.x, pos.y, pos.z], [target.x, target.y, target.z], o.fov)
        g.step(1 / 60); const k = Math.min(src.width / o.w, src.height / o.h); x.drawImage(src, (src.width - o.w * k) / 2, (src.height - o.h * k) / 2, o.w * k, o.h * k, v * o.w, r * o.h, o.w, o.h)
      }
      return c.toDataURL('image/png')
    }, { who, whoSet: !!E.WHO, dy: +(E.DY || 0.03), views, light, dist, w, h, bots, px: +(E.PX || 0), pz: +(E.PZ || 13), turn: +(E.TURN || 0), aim: E.AIM === '1', crouch: E.CROUCH === '1', weapon: E.WEAPON || 'ar', at: +(E.AT || 1.615), fov: +(E.FOV || 14), blink: +(E.BLINK || 0), tense: +(E.TENSE || 0), gaze: (E.GAZE || '0,0').split(',').map(Number), body: E.BODY === '1' })
    const f = `shots/soldiers/${E.OUT || 'faces'}-${light}.png`; fs.mkdirSync('shots/soldiers', { recursive: true }); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('saved', f)
  }
}
