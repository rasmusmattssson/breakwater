// Firs (blender/xmas_fir*.py): branches in three levels of detail and the sheet of twigs they are cut out of. src/world/firs.js grows the trees.
export default {
  key: 'fir',
  shapes: { parts: 'fir.glb' },
  textures: {
    color: { file: 'fir-color.webp', srgb: true, repeat: true }, mask: { file: 'fir-mask.jpg', repeat: true }, normal: { file: 'fir-normal.jpg', kind: 'data', repeat: true },
    bark: { file: 'fir-bark.webp', srgb: true, repeat: true }, barkNormal: { file: 'fir-bark-normal.jpg', kind: 'data', repeat: true }, snow: { file: 'xmas-snow.jpg', repeat: true },
  },
}
