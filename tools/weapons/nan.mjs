// Says which meshes hold broken numbers in their positions: node tools/shot.mjs --query "only=world&auto=1&manual=1&bots=0" --script tools/weapons/nan.mjs
export default async ({ run }) => {
  console.log(JSON.stringify(await run(() => {
    const bad = []; let n = 0
    window.__game.scene.traverse((o) => { const p = o.geometry?.attributes?.position; if (!p) return; n++; let k = 0; for (let i = 0; i < p.array.length; i++) if (!Number.isFinite(p.array[i])) k++; if (k) { const up = []; for (let q = o; q; q = q.parent) up.push(q.name || q.type); bad.push([up.join(' < '), k, p.array.length]) } })
    return { meshes: n, bad }
  })))
}
