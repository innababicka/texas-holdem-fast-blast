import { equity, signals, passive, size, fold, clamp } from './shared.js'

// Antigravity adapts to the table. Opponents' raises shape its risk
// estimate, while their folds influence bluff frequency and bet sizing.
export function antigravity(view, stats, rng) {
  const s = signals(view, stats)
  const equityShare = equity(view, rng, 225)
  const risk = s.pressure * (.28 - s.aggression * .22)
  const edge = equityShare - s.price - risk - (s.headsUp ? .01 : .055)
  const contest = s.foldRate * (s.position ? 1.15 : .9)
  const bluff = rng() < clamp(contest * .27 + (s.checked ? .09 : 0), .025, .28)
  if (view.legal.canRaise && s.pressure < .08 && bluff && equityShare < .33)
    return size(view, s.foldRate > .55 ? .42 : .72)
  if (edge < -.035 && view.legal.call > 0) return fold(view)
  const target = s.headsUp ? .59 : .49
  if (equityShare > target + risk && rng() < .69) {
    const value = .36 + (equityShare - target) * 1.25 + .22 * (1 - contest)
    return size(view, value)
  }
  return passive(view)
}
