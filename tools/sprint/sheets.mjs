// Movement sheets of the gun in your hands.
//   GUN=ar,smg V=run,start,stop,aim,fire,slide,jump,reload,swap,nade,knife,turn,stand,walk,strafe,crouch  TAG=-x \
//   (N, DT, W, COLS, CROP=x,y,w,h change the sheet)   node tools/shot.mjs --port 5212 --query "only=weapons&auto=1&manual=1&bots=0&god=1" --script tools/sprint/sheets.mjs
import { setup, sheet, go } from './lib.mjs'
export default async (t) => {
  const { run } = t, guns = (process.env.GUN || 'ar').split(','), want = (process.env.V || 'run').split(','), tag = process.env.TAG || ''
  await setup(t); console.log('lane', JSON.stringify(await run(() => window.__m.best)))
  const R = [[0, 'forward', true], [0, 'sprint', true]], stopR = (at) => [[at, 'forward', false], [at, 'sprint', false]]
  const running = async () => { await run(() => { const g = window.__game; g.input.set('forward', true); g.input.set('sprint', true) }); await go(t, 1.0); await run(() => window.__m.back()) }
  // name: [from a run?, options]
  const V = {
    run: [1, { n: 16, dt: 0.05 }], start: [0, { n: 16, dt: 1 / 30, keys: R }], stop: [1, { n: 16, dt: 1 / 30, keys: stopR(0.03) }],
    aim: [1, { n: 16, dt: 1 / 40, keys: [[0.02, 'ads', true]] }], fire: [1, { n: 16, dt: 1 / 60, keys: [[0.02, 'fire', true], [0.2, 'fire', false]] }],
    firetap: [1, { n: 16, dt: 1 / 30, keys: [[0.02, 'fire', true], [0.05, 'fire', false]] }],
    slide: [1, { n: 16, dt: 0.07, keys: [[0.02, 'crouch', true], [0.05, 'crouch', false]] }], jump: [1, { n: 16, dt: 0.06, keys: [[0.02, 'jump', true], [0.05, 'jump', false]] }],
    reload: [1, { n: 20, dt: 0.15, cols: 5, w: 400, keys: [[0.02, 'reload', true], [0.05, 'reload', false]] }],
    swap: [1, { n: 20, dt: 0.06, cols: 5, w: 400, keys: [[0.02, 'swap', true], [0.05, 'swap', false]] }],
    nade: [1, { n: 20, dt: 0.07, cols: 5, w: 400, keys: [[0.02, 'grenade', true], [0.6, 'grenade', false]] }],
    knife: [1, { n: 20, dt: 0.05, cols: 5, w: 400, keys: [[0.02, 'melee', true], [0.05, 'melee', false]] }],
    turn: [1, { n: 16, dt: 0.05, turn: 3.2 }], stand: [0, { n: 12, dt: 0.4 }], still: [0, { n: 16, dt: 0.05, turn: 4 }],
    walk: [0, { n: 16, dt: 0.06, keys: [[0, 'forward', true]] }], strafe: [0, { n: 16, dt: 0.06, keys: [[0, 'right', true], [0.5, 'right', false], [0.5, 'left', true]] }],
    crouch: [0, { n: 12, dt: 0.05, keys: [[0.02, 'crouch', true], [0.05, 'crouch', false]] }], hop: [0, { n: 16, dt: 0.06, keys: [[0.02, 'jump', true], [0.05, 'jump', false]] }],
  }
  for (const id of guns) for (const v of want) {
    await run((id) => window.__m.gun(id), id)
    const [fromRun, o] = V[v]; if (v === 'reload') await run((id) => { window.__game.weapons.ammo[id].mag = 3 }, id)
    if (fromRun) await running(); if (v === 'walk') await go(t, 0)
    const E = process.env, own = {}; for (const [k, e] of [['n', 'N'], ['dt', 'DT'], ['w', 'W'], ['cols', 'COLS']]) if (E[e]) own[k] = Number(E[e]); if (E.CROP) own.crop = E.CROP.split(',').map(Number)
    await sheet(t, `${id}-${v}${tag}`, { label: `${id} ${v}`, ...o, ...own }); await run(() => window.__m.clear())
  }
}
