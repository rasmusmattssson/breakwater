// Real-time frame rate and frame intervals over SEC seconds of the running match. Run it with nothing else on the machine. (query without manual=1)
export default async ({ page, run }) => {
  await run(() => { const g = window.__game; g.audio.unlock?.(); g.match.scoreLimit = 1e9; g.match.timeLeft = 1e6 }); await new Promise((r) => setTimeout(r, 4000))
  console.log(JSON.stringify(await run((sec) => new Promise((done) => { const t = [], t0 = performance.now(); let last = t0; const f = (n) => { t.push(n - last); last = n; if (n - t0 < sec * 1000) return requestAnimationFrame(f); t.sort((a, b) => a - b)
    const g = window.__game; done({ fps: +(1000 * t.length / (last - t0)).toFixed(1), medianMs: +t[t.length >> 1].toFixed(1), p95: +t[t.length * 0.95 | 0].toFixed(1), max: +t.at(-1).toFixed(1), calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }) }; requestAnimationFrame(f) }), Number(process.env.SEC || 10))))
}
