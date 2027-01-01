import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluate, shuffled } from '../src/poker/cards.js'

const hand = s => evaluate(s.split(' '))
test('52 distinct cards in a shuffled pack', () => {
  const deck = shuffled()
  assert.equal(deck.length, 52)
  assert.equal(new Set(deck).size, 52)
})

test('All categories, including a wheel and two trips', () => {
  const ordered = [
    'Ah Kd Jc 3c 8c 7h 6d', 'As Ad 3h 8s 6d', '2h 2s 9c 9s 4c',
    '2h 2s 2c 4d 3d', '5c Ah 2h 3s 4c', '8d 7s 3d 6d 2d 4d',
    'Ac Ah Ad 6c 6h 6d 2s', '5h 5s 5d 5c As', 'Ac 2c 3c 4c 5c 9c Js', 'Ac Kc Qc Jc Tc'
  ].map(hand)
  ordered.forEach((h, i) => {
    assert.equal(h.category, i)
    assert.equal(h.cards.length, 5)
    if (i) assert.ok(h.value > ordered[i - 1].value)
  })
  assert.equal(ordered[6].cards.map(c => c[0]).join(''), 'AAA66')
})

test('Board ties, kickers, three pairs, suited runs and ace low', () => {
  assert.equal(hand('Th 9h 8h 7h 6h 3s Ad').value, hand('Th 9h 8h 7h 6h Jd Jc').value)
  assert.ok(hand('3d 3s As Ac Qc Qh Kc').value > hand('3d 3s As Ac Qc Qh Jc').value)
  assert.ok(hand('As Ac Qd Js 7c').value > hand('Ad Ah Qh Jc 6h').value)
  assert.ok(hand('Ac 2s 3d 4h 5s').value < hand('2c 2s 3d 4h 5s 6h').value)
  assert.equal(hand('Ac Kc Qc Jd Tc 9c 8c').category, 5)
  assert.equal(hand('Ac Kc Qc Jc Tc 9c 8c').category, 9)
  assert.equal(hand('As Ah Ad 2s 2d Ks Kd').cards.map(c => c[0]).join(''), 'AAAKK')
})
