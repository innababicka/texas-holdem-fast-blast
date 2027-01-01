import test from 'node:test'
import assert from 'node:assert/strict'
import { Table } from '../src/poker/table.js'
import { distribute } from '../src/poker/pots.js'
import { Match, LIMIT, TURN } from '../src/poker/match.js'
import { strategies, Observer } from '../src/bots/index.js'
import { shuffled } from '../src/poker/cards.js'

function deal(stacks, button = 0) {
  const t = new Table({ stacks, button })
  t.deal()
  return t
}
const checkCall = t => t.act({ type: t.legal().call ? 'call' : 'check' })

test('Turn order, minimum raises, big blind option and check-around', () => {
  const t = deal()
  assert.deepEqual(t.order, [1, 2, 0])
  assert.equal(t.actor, 0)
  assert.equal(t.pot, 30)
  assert.equal(t.legal().min, 40)
  assert.throws(() => t.act({ type: 'raise', to: 39 }))
  assert.throws(() => t.act({ type: 'check' }))
  checkCall(t)
  checkCall(t)
  assert.equal(t.actor, 2)
  assert.equal(t.legal().call, 0)
  checkCall(t)
  for (const board of [3, 4, 5]) {
    t.advance()
    assert.equal(t.board.length, board)
    for (const i of [1, 2, 0]) {
      assert.equal(t.actor, i)
      checkCall(t)
    }
  }
  t.advance()
  assert.equal(t.result.total, 60)
  assert.equal(t.seats.reduce((a, s) => a + s.stack, 0), 3000)
})

test('A short all-in does not reopen betting to someone who already acted', () => {
  const t = deal([1000, 85, 1000])
  t.act({ type: 'raise', to: 60 })
  assert.deepEqual(t.legal(), { call: 50, min: 85, max: 85, canRaise: true })
  t.act({ type: 'raise', to: 85 })
  assert.equal(t.legal().min, 125)
  checkCall(t)
  assert.equal(t.legal().canRaise, false)
  assert.equal(t.legal().call, 25)
  assert.throws(() => t.act({ type: 'raise', to: 125 }))
  checkCall(t)
  t.advance()
  assert.equal(t.actor, 2)
  assert.equal(t.legal().min, 20)
  assert.equal(t.openCards, false)
})

test('Heads-up rules and a short blind with no dry side-pot betting', () => {
  const t = deal([990, 1010, 0])
  assert.equal(t.actor, 0)
  assert.equal(t.sb, 0)
  checkCall(t)
  checkCall(t)
  t.advance()
  assert.equal(t.actor, 1)
  const a = deal([100, 8, 0])
  assert.equal(a.actor, null)
  const b = deal([100, 17, 0])
  assert.equal(b.legal().call, 7)
  assert.equal(b.legal().canRaise, false)
  const c = deal([100, 100, 8])
  assert.equal(c.legal().call, 20)
  c.act({ type: 'fold' })
  assert.equal(c.actor, null)
})

test('Different stack depths, split side pots and unmatched money', () => {
  const seats = [400, 800, 1800].map(paid => ({ paid }))
  const result = distribute(seats, [{ value: 8 }, { value: 7 }, { value: 7 }], 0)
  assert.deepEqual(result.pots.map(p => p.amount), [1200, 800])
  assert.deepEqual(result.refunds, [0, 0, 1000])
  assert.deepEqual(result.winnings, [1200, 400, 400])
  seats[1].folded = true
  const folded = distribute(seats, [{ value: 8 }, null, { value: 7 }], 0)
  assert.deepEqual(folded.winnings, [1200, 0, 800])
})

test('First tied winner clockwise after dealer gets the odd chip', () => {
  const seats = [{ paid: 23 }, { paid: 23, folded: true }, { paid: 23 }]
  const result = distribute(seats, [{ value: 3 }, null, { value: 3 }], 0)
  assert.deepEqual(result.winnings, [34, 0, 35])
})

