# Quick look at a painted sheet as if a lamp stood to the left: shows welds, dents and wear better than the bare pictures.   <blender python> tools/ship/lit.py steel out.png [x0 y0 size]
import sys, subprocess, numpy as np
sys.path.insert(0, 'blender'); from ship_paint import png
n, out = sys.argv[1:3]; crop = [float(v) for v in sys.argv[3:6]] or [0, 0, 1]
def rd(k):
    q = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f'blender/out/ship/{n}-{k}.png'], capture_output=True, text=True).stdout.strip().split(','); w, h = map(int, q[:2])
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'blender/out/ship/{n}-{k}.png', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout, np.uint8).reshape(h, w, 3) / 255; x0, y0, z = int(crop[0] * w), int(crop[1] * h), int(crop[2] * w); return a[y0:y0 + z, x0:x0 + z]
c, o, m = rd('color') ** 2.2, rd('orm'), rd('normal') * 2 - 1; m[..., 2] = np.sqrt(np.clip(1 - m[..., 0] ** 2 - m[..., 1] ** 2, 0, 1)); L = np.array([-.72, .42, .55]); L /= np.linalg.norm(L); H = L + [0, 0, 1]; H /= np.linalg.norm(H)
d = np.clip(m @ L, 0, 1); a2 = o[..., 1] ** 4; nh = np.clip(m @ H, 0, 1); spec = a2 / (np.pi * (nh * nh * (a2 - 1) + 1) ** 2) * .04; png(out, np.clip(c * (d * 1.5 + .35 * o[..., 0])[..., None] + (spec * d)[..., None], 0, 1) ** (1 / 2.2))
