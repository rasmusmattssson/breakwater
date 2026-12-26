// Writes where the trees, rocks and trunks of the woods stand, for blender/wood_tracks.py.   node tools/world/woodplan.mjs   -> blender/out/wood-plan.json
import { registerHooks } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
globalThis.location ??= { search: '' }
registerHooks({ load(url, info, next) { const r = next(url, info); if (/\/src\/.*\.js$/.test(url) && r.source && String(r.source).includes('import.meta.glob')) r.source = String(r.source).replace(/import\.meta\.glob\([^;\n]*?\)(?=[\s;),]|$)/g, '({})'); return r } })
const src = new URL('../../src/', import.meta.url), { SIGN } = await import(new URL('world/signs.js', src)); Object.setPrototypeOf(SIGN, new Proxy({}, { get: (_, k) => (typeof k === 'string' ? [0, 0, 0.2, 0.1] : undefined) }))
const { buildLayout } = await import(new URL('world/layout.js', src)), { createRng } = await import(new URL('core/rng.js', src)), lay = buildLayout(createRng(4242)), f = (v) => +v.toFixed(3)
const out = { trees: lay.K.woods.filter((t) => !t.back).map((t) => [f(t.x), f(t.z), f(t.s)]), boxes: lay.colliders.filter((c) => c.center.z < -33.2 && c.center.z > -54 && c.blocksMove && c.surface !== 'dirt' && c.half.x < 6 && c.half.x > 0.3 && c.aabb.min.y < 1.3).map((c) => [f(c.center.x), f(c.center.z), f(c.half.x), f(c.half.z), f(Math.atan2(2 * (c.quat.w * c.quat.y), 1 - 2 * c.quat.y ** 2))]) }
mkdirSync(new URL('../../blender/out/', import.meta.url), { recursive: true }); writeFileSync(new URL('../../blender/out/wood-plan.json', import.meta.url), JSON.stringify(out)); console.log(out.trees.length, 'trees', out.boxes.length, 'boxes')
