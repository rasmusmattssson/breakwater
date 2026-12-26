// PEEK="name:x,y,z:x,y,z:fov;..." pictures from anywhere
import { helpers } from './lib.mjs'
export default async (t) => { const { view } = helpers(t); for (const s of process.env.PEEK.split(';')) { const [n, p, q, f] = s.split(':'); console.log(n, JSON.stringify(await view(n, p.split(',').map(Number), q.split(',').map(Number), Number(f || 62)))) } }
