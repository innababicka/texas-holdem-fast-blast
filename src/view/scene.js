import { DEAL_INTERVAL, CARD_FLIGHT } from '../poker/match.js'
import { chipPiles, pilePositions } from './chips.js'

const clamp = t => Math.max(0, Math.min(1, t))
const interpolate = (a, b, t) => a + (b - a) * t
const glide = t => 1 - (1 - clamp(t)) ** 3
const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t))
const PI = Math.PI
export const FOV = 18
export const SLOPE = .56
export const LIFT = Math.sqrt(1 - SLOPE ** 2)
export const WIN_LIGHT = 1.022

export function layout(w, h) {
  const narrow = w / h <= .83
  const wide = w / h >= 1.48
  const unit = Math.min(195, h < 450 ? h * .126 : 195, wide ? Math.min(h * .14, w * .082)
    : narrow ? Math.min(w * .174, h * .105) : Math.min(w * .119, h * .123))
  const top = narrow ? .396 : wide ? .414 : .383
  const side = narrow ? .242 : wide ? .20 : .234
  const hero = narrow ? .811 - .91 * unit / h : h < 450 ? .733 : h < 670 ? .75 : .769
  const seats = [[.50, hero], [side, top], [1 - side, top]]
  const stacks = seats.map(([x,y], i) => [
    x*w + (i === 1 ? -1 : 1) * (i ? narrow ? 1.11 : wide ? 1.56 : 1.41 : narrow ? 1.77 : 1.86) * unit,
    y*h + (i ? .12 : .3) * unit
  ])
  return { w, h, unit, narrow, wide, seats, stacks, board: wide ? .531 : .546 }
}

