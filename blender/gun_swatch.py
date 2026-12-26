# Small blocks, one per surface, at the same fineness as a real gun: the quick way to judge a recipe before baking a whole gun.
#   bash tools/turn.sh blender -b --factory-startup -P blender/gun_swatch.py -- bake size=1024 mats=pinePoly,candy as=smg      then: node tools/shot.mjs ... --script tools/weapons/swatch.mjs
# Results stay in blender/out (swatch-color.png, ...), they never go into the game.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gun_kit import *
import gun_kit
MATS = OPT.get('mats', 'pinePoly,candy,black,brass,gold,ginger,wood,blued,pine,hullRed,cranberry,caneRed').split(',')
for m in MATS: LOOK.setdefault(m, (0x808080, .5, 0))
def block(m):
    """Plate with a hole, a slot, a raised rib, a deep corner and a rounded edge: all the places where a finish wears."""
    if m[:5] == 'candy': return union(prism(rounded(ngon(8, 13), 2), -26, 26, m, 'f', bev=1), box(-12.4, 0, 0, 4, 5, 60, m, .8, 1))
    b = slab([(-27, -15, 5), (27, -15, 2), (27, 9, 2), (19, 16, 3), (-27, 16, 5)], 13, m, seg=4, bev=1.1, bseg=2)
    b = cut(b, slab(slot(-20, 0, 8, 6, 5), 30, m), slab(rounded(rect(5, -10, 20, 3, 2), 3), 3, m, -6.5), pin(-20, 20, -7, -18, 3.4, m, 18, 0)); return union(b, slab(rounded(rect(-9, -11, 1, -8.6, 1), 2), 3, m, -7.0, bev=.4, bseg=1))
def body():
    out = []
    for i, m in enumerate(MATS): o = block(m); out.append(move(o, 0, (i % 4) * 62 - 93, 40 - (i // 4) * 40)); 
    return out
# the right half of every block counts as a place that gets knocked about
gun_surfaces.USED['swatch'] = [(0, (i % 4) * 62 - 93 + 20, 40 - (i // 4) * 40, 24) for i in range(len(MATS))]
if OPT.get('as'): old = gun_kit.gun_surfaces.build; gun_kit.gun_surfaces.build = lambda t, id, name, S: old(t, OPT['as'], name, S)
run('swatch', {'body': body}, None, lambda c, n, m: 1.3 if n.x < -.3 else .5, (body,))
