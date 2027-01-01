import test from 'node:test'
import assert from 'node:assert/strict'
import { pack } from '../src/poker/cards.js'
import { Table } from '../src/poker/table.js'
import { Match, LIMIT, TURN, WINNER_TIME } from '../src/poker/match.js'
import { layout, pieces } from '../src/view/scene.js'
import { Observer } from '../src/bots/index.js'

// A fixture lists the first six cards in deal order, then the three burns
// interleaved with flop, turn and river. Production shuffles use Web Crypto.
function fixedDeal(first) {
  const opening = first.split(' ')
  assert.equal(opening.length, new Set(opening).size)
  assert.ok(opening.every(c => pack.includes(c)))
  return () => [...pack.filter(c => !opening.includes(c)), ...opening.slice().reverse()]
}
const seats = [null, null, null]
const visible = (m, id, age = 5000) => pieces(m, layout(390,844), m.since + age, false)
  .filter(p => p.key.startsWith('seat' + id)).map(p => p.id)
const winnerOnButton = fixedDeal('Kc Qd As Ks Qc Ad 4s 2c 7h 8s 9s 3d 3h Tc')
const call = { type: 'call' }
const shove = { type: 'raise', to: 1000 }

function play(m, action) {
  m.tick(m.until)
  assert.ok(m.waiting)
  assert.ok(m.decide(action, m.since + 1))
}

test('Both hands stay face down, including after an all-in before the last response', () => {
  const m = new Match(seats, new Table({button:0}))
  m.start(0)
  assert.deepEqual(visible(m,0, m.until - 150), m.table.seats[0].hole)
  for (const id of [1,2]) assert.deepEqual(visible(m,id), ['back','back'])
  play(m,shove)
  play(m,call)
  for (const id of [1,2]) assert.deepEqual(visible(m,id), ['back','back'])
  play(m,{type:'fold'})
  assert.deepEqual(visible(m,1), m.table.seats[1].hole)
  for (const age of [20,130,280]) assert.deepEqual(visible(m,2,age), ['back','back'])
  assert.deepEqual(visible(m,2), [])
})

test('Uncalled bets stay private through a win by folds', () => {
  const m = new Match(seats, new Table({button:1}))
  m.start(0)
  play(m,shove)
  play(m,{type:'fold'})
  play(m,{type:'fold'})
  m.tick(m.until)
  assert.equal(m.table.result.showdown,false)
  assert.ok(pieces(m, layout(390,844), m.since, true).every(p => !p.highlight && !p.shade))
  assert.deepEqual(visible(m,1), ['back','back'])
  assert.deepEqual(visible(m,2), [])
})

test('Only cards outside the winning five dim at showdown and through the payout', () => {
  const m = new Match(seats, new Table({button:0,shuffle:winnerOnButton}))
  const cards = () => pieces(m, layout(390,844), m.since, true).filter(p => p.kind === 'card')
  m.start(0)
  for (const action of [shove, call, call]) play(m,action)
  for (let street=1; street<=3; street++) {
    m.tick(m.until)
    assert.ok(cards().every(p => !p.highlight && p.shade === 0))
  }
  for (const phase of ['reveal','award']) {
    m.tick(m.until)
    assert.equal(m.phase,phase)
    const lit = cards().filter(p => p.highlight).map(p => p.id)
    assert.equal(lit.length,5)
    assert.deepEqual(new Set(lit),new Set(m.table.result.hands[0].cards))
    for (const card of cards()) {
      if (card.highlight) assert.equal(card.shade,0)
      else assert.equal(card.shade,.325)
    }
  }
})

test('Only the winning cards rise at showdown. Chip stacks and card anchors stay put', () => {
  const m = new Match(seats, new Table({button:0,shuffle:winnerOnButton}))
  m.start(0)
  m.tick(m.end)
  for (let i=0; i<3; i++) m.tick(m.until)
  const scene = layout(1440,900)
  const draw = () => pieces(m, scene, m.since + 750, false)
  const river = draw()
  m.tick(m.until)
  const shown = draw()
  const winning = new Set(m.table.result.hands[0].cards)
  assert.equal(shown.length,river.length)
  for (const [index,piece] of shown.entries()) {
    if (piece.kind === 'chip') {
      assert.deepEqual(piece, river[index])
      continue
    }
    const { highlight, shade, z, ...pose } = piece
    assert.deepEqual({ ...pose, z:river[index].z, highlight:false, shade:0 },river[index])
    assert.equal(z, river[index].z + (winning.has(piece.id) ? scene.unit * .07 : 0))
    assert.equal(highlight,winning.has(piece.id))
    assert.equal(shade === 0,winning.has(piece.id))
  }
})

