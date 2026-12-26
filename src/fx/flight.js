// How Santa's sleigh flies past during the airstrike. The picture (air.js) and the sound (../audio) both read this.
// Along its line it is at  s = -lead + speed * (t - (delay - fall))  metres from the first target, t seconds after the call.
// It keeps `beside` metres to the far side of the targets, seen from the player, and low: straight above them it would
// be over the top edge of the screen for somebody who looks level. The presents are thrown sideways to their places.
export const SLEIGH = { speed: 40, height: 14.5, fall: 1.3, lead: 26, beside: 13 }
