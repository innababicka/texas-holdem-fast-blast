import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, LIMIT } from '../src/poker/match.js'
import { layout, pieces } from '../src/view/scene.js'

// Safari toolbar expanded and collapsed, including split view on the inside.
// https://webkit.org/blog/18486/
const duo = [[382,580],[382,618],[594,368],[594,406],[951,585],[951,620],
  [669,867],[669,902],[385,571],[385,609]]
const tablets = [[600,960],[744,1133],[768,1024],[800,1280],[820,1180],[1024,1366]]
const otherWindows = [[320,568],[393,659],[430,805],[540,675],[694,670],[1320,720]]
const windows = [...duo, ...tablets, ...tablets.map(([w,h]) => [h,w]), ...otherWindows]

test('Folding, rotating and resizing keep the same private cards and the full board on screen', () => {
  const m = new Match([null,null,null])
  m.start(0)
  m.tick(m.until)
  const cards = m.table.seats[0].hole.slice()
  const deadline = m.until
  for (const [w,h] of windows) {
    const scene = layout(w,h)
    const drawn = pieces(m,scene,m.since,true)
    const hole = i => drawn.filter(p => p.key.startsWith('seat'+i)).map(p => p.id)
    assert.deepEqual(hole(0),cards)
    for (const i of [1,2]) assert.deepEqual(hole(i),['back','back'])
    assert.equal(m.until,deadline)
  }
  m.tick(LIMIT)
  for (let i=0; i<3; i++) m.tick(m.until)
  assert.equal(m.table.board.length,5)
  for (const [w,h] of windows) {
    const scene = layout(w,h)
    const drawn = pieces(m,scene,m.since,true).filter(p => p.kind==='card')
    const board = drawn.filter(p => p.key.startsWith('board'))
    assert.equal(drawn.length,11)
    assert.deepEqual(board.map(p => p.id),m.table.board)
    for (const p of drawn) {
      assert.ok(p.x-p.w/2 > 0 && p.x+p.w/2 < w, p.key+' horizontal at '+w+' × '+h)
      assert.ok(p.y-p.w*.73 > 0 && p.y+p.w*.73 < h, p.key+' vertical at '+w+' × '+h)
    }
    for (let i=1; i<board.length; i++) assert.ok(board[i].x-board[i-1].x >= board[i].w)
  }
})
