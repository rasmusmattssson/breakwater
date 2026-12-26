import * as THREE from 'three'
import { WEAPONS, PRIMARIES, SECONDARIES } from '../shared/weaponData.js'
import { PARTS, SLOTS, optionsFor, fitOf, isStandard, statsOf, facts } from '../weapons/parts.js'
import { h, setText, setOn } from './dom.js'
import { weaponIcon } from './icons.js'
import { weaponName } from './names.js'

// Your own mix: the page where you put it together, and the place it is remembered. The four classes stay as they are.
const KEY = 'breakwater.mix.v1'
const SLOT_NAME = { sight: 'Sight', muzzle: 'Muzzle', mag: 'Magazine' }

const clean = (l) => {
  const primary = PRIMARIES.includes(l?.primary) ? l.primary : 'ar', secondary = SECONDARIES.includes(l?.secondary) ? l.secondary : 'pistol', parts = {}
  for (const id of [...PRIMARIES, ...SECONDARIES]) parts[id] = fitOf(id, l?.parts?.[id]) // every gun remembers its own parts
  return { primary, secondary, parts }
}

/** The saved mix and whether it was in use. Created after the class of the last visit has been set, so that one never overwrites this. */
export function createMix(ctx) {
  const { match, events } = ctx
  let raw = null
  try { raw = JSON.parse(localStorage.getItem(KEY)) } catch { /* private window or damaged data */ }
  const s = { mix: clean(raw?.mix), made: !!raw?.mix, used: !!raw?.used }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ mix: s.made ? s.mix : null, used: s.used })) } catch { /* lasts until the page closes */ } }
  if (s.made && s.used && !ctx.params.auto) match.setMix?.(s.mix)
  events.on('match:loadout', (l) => { s.used = !!l.own; save() })
  return {
    get mix() { return s.mix }, get made() { return s.made },
    /** Is the mix what you carry, or will carry after the next spawn? */
    get used() { return !!(match.nextLoadout ?? ctx.loadout).own },
    /** Change something and carry it. */
    set(change) { s.mix = clean({ ...s.mix, ...change, parts: { ...s.mix.parts, ...change.parts } }); s.made = true; match.setMix(s.mix); save() },
    use() { s.made = true; match.setMix(s.mix); save() },
  }
}

/** The parts of a gun in a few words, only what differs from the standard: "Red dot, silencer". */
export function partsText(id, parts) {
  const f = fitOf(id, parts), o = fitOf(id), w = SLOTS.filter((s) => f[s] !== o[s]).map((s) => (s === 'mag' ? 'bigger magazine' : PARTS[s][f[s]].name))
  if (!w.length) return 'Standard parts'
  const t = w.join(', ').replace(/, ([A-Z])/g, (_, c) => ', ' + c.toLowerCase()); return t[0].toUpperCase() + t.slice(1)
}

/** A picture of the real gun with its parts, drawn once per change with the game's own renderer. */
function createCase(ctx, box) {
  const canvas = h(box, '', '', 'canvas'), g2 = canvas.getContext('2d'), r = ctx.renderer
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(16, 5, 0.05, 20), sun = new THREE.DirectionalLight(0xffe2ba, 4.6), fill = new THREE.HemisphereLight(0xa9c4ee, 0x5a4636, 1.5), bb = new THREE.Box3(), mid = new THREE.Vector3(), size = new THREE.Vector3(), old = new THREE.Vector4(), bg = new THREE.Color(0x10231f)
  sun.position.set(2.2, 3.4, 1.4); const rim = new THREE.DirectionalLight(0x9cc4ff, 2.6); rim.position.set(-1.5, 2, -3); scene.add(sun, rim, fill)
  let gun = null, key = ''
  return {
    draw(id, parts, force) {
      const w = Math.round(box.clientWidth * 2), hh = Math.round(box.clientHeight * 2), k = `${id} ${JSON.stringify(parts)} ${w}x${hh}`
      if (!w || !hh || (k === key && !force) || !ctx.weapons.buildWeaponMesh) return
      key = k
      if (gun) scene.remove(gun)
      gun = ctx.weapons.buildWeaponMesh(id, { detail: 'view', parts }); if (!gun?.isObject3D) return
      scene.add(gun); scene.environment = ctx.viewScene.environment; scene.environmentIntensity = 1.1
      gun.position.set(0, 0, 0); gun.rotation.set(0, 0, 0); gun.visible = true; gun.updateMatrixWorld(true)
      bb.makeEmpty(); gun.traverse((o) => { if (o.isMesh && o.visible) { o.geometry.computeBoundingBox?.(); bb.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)) } })
      bb.getCenter(mid); bb.getSize(size)
      const W = Math.min(w, r.domElement.width), H = Math.min(hh, r.domElement.height), a = W / H, t = Math.tan((cam.fov * Math.PI) / 360)
      const d = Math.max((size.z / 2) * 1.12 / (t * a), (size.y / 2) * 1.1 / t, 0.75)
      cam.aspect = a; cam.position.set(mid.x + d * 0.975, mid.y + d * 0.14, mid.z + d * 0.17); cam.lookAt(mid); cam.updateProjectionMatrix()
      const hands = gun.userData.volume?.uHands.value, keep = hands?.map((v) => v.y); hands?.forEach((v) => { v.y = -9 }) // nobody is holding it here
      const pr = r.getPixelRatio(); r.getViewport(old); r.setRenderTarget(null); r.setViewport(0, 0, W / pr, H / pr); r.setScissor(0, 0, W / pr, H / pr); r.setScissorTest(true)
      const c0 = r.getClearColor(new THREE.Color()), a0 = r.getClearAlpha(); r.setClearColor(bg, 1); r.clear(); r.render(scene, cam)
      canvas.width = W; canvas.height = H; g2.drawImage(r.domElement, 0, r.domElement.height - H, W, H, 0, 0, W, H)
      r.setScissorTest(false); r.setViewport(old); r.setClearColor(c0, a0); hands?.forEach((v, i) => { v.y = keep[i] })
    },
  }
}

