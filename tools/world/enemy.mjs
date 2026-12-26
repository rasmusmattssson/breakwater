// Is an enemy easy to see? Puts one soldier of the other team in chosen places and takes a picture from where a player would meet them.
//   SPOTS="name:cam x,y,z,enemy x,y,z,crouch;..." node tools/shot.mjs --port 5221 --size 1280x800 --query "auto=1&manual=1&god=1&bots=3&seed=7" --script tools/world/enemy.mjs      saved as shots/world/foe-<name>.png
import { helpers } from './lib.mjs'
export default async (t) => { const { view } = helpers(t)
  for (const v of process.env.SPOTS.split(';').filter(Boolean)) { const [n, r] = v.split(':'), [x, y, z, ex, ey, ez, crouch] = r.split(',').map(Number)
    const seen = await t.run((o) => { const g = window.__game, me = g.player.actor, V = g.THREE.Vector3; g.ai.update = () => {}; g.match.state = 'playing'; const foes = g.actors.list.filter((a) => a !== me && a.team !== me.team), e = foes[0]; for (const a of g.actors.list) if (a !== me && a !== e) a.position.set(43, 0, 12 + g.actors.list.indexOf(a) * 0.3)
      e.position.set(o.ex, o.ey, o.ez); e.velocity.set(0, 0, 0); e.yaw = Math.atan2(-(o.x - o.ex), -(o.z - o.ez)); e.crouching = !!o.crouch; for (let i = 0; i < 20; i++) { e.velocity.set(0, 0, 0); g.soldiers?.update?.(1 / 60) }
      return g.physics.lineClear(new V(o.x, o.y, o.z), e.eye(new V())) }, { x, y, z, ex, ey, ez, crouch })
    await view(`foe-${n}`, [x, y, z], [ex, ey + 1, ez]); console.log(n, 'free line to the eyes:', seen) } }