test('The all-in intro keeps the same settled table as the winner screen until the next deal', () => {
  const m = new Match(seats, new Table({button:0,shuffle:winnerOnButton}))
  m.start(0)
  m.tick(m.end)
  const cards = (age, reduced = false) => pieces(m, layout(390,844), m.since + age, reduced)
    .filter(p => p.kind === 'card')
  for (let i=0; i<3; i++) {
    m.tick(m.until)
    assert.ok(cards(700).every(p => !p.highlight && p.shade === 0))
  }
  m.tick(m.until)
  assert.equal(m.phase,'reveal')
  const reveal = cards(0)
  assert.equal(reveal.filter(p => p.highlight).length,5)
  assert.deepEqual(cards(0,true),reveal)
  assert.deepEqual(cards(500),reveal)
  assert.equal(m.until - m.since,2000)
  m.tick(m.until)
  assert.equal(m.phase,'award')
  assert.deepEqual(cards(0),reveal)
  const scene = layout(390,844)
  const paid = pieces(m,scene,m.since,true)
  m.tick(m.until)
  assert.equal(m.phase,'forced-intro')
  const intro = pieces(m,scene,m.since,false)
  assert.deepEqual(intro,paid)
  assert.deepEqual(intro,pieces({...m,phase:'final',cardsExposed:m.cardsExposed},scene,m.since,false))
  m.tick(m.until)
  assert.equal(m.phase,'deal')
  assert.ok(cards(0).every(p => !p.highlight && p.shade === 0))
  assert.ok(cards(0,true).every(p => !p.highlight && p.shade === 0))
})

test('A shared royal flush lights only the board, including when a side pot is split', () => {
  const t = new Table({button:0,stacks:[314,903,1783],
    shuffle:fixedDeal('2c 3c 4c 5d 6d 7d 8h Ts Js Qs 9h Ks 2h As')})
  t.expire()
  const m = new Match(seats,t)
  m.start(0)
  for (let i=0; i<5; i++) m.tick(m.until)
  assert.equal(m.phase,'reveal')
  const lit = pieces(m,layout(1280,790),m.since,true).filter(p => p.highlight)
  assert.deepEqual(lit.map(p => p.id),t.board)
})

test('On a checked river the show happens only once betting has finished', () => {
  const m = new Match(seats, new Table({button:0}))
  m.start(0)
  for (let i=0; i<20 && !m.table.result; i++) {
    assert.deepEqual(visible(m,1), ['back','back'])
    m.tick(m.until)
    if (m.waiting) m.decide(m.table.legal().call ? call : {type:'check'}, m.since+1)
  }
  assert.equal(m.table.board.length,5)
  assert.ok(m.table.result.showdown)
  for (const i of [1,2]) assert.deepEqual(visible(m,i), m.table.seats[i].hole)
})

test('Board-only royal flush in a forced hand pays every layer and forces another deal', () => {
  const t = new Table({button:0, stacks:[314,903,1783],
    shuffle:fixedDeal('2c 3c 4c 5d 6d 7d 8h Ts Js Qs 9h Ks 2h As')})
  t.expire()
  t.deal()
  while (!t.result) t.advance()
  assert.deepEqual(t.seats.map(s => s.stack), [314,903,1783])
  assert.deepEqual(t.result.pots.map(p => p.winners.length), [3,2])
  assert.equal(t.result.refunds[2],880)
  assert.equal(t.over,false)
  t.deal()
  assert.ok(t.forced)
  assert.equal(t.actor,null)
  assert.equal(t.pot,3000)
})

