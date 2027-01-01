import test from 'node:test'
import assert from 'node:assert/strict'
import { Table } from '../src/poker/table.js'
import { Match, LIMIT, TURN, TIMINGS } from '../src/poker/match.js'
import { allInLabel, demoFree, demoWager, labels, potFits, preset, target, wagerLabel, wagerView } from '../src/view/betting.js'
import { copy, formatChips } from '../src/view/languages.js'

test('Chip amounts follow the selected language across the lobby, table and bets', () => {
  for (const lang of ['en','uk','cs']) {
    const amount = lang === 'en' ? '1,000' : '1\u00a0000'
    assert.equal(formatChips(1000,lang),amount)
    assert.ok(copy[lang].menu.chips.startsWith(amount.replace('\u00a0',' ')))
    assert.ok(copy[lang].guide.raise(1000,10,0).includes(amount))
    assert.equal(labels({ call:1000, stack:1200 },lang).call[0],'Call ' + amount)
    assert.equal(labels({ call:1000, stack:1000 },lang).call[0],'All-in ' + amount)
    assert.equal(wagerLabel({ bet:20, max:1200 },1000,lang),'Raise to ' + amount)
    assert.equal(wagerLabel({ stack:1000, max:1020 },1020,lang),'All-in ' + amount)
  }
})

test('All three languages cover the same actions, practice examples, rules and rankings', () => {
  assert.deepEqual(Object.keys(copy).sort(),['cs','en','uk'])
  for (const [lang, words] of Object.entries(copy)) {
    for (const section of Object.keys(copy.en)) {
      assert.deepEqual(Object.keys(words[section]).sort(), Object.keys(copy.en[section]).sort())
    }
    assert.equal(words.guide.ranks.length,10)
    for (const timing of TIMINGS) {
      const { minutes,turnSeconds } = timing
      const rules = words.guide.rules(timing)
      assert.equal(rules.length,9)
      assert.ok(words.guide.start(minutes).includes(String(minutes)))
      assert.ok(words.guide.time(timing).includes(minutes + ' ' + words.menu.minute))
      assert.ok(words.guide.time(timing).includes(String(turnSeconds)))
      assert.ok(words.menu.perTurn(turnSeconds).includes(String(turnSeconds)))
      assert.ok(rules[4].includes(String(turnSeconds)))
      assert.ok(rules[6].includes(String(minutes)))
      assert.ok(rules[7].includes({en:'Forced All-In',uk:'Примусовий All-In',cs:'Povinný all-in'}[lang]))
      assert.ok(words.play.timeUp && words.play.forcedTitle && words.play.forcedCaption)
      for (const word of ['Fold','Call','Check','Bet','Raise','All-in'])
        assert.ok(rules.join(' ').includes(word))
    }
    assert.equal(labels(demoWager,lang).fold[0],'Fold')
    assert.equal(labels(demoWager,lang).call[0],'Call 10')
    assert.equal(labels(demoFree,lang).call[0],'Check')
    assert.equal(labels(demoFree,lang).raise[0],'Bet')
    assert.ok(words.guide.raise(90,10,910).includes('80'))
    assert.ok(words.guide.bet(30,950).includes('950'))
  }
})

test('A 2, 4 or 6 minute clock gives the human 15, 20 or 25 seconds without delaying bots', () => {
  const expected = [[2,15], [4,20], [6,25]]
  assert.deepEqual(TIMINGS.map(t => [t.minutes,t.turnSeconds]), expected)
  for (const [i, [minutes,seconds]] of expected.entries()) {
    const m = new Match([null,null,null],new Table({button:0}))
    const start = 953
    const end = start + minutes * 60000
    m.start(start, TIMINGS[i])
    assert.equal(m.end, end)
    m.tick(m.until)
    assert.equal(m.turnLeft(m.since),seconds * 1000)
    m.tick(m.until - 1)
    assert.ok(m.waiting)
    m.tick(m.until)
    assert.ok(m.table.seats[0].folded)
    m.tick(end - 500)
    assert.equal(m.turnLeft(end - 500),500)
    assert.equal(m.table.expired,false)
    m.tick(end)
    assert.equal(m.phase,'buzzer')
    assert.equal(m.timeLeft(end),0)
    assert.equal(m.table.actor,null)
    while (m.table.number === 1) m.tick(m.until)
    assert.equal(m.table.forced,true)

    const bot = { begin() {} }
    const ai = new Match([bot,null,null],new Table({button:0}),() => .5)
    ai.start(start,TIMINGS[i])
    ai.tick(ai.until)
    assert.equal(ai.until-ai.since,2025)
  }
})