// The same world poses drive both WebGL and a Canvas fallback. Positions
// are projected felt anchors. Elevation is independent of depth on the felt.
export function pieces(match, geometry, now, reduced) {
  const { w, h, unit: u, narrow, wide, seats, stacks, board } = geometry
  const { table: t, phase, lastAction } = match
  const age = reduced ? 5000 : now - match.since
  const list = []
  const place = seats.map(([x, y]) => [x * w, y * h])
  const center = [w * .5, h * (wide ? .42 : .449) - u * (narrow ? 0 : wide ? .03 : .065)]
  const settled = phase === 'forced-intro' || phase === 'final'
  const slot = t.result && (phase === 'award' || settled)
  const results = t.result
  const flight = phase === 'award' ? clamp(age / 820) : Number(settled)
  const highlights = new Set(results?.pots.flatMap(p =>
    p.winners.flatMap(i => results.hands[i]?.cards ?? [])) ?? [])
  const deck = [w * .5, h * .30]
  const at = (point, distance, angle = 0) =>
    [point[0] + distance * Math.cos(angle), point[1] + distance * Math.sin(angle)]
  const fly = (a, b, p) => [interpolate(a[0], b[0], p), interpolate(a[1], b[1], p)]
  // The width of every physical card is one unit. Project using the
  // same camera model as the renderer, including on the canvas fallback.
  const projectedWidth = y => u * (1 + (y / h - .5) * 2 * Math.tan(FOV * PI / 360) * LIFT / SLOPE)
  function card(key, id, [x, y], yaw, tilt, flip, z) {
    const faceUp = id !== 'back' && flip < PI / 2
    const highlight = faceUp && highlights.has(id)
    // Lift the winning cards by 7% of one card width at showdown.
    list.push({ kind: 'card', key, id, x, y, w: projectedWidth(y), yaw, tilt, flip,
      z: z + (highlight ? u * .07 : 0), highlight,
      shade: faceUp && results?.showdown && !highlight ? .325 : 0 })
  }

  for (const [i, s] of t.seats.entries()) {
    if (!s.hole.length) continue
    const folding = s.folded && phase === 'action' && lastAction?.actor === i
    if (s.folded && !folding) continue
    const open = i === 0 || (!s.folded && match.cardsExposed)
    const revealing = i !== 0 && open && (phase === 'reveal' && !t.expired ||
      phase === 'action' || phase === 'all-in' || (phase === 'buzzer' && !match.alreadyOpen))
    const justFlipped = results?.wasOpen
    const fan = open ? .73 : .65
    const width = projectedWidth(place[i][1])
    for (let j = 0; j < 2; j++) {
      const side = j * 2 - 1
      const delay = (t.order.indexOf(i) + t.order.length * j) * DEAL_INTERVAL
      if (phase === 'deal' && age < delay) continue
      const p = phase === 'deal' ? clamp((age - delay) / CARD_FLIGHT) : 1
      const fold = folding ? smooth(age / 340) : 0
      if (fold >= 1) continue
      const dest = at(place[i], side * width * fan * .5)
      const pos = fly(fly(deck, dest, glide(p)), deck, fold)
      const yaw = side * (i ? .094 : .125) + (i === 1 ? .085 : i === 2 ? -.085 : 0)
      let turn = open ? 1 : 0
      if (revealing && !(phase === 'reveal' && justFlipped)) turn *= smooth((age - j * 85) / 375)
      turn *= smooth((p - .25) / .75) * (1 - fold)
      const flip = PI * (1 - turn)
      const height = width * (.012 + .022 * j + .18 * Math.sin(p * PI) + .5 * Math.sin(flip))
      card('seat' + i + j, turn > 0 ? s.hole[j] : 'back', pos,
        yaw + side * (.55 * (1 - p) + fold), (i ? .285 : .51) * p, flip, height)
    }
  }

  t.board.forEach((id, i) => {
    const newest = t.street === 1 || i === t.board.length - 1
    const p = phase === 'street' && newest ? clamp((age - (i < 3 ? i * 123 : 0)) / 500) : 1
    if (!p) return
    const flip = (1 - smooth(p)) * PI
    const target = [w / 2 + (i - 2) * u * 1.075, board * h]
    card('board' + i, id, fly(deck, target, glide(p)), (p - 1) * .17,
      .319, flip, u * (.01 + .53 * Math.sin(flip)))
  })

  function pile(key, chips, pos, diameter, z = 0, spin = 0, seed = 0) {
    chips.forEach((id, i) => list.push({
      key: key + '-' + i, kind: 'chip', id, x: pos[0] + diameter * .012 * Math.cos(seed + i * 42),
      y: pos[1], w: diameter, z: z + diameter * (.057 + i * .114),
      stackHeight: i ? 0 : chips.length * diameter * .114,
      yaw: id === 'D' ? 0 : spin + (i === chips.length - 1 ? .35 : .75) * Math.sin(seed + i * 2.48),
      tilt: 0, flip: 0
    }))
  }
  function towers(key, amount, point, diameter, z = 0, spin = 0, seat = null) {
    if (amount <= 0) return
    const groups = chipPiles(amount, seat)
    const column = narrow && seat > 0
    const positions = pilePositions(groups.length, seat, column)
    if (seat == null) {
      const tallest = Math.max(...groups.map(group => group.length))
      diameter = Math.min(diameter, u * .53 / (.35 + tallest * .095))
      if (narrow) diameter = Math.min(diameter, u * 1.09 / groups.length)
    } else {
      if (column && groups.length === 4) diameter *= .84
      if (groups[0].length > 9) diameter *= .92
    }
    for (const [n, group] of groups.entries()) {
      const [x,y] = positions[n]
      const origin = [point[0] + x * diameter, point[1] + y * diameter]
      pile(key + n, group, origin, diameter, z, spin, (seat ?? 3) * 2.67 + n * 1.81)
    }
  }
  const seatSize = i => u * (i ? (narrow ? .393 : wide ? .565 : .44) : narrow ? .52 : .605)
  function toss(key, seat, p, amount, payout = false) {
    if (p <= 0 || p >= 1) return
    // Approach the edge in the same compact formation as the resting stack.
    const progress = smooth(payout ? 1 - p : p)
    const d = interpolate(seatSize(seat), u * .43, progress)
    const pos = fly(stacks[seat], center, progress)
    const bounce = .1 * Math.abs(Math.sin(p * PI * 2)) * (1 - p)
    towers(key, amount, pos, d, bounce * u, progress * .41, seat)
  }
  let pot = match.pools.pots.reduce((sum, p) => sum + p.amount, 0)
  for (let i = 0; i < t.seats.length; i++) {
    const s = t.seats[i]
    const returned = results ? 0 : match.pools.refunds[i]
    const gain = results?.winnings[i] ?? 0
    const animating = slot && gain > 0
    const paidOut = animating && flight >= 1
    if (animating) toss('award' + i, i, flight, gain, true)
    if (animating && flight > 0) pot -= gain
    let amount = s.stack + returned - (paidOut ? 0 : gain)
    const blinds = phase === 'deal' && s.round > 0
    const betting = phase === 'action' && lastAction.actor === i &&
      ['call','raise'].includes(lastAction.type)
    if (blinds || betting) {
      const moving = Math.max(0, (blinds ? s.round : lastAction.cost) - returned)
      const p = clamp((age - (blinds ? i * 110 : 0)) / 320)
      if (p < 1) pot -= moving
      if (p === 0) amount += moving
      toss('bet' + i, i, p, moving)
    }
    towers('stack' + i, amount, stacks[i], seatSize(i), 0, 0, i)
  }
  if (pot > 0) towers('pot', pot, center, (narrow ? .404 : .46) * u)
  const dealer = t.button
  const position = at(place[dealer], (dealer === 2 || !dealer ? -1 : 1) * (dealer ? (narrow ? 1.02 : 1.19) : narrow ? 1.491 : 1.56) * u)
  if (dealer) position[1] -= u * (narrow ? .06 : .37)
  pile('dealer', ['D'], position, (narrow ? .35 : .42) * u)
  return list
}