test('Early winner gets the chips, the final board and credits with time to spare', () => {
  const m = new Match(seats, new Table({button:0,shuffle:winnerOnButton}))
  m.start(0)
  for (const action of [shove, call, call]) play(m,action)
  const phases = []
  for (let i=0;i<10 && m.phase!=='credits';i++) {
    m.tick(m.until)
    if (m.phase === 'final') assert.equal(m.until - m.since, 3000)
    phases.push(m.phase)
  }
  assert.deepEqual(phases.slice(-4), ['reveal','award','final','credits'])
  assert.deepEqual(m.table.seats.map(s => s.stack), [3000,0,0])
  assert.equal(m.table.result.hands[0].cards.length,5)
  assert.ok(m.timeLeft(LIMIT+5000)>0)
  assert.equal(m.table.expired,false)
})

test('A winner on the last timed hand goes straight from payout to the three-second result and credits', () => {
  const m = new Match(seats,new Table({button:0,shuffle:winnerOnButton}))
  m.start(0)
  play(m,shove)
  m.tick(m.end)
  for (const phase of ['buzzer','street','street','street','reveal','award','final']) {
    assert.equal(m.phase,phase)
    if (phase === 'final') assert.equal(m.until - m.since,3000)
    m.tick(m.until)
  }
  assert.equal(m.phase,'credits')
  assert.equal(m.forcedHands,0)
  assert.equal(m.table.seats[0].stack,3000)
})

test('Time expiring during reveal or payout introduces the forced round exactly once', () => {
  for (const at of ['reveal','award']) {
    const m = new Match(seats,new Table({button:0,shuffle:winnerOnButton}))
    m.start(0)
    play(m,{type:'fold'})
    play(m,{type:'fold'})
    m.tick(m.until)
    assert.equal(m.phase,'reveal')
    if (at === 'award') m.tick(m.until)
    m.tick(m.end)
    if (at === 'reveal') {
      assert.equal(m.phase,'award')
      m.tick(m.until)
    }
    assert.equal(m.phase,'forced-intro')
    assert.equal(m.table.number,1)
    assert.equal(m.forcedHands,0)
    assert.equal(m.until - m.since,2400)
    assert.equal(m.decide(shove,m.until - 1),false)
    assert.equal(m.phase,'forced-intro')
    assert.equal(m.timeLeft(m.until),0)
    m.tick(m.until)
    assert.equal(m.phase,'deal')
    assert.equal(m.forcedHands,1)
    assert.equal(m.table.pot,3000)
  }
})

test('Eliminated human can spectate the next ordinary heads-up deal without controls', () => {
  const passive = view => view.legal.call ? call : {type:'check'}
  const t = new Table({button:0,stacks:[20,1000,1980],
    shuffle:fixedDeal('As Qd Kc Ad Qc Ks 4s 2c 7h 8s 9s 3d 3h Tc')})
  const m = new Match([null, new Observer(passive), new Observer(passive)], t)
  m.start(0)
  play(m,call)
  for (let i=0;i<45 && t.number===1;i++) {
    m.tick(m.until)
    assert.equal(m.waiting,false)
  }
  assert.equal(t.number,2)
  assert.equal(t.forced,false)
  assert.deepEqual(t.seats[0].hole,[])
  assert.deepEqual(visible(m,1),['back','back'])
  assert.deepEqual(visible(m,2),['back','back'])
  m.tick(m.until)
  assert.equal(m.phase,'think')
  assert.ok(m.until-m.since>=1600 && m.until-m.since<=2450)
})

test('Zero closes human and bot turns, then the next deal commits every remaining stack', () => {
  for (const button of [0,1,2]) {
    const bot = () => new Observer(() => assert.fail('No strategy decisions after zero'))
    const t = new Table({button,shuffle:winnerOnButton})
    const m = new Match([null,bot(),bot()],t)
    m.start(0)
    m.tick(m.until)
    assert.equal(t.actor,button)
    m.tick(m.end)
    assert.equal(m.phase,'buzzer')
    assert.deepEqual(t.seats.map(s => s.paid),[20,20,20])
    for (const phase of ['street','street','street','reveal','award','forced-intro','deal']) {
      m.tick(m.until)
      assert.equal(m.phase,phase)
      assert.equal(m.waiting,false)
      assert.equal(t.actor,null)
    }
    assert.ok(t.forced)
    assert.equal(t.pot,3000)
    assert.deepEqual(t.seats.map(s => s.stack),[0,0,0])
    assert.equal(t.seats[button].paid,1040)
  }
})

