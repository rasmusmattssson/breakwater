// One source of truth for weapon numbers. Player weapons, bots, UI and combat all read this.
// The ids and field names are fixed. The weapons module may tune the values.
// damage: [near, far]; range: metres where near damage ends and far damage begins.
// spread and recoil in radians. rpm = rounds per minute. times in seconds.
// pierce: how much a bullet gets through, in centimetres of solid wood (what things cost: src/world/hits.js). Missing = 6.
export const WEAPONS = {
  ar: {
    id: 'ar', name: 'KV-7', kind: 'Assault rifle', slot: 'primary', auto: true, rpm: 720, pellets: 1,
    damage: [30, 22], range: [25, 50], head: 1.5, legs: 0.9, mag: 30, reserve: 180, reload: 2.1, reloadEmpty: 2.6,
    adsTime: 0.22, adsFov: 45, spreadHip: 0.035, spreadAds: 0.0015, recoil: [0.011, 0.005], pierce: 22, move: 0.95, moveAds: 0.665,
  },
  smg: {
    id: 'smg', name: 'Wasp 9', kind: 'Submachine gun', slot: 'primary', auto: true, rpm: 900, pellets: 1,
    damage: [26, 15], range: [12, 28], head: 1.4, legs: 0.9, mag: 32, reserve: 192, reload: 1.8, reloadEmpty: 2.2,
    adsTime: 0.16, adsFov: 50, spreadHip: 0.028, spreadAds: 0.004, recoil: [0.008, 0.006], pierce: 10, move: 1.0, moveAds: 0.8,
  },
  shotgun: {
    id: 'shotgun', name: 'Dockhand 12', kind: 'Pump shotgun', slot: 'primary', auto: false, rpm: 75, pellets: 9,
    damage: [19, 4], range: [6, 17], head: 1.2, legs: 0.9, mag: 7, reserve: 42, reload: 0.55, reloadEmpty: 0.75, perShell: true,
    adsTime: 0.2, adsFov: 52, spreadHip: 0.062, spreadAds: 0.048, recoil: [0.05, 0.01], pierce: 5, move: 0.97, moveAds: 0.75,
  },
  sniper: {
    id: 'sniper', name: 'Longwatch .338', kind: 'Bolt-action sniper', slot: 'primary', auto: false, rpm: 48, pellets: 1,
    damage: [130, 110], range: [60, 120], head: 2, legs: 0.7, mag: 5, reserve: 30, reload: 2.9, reloadEmpty: 3.4, scope: true,
    adsTime: 0.34, adsFov: 16, spreadHip: 0.09, spreadAds: 0, recoil: [0.06, 0.012], pierce: 60, move: 0.9, moveAds: 0.54,
  },
  // two hits to 80 m and beyond, wherever they land in the first 65; slow to raise and poor from the hip, so it belongs to the long views
  dmr: {
    id: 'dmr', name: 'Lodestar 14', kind: 'Marksman rifle', slot: 'primary', auto: false, rpm: 220, pellets: 1,
    damage: [56, 46], range: [80, 130], head: 1.6, legs: 0.9, mag: 15, reserve: 75, reload: 2.3, reloadEmpty: 2.8,
    adsTime: 0.31, adsFov: 21, spreadHip: 0.055, spreadAds: 0.0008, recoil: [0.021, 0.007], pierce: 40, move: 0.92, moveAds: 0.6,
  },
  // steady: the share of kick and spread that goes away after a second on the trigger, and most of it at once when you crouch
  lmg: {
    id: 'lmg', name: 'Bellringer', kind: 'Light machine gun', slot: 'primary', auto: true, rpm: 640, pellets: 1,
    damage: [31, 24], range: [35, 70], head: 1.4, legs: 0.9, mag: 100, reserve: 200, reload: 5.4, reloadEmpty: 6.3, steady: 0.6,
    adsTime: 0.45, adsFov: 50, spreadHip: 0.068, spreadAds: 0.0045, recoil: [0.0135, 0.0075], pierce: 34, move: 0.84, moveAds: 0.52,
  },
  pistol: {
    id: 'pistol', name: 'Tern 9', kind: 'Pistol', slot: 'secondary', auto: false, rpm: 400, pellets: 1,
    damage: [34, 20], range: [14, 30], head: 1.5, legs: 0.9, mag: 13, reserve: 52, reload: 1.4, reloadEmpty: 1.7,
    adsTime: 0.13, adsFov: 54, spreadHip: 0.022, spreadAds: 0.003, recoil: [0.018, 0.006], pierce: 7, move: 1.0, moveAds: 0.88,
  },
  // two hits, or one to the head up close; six rounds, a kick you have to wait out and a long reload, where the Tern 9 is quick and forgiving
  revolver: {
    id: 'revolver', name: 'Krampus .44', kind: 'Revolver', slot: 'secondary', auto: false, rpm: 135, pellets: 1,
    damage: [66, 42], range: [20, 48], head: 1.6, legs: 0.85, mag: 6, reserve: 30, reload: 2.9, reloadEmpty: 2.9,
    adsTime: 0.21, adsFov: 50, spreadHip: 0.036, spreadAds: 0.0022, recoil: [0.055, 0.014], move: 0.97, moveAds: 0.8, pierce: 11,
  },
  // The two below come from a supply drop only and are not in the menu (ctx.weapons.giveSpecial). What they fire flies: see src/weapons/launchers.js.
  // launch: speed m/s, gravity m/s2, size of the ball, life in seconds, radius and splash of the burst, push m/s, slow = share of speed lost for `chill` seconds.
  // blast: hurts through combat.explode, so also the one who fired it. loft: how far above the sights the player's shot starts, in radians.
  snowball: {
    id: 'snowball', name: 'Flurry', kind: 'Snowball launcher', slot: 'special', auto: true, rpm: 165, pellets: 1,
    damage: [55, 55], range: [60, 120], head: 1.5, legs: 0.9, mag: 8, reserve: 24, reload: 2.6, reloadEmpty: 2.9,
    adsTime: 0.26, adsFov: 52, spreadHip: 0.03, spreadAds: 0.004, recoil: [0.02, 0.007], move: 0.93, moveAds: 0.68,
    launch: { speed: 38, gravity: 9.5, size: 0.06, life: 5, radius: 2, splash: 26, push: 4.4, slow: 0.5, chill: 1.8, loft: 0.058, glass: 0.7 },
  },
  firework: {
    id: 'firework', name: 'Midnight', kind: 'Firework launcher', slot: 'special', auto: false, rpm: 60, pellets: 1,
    damage: [240, 240], range: [60, 120], head: 1, legs: 1, mag: 1, reserve: 4, reload: 2.7, reloadEmpty: 2.7,
    adsTime: 0.36, adsFov: 50, spreadHip: 0.03, spreadAds: 0.002, recoil: [0.05, 0.012], move: 0.86, moveAds: 0.58,
    launch: { speed: 44, gravity: 2, size: 0.05, life: 2.1, radius: 7.5, splash: 240, push: 0, slow: 0, chill: 0, loft: 0.012, blast: true },
  },
  // only the nutcracker carries it (src/match/kinds.js): barrels that have to wind up first (spin) and a drum that runs hot, so its reload is the time it cools
  crank: {
    id: 'crank', name: 'Crank gun', kind: 'Crank gun', slot: 'nutcracker', auto: true, rpm: 660, pellets: 1,
    damage: [28, 19], range: [18, 45], head: 1.3, legs: 0.9, mag: 75, reserve: 750, reload: 5, reloadEmpty: 5.4, spin: 0.95,
    adsTime: 0.5, adsFov: 60, spreadHip: 0.024, spreadAds: 0.02, recoil: [0.002, 0.003], pierce: 18, move: 1, moveAds: 1,
  },
}
// Damage sources that are not guns. They appear as weaponId in damage, kill and explosion events.
export const OTHER_WEAPONS = {
  knife: { id: 'knife', name: 'Knife', damage: 135, range: 2.1 },
  frag: { id: 'frag', name: 'Frag grenade', damage: 140, radius: 6.5, fuse: 3, count: 2 },
  airstrike: { id: 'airstrike', name: 'Airstrike', damage: 180, radius: 8 },
}
export const PRIMARIES = ['ar', 'smg', 'shotgun', 'lmg', 'dmr', 'sniper']
export const SECONDARIES = ['pistol', 'revolver']
export const weaponName = (id) => (WEAPONS[id] || OTHER_WEAPONS[id] || { name: id }).name
