// The film as a player meets it: the menu, Play, the film in real time, skipping, a second viewing, a match. Prints how long everything takes.
//   PART=prepare|skip|twice node tools/shot.mjs --port 5216 --query "" --script tools/intro/live.mjs
const part = process.env.PART || 'prepare', sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ok = (name, good, more = '') => console.log(good ? 'PASS' : 'FAIL', name, more)
export default async ({ page, run }) => {
  const mem = () => run(() => { const m = window.__game.renderer.info.memory; return `${m.geometries} shapes, ${m.textures} textures, ${window.__game.renderer.info.programs.length} programs, ${Math.round(performance.memory.usedJSHeapSize / 1e6)} MB` })
  const state = () => run(() => { const g = window.__game, c = g.camera, r = g.renderer; return JSON.stringify([c.fov, c.near, c.far, r.toneMappingExposure, r.shadowMap.autoUpdate, g.post.render.name, g.post.bloom.strength, g.post.bloom.radius, g.post.bloom.threshold, g.viewScene.visible, g.scene.children.length, document.body.children.length]) })
  if (part === 'prepare') {
    const r = await run(async () => { const g = window.__game, gaps = []; let last = performance.now(), on = true; const f = () => { const n = performance.now(); gaps.push(n - last); last = n; if (on) requestAnimationFrame(f) }; requestAnimationFrame(f); const t0 = performance.now(); while (!g.intro.film.built && performance.now() - t0 < 40000) await new Promise((r) => setTimeout(r, 50)); const built = performance.now() - t0; await g.intro.prepare(true); on = false; gaps.sort((a, b) => b - a); return { built, all: performance.now() - t0, worst: gaps.slice(0, 12).map((v) => Math.round(v)), median: gaps[gaps.length >> 1] } }); console.log('ready after', JSON.stringify(r), await mem())
  }
  const press = async () => { await run(() => { const b = [...document.querySelectorAll('button')].find((x) => /watch the opening/i.test(x.textContent)); b.click() }) }
  if (part === 'skip') {
    await run(() => window.__game.intro.prepare(true)); const before = await state()
    for (const t of [500, 2600, 9000]) { await press(); await sleep(t); const p = await run(() => [window.__game.intro.playing, window.__game.intro.film.time]); await page.keyboard.press('Space'); await sleep(200); const after = await run(() => window.__game.intro.playing); ok(`skip after ${t} ms`, p[0] && !after && (await state()) === before, `film time ${p[1].toFixed(2)} ${await mem()}`); if ((await state()) !== before) console.log(before, '\n', await state()) }
  }
  if (part === 'twice') {
    await run(() => window.__game.intro.prepare(true)); const before = await state(), m = []
    const go = async (from) => { await press(); await sleep(120); if (from) await run((t) => window.__game.intro.film.seek(t), from); const r = await run(async () => { const g = window.__game, gaps = []; let last = performance.now(), d = 0; while (g.intro.playing) { await new Promise((r) => requestAnimationFrame(r)); const n = performance.now(); gaps.push([n - last, g.intro.film.time]); last = n } gaps.sort((a, b) => b[0] - a[0]); return { frames: gaps.length, worst: gaps.slice(0, 8).map(([a, b]) => `${Math.round(a)}ms@${b.toFixed(1)}`) } }); await sleep(600); m.push(await mem()); return r }
    console.log('first', JSON.stringify(await go(Number(process.env.FROM) || 0))); console.log('second', JSON.stringify(await go(Number(process.env.FROM2) || 40))); ok('everything put back', (await state()) === before); console.log(m.join('\n'))
    await run(() => { const b = [...document.querySelectorAll('button')].find((x) => /^\s*(play|start)/i.test(x.textContent)); b?.click() }); await sleep(2500); console.log('after Play:', await run(() => [window.__game.intro.playing, window.__game.match.state].join(' ')), await mem())
  }
  if (part === 'sound') { // listens behind the volume control: how loud each half second is, and how far picture and sound are apart
    await run(() => window.__game.intro.prepare(true)); await press()
    const r = await run(async (from) => { const g = window.__game, m = g.audio.mixer; if (!m) return 'no mixer'; await new Promise((r) => setTimeout(r, 400)); if (from) { g.intro.film.seek(from) } await new Promise((r) => setTimeout(r, 300))
      const a = m.ac.createAnalyser(); a.fftSize = 16384; m.volume.connect(a); const b = new Float32Array(16384), out = [], off = []; const t0 = performance.now()
      while (performance.now() - t0 < 11000 && g.intro.playing) { await new Promise((r) => setTimeout(r, 500)); a.getFloatTimeDomainData(b); let e = 0; for (const v of b) e += v * v; out.push(`${g.intro.film.time.toFixed(1)}:${Math.round(10 * Math.log10(e / b.length + 1e-9))}`); if (g.intro.sound.time !== null) off.push(Math.round((g.intro.sound.time - g.intro.film.time) * 1000)) }
      const late = g.intro.playing; g.intro.skip(); await new Promise((r) => setTimeout(r, 700)); a.getFloatTimeDomainData(b); let e = 0; for (const v of b) e += v * v; m.volume.disconnect(a); return { state: m.ac.state, volume: m.volume.gain.value, ready: g.intro.sound.ready, level: out.join(' '), apart: off.join(' '), afterSkip: Math.round(10 * Math.log10(e / b.length + 1e-9)), live: g.intro.sound.live, beds: m.bus.beds.gain.value } }, Number(process.env.FROM) || 0); console.log(JSON.stringify(r, null, 1))
  }
}
