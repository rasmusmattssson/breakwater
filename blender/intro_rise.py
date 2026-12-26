"""The film's hero getting up from the snow, from a recording of a real person (blender/mocap, clip 140_01).

  /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 -I blender/intro_rise.py [clip] [from] [to]

Writes src/models/intro-rise.json: 40 pictures a second; places in metres (his leg as long as the soldier's), turns as x y z w from the soldier's own rest pose.
"""
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + '/mocap')
from mocap import Clip, quat, rot
clip, t0, t1 = (sys.argv[1:] + ['140_01', '1.0', '5.2'][len(sys.argv) - 1:])[:3]; t0, t1 = float(t0), float(t1)
c = Clip(clip).face(); L = lambda a, b: float(np.linalg.norm(c.P[a][0] - c.P[b][0])); leg = L('LeftUpLeg', 'LeftLeg') + L('LeftLeg', 'LeftFoot'); k = 0.836 / leg
RATE = 40; T = np.arange(t0, t1 + 1e-6, 1 / RATE); back = rot('Y', np.array(180.0))
def at(v):  # smooth over 50 ms: the markers tremble a little
    x = T / c.dt; w = np.arange(-6, 7); g = np.exp(-(w / 3.0) ** 2); g /= g.sum(); return sum(v[np.clip((x + i).astype(int), 0, c.n - 1)] * q for i, q in zip(w, g))
floor = min(c.P[s + 'ToeBase'][int(4.5 / c.dt):, 1].min() for s in ('Left', 'Right')); o = np.array([c.P['Hips'][int(t1 / c.dt), 0], floor, c.P['Hips'][int(t1 / c.dt), 2]])
pos = {n: np.round((at(c.P[b]) - o) * k, 4).tolist() for n, b in dict(hips='Hips', shinL='LeftLeg', shinR='RightLeg', footL='LeftFoot', footR='RightFoot', toeL='LeftToeBase', toeR='RightToeBase', armL='LeftArm', armR='RightArm', foreL='LeftForeArm', foreR='RightForeArm', handL='LeftHand', handR='RightHand').items()}
turn = {}
for n, b in dict(hips='Hips', spine='Spine', chest='Spine1', neck='Neck', head='Head').items():
    q = np.array([quat(m @ back) for m in c.R[b]])
    for i in range(1, len(q)): q[i] *= 1 if q[i] @ q[i - 1] >= 0 else -1
    z = at(q); turn[n] = np.round(z / np.linalg.norm(z, axis=1)[:, None], 4).tolist()
print('joints', [j['n'] for j in c.J][:40]); print('leg', round(leg, 3), 'scale', round(k, 3), 'pictures', len(T))
for i in range(0, len(T), 16): print(round(float(T[i]), 2), 'hips', pos['hips'][i], turn['hips'][i], 'head', turn['head'][i], 'toeL-footL', np.round(np.array(pos['toeL'][i]) - pos['footL'][i], 2).tolist(), 'handL', pos['handL'][i], 'handR', pos['handR'][i])
json.dump(dict(clip=clip, start=t0, rate=RATE, pos=pos, turn=turn), open(HERE + '/../src/models/intro-rise.json', 'w'), separators=(',', ':')); print(os.path.getsize(HERE + '/../src/models/intro-rise.json'), 'bytes')
