// Triangles that each kind of decoration adds to the map (?count=1)
export default async (t) => { console.log(JSON.stringify(await t.page.evaluate(() => { for (let i = 0; i < 3; i++) window.__game.step(1 / 60); return Object.entries(window.__count || {}).filter((e) => Array.isArray(e[1])).sort((a, b) => b[1][1] - a[1][1]).map(([k, v]) => `${k} ${v[0]}x ${Math.round(v[1])}`) }))) }
