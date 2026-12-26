# Recorded human movement

18 recordings of real people (4.5 MB), from the Carnegie Mellon motion capture database, in the BVH version by Bruce Hahne; addresses in `sources.txt`. Free for research and commercial use, no restrictions. Carnegie Mellon would like this line where results are published: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."

- `bvh/` the recordings. `mocap.py` reads them (`Clip(name).face()`: metres, y up, moving towards -z like the game). Needs Blender's own Python: `/Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 -I blender/mocap/mocap.py`
- `cycles/<clip>.json` one full stride, 32 pictures, from left foot down to left foot down, closed so that it repeats: `hips` (sway, height, surge in metres), `fromHips` (every joint relative to the hips), `turn` (every joint's turn in the world as x y z w; the bones' own rest pose is that of the BVH file, not the game's), `leftUp`, `rightDown`, `rightUp` (parts of the stride) and measured numbers.
- `sheet.py` draws stick figures (svg). Pictures: `shots/mocap/`.

| Clip | What | Use |
|---|---|---|
| 09_01, 09_02, 09_03, 09_06 | upright run, 3.5 to 3.6 m/s, repeats within 1 cm | **best for the normal run** |
| 35_17, 35_22 | same, other person, 3.2 and 3.5 m/s | variation between soldiers |
| 127_07 | low, fast run leaning well forward, 4.2 m/s | **run under fire**, repeats within 3.5 cm, needs smoothing |
| 127_06, 16_55 | same, still speeding up | feet partly wrong at the seam, look only |
| 141_01, 143_01, 143_02 | easy jog, about 3 m/s (60 pictures a second) | slow end of the blend |
| 127_03, 127_05, 143_03 | start, quick stop, start | starting and stopping |
| 140_01, 140_02 | getting up from lying face down, 6 to 7 s | the film's `rise` shot |
| 111_03 | crawling on hands and knees, 5 to 9 s into the clip | rhythm only: **not** the low crawl |

**Nobody runs 6.5 m/s here.** Do not play a clip faster: the legs would whirl. Keep its shapes and timing and lengthen the stride: about 0.62 s per full stride and 4 m, the foot still lands 25 to 30 cm ahead of the hips, but pushes off further behind, with a longer time in the air, higher thigh and heel. Nobody carries a gun either: take legs, hips, spine, shoulders and head from the recording, and put the arms on the rifle.
