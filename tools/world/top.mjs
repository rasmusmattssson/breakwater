import { helpers } from './lib.mjs'
export default async (t) => { const { view } = helpers(t); console.log(await view('top', [0, 62, 1.2], [0, 0, 1], 55)); console.log(await view('iso', [-38, 30, 42], [0, 0, 0], 50)) }
