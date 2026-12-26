// What things are called on screen. The ids stay as they are everywhere else; the shared names are not ours to change.
import { weaponName as shared } from '../shared/weaponData.js'

const SHOWN = { airstrike: "Santa's Sleigh", broadside: 'Bauble Barrage', shipguns: "The ship's guns" }
export const weaponName = (id) => SHOWN[id] || shared(id)
/** The barrage also reports its blasts as `airstrike`. The match says which of the two is going off right now. */
export const sourceOf = (match, weaponId) => (weaponId === 'airstrike' && match.blast) || weaponId

export const TEAMS = { blue: 'North Pole Guard', red: 'Naughty List' }
/** Deaths without a killer. */
export const OWN = { frag: ['Your own grenade', 'Return to sender.'], firework: ['Your own rocket', 'Light the fuse. Then step back.'], airstrike: ['Your own present', 'Next time, let go of it sooner.'], broadside: ['Your own bauble', 'Glass breaks. So do you.'], shipguns: ['Your own shell', 'It came down where you pointed.'], fall: ['A long fall', 'Only Santa can land on roofs.'] }
export const NOBODY = ['The cold', 'Wrap up warm next time.']

export const TITLE = 'Breakwater', SUB = { hold: 'Christmas Eve at the port. Eight against eight.', tdm: 'Christmas Eve at the port. Eight against eight.', night: 'Christmas Eve at the port. Four against the dark.' }
export const PAUSED = 'Time for a cup of cocoa. The match waits for you.'
export const HINTS = { recruit: 'Slow to react, easy on you.', regular: 'A fair fight.', veteran: 'Quick, accurate and hits harder.' }
/** The two modes in words. `goal`: what the time limit and the score are about. {third}: the gate or the village square, by lot (hud.js puts it in). */
export const MODE = {
  hold: { small: 'Three places', unit: 'points', later: `Hold the warship, the warehouse and a third place, the forest gate or the village square. Every place you hold gives points, and more places give more.`, note: 'Stand in a place to take it.', start: 'Hold the warship, the warehouse and the {third}' },
  tdm: { small: 'Most kills', unit: 'kills', later: `You fight for the ${TEAMS.blue}. Get more kills than the ${TEAMS.red} before midnight.`, note: 'Every kill is a point.', start: '' },
  night: { small: 'Ten waves', unit: 'waves', later: `You and three friends keep the warehouse with Santa's presents. Ten waves come out of the dark. Stand until the sun comes up.`, note: 'Help your friends up. Do not let the presents go.', start: 'Keep the warehouse until the sun comes up' },
}
export const RESULT = {
  win: { word: 'Victory', face: 'gold', score: 'Christmas is saved. Your team reached the score limit first.', time: 'Christmas is saved. Your team was ahead at midnight.' },
  loss: { word: 'Defeat', face: 'coal', score: 'Coal for everyone. The Naughty List reached the score limit first.', time: 'Coal for everyone. The Naughty List was ahead at midnight.' },
  dawn: { word: 'Dawn', face: 'gold', score: 'The sun is up and the Naughty List has gone home. The presents are safe.' },
  fallen: { word: 'Defeat', face: 'coal', score: 'All of you were down, and nobody was left to keep the door.' },
  presents: { word: 'Defeat', face: 'coal', score: 'They carried off the last present. The sleigh leaves empty.' },
  draw: { word: 'Draw', face: 'ice', score: 'A silent night. Nobody won.', time: 'A silent night. Time ran out and nobody was ahead.' },
}