test('Uncontested win returns uncalled raise and keeps the cards hidden', () => {
  const t = deal()
  t.act({ type: 'raise', to: 990 })
  t.act({ type: 'fold' })
  t.act({ type: 'fold' })
  t.advance()
  assert.equal(t.result.showdown, false)
  assert.equal(t.seats[0].stack, 1030)
  assert.equal(t.result.refunds[0], 970)
  assert.equal(t.openCards, false)
})

test('Only public info and own cards, all arrays detached from the game', () => {
  const t = deal()
  const v = t.observation()
  assert.deepEqual(v.hole, t.seats[0].hole)
  assert.equal(v.deck, undefined)
  assert.ok(v.seats.every(s => !('hole' in s)))
  v.hole.length = 0
  v.seats[1].stack = 10000
  assert.equal(t.seats[0].hole.length, 2)
  assert.equal(t.seats[1].stack, 990)
})

test('Turn timeout auto-folds under pressure and checks when free', () => {
  const m = new Match([null, null, null], new Table({ button: 0 }))
  m.start(100)
  assert.equal(m.end, LIMIT + 100)
  m.tick(m.until)
  assert.equal(m.until - m.since, TURN)
  assert.equal(m.decide({ type: 'call' }, m.until), false)
  assert.equal(m.table.seats[0].folded, true)
  m.tick(m.until)
  m.decide({ type: 'call' }, m.since + 1)
  m.tick(m.until)
  m.tick(m.until)
  assert.equal(m.table.seats[2].action, 'Check')
})

test('Buzzer freezes raises and honors prior folds, then every stack goes in', () => {
  const m = new Match([null, null, null], new Table({ button: 0 }))
  m.start(0)
  m.tick(m.until)
  m.decide({ type: 'fold' }, m.since + 100)
  m.tick(m.until)
  m.decide({ type: 'raise', to: 120 }, m.since + 100)
  m.tick(m.until)
  assert.equal(m.decide({ type: 'raise', to: 1000 }, LIMIT), false)
  assert.equal(m.table.actor, null)
  assert.equal(m.table.pot, 240)
  assert.equal(m.table.seats[0].folded, true)
  while (m.table.number === 1) m.tick(m.until)
  assert.equal(m.table.forced, true)
  assert.equal(m.table.pot, 3000)
  assert.equal(m.table.actor, null)
})

function seeded() {
  let n = 12345
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 2**32
}

test('All three policies generate valid moves and finish unaided', () => {
  const rng = seeded()
  const bots = Object.values(strategies).map(fn => new Observer(fn, rng))
  const m = new Match(bots, new Table({ button: 0, shuffle: () => shuffled(n => Math.floor(n * rng())) }), rng)
  m.start(0)
  for (let n = 0; n < 800 && m.phase !== 'credits'; n++) m.tick(m.until)
  assert.equal(m.phase, 'credits')
  assert.equal(m.table.funded[0].stack, 3000)
})

test('1,000 randomized matches conserve all chips with legal bets until a single winner', () => {
  const rng = seeded()
  for (let n = 0; n < 1000; n++) {
    const t = new Table({ button: n % 3, shuffle: () => shuffled(k => Math.floor(k * rng())) })
    let steps = 0
    while (!t.over && steps++ < 500) {
      if (!t.expired && (rng() < .02 || steps > 100)) t.expire()
      if (!t.number || t.result) t.deal()
      else if (t.actor === null) t.advance()
      else {
        const { canRaise, min, max, call } = t.legal()
        const p = rng()
        if (p < .17 && call) t.act({ type: 'fold' })
        else if (p > .73 && canRaise)
          t.act({ type: 'raise', to: rng() < .35 ? max : Math.floor(min + rng() * (max - min + 1)) })
        else checkCall(t)
      }
      assert.equal(t.seats.reduce((sum, s) => sum + s.stack, t.pot), 3000)
      assert.ok(t.seats.every(s => s.stack >= 0))
    }
    assert.ok(t.over)
  }
})
