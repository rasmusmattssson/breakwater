// Is a deadly headshot (kill and headshot together, plus the tiny medal bell) too loud? One second each, through the real mixer.
//   node tools/shot.mjs --port 5221 --query "only=audio&auto=1&manual=1&bots=0" --script tools/xmas/sound-pair.mjs
export default async ({ page }) => {
  const rows = await page.evaluate(async () => {
    const { createMixer } = await import('/src/audio/mixer.js'), { render, loudness } = await import('/src/audio/library.js'), { createDsp } = await import('/src/audio/dsp.js'), sr = 48000, d = createDsp(sr), made = ['port', 'hitmarker', 'kill', 'headshot', 'medal', 'gun.ar'].map((n) => render(n, 0)), out = []
    for (const set of [['hitmarker'], ['headshot'], ['kill'], ['kill', 'headshot'], ['kill', 'headshot', 'medal'], ['kill', 'headshot', 'gun.ar'], ['gun.ar']]) {
      const oc = new OfflineAudioContext(2, sr * 1.3, sr), M = createMixer(oc); M.offline = true; for (const s of made) M.add({ ...s, ch: s.ch.map((c) => c.slice()) })
      for (const n of set) { const o = M.order(n, n === 'gun.ar' ? 'flat' : 'ui', 5); if (n === 'medal') o.delay = 0.34; M.play() }
      const b = await oc.startRendering(), ch = [b.getChannelData(0), b.getChannelData(1)]; let p = 0; for (const c of ch) for (const v of c) p = Math.max(p, Math.abs(v)); out.push([set.join(' + '), 20 * Math.log10(p), loudness(d, ch)])
    } return out
  })
  for (const [n, p, l] of rows) console.log(n.padEnd(28), `peak ${p.toFixed(1)} dB   loudest 100 ms ${l.toFixed(1)}`)
}
