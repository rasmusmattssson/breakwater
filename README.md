<p align="center">
  <img src="docs/title.jpg" alt="Breakwater: Not so silent night" width="100%">
</p>

# Breakwater

A first-person shooter set on Christmas Eve in a snowed-in port. It runs in your browser.

![A minute into a match: through the warehouse, then a fight between the containers](docs/gameplay.webp)

You're in the North Pole Guard. The other side is the Naughty List. It's eight against eight, you and fifteen bots, fighting over a warship, a warehouse full of presents and a small village behind the woods.

## Play it

You need Chrome and [Node](https://nodejs.org) 20.19 or newer.

```bash
git clone --depth 1 https://github.com/rasmusmattssson/breakwater.git
cd breakwater
npm install
npm run dev
```

Then open http://localhost:5204. The first load takes around ten seconds. Sound on!

I've only tried it in Chrome on an M4 MacBook Pro, where it runs at about 60 fps.

## What's in there

<table>
  <tr>
    <td width="50%"><img src="docs/warship.jpg" alt="The deck of the warship at dusk"><br>The warship. Whoever holds it gets to fire the big guns.</td>
    <td width="50%"><img src="docs/zipline.jpg" alt="A soldier on a zipline past a crane"><br>Ziplines, ladders and rooftops. The bots know about them too.</td>
  </tr>
  <tr>
    <td><img src="docs/warehouse.jpg" alt="Inside the warehouse, by the Christmas tree"><br>The warehouse, where most matches turn ugly.</td>
    <td><img src="docs/woods.jpg" alt="Snowy woods under northern lights"><br>The woods. Quiet, until they aren't.</td>
  </tr>
  <tr>
    <td><img src="docs/village.jpg" alt="Two soldiers on a frozen village square with a church"><br>The village square is a skating rink. Yes, you slide. Shoot the bell in the church tower.</td>
    <td><img src="docs/crawling.jpg" alt="A soldier lying in the snow by a stone wall"><br>Lie down in the snow and they notice you later. It works for them too.</td>
  </tr>
  <tr>
    <td><img src="docs/blizzard.jpg" alt="A cocoa stall in a blizzard"><br>Once a match a blizzard rolls in. Good luck seeing anyone.</td>
    <td><img src="docs/nutcracker.jpg" alt="A tall wooden nutcracker in a blue coat"><br>He's slow, he's huge and he has a machine gun.</td>
  </tr>
  <tr>
    <td><img src="docs/present.jpg" alt="A present coming down on a striped parachute"><br>Presents come down on parachutes. Get there first and you get the good stuff.</td>
    <td><img src="docs/marksman.jpg" alt="A marksman in white camouflage"><br>If you spot a glint in the woods, it's already too late.</td>
  </tr>
  <tr>
    <td><img src="docs/helping.jpg" alt="Helping a fallen friend up in the warehouse"><br>The Long Night: four of you against ten waves. If a friend goes down, you can get them back up.</td>
    <td><img src="docs/king.jpg" alt="A nutcracker with a crown and a machine gun marching past a cocoa stall"><br>The Nutcracker King. He comes last.</td>
  </tr>
  <tr>
    <td><img src="docs/mess.jpg" alt="The ship's mess with Christmas dinner on the table"><br>Someone left Christmas dinner on the table.</td>
    <td><img src="docs/santa.jpg" alt="Santa at the reins of the sleigh with the squad behind him"><br>The opening film. Santa drives, it doesn't go well.</td>
  </tr>
</table>

- Three modes. Team Deathmatch, Hold, where you keep three places for points, and The Long Night, where you and three friends guard Santa's presents until the sun comes up
- Eight guns, with sights, silencers and bigger magazines to choose from, plus two silly ones that only come in presents
- Windows break, and hiding behind thin wood won't save you
- Get five kills in a row and Santa flies over to drop exploding presents on a spot you pick
- No mouse needed. I play on a trackpad, so everything has a key

## Controls

| Key | |
|---|---|
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> | Move |
| Trackpad or mouse | Look around |
| <kbd>F</kbd> or click | Fire |
| <kbd>E</kbd> or right click | Aim |
| <kbd>Shift</kbd> / <kbd>Space</kbd> / <kbd>C</kbd> | Sprint / jump / crouch, or slide if you're sprinting |
| <kbd>Z</kbd> | Lie down and crawl, or dive if you're sprinting |
| <kbd>R</kbd> / <kbd>Q</kbd> | Reload / swap weapon |
| <kbd>G</kbd> / <kbd>V</kbd> | Grenade / knife |
| <kbd>X</kbd> | Grab a zipline, open a present, help a friend up, use the ship's guns |
| <kbd>3</kbd> <kbd>4</kbd> <kbd>5</kbd> | Killstreaks |

## How it got here

<table>
  <tr>
    <td width="50%"><img src="docs/first-version.jpg" alt="The first version: a port in daylight"><br>The first version</td>
    <td width="50%"><img src="docs/jingle.jpg" alt="The same game now: snow, lights and a triple kill"><br>Now</td>
  </tr>
</table>

I wanted to see how far I could get with [Claude Code](https://claude.com/claude-code) and no game engine. In the first version everything was code, even the textures, and the whole game was a single 1.4 MB file.

Then Blender joined in. Nobody models by hand here: the soldiers, guns, trees and reindeer come out of the Python scripts in [`blender/`](blender). And by then it was nearly Christmas, so the port got snow, the containers turned into presents and the enemies got Santa hats.

There's still not a single sound file in the repo. Every shot, footstep and sleigh bell is made in the browser when you play.

## Thanks to

- [three.js](https://threejs.org), which does the drawing
- [Poly Haven](https://polyhaven.com) for the photographed wood, metal, cloth and snow (CC0) that the Blender textures are built from
- Carnegie Mellon's motion capture library, for how the soldiers run. The data used in this project was obtained from [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu). The database was created with funding from NSF EIA-0196217. BVH conversion by Bruce Hahne.
