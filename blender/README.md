# Blender scripts

Everything in `src/models` that isn't plain code was made by these scripts, run with `blender -b`. You don't need Blender to play or to change the game: the finished models are already in the repo.

To run them again you need Blender 5.3 and the photo materials, which are too big to keep here. They are free (CC0) from [Poly Haven](https://polyhaven.com). Put each one in `blender/photo/<name>/` as `color.jpg`, `rough.jpg`, `ao.jpg` and `normal.jpg`, 2048 pixels wide:

`brown_planks_03`, `blue_painted_planks`, `distressed_painted_planks`, `black_walnut_veneer_01`, `bark_brown_02`, `chinese_cedar_bark`, `brown_leather`, `wool_boucle`, `poly_wool_herringbone`, `knitted_fleece`, `curly_teddy_natural`, `velour_velvet`, `crepe_satin`, `metal_plate_02`, `green_metal_rust`, `snow_02`, `snow_field_aerial`

Good places to start reading: `lib.py` (the helpers), `gun_ar.py` (a rifle) and `soldier.py`.
