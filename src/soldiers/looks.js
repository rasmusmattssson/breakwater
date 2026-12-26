// What each soldier wears: names of pieces made in blender/soldier.py and soldier_xmas.py. Blue wears round knitted hats and
// ear flaps, red wears pointed Santa hats, so the teams differ by outline as well as by colour.
const LEGS = 'trousers cargoL cargoR kneeL kneeR holster belt beltkit bootL bootR handL handR'
const COAT = LEGS.replace('cargoL cargoR kneeL kneeR', 'cargoL~ cargoR~ kneeL~ kneeR~') + ' parka furhem furcuffs furhood hood cuffL~ cuffR~', TOP = LEGS + ' legstrap shirt cuffL cuffR', VEST = TOP + ' bandL bandR vestfront vestback hydro sides straps mags kit'
//   ~: always the light shape, because hardly any of it can be seen      knit: the shirt becomes a sweater with a pattern
export const LOOKS = {
  blue: [
    { name: 'sweater', parts: TOP + ' scarf bobble baubles', knit: true },
    { name: 'parka and ear flaps', parts: COAT + ' trapper', coat: true },
    { name: 'plate carrier', parts: VEST.replace('cargoL cargoR', 'cargoL~ cargoR~') + ' scarf bobble' },
    { name: 'parka and candy canes', parts: COAT + ' bobble canes', coat: true },
  ],
  red: [
    { name: 'Santa coat', parts: COAT + ' furfront santa', coat: true },
    { name: 'plate carrier and helmet', parts: VEST.replace(' beltkit', '') + ' collar helmet chinstrap santahelmet' },
    { name: 'sweater', parts: TOP + ' scarf santa baubles', knit: true },
    { name: 'parka, helmet and candy canes', parts: COAT.replace(' beltkit', '') + ' helmet chinstrap santahelmet canes', coat: true },
  ],
}
/** The marksman who lies in wait in the woods (actor.kind 'scout'): a white ragged cape with the hood up over the coat, wool over the nose, a band in the
 *  team's colour round each arm. A look of its own, not one of the four above, so everybody else dresses as before. cape, uphood, wrap, strips and ties
 *  come from blender/scout_cape.py; print: coat and trousers get the white camouflage (textures.js). */
export const SCOUT = { name: 'white cape', parts: 'trousers cargoL~ cargoR~ kneeL~ kneeR~ holster belt bootL bootR handL handR parka furhem furcuffs cuffL~ cuffR~ wrap uphood cape strips ties', coat: true, print: true }
/** Layers of hair on top of the fur, by piece: the most where the camera comes closest. */
export const HAIR = { furhood: 2, santa: 2, bobble: 2, trapper: 2, santahelmet: 1, furcuffs: 1, furfront: 1, furhem: 1 }
export const HATS = new Set('bobble santa santahelmet trapper helmet chinstrap'.split(' '))
