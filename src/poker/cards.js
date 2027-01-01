export const ranks = '23456789TJQKA'
export const suits = 'cdhs'
export const pack = [...suits].flatMap(suit => [...ranks].map(rank => rank + suit))
export const rank = card => ranks.indexOf(card[0]) + 2
export const rankLabel = card => card[0] === 'T' ? '10' : card[0]
export const suitSymbol = card => '♣♦♥♠'[suits.indexOf(card[1])]
export const cardLabel = card => rankLabel(card) + suitSymbol(card)

// Keep card entropy separate from all strategy, animation and timing draws.
function randomIndex(bound) {
  const limit = 2 ** 32 - (2 ** 32 % bound)
  let n
  do n = crypto.getRandomValues(new Uint32Array(1))[0]
  while (n >= limit)
  return n % bound
}

export function shuffled(index = randomIndex) {
  const deck = pack.slice()
  for (let i = deck.length - 1; i > 0; i--) {
    const j = index(i + 1)
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  return deck
}

export const handNames = [
  'High card', 'One pair', 'Two pair', 'Three of a kind', 'Straight',
  'Flush', 'Full house', 'Four of a kind', 'Straight flush', 'Royal flush'
]

function straight(cards) {
  const sequence = []
  let previous = 0
  for (const card of cards) {
    const value = rank(card)
    if (value === previous) continue
    if (value !== previous - 1) sequence.length = 0
    sequence.push(card)
    if (sequence.length === 5) return sequence
    previous = value
  }
  if (previous === 2 && sequence.length === 4 && rank(cards[0]) === 14)
    return [...sequence, cards[0]]
}

// Within each category the chosen five cards are already in tie-break order.
// A wheel starts with the five. No suit is ever part of a tie-break.
function score(category, cards) {
  const value = cards.reduce((s, card) => 15 * s + rank(card), category)
  return { category, value, cards, name: handNames[category] }
}

export function evaluate(cards) {
  if (cards.length < 5 || cards.length > 7) throw new RangeError('Expected 5 to 7 cards')
  const ordered = cards.slice().sort((a, b) => rank(b) - rank(a))
  const byRank = new Map(), bySuit = new Map()
  for (const card of ordered) {
    for (const [groups, key] of [[byRank, card[0]], [bySuit, card[1]]]) {
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(card)
    }
  }
  const flush = [...bySuit.values()].find(group => group.length >= 5)
  if (flush) {
    const run = straight(flush)
    if (run) return score(rank(run[0]) === 14 ? 9 : 8, run)
    // A flush cannot coexist with a full house or quads in seven cards.
    return score(5, flush.slice(0, 5))
  }
  const groups = [...byRank.values()].sort((a, b) => b.length - a.length)
  const [first, second] = groups
  const rest = (...skip) => ordered.filter(c => !skip.some(g => g.includes(c)))
  if (first.length === 4) return score(7, [...first, rest(first)[0]])
  if (first.length === 3 && second.length >= 2)
    return score(6, [...first, ...second.slice(0, 2)])
  const run = straight(ordered)
  if (run) return score(4, run)
  if (first.length === 3) return score(3, [...first, ...rest(first).slice(0, 2)])
  if (first.length === 2 && second.length === 2)
    return score(2, [...first, ...second, rest(first, second)[0]])
  if (first.length === 2) return score(1, [...first, ...rest(first).slice(0, 3)])
  return score(0, ordered.slice(0, 5))
}
