// Each contribution interval has its own eligible hands. A singleton top
// interval is returned to its owner, never counted as a pot they won.
export function potLayers(seats, button) {
  const pots = [], refunds = seats.map(() => 0)
  const levels = [...new Set(seats.map(s => s.paid))].filter(Boolean).sort((a, b) => a - b)
  const clockwise = seats.map((_, n) => (button + 1 + n) % seats.length)
  let bottom = 0
  for (const top of levels) {
    const contributors = clockwise.filter(i => seats[i].paid >= top)
    const amount = (top - bottom) * contributors.length
    bottom = top
    if (contributors.length === 1) {
      refunds[contributors[0]] += amount
      continue
    }
    const eligible = contributors.filter(i => !seats[i].folded)
    if (!eligible.length) throw Error('A pot needs a live hand')
    const last = pots.at(-1)
    if (last && last.eligible.join() === eligible.join()) {
      last.amount += amount
    } else {
      pots.push({ amount, eligible })
    }
  }
  return { pots, refunds }
}

export function distribute(seats, hands, button) {
  const { pots, refunds } = potLayers(seats, button)
  const winnings = seats.map(() => 0)
  for (const pot of pots) {
    const best = Math.max(...pot.eligible.map(i => hands[i]?.value ?? 0))
    pot.winners = pot.eligible.filter(i => (hands[i]?.value ?? 0) === best)
    const share = Math.floor(pot.amount / pot.winners.length)
    const remainder = pot.amount % pot.winners.length
    pot.winners.forEach((i, order) => { winnings[i] += share + Number(order < remainder) })
  }
  return { pots, refunds, winnings }
}