/** The page itself. store comes from createMix. sync(open): bring everything in line; open = the page is showing. */
export function createMixPage(ctx, page, { store, onChange }) {
  const { match } = ctx
  page.classList.add('mix')
  const from = h(page.querySelector('h2'), 'from', '<span>Start from</span>', 'span')
  for (const c of match.classes || []) { const b = h(from, '', c.name, 'button'); b.onclick = () => { store.set({ primary: c.id, secondary: 'pistol', parts: { [c.id]: {}, pistol: {} } }); slot = 'primary'; onChange() } }

  let slot = 'primary', look = null // look: a part under the pointer or the focus, shown as if it were chosen
  const tabs = h(page, 'two'), tab = {}
  for (const [k, t] of [['primary', 'Main gun'], ['secondary', 'Side arm']]) { const b = h(tabs, 'side', `<span>${t}</span><b></b><i></i>`, 'button'); b.onclick = () => { slot = k; look = null; sync(true) }; tab[k] = b }
  const guns = h(page, 'guns'), tiles = {}
  for (const [k, ids] of [['primary', PRIMARIES], ['secondary', SECONDARIES]]) tiles[k] = ids.map((id) => {
    const b = h(guns, 'pick', `${weaponIcon(id)}<b>${weaponName(id)}</b><span>${WEAPONS[id].kind}</span>`, 'button')
    b.onclick = () => { look = null; store.set({ [slot]: id }); onChange() }
    return [id, b]
  })
  const show = h(page, 'case'), shown = createCase(ctx, show), what = h(show, 'what')
  const rows = h(page, 'parts'), text = h(page, 'tell'), list = h(page, 'sums')
  const lines = facts(statsOf('ar')).map(([name]) => { const e = h(list, 'fact', `<span>${name}</span><div class="track"><i class="was"></i><i class="now"></i></div><b></b>`); return { was: e.querySelector('.was'), now: e.querySelector('.now'), n: e.querySelector('b'), e } })
  let made = '', buttons = []

  const gunId = () => store.mix[slot]
  function build(id) {
    if (made === id) return
    made = id; rows.textContent = ''; buttons = []
    const all = optionsFor(id)
    for (const s of SLOTS) {
      if (!all[s]) { if (s !== 'sight') h(rows, 'part none', `<label>${SLOT_NAME[s]}</label><span>${s === 'mag' ? `${WEAPONS[id].mag} rounds. There is only one kind.` : 'Nothing else fits on this one.'}</span>`); continue }
      const r = h(rows, 'part', `<label>${SLOT_NAME[s]}</label>`), box = h(r, 'seg')
      for (const p of all[s]) {
        const label = s === 'mag' ? `${statsOf(id, { mag: p }).mag} rounds` : PARTS[s][p].name, b = h(box, '', label, 'button')
        const on = () => { look = [s, p]; paint() }, off = () => { if (look?.[0] === s && look[1] === p) { look = null; paint() } }
        b.onclick = () => { look = null; store.set({ parts: { [id]: { ...store.mix.parts[id], [s]: p } } }); onChange() }
        b.onpointerenter = on; b.onpointerleave = off; b.onfocus = () => { if (b.matches(':focus-visible')) on() }; b.onblur = off
        buttons.push([s, p, b])
      }
    }
  }
  /** Bars: light = what the gun has as it comes, green = more, red = less. */
  function paint() {
    const id = gunId(), have = store.mix.parts[id], parts = look ? { ...have, [look[0]]: look[1] } : have, now = facts(statsOf(id, parts)), was = facts(statsOf(id))
    now.forEach(([, v, words], i) => {
      const l = lines[i], w = was[i][1], more = v > w + 0.004, less = v < w - 0.004
      l.was.style.width = `${Math.min(v, w) * 100}%`; l.now.style.left = `${Math.min(v, w) * 100}%`; l.now.style.width = `${Math.abs(v - w) * 100}%`
      setOn(l.e, 'more', more); setOn(l.e, 'less', less); setText(l.n, words || (more ? 'Better' : less ? 'Worse' : 'As it comes'))
    })
    const s = look || SLOTS.map((k) => [k, fitOf(id, have)[k]]).find(([k, p]) => p !== fitOf(id)[k]) || ['sight', fitOf(id, have).sight]
    text.innerHTML = `<b>${PARTS[s[0]][s[1]].name}${s[0] === 'mag' ? ' magazine' : ''}.</b> ${PARTS[s[0]][s[1]].text}`
    shown.draw(id, fitOf(id, parts))
  }
  function sync(open) {
    const m = store.mix, id = gunId()
    for (const k in tab) { setOn(tab[k], 'on', k === slot); tab[k].setAttribute('aria-pressed', k === slot); setText(tab[k].children[1], weaponName(m[k])); setText(tab[k].children[2], partsText(m[k], m.parts[m[k]])) }
    for (const k in tiles) for (const [g, b] of tiles[k]) { setOn(b, 'off', k !== slot); setOn(b, 'on', g === id); b.setAttribute('aria-pressed', g === id) }
    build(id)
    const fit = fitOf(id, m.parts[id]); for (const [s, p, b] of buttons) { setOn(b, 'on', fit[s] === p); b.setAttribute('aria-pressed', fit[s] === p) }
    what.innerHTML = `<b>${weaponName(id)}</b><span>${isStandard(id, fit) ? WEAPONS[id].kind : partsText(id, fit)}</span>`
    if (open) paint()
  }
  return { sync, resize() { made && page.offsetParent && paint() } }
}
