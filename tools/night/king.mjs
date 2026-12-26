// The Nutcracker King from close by, in front and from the side, and what he costs.   node tools/shot.mjs --port 5232 --query "night=1&mode=night&auto=1&manual=1&intro=0&seed=5" --script tools/night/king.mjs
export default async ({ page, step, run, shot }) => {
  page.on('pageerror', (e) => console.log('ERROR IN PAGE', e.message)); page.on('console', (m) => { if (m.type() === 'error' || /king|WebGL|shader/i.test(m.text())) console.log('PAGE', m.text().slice(0, 700)) })
  const g = (e) => run((e) => { const g = window.__game, m = g.match, n = m.night, me = g.player.actor; return eval(`(()=>{${e}})()`) }, e)
  await step(1); console.log(JSON.stringify(await g('return m.king&&{now:m.king.triangles,before:m.king.before}')))
  await g('n.skip(10);n.rules.cap=1'); for (let i = 0; i < 20 && !await g('return !!n.king'); i++) await step(1); await g('me.protectedUntil=1e9;for(const a of n.us)if(a!==me)a.position.set(-40,0,13);window.K=n.king;')
  const at = async (dist, side, h, look, fov, name) => {
    await g(`const k=n.king; if(!k)return; g.hidden??=(document.querySelector('.ui').style.opacity=0,1); k.position.set(-24,0,4);k.weaponWait=9;k.velocity.set(0,0,0);me.position.set(-24,0,4+6);`); await step(0.1)
    await g(`const k=n.king,V=g.THREE.Vector3,c=g.camera,a=k.yaw+${side},p=new V(k.position.x-Math.sin(a)*${dist},k.position.y+${h},k.position.z-Math.cos(a)*${dist});window.camAt=[p.x,p.y,p.z,k.position.x,k.position.y+${look},k.position.z,${fov}];`)
    await run(() => { const g = window.__game, [x, y, z, a, b, c, f] = window.camAt, u = g.player.update; g.player.update = (dt) => { u.call(g.player, 0); g.camera.position.set(x, y, z); g.camera.lookAt(a, b, c); g.camera.fov = f; g.camera.updateProjectionMatrix(); g.camera.updateMatrixWorld() }; g.viewScene.visible = false })
    await step(0.05); await shot('night/' + name)
  }
  await at(2.6, 0.25, 1.55, 1.15, 50, 'king-front'); await at(0.95, 0.35, 1.98, 1.78, 42, 'king-crown'); await at(9, -0.5, 1.6, 1.2, 40, 'king-far')
}