test('At 120 seconds a pending choice expires and tied all-ins replay without user input', () => {
  const tied = fixedDeal('2c 3c 4c 5d 6d 7d 8h Ts Js Qs 9h Ks 2h As')
  let deals = 0
  const m = new Match(seats,new Table({button:0,shuffle:() => ++deals < 5 ? tied() : winnerOnButton()}))
  m.start(0)
  assert.equal(LIMIT,120000)
  m.tick(m.until)
  assert.equal(TURN,15000)
  assert.equal(m.until-m.since,TURN)
  assert.equal(m.decide(shove,LIMIT),false)
  assert.equal(m.phase,'buzzer')
  assert.equal(m.table.pot,60)
  const pacing = []
  let intros = 0
  for (let i=0; i<60 && m.phase!=='final'; i++) {
    assert.equal(m.waiting,false)
    assert.equal(m.table.actor,null)
    if (m.phase === 'forced-intro') {
      intros++
      assert.equal(m.forcedHands,0)
      assert.equal(m.until - m.since,2400)
    }
    if (m.phase==='deal') {
      assert.equal(m.table.pot,3000)
      assert.equal(m.table.number,m.forcedHands+1)
      pacing.push([])
      assert.deepEqual(visible(m,1), ['back','back'])
    }
    if (m.phase === 'all-in') {
      assert.deepEqual(visible(m,1,0), ['back','back'])
      assert.deepEqual(visible(m,1,500), m.table.seats[1].hole)
      assert.equal(m.table.board.length,0)
    }
    if (m.table.forced) pacing.at(-1).push([m.phase, m.table.board.length, m.until - m.since])
    m.tick(m.until)
  }
  assert.equal(m.phase,'final')
  assert.equal(intros,1)
  assert.equal(m.forcedHands,4)
  const interval = [
    ['deal',0,1400], ['all-in',0,900], ['street',3,1150], ['street',4,950],
    ['street',5,1000], ['reveal',5,2000], ['award',5,1100]
  ]
  for (const hand of pacing) assert.deepEqual(hand,interval)
  assert.equal(m.table.funded[0].stack,3000)
  assert.equal(WINNER_TIME,3000)
  assert.equal(m.until-m.since,WINNER_TIME)
  m.tick(m.until-1)
  assert.equal(m.phase,'final')
  m.tick(m.until)
  assert.equal(m.phase,'credits')
})

test('Only a side pot adds reading time to the automatic payout', () => {
  for (const [stacks, duration, payout] of [
    [[0, 1000, 2000], 8172, 1100],
    [[1000, 1000, 1000], 8500, 1100],
    [[314, 903, 1783], 9400, 2000]
  ]) {
    const t = new Table({ button:0, stacks, shuffle:winnerOnButton })
    t.expire()
    const m = new Match(seats, t)
    m.start(0)
    for (const phase of ['deal', 'all-in', 'street', 'street', 'street', 'reveal']) {
      assert.equal(m.phase, phase)
      m.tick(m.until)
    }
    assert.equal(m.phase, 'award')
    assert.equal(m.until - m.since, payout)
    assert.equal(m.until, duration)
  }
})

test('Late frames cannot skip any street, all-in, payout or winner', () => {
  const tied = fixedDeal('2c 3c 4c 5d 6d 7d 8h Ts Js Qs 9h Ks 2h As')
  const sequence = [tied, tied, winnerOnButton]
  const m = new Match(seats,new Table({button:0,shuffle:() => sequence.shift()()}))
  m.start(0)
  m.tick(LIMIT)
  assert.equal(m.phase,'buzzer')
  const board = ['street','street','street','reveal','award']
  const allIn = ['deal','all-in',...board]
  for (const phase of [...board,'forced-intro',...allIn,...allIn,'final','credits']) {
    const late = m.until + 60000
    m.tick(late)
    assert.equal(m.phase,phase)
    assert.equal(m.since,late)
  }
  assert.equal(m.forcedHands,2)
})

test('A timeout does not turn exposed cards face down while the board runs out', () => {
  const m = new Match(seats,new Table({button:0}))
  m.start(0)
  for (const action of [shove, call, call]) play(m,action)
  m.tick(m.until)
  assert.equal(m.table.street,1)
  m.tick(LIMIT)
  for (const id of [1,2]) assert.deepEqual(visible(m,id,0),m.table.seats[id].hole)
  assert.equal(m.waiting,false)
})
