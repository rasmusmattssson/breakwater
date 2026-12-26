// Contact sheet of everything that is painted for the interface: lettering, snow, fir, wreath, bows.
//   node tools/shot.mjs --port 5222 --query "only=ui,match&manual=1" --script tools/ui/deco.mjs
export default async ({ page, run }) => {
  const ms = await run(async () => {
    const d = await import('/src/ui/draw.js'), s = 1, t0 = performance.now()
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0;z-index:99;background:linear-gradient(160deg,#16294d,#0a1224 60%,#22304c)'
    const put = (c, x, y, w = c.width / s) => { c.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px`; box.append(c) }
    const all = (r, x, y) => [r.base, ...r.lit].forEach((c) => put(c, x, y))
    ;['gold', 'ivory', 'red'].forEach((face, i) => all(d.lettering('Breakwater', s, { face }), 0, i * 160))
    all(d.lettering('Victory', s, { face: 'gold', size: 150 }), 640, 0); all(d.lettering('Defeat', s, { face: 'coal', lights: false, size: 150 }), 1080, 0); all(d.lettering('Paused', s, { face: 'gold' }), 640, 170); all(d.lettering('Draw', s, { face: 'ice', size: 150, lights: false }), 1080, 170)
    all(d.garland(800, 70, 24, s), 700, 380); all(d.wreath(360, s, 140), 1200, 480)
    for (const [i, w] of [300, 196, 92].entries()) { const b = document.createElement('div'); b.style.cssText = `position:absolute;left:${700 + i * 180 + (i ? 130 : 0)}px;top:520px;width:${w}px;height:60px;background:rgba(10,18,36,.9);box-shadow:inset 0 0 0 1px rgba(240,192,90,.5)`; box.append(b); put(d.snowCap(w, 30, 14, s, { seed: i + 2, depth: i === 2 ? 5 : 8 }), 700 + i * 180 + (i ? 130 : 0), 506) }
    document.body.append(box); return Math.round(performance.now() - t0)
  })
  console.log('painted in', ms, 'ms'); await page.screenshot({ path: 'shots/xmas/ui/deco.png' })
}
