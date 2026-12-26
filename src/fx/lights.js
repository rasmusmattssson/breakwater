import * as THREE from 'three'

// A fixed set of point lights, always in the scene: adding or hiding one would recompile every material.
export function createLights(ctx, count = 3) {
  const slots = Array.from({ length: count }, () => {
    const l = new THREE.PointLight(0xffffff, 0, 10, 2); l.castShadow = false; ctx.scene.add(l)
    return { l, t: 0, life: 0, peak: 0, power: 0, hot: new THREE.Color(), cold: new THREE.Color(), flicker: 0, key: null, now: 0 }
  })
  const hand = new THREE.PointLight(0xffc890, 0, 6, 2); ctx.viewScene.add(hand)           // lights the gun itself
  let handPeak = 0, handT = 1
  const slotFor = (key, want) => {
    let best = null
    for (const s of slots) { if (key && s.key === key) return s; if (!best || s.now < best.now) best = s }
    return best.now < want ? best : null
  }
  return {
    lights: slots.map((s) => s.l), hand,
    /** Short light. key: a new flash with the same key takes over the old one instead of a second light. */
    flash(x, y, z, { color = 0xffb060, end = color, power = 30, life = 0.06, range = 10, curve = 1.5, flicker = 0, key = null }) {
      const d = Math.hypot(x - ctx.camera.position.x, y - ctx.camera.position.y, z - ctx.camera.position.z)
      const s = slotFor(key, power / (1 + d * d * 0.01)); if (!s) return
      s.l.position.set(x, y, z); s.l.distance = range; s.hot.set(color); s.cold.set(end); s.peak = power; s.life = life; s.t = 0; s.power = curve; s.flicker = flicker; s.key = key; s.now = power / (1 + d * d * 0.01)
      s.l.intensity = power; s.l.color.copy(s.hot)
    },
    flashHand(x, y, z, power, color) { hand.position.set(x, y, z); hand.color.set(color); handPeak = power; handT = 0; hand.intensity = power },
    update(dt) {
      for (const s of slots) {
        if (s.life <= 0) continue
        s.t += dt; const k = 1 - s.t / s.life
        if (k <= 0) { s.life = 0; s.l.intensity = 0; s.now = 0; s.key = null; continue }
        s.l.intensity = s.peak * Math.pow(k, s.power) * (1 + (Math.random() - 0.5) * s.flicker); s.l.color.lerpColors(s.cold, s.hot, k * k); s.now = s.l.intensity
      }
      if (handT < 1) { handT = Math.min(1, handT + dt / 0.07); hand.intensity = handPeak * (1 - handT) ** 2 }
    },
  }
}
