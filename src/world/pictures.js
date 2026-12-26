import { MODELS } from '../shared/models.js'

// The pictures that came with the models are packed (webp, jpg). Handed to the graphics card like that, each one is unpacked there and then, on the main
// thread: 25 to 30 ms apiece, more than a second for the whole port. Here the browser unpacks them on other threads while the map builds its shapes.
const HOW = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
const packed = (t) => !!t?.isTexture && typeof HTMLImageElement !== 'undefined' && t.image instanceof HTMLImageElement
const file = async (img) => (await fetch(img.currentSrc || img.src)).blob()

/** One picture, unpacked beside the main thread. */
export const unpack = async (img) => createImageBitmap(await file(img).catch(() => img), HOW)

/**
 * Starts on all pictures of these models. `await started` before heavy work (the browser needs a moment to begin), `await ready` before the first drawing.
 * Every texture gets its own picture back as soon as the card has it, so nobody else notices and the memory is free again; `done()` does it for the rest.
 */
export function unpackModels(keys) {
  const list = [...new Set(keys.flatMap((k) => Object.values(MODELS[k] || {}).filter(packed)))], open = new Map()
  const give = (t) => { const o = open.get(t); if (!o) return; open.delete(t); t.image = o.img; t.onUpdate = o.then; o.map.close() }
  const blobs = Promise.all(list.map((t) => file(t.image).catch(() => null))), work = blobs.then((all) => all.map((b, i) => b && createImageBitmap(b, HOW).then((map) => {
    const t = list[i], then = t.onUpdate; open.set(t, { img: t.image, map, then }); t.image = map; t.onUpdate = (...a) => { give(t); then?.(...a) }
  }).catch(() => {}))) // whatever goes wrong here: the packed picture is still there
  return { started: work, ready: work.then((w) => Promise.all(w)), done() { for (const t of [...open.keys()]) give(t) } }
}
