// Menu pictures: the middle of every shot, or its first and last moment with ENDS=1
export default async ({ page, run }) => {
  const ends = process.env.ENDS === '1'; for (let i = 0; i < 6; i++) for (const [q, tag] of ends ? [[0.05, 'a'], [10.95, 'b']] : [[5.5, '']]) { await run((t) => { const g = window.__game; g.step(1 / 60); g.world.menuCamera(t, g.camera); g.camera.updateMatrixWorld(); g.uiRoot.style.display = 'none'; g.world.update(1 / 60); g.viewScene.visible = false; g.post.render(1 / 60) }, i * 11 + q); await page.screenshot({ path: `shots/world/menu${i}${tag}.png` }) }
}
