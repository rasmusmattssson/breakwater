// tools/world/test.mjs with the dice loaded: the same chances for the new and the plain ship (add &ship=plain), so their bots can be compared.
//   SEED=1 node tools/shot.mjs --port 5224 --query "only=world&auto=1&manual=1&god=1" --script tools/ship/soak.mjs
import test from '../world/test.mjs'
export default async (o) => { await o.run((s) => { Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }, Number(process.env.SEED || 1)); return test(o) }
