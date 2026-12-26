// Keyboard and mouse as named actions. Works with pointer lock, and falls back
// to plain mouse movement where a page is not allowed to lock the pointer.
const KEYS = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right', Space: 'jump', ShiftLeft: 'sprint', ShiftRight: 'sprint',
  KeyC: 'crouch', ControlLeft: 'crouch', KeyZ: 'lie', KeyR: 'reload', KeyG: 'grenade', KeyV: 'melee', KeyQ: 'swap',
  Digit1: 'weapon1', Digit2: 'weapon2', Digit3: 'streak1', Digit4: 'streak2', Digit5: 'streak3',
  Tab: 'scoreboard', KeyX: 'interact', // zipline, supply drop, the ship's guns
  // shooting and aiming without mouse buttons, for trackpads. F also respawns (it cannot shoot while dead).
  // Option (Alt) is for the thumb, so the index finger stays free to step right with D.
  KeyF: ['fire', 'use'], AltLeft: 'fire', KeyE: 'ads',
}
const TAP = 280 // ms: a shorter press of the aim key stays aimed until the next press
export function createInput(canvas, events) {
  const mouse = { x: 0, y: 0, inside: false }
  let aimLatched = false, aimDownAt = -1
  const held = new Set(), pressed = new Set(), released = new Set()
  const input = {
    locked: false, loose: false, lookX: 0, lookY: 0, wheel: 0, virtual: false,
    down: (a) => held.has(a),
    pressed: (a) => pressed.has(a),
    released: (a) => released.has(a),
    /** Simulate an action (tests): input.set('fire', true) */
    set(a, on) { if (on) { if (!held.has(a)) pressed.add(a); held.add(a) } else if (held.delete(a)) released.add(a) },
    /** Stop aiming if the aim key was tapped to stay aimed. */
    dropAim() { if (aimLatched) { aimLatched = false; input.set('ads', false) } },
    clear() { aimLatched = false; aimDownAt = -1; held.clear(); pressed.clear(); released.clear(); input.lookX = input.lookY = 0 },
    /** Controls reach the game only while this is true. */
    get active() { return input.locked || input.loose || input.virtual },
    /** Call from a click or key handler. */
    async lock() {
      canvas.focus()
      try {
        await canvas.requestPointerLock({ unadjustedMovement: true })
      } catch {
        try { await canvas.requestPointerLock() } catch { input.loose = true; events.emit('input:lock', { loose: true }) }
      }
    },
    unlock() { input.loose = false; if (document.pointerLockElement) document.exitPointerLock(); else events.emit('input:unlock') },
    /** Without pointer lock the cursor stops at the window edge, so holding it there keeps turning. */
    beginFrame(dt) {
      if (!input.loose || input.locked || !mouse.inside) return
      const push = (v) => Math.sign(v) * Math.max(0, (Math.abs(v) - 0.86) / 0.14)
      input.lookX += push(mouse.x) * 1500 * dt; input.lookY += push(mouse.y) * 700 * dt
    },
    endFrame() { pressed.clear(); released.clear(); input.lookX = input.lookY = input.wheel = 0 },
  }
  document.addEventListener('pointerlockchange', () => {
    const was = input.locked
    input.locked = document.pointerLockElement === canvas
    if (input.locked) { input.loose = false; events.emit('input:lock', {}) }
    else if (was) { input.clear(); events.emit('input:unlock') }
  })
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && input.loose) { input.clear(); input.unlock(); return }
    const a = KEYS[e.code]
    if (!a || !input.active) return
    e.preventDefault()
    if (e.repeat || e.metaKey) return
    if (a === 'ads') {
      if (aimLatched) return input.dropAim()
      aimDownAt = performance.now()
    }
    for (const x of [a].flat()) input.set(x, true)
  })
  addEventListener('keyup', (e) => {
    const a = KEYS[e.code]
    if (!a) return
    if (a === 'ads') {
      if (aimDownAt >= 0 && performance.now() - aimDownAt < TAP) aimLatched = true
      else if (aimDownAt >= 0) input.set('ads', false)
      aimDownAt = -1
      return
    }
    for (const x of [a].flat()) input.set(x, false)
  })
  events.on('kill', ({ victim }) => { if (victim.isPlayer) input.dropAim() })
  events.on('match:state', () => input.dropAim())
  addEventListener('mousedown', (e) => {
    if (!input.active) return
    if (e.button === 0) input.set('fire', true)
    if (e.button === 2) input.set('ads', true)
  })
  addEventListener('mouseup', (e) => { if (e.button === 0) input.set('fire', false); if (e.button === 2) { aimLatched = false; input.set('ads', false) } })
  document.addEventListener('mouseleave', () => { mouse.inside = false })
  addEventListener('mousemove', (e) => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1; mouse.inside = true
    if (!input.locked && !input.loose) return
    // some browsers report a single huge jump right after locking
    if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return
    input.lookX += e.movementX; input.lookY += e.movementY
  })
  addEventListener('wheel', (e) => { if (input.active) input.wheel += Math.sign(e.deltaY) }, { passive: true })
  addEventListener('contextmenu', (e) => e.preventDefault())
  addEventListener('blur', () => { if (!input.virtual) input.clear() })
  return input
}
