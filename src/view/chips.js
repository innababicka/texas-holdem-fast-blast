// Keep change for small bets. The seat determines the way chips are arranged,
// never their total. No randomness here: resting chips must not move on redraw.
const change = [50, 125, 100]
export function chipPiles(amount, seat) {
  if (!amount) return []
  const reserve = Math.min(Math.floor(amount / 5), change[seat] ?? 125)
  const hundreds = Math.floor((amount - reserve) / 100)
  const remainder = amount - 100 * hundreds
  const small = seat === 2 ? 15 : 5
  const quarters = Math.max(0, Math.floor((remainder - Math.min(small, Math.floor(amount / 10))) / 25))
  const fives = Math.floor((remainder - 25 * quarters) / 5)
  const piles = []
  // Keep each finish together, with odd chips on top of the smallest pile.
  for (const [value, count] of [[100, hundreds], [25, quarters], [5, fives]]) {
    if (count) piles.push(Array(count).fill(value))
  }
  if (amount % 5) {
    if (!piles.length) piles.push([])
    piles.at(-1).push(...Array(amount % 5).fill(1))
  }
  // Break down tall stacks at the back before they could hide the pot label.
  const limit = seat == null ? 12 : 11
  const byHeight = (a, b) => b.length - a.length
  piles.sort(byHeight)
  while (piles[0].length > limit && piles.length < 4) {
    piles.push(piles[0].splice(Math.min(limit, Math.ceil(piles[0].length * .6))))
    piles.sort(byHeight)
  }
  while (piles[0].length > limit && piles[0].length > piles.at(-1).length + 1) {
    piles.at(-1).unshift(piles[0].shift())
    piles.sort(byHeight)
  }
  // Leave the two tallest piles apart when a large pot spans the table.
  if (seat == null && piles.length === 4) return [piles[1], piles[3], piles[0], piles[2]]
  return piles
}

// Offsets on the felt, in chip diameters, back to front. The distant seats
// have less lateral space on phones so their stacks follow the table edge.
export function pilePositions(count, seat, column) {
  if (count === 1) return [[0, 0]]
  if (column) {
    const side = seat === 1 ? 1 : -1
    return Array.from({ length:count }, (_, i) =>
      [side * (i % 2 ? .074 : -.05), (i - (count - 1) / 2) * .78 - .17])
  }
  if (seat == null) {
    if (count === 4) return [[-1.64,.045], [-.56,-.075], [.51,.05], [1.65,-.105]]
    return Array.from({ length:count }, (_, i) =>
      [(i - (count - 1) / 2) * 1.09, i % 2 ? .065 : -.07])
  }
  const side = seat === 0 ? 1 : -1
  const positions = [[-.54 * side, -.26], [.55 * side, seat === 2 ? .02 : -.11]]
  if (count === 3) positions.push([(seat === 0 ? -.21 : .17) * side, .39])
  if (count === 4) positions.push([-.6 * side, .4], [.47 * side, .54])
  return positions
}