test('The pot badge clears the bet panel on either side or above and below it', () => {
  const badge = {left:265, right:335, top:320, bottom:352}
  const panel = {left:104, right:496, top:96, bottom:334}
  assert.equal(potFits(badge,panel),false)
  assert.equal(potFits(badge,{...panel,bottom:400}),false)
  assert.equal(potFits(badge,{...panel,bottom:318}),false)
  assert.equal(potFits(badge,{...panel,bottom:312}),true)
  assert.equal(potFits(badge,{...panel,top:360,bottom:598}),true)
  assert.equal(potFits(badge,{...panel,left:343}),true)
  assert.equal(potFits(badge,{...panel,right:257}),true)
})

test('Free practice matches a checked flop with three players and 60 in the pot', () => {
  const table = new Table({button:2})
  table.deal()
  for (const type of ['call','call','check']) table.act({type})
  table.advance()
  assert.equal(table.actor,0)
  assert.deepEqual(wagerView(table),demoFree)
})

test('Flop all-in keeps the same 980 label through the runout after a 20 pre-flop call', () => {
  const table = new Table({button:2})
  table.deal()
  for (const type of ['fold','call','check']) table.act({type})
  table.advance()
  const view = wagerView(table)
  const to = preset(view,'max',view.min)
  assert.equal(wagerLabel(view,view.min),'Bet 20')
  assert.equal(wagerLabel(view,to),'All-in 980')
  assert.equal(table.pot,40)
  table.act({type:'raise',to})
  const hero = table.seats[0]
  assert.equal(hero.stack,0)
  assert.equal(hero.paid,1000)
  assert.equal(table.pot,1020)
  assert.equal(allInLabel(hero.allInAmount),wagerLabel(view,to))
  table.act({type:'call'})
  for (const street of [2,3]) {
    table.advance()
    assert.equal(table.street,street)
    assert.equal(hero.round,0)
    assert.equal(allInLabel(hero.allInAmount),'All-in 980')
    assert.equal(table.pot,2000)
  }
})

test('All-in raises and calls count only the chips added after posting a blind', () => {
  const table = new Table({button:2})
  table.deal()
  table.act({type:'fold'})
  const view = wagerView(table)
  const to = preset(view,'max',view.min)
  assert.equal(to,1000)
  assert.equal(wagerLabel(view,40),'Raise to 40')
  assert.equal(wagerLabel(view,to),'All-in 990')
  table.act({type:'raise',to})
  assert.equal(allInLabel(table.seats[0].allInAmount),wagerLabel(view,to))
  table.act({type:'call'})
  assert.equal(table.seats[1].allInAmount,980)
  assert.equal(table.pot,2000)
  while (!table.result) table.advance()
  table.deal()
  assert.ok(table.seats.every(s => s.allInAmount === 0))
})

test('Short blinds and forced all-ins record the exact stack committed by each player', () => {
  const short = new Table({button:2,stacks:[7,15,2978]})
  short.deal()
  assert.deepEqual(short.seats.map(s => s.allInAmount),[7,15,0])
  const forced = new Table({button:0,stacks:[150,725,2125]})
  forced.expired = true
  forced.deal()
  assert.deepEqual(forced.seats.map(s => s.allInAmount),[150,725,2125])
  assert.equal(forced.pot,3000)
})

