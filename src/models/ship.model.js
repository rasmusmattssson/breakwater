// Painted sheets for the warship (blender/ship_sheets.sh, blender/ship_*.py). src/world/ship-skin.js packs them into two texture arrays.
const sheet = (n) => ({ [n + 'Color']: { file: `ship-${n}-color.webp`, srgb: true, raw: true }, [n + 'Orm']: { file: `ship-${n}-orm.jpg`, raw: true }, [n + 'Normal']: { file: `ship-${n}-normal.jpg`, raw: true } })
// ship-gun: the turret, baked by blender/ship_gun.sh. ship-props: small things on board, blender/ship_props.sh
export default { key: 'ship', scenes: { gun: 'ship-gun.glb', props: 'ship-props.glb' }, textures: { ...sheet('steel'), ...sheet('deck'), ...sheet('fit'), ...sheet('gun'), ...sheet('room'), ...sheet('props') } }
