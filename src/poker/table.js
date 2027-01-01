import { evaluate, shuffled } from './cards.js'
import { distribute } from './pots.js'

export const STACK = 1000
export const SB = 10
export const BB = 20
export const STREETS = ['Pre-flop', 'Flop', 'Turn', 'River']

const newSeat = stack => ({
  stack, folded: !stack, hole: [], round: 0, paid: 0, allInAmount: 0, actedAt: null, action: ''
})

export class Table {
  #deck
  #shuffle
  constructor({ stacks = [STACK, STACK, STACK], button = Math.floor(Math.random() * 3),
    shuffle = shuffled } = {}) {
    this.seats = stacks.map(newSeat)
    this.button = button
    this.#shuffle = shuffle
    this.number = 0
    this.actor = null
    this.expired = false
    this.result = null
    this.board = []
  }

  get live() { return this.seats.filter(s => !s.folded) }
  get funded() { return this.seats.filter(s => s.stack > 0) }
  get pot() { return this.seats.reduce((sum, s) => sum + s.paid, 0) }
  get over() { return Boolean(this.result && this.funded.length === 1) }
  get openCards() {
    return this.live.length > 1 && (Boolean(this.result) ||
      (this.actor === null && (this.expired || this.live.filter(s => s.stack).length < 2)))
  }

  #after(i, predicate) {
    for (let n = 1; n <= this.seats.length; n++) {
      const index = (i + n) % this.seats.length
      if (predicate(this.seats[index])) return index
    }
    return null
  }

  deal() {
    if (this.over || (this.number && !this.result)) throw Error('Hand is not ready to deal')
    this.seats = this.seats.map(s => newSeat(s.stack))
    const next = i => this.#after(i, s => !s.folded)
    if (this.number) {
      // On the transition to heads-up, rotate the big blind first.
      this.button = this.live.length === 2 ? next(next(this.bb)) : next(this.button)
    } else if (this.seats[this.button].folded) this.button = next(this.button)
    this.sb = this.live.length === 2 ? this.button : next(this.button)
    this.bb = next(this.sb)
    this.number++
    this.result = null
    this.street = 0
    this.board = []
    this.bet = this.minStep = BB
    this.forced = this.expired
    this.#deck = this.#shuffle()
    this.order = []
    let i = this.button
    for (let n = 0; n < this.live.length; n++) this.order.push(i = next(i))
    for (let n = 0; n < 2; n++) {
      for (const id of this.order) this.seats[id].hole.push(this.#deck.pop())
    }
    if (this.forced) {
      for (const s of this.live) this.#pay(s, s.stack, 'All-in')
      this.bet = Math.max(...this.seats.map(s => s.round))
      this.actor = null
    } else {
      this.#pay(this.seats[this.sb], SB, 'Small blind')
      this.#pay(this.seats[this.bb], BB, 'Big blind')
      this.#pass(this.bb)
    }
  }

  #pay(s, amount, label) {
    const cost = Math.min(amount, s.stack)
    s.stack -= cost
    s.round += cost
    s.paid += cost
    s.action = s.stack ? label : 'All-in'
    // Keep the size of the final push visible even after the street changes.
    if (!s.stack) s.allInAmount = cost
  }

  #pass(after) {
    this.actor = null
    if (this.live.length < 2) return
    const active = this.live.filter(s => s.stack)
    if (active.length < 2) {
      // No betting into a dry side pot, even against a short big blind.
      this.bet = Math.max(...this.live.map(s => s.round))
      if (active.length && active[0].round < this.bet) this.actor = this.seats.indexOf(active[0])
    } else {
      this.actor = this.#after(after, s => s.stack && !s.folded &&
        (s.actedAt === null || s.round < this.bet))
    }
  }

  legal() {
    if (this.actor === null) return null
    const s = this.seats[this.actor]
    const call = Math.min(s.stack, this.bet - s.round)
    const max = s.stack + s.round
    const full = this.bet + this.minStep
    const reopened = s.actedAt === null || this.bet - s.actedAt >= this.minStep
    const canRaise = reopened && max > this.bet && this.live.filter(p => p.stack > 0).length > 1
    return { call, canRaise, max, min: Math.min(max, full) }
  }

  act({ type, to }) {
    const id = this.actor
    const legal = this.legal()
    if (!legal) throw Error('No action pending')
    const s = this.seats[id]
    if (type === 'fold' && legal.call) {
      s.folded = true
      s.action = 'Fold'
    } else if (type === 'check' && !legal.call) {
      s.action = 'Check'
    } else if (type === 'call' && legal.call) {
      this.#pay(s, legal.call, 'Call')
    } else if (type === 'raise' && legal.canRaise && Number.isInteger(to)
      && to >= legal.min && to <= legal.max) {
      this.#pay(s, to - s.round, this.bet ? 'Raise' : 'Bet')
      this.minStep = Math.max(this.minStep, to - this.bet)
      this.bet = to
    } else throw RangeError('Illegal poker action')
    s.actedAt = this.bet
    this.#pass(id)
  }

  // At the buzzer, keep prior folds and match only outstanding commitments.
  // Subsequent streets run out. Forced shoves start on the NEXT deal.
  expire() {
    this.expired = true
    while (this.actor !== null) this.act({ type: this.legal().call ? 'call' : 'check' })
  }

  advance() {
    if (!this.number || this.result || this.actor !== null) throw Error('Street is not closed')
    if (this.live.length === 1 || this.street === 3) {
      const showdown = this.live.length > 1
      const hands = this.seats.map(s => showdown && !s.folded ? evaluate([...s.hole, ...this.board]) : null)
      const distribution = distribute(this.seats, hands, this.button)
      const { winnings, refunds } = distribution
      this.result = { ...distribution, hands, showdown, wasOpen: this.openCards, total: this.pot }
      this.seats.forEach((s, i) => {
        s.stack += winnings[i] + refunds[i]
        s.paid = s.round = 0
      })
      return
    }
    this.street++
    this.#deck.pop() // burn
    const count = this.street === 1 ? 3 : 1
    for (let i = 0; i < count; i++) this.board.push(this.#deck.pop())
    this.bet = 0
    this.minStep = BB
    for (const s of this.seats) {
      s.round = 0
      s.actedAt = null
      if (s.stack && !s.folded) s.action = ''
    }
    if (!this.expired) this.#pass(this.button)
  }

  // Detached inputs only. No deck, no other hole cards, no engine callbacks.
  observation() {
    const id = this.actor
    if (id === null) throw Error('No action pending')
    return {
      id, button: this.button, bet: this.bet, pot: this.pot, street: this.street,
      bigBlind: BB, legal: this.legal(), board: [...this.board], hole: [...this.seats[id].hole],
      seats: this.seats.map(({ stack, round, paid, action, folded }) =>
        ({ stack, round, paid, action, folded }))
    }
  }
}
