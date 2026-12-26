// How the full-screen map lies on the screen. The match moves the cursor with it, the UI draws with it.
// North (-Z) is up, or the map is turned a quarter so that its long side fits a wide screen.
export function tacticalView(bounds, w, h, out = {}) {
  const bx = bounds.max.x - bounds.min.x, bz = bounds.max.z - bounds.min.z
  out.flip = bz > bx * 1.15
  const W = out.flip ? bz : bx, H = out.flip ? bx : bz
  out.scale = Math.min((w * 0.86) / W, (h * 0.7) / H) // pixels per metre
  out.cx = (bounds.min.x + bounds.max.x) / 2; out.cz = (bounds.min.z + bounds.max.z) / 2
  out.w = W * out.scale; out.h = H * out.scale
  return out
}
/** World metres to pixels from the map's centre. */
export const toMapX = (v, x, z) => (v.flip ? z - v.cz : x - v.cx) * v.scale
export const toMapY = (v, x, z) => (v.flip ? -(x - v.cx) : z - v.cz) * v.scale
