// Writes the hand skeleton (rest pose) as Blender reads it: blender/hands-bones.json.   node tools/shot.mjs --port 5214 --query "only=none&auto=1&manual=1&bots=0" --script tools/hands/dump.mjs
import fs from 'node:fs'
export default async ({ run }) => {
  const d = await run(async () => { const H = await import('/src/weapons/hands.js'); return H.skeleton() })
  fs.writeFileSync('blender/hands-bones.json', JSON.stringify(d)); console.log('bones', d.bones.length)
}
