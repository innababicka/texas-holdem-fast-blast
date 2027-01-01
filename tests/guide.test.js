import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluate, pack, suits } from '../src/poker/cards.js'
import { handExamples } from '../src/view/hand-examples.js'
import { copy } from '../src/view/languages.js'

test('The winner summary gives the hand count in the chosen language', () => {
  for (const [hands, word] of [[1,'роздача'], [3,'роздачі'], [5,'роздач'], [11,'роздач'], [21,'роздача']]) {
    assert.equal(copy.uk.table.total(hands), `3 000 фішок · ${hands} ${word}`)
  }
  assert.equal(copy.cs.table.total(2), '3 000 žetonů · 2 rozdání')
  assert.equal(copy.en.table.total(1), '3,000 chips · 1 hand')
  assert.equal(copy.en.table.total(2), '3,000 chips · 2 hands')
})

test('The guide shows ten real five-card hands, strongest first, in tie-break order', () => {
  assert.equal(handExamples.length, 10)
  for (const [i, { cards, highlight }] of handExamples.entries()) {
    assert.equal(cards.length, 5)
    assert.equal(new Set(cards).size, 5)
    assert.ok(cards.every(card => pack.includes(card)))
    const hand = evaluate(cards)
    assert.equal(hand.name, copy.en.guide.ranks[i])
    assert.equal(hand.category, 9 - i)
    assert.deepEqual(hand.cards, cards)
    const ranks = cards.map(c => c[0])
    const repeated = ranks.filter(r => ranks.indexOf(r) !== ranks.lastIndexOf(r))
    if (repeated.length) assert.deepEqual(ranks.slice(0, highlight), repeated)
    else assert.equal(highlight, hand.category === 0 ? 1 : 5)
  }
})

test('Every language names each suit and explains each pattern and the two practice examples', () => {
  for (const { guide } of Object.values(copy)) {
    assert.deepEqual(Object.keys(guide.suits).sort(), [...suits].sort())
    assert.equal(new Set(Object.values(guide.suits)).size, 4)
    assert.equal(guide.patterns.length, handExamples.length)
    assert.ok(guide.patterns.every(text => text.length > 10))
    assert.ok(guide.practiceNote && guide.facing.includes('20') && guide.noBet)
    assert.ok(guide.tieBreak && guide.rankingIntro)
  }
})
