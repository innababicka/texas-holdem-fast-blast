import { equity, signals, passive, size, fold } from './shared.js'

// Codex plays cautiously, requiring a margin to call. Against frequent
// raisers it sometimes slow-plays a strong hand to invite another bet.
export function codex(view, stats, rng) {
  const s = signals(view, stats)
  const strength = equity(view, rng, 170) + (s.headsUp ? 0 : .075)
  const margin = .11 + .16 * s.pressure - .13 * s.aggression
  const trap = strength > .82 && s.aggression > .3 && rng() < .46
  if (trap) return passive(view)
  if (strength > .68 || (s.pair && s.high > 10 && !view.street)) {
    return size(view, strength > .83 ? .9 : .53)
  }
  const bluff = .03 + s.foldRate * .19 + (s.position ? .06 : 0)
  if (s.pressure < .065 && s.headsUp && strength < .39 && rng() < bluff)
    return size(view, .57)
  if (view.legal.call && strength < s.price + margin) return fold(view)
  return passive(view)
}
