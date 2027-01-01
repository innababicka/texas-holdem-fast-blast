import { pack, evaluate, rank } from '../poker/cards.js'

export const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(x, max))
export const passive = view => ({ type: view.legal.call ? 'call' : 'check' })
export const fold = view => ({ type: view.legal.call ? 'fold' : 'check' })

// Raise targets include all money already in front of this player.
export function size(view, fraction) {
  const { bet, pot, legal } = view
  const to = bet + Math.round((pot + legal.call) * fraction)
  return legal.canRaise ? { type: 'raise', to: clamp(to, legal.min, legal.max) } : passive(view)
}

// Independently sample plausible deals, without replacement, from a fresh
// pack minus exactly the visible cards. Ties receive fractional equity.
export function equity(view, rng, samples) {
  const visible = view.hole.concat(view.board)
  const pool = pack.filter(card => !visible.includes(card))
  const rivals = view.seats.filter((s, i) => i !== view.id && !s.folded).length
  let won = 0
  for (let n = 0; n < samples; n++) {
    let count = pool.length
    function draw() {
      const index = Math.floor(rng() * count--)
      const card = pool[index]
      pool[index] = pool[count]
      pool[count] = card
      return card
    }
    const board = [...view.board]
    while (board.length < 5) board.push(draw())
    const hero = evaluate(board.concat(view.hole)).value
    let ties = 1
    for (let i = 0; i < rivals; i++) {
      const opponent = evaluate([...board, draw(), draw()]).value
      if (opponent > hero) { ties = 0; break }
      if (opponent === hero) ties++
    }
    if (ties) won += 1 / ties
  }
  return won / samples
}

export function signals(view, stats) {
  const opponents = stats.filter((_, i) => i !== view.id && !view.seats[i].folded)
  const mean = f => opponents.reduce((sum, s) => sum + f(s), 0) / opponents.length
  const price = view.legal.call / (view.legal.call + view.pot || 1)
  const [a, b] = view.hole.map(rank)
  return {
    price,
    pressure: view.legal.call / view.seats[view.id].stack,
    position: view.id === view.button,
    foldRate: mean(s => (s.folds + 1.5) / (s.faced + 4)),
    aggression: mean(s => (s.raises + 1) / (s.actions + 4)),
    checked: opponents.some(s => s.last === 'check'),
    headsUp: opponents.length === 1,
    pair: a === b,
    suited: view.hole[0][1] === view.hole[1][1],
    connected: Math.abs(a - b) <= 2,
    high: Math.max(a, b)
  }
}