test('Wager edits do not restart either clock or submit an unconfirmed raise', () => {
  const m = new Match([null,null,null],new Table({button:0}))
  m.start(0)
  assert.equal(m.turnLeft(0),0)
  m.tick(m.until)
  const start = m.since
  assert.equal(m.turnLeft(start),TURN)
  for (const lang of ['cs','uk','en']) {
    const view = wagerView(m.table)
    labels(view,lang)
    preset(view,'max',view.min)
    assert.equal(m.turnLeft(start+4000),TURN-4000)
    assert.equal(m.timeLeft(start+4000),LIMIT-start-4000)
    assert.equal(m.table.seats[0].stack,1000)
  }
  m.tick(m.until)
  assert.ok(m.table.seats[0].folded)
  assert.equal(m.table.seats[0].stack,1000)
  assert.equal(m.turnLeft(m.since),0)
})

test('The game deadline can leave less than a full turn and supersedes the usual timeout', () => {
  const m = new Match([null,null,null],new Table({button:0}))
  m.start(0)
  m.tick(LIMIT-6000)
  assert.equal(m.turnLeft(m.since),6000)
  assert.equal(m.turnLeft(LIMIT-50),50)
  m.tick(LIMIT)
  assert.equal(m.turnLeft(LIMIT),0)
  assert.equal(m.phase,'buzzer')
  assert.equal(m.table.seats[0].folded,false)
  assert.equal(m.table.seats[0].stack,980)
})

test('Practice mirrors the small blind facing 20 and accounts for the 10 already posted', () => {
  const table = new Table({button:2})
  table.deal()
  table.act({type:'fold'})
  assert.equal(table.actor,0)
  const view = wagerView(table)
  assert.deepEqual(view, demoWager)
  assert.equal(labels(view,'uk').call[0],'Call 10')
  assert.equal(preset(view,'half',40),40)
  assert.equal(preset(view,'pot',40),60)
  const total = preset(view,'add50',preset(view,'add10',40))
  assert.equal(total,100)
  assert.equal(table.pot,30)
  assert.equal(table.seats[0].stack,990)
  table.act({type:'raise',to:total})
  assert.equal(table.seats[0].stack,900)
  assert.equal(table.pot,120)
})

test('Sizing stays within legal bounds and handles a short all-in without moving chips', () => {
  assert.equal(target(demoWager,0),40)
  assert.equal(target(demoWager,67.9),68)
  assert.equal(preset(demoWager,'add50',985),1000)
  assert.equal(preset(demoWager,'min',1000),40)
  const table = new Table({button:0, stacks:[33,967,2000]})
  table.deal()
  const view = wagerView(table)
  assert.ok(view.canRaise)
  assert.equal(view.min,view.max)
  for (const key of ['min','max','half','pot','add10','add50']) {
    assert.equal(preset(view,key,view.min),33)
  }
  assert.equal(table.seats[0].stack,33)
  assert.equal(table.actor,0)
})

test('Labels distinguish a free check, an opening bet and an all-in call', () => {
  const table = new Table({button:2,stacks:[85,1000,1915]})
  table.deal()
  table.act({type:'call'})
  table.act({type:'call'})
  table.act({type:'check'})
  table.advance()
  const free = labels(wagerView(table),'uk')
  assert.equal(free.call[0],'Check')
  assert.equal(free.raise[0],'Bet')
  table.act({type:'check'})
  table.act({type:'raise',to:200})
  table.act({type:'fold'})
  const short = wagerView(table)
  assert.equal(short.canRaise,false)
  assert.equal(labels(short,'en').call[0],'All-in 65')
  assert.equal(labels(short,'uk').raise[1],'Недоступно')
  table.act({type:'call'})
  assert.equal(table.seats[0].paid,85)
  for (const lang of ['cs','uk','en'])
    assert.equal(allInLabel(table.seats[0].allInAmount),labels(short,lang).call[0])
})
