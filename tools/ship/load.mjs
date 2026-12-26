// How long the map takes to build with and without the new ship (add &ship=plain).   node tools/shot.mjs --port 5224 --query "only=world&auto=1&manual=1&god=1&bots=0" --script tools/ship/load.mjs
export default async ({ run }) => { await run(() => 1) }
