import { equity, signals, passive, size, fold } from './shared.js'

// Loose positional aggressor. Semi-bluffs draws, attacks checks, backs off
// against calling stations, and defends more against frequent raises.
export function antigravity(view, stats, rng) {
  const s = signals(view, stats)
  const share = equity(view, rng, 125)
  const cards = view.hole.concat(view.board)
  const draw = view.street > 0 && view.street < 3 &&
    cards.some(c => cards.filter(x => x[1] === c[1]).length === 4)
  const playable = !view.street && (s.pair || (s.connected && s.suited) || s.high === 14)
  const attack = .065 + .32 * s.foldRate + (s.checked ? .11 : 0) + (s.position ? .09 : 0)
  const bluff = s.pressure < .10 && rng() < attack * (draw || playable ? 1.45 : .68)
  const value = share > (s.headsUp ? .62 : .51) + .12 * s.pressure
  if (view.legal.canRaise && (bluff || (value && rng() < .78))) {
    if (share > .83 && view.pot >= view.seats[view.id].stack * .6)
      return { type: 'raise', to: view.legal.max }
    return size(view, .58 + rng() * .53)
  }
  const tolerance = (draw ? .085 : 0) + (playable ? .05 : 0) + .14 * s.aggression
  return share + tolerance < s.price + .055 + .23 * s.pressure ? fold(view) : passive(view)
}
