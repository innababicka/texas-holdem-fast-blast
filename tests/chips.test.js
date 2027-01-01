import test from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/poker/match.js'
import { Table } from '../src/poker/table.js'
import { chipPiles } from '../src/view/chips.js'
import { tokenGeometry } from '../src/view/geometry.js'
import { layout, pieces } from '../src/view/scene.js'

test('Both chip faces use planar artwork all the way around, with a separate cylindrical wall', () => {
  const chip = tokenGeometry()
  const { position, uv } = chip.attributes
  const counts = [0, 0]
  for (const { start, count, materialIndex } of chip.groups) {
    counts[materialIndex] += count
    for (let i = start; i < start + count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
      const u = uv.getX(i), v = uv.getY(i)
      if (materialIndex === 0) {
        assert.ok(Math.hypot(x, z) > .498, 'wall texture on the face')
        assert.ok(Math.abs(Math.sin(u * 2 * Math.PI) - x * 2) < .001)
        assert.ok(v >= 0 && v <= 1)
      } else {
        assert.ok(Math.abs(y) > .039, 'face texture on the wall')
        assert.ok(Math.abs(u - (.5 + x)) < .00001)
        assert.ok(Math.abs(v - (.5 - z)) < .00001)
      }
    }
  }
  assert.ok(counts.every(n => n > 0))
  assert.equal(counts[0] + counts[1], position.count)
  chip.dispose()
})

test('Every possible balance fits in four piles without rounding or losing odd chips', () => {
  for (const seat of [0, 1, 2, null]) {
    for (let amount = 0; amount <= 3000; amount++) {
      const groups = chipPiles(amount, seat)
      assert.ok(groups.length <= 4)
      assert.ok(groups.every(group => group.length > 0 && group.length <= 12))
      const chips = groups.flat()
      assert.ok(chips.every(value => [1, 5, 25, 100].includes(value)))
      assert.equal(chips.reduce((sum, value) => sum + value, 0), amount)
    }
  }
})

test('Starting stacks mix both finishes at varied heights and stay still between frames', () => {
  for (const seat of [0, 1, 2]) {
    for (const amount of [980, 990, 1000]) {
      const groups = chipPiles(amount, seat)
      assert.deepEqual(groups, chipPiles(amount, seat))
      assert.ok(new Set(groups.map(g => g.length)).size > 1)
      const chips = groups.flat()
      const light = chips.filter(value => value === 100 || value === 5).length
      assert.ok(light > chips.length / 2 && light < chips.length)
    }
  }
  const pot = chipPiles(3000, null)
  assert.ok(new Set(pot.map(g => g.length)).size > 1)
})

test('Visible chips stay on the felt and add up through forced betting and side-pot payouts', () => {
  for (const stacks of [[1000,1000,1000], [314,903,1783], [2100,0,900]]) {
    const table = new Table({ button:0, stacks })
    table.expire()
    const match = new Match([null,null,null],table)
    match.start(0)
    for (const phase of ['deal', 'all-in', 'street', 'street', 'street', 'reveal', 'award']) {
      assert.equal(match.phase, phase)
      for (const [w,h] of [[320,568],[390,844],[594,368],[768,820],[1024,768],[1440,900]]) {
        const scene = layout(w,h)
        for (const age of [0, 180, 400, 805, 890]) {
          if (age >= match.until - match.since) continue
          const chips = pieces(match,scene,match.since + age,false)
            .filter(p => p.kind === 'chip' && p.id !== 'D')
          assert.equal(chips.reduce((sum, p) => sum + p.id, 0), 3000)
          for (const chip of chips) {
            assert.ok(chip.x > chip.w / 2 && chip.x + chip.w / 2 < w,
              chip.key + ' outside ' + w + ' × ' + h + ' during ' + phase)
          }
        }
      }
      match.tick(match.until)
    }
  }
})
