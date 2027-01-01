import { potLayers } from './pots.js'
import { Table } from './table.js'

export const TIMINGS = Object.freeze([
  { minutes:2, turnSeconds:15 },
  { minutes:4, turnSeconds:20 },
  { minutes:6, turnSeconds:25 }
].map(Object.freeze))
export const LIMIT = TIMINGS[0].minutes * 60000
export const TURN = TIMINGS[0].turnSeconds * 1000
export const WINNER_TIME = 3000
export const DEAL_INTERVAL = 164
export const CARD_FLIGHT = 425
// Keep the full dealing and flip animations. With about 400 ms to see
// each settled street, a repeated all-in takes 8.2–8.5 s plus any side pot.
const FINISH = {
  buzzer:1500, intro:3000, flip:900, streets:[1150, 950, 1000],
  showdown:2000, award:1100, sidePots:2000
}

// All scheduling is driven by monotonic active time supplied by the UI.
// Every state change happens once, including when a late click races a timer.
export class Match {
  constructor(bots, table = new Table(), random = Math.random) {
    this.bots = bots
    this.table = table
    this.random = random
    this.phase = 'idle'
    this.revision = 0
    this.forcedHands = 0
  }

  start(now, timing = TIMINGS[0]) {
    if (this.phase !== 'idle') throw Error('Already playing')
    this.end = now + timing.minutes * 60000
    this.turnTime = timing.turnSeconds * 1000
    this.deal(now)
  }

  deal(now) {
    this.bots.forEach(b => b?.begin())
    this.table.deal()
    if (this.table.forced) this.forcedHands++
    this.schedule('deal', now, (this.table.order.length * 2 - 1) * DEAL_INTERVAL + CARD_FLIGHT + 155)
  }

  schedule(phase, now, duration) {
    this.phase = phase
    this.since = now
    this.until = now + duration
    this.revision++
    // Only non-contestable chips are returned. Show the same layers through
    // the runout and the award, even though final accounting happens once.
    const t = this.table
    this.pools = t.result ?? (t.openCards ? potLayers(t.seats, t.button) : {
      pots: [{ amount: t.pot }], refunds: t.seats.map(() => 0)
    })
  }

  get waiting() {
    return this.phase === 'think' && !this.bots[this.table.actor]
  }

  get cardsExposed() {
    return this.table.openCards && !(this.table.forced && this.phase === 'deal')
  }

  timeLeft(now) {
    return Math.max(0, this.end - Math.min(now, this.finishTime ?? now))
  }

  // Both turn displays share the earlier deadline. Editing a wager never
  // schedules a new decision or extends the match.
  turnLeft(now) {
    return this.waiting ? Math.max(0, Math.min(this.end, this.until) - now) : 0
  }

  decide(action, now) {
    if (!this.waiting || now >= this.until || now >= this.end) {
      this.tick(now)
      return false
    }
    this.apply(action, now)
    return true
  }

  apply(action, now) {
    const { actor } = this.table
    const facing = this.table.legal().call > 0
    const before = this.table.seats[actor].stack
    this.table.act(action)
    this.bots.forEach(b => b?.observe(actor, action.type, facing))
    this.lastAction = { actor, ...action, cost: before - this.table.seats[actor].stack }
    this.schedule('action', now, this.table.actor === null ? 890 : 700)
  }

  tick(now) {
    const t = this.table
    if (this.phase === 'idle' || this.phase === 'credits') return
    if (now >= this.end && !t.expired && !t.over) {
      this.alreadyOpen = t.openCards
      t.expire()
      if (!t.result) this.schedule('buzzer', now, FINISH.buzzer)
      else this.revision++
    }
    // A late frame must not skip the flip, a board card or the payout.
    // Start the next interval only when the player can actually see it.
    if (now >= this.until) this.step(now)
  }

  step(now) {
    const t = this.table
    if (this.phase === 'final') return this.schedule('credits', now, Infinity)
    if (this.phase === 'forced-intro') return this.deal(now)
    if (this.phase === 'deal' && t.forced) return this.schedule('all-in', now, FINISH.flip)
    if (this.phase === 'award') {
      if (t.over) return this.schedule('final', now, WINNER_TIME)
      // Only the last ordinary hand can expire without being a forced deal.
      if (t.expired && !t.forced) return this.schedule('forced-intro', now, FINISH.intro)
      return this.deal(now)
    }
    if (this.phase === 'reveal') {
      const multiple = t.result.pots.length > 1
      const duration = t.expired ? (multiple ? FINISH.sidePots : FINISH.award) : (multiple ? 2650 : 1780)
      return this.schedule('award', now, duration)
    }
    if (this.phase === 'think') {
      const bot = this.bots[t.actor]
      this.apply(bot ? bot.choose(t.observation()) : { type: t.legal().call ? 'fold' : 'check' }, now)
      return
    }
    if (t.actor !== null) {
      return this.schedule('think', now, this.bots[t.actor] ? 1600 + this.random() * 850 : this.turnTime)
    }
    t.advance()
    if (t.result) {
      if (t.over) this.finishTime = now
      const showdown = t.expired ? FINISH.showdown : 2250
      this.schedule('reveal', now, t.result.showdown ? showdown : 550)
    } else {
      this.bots.forEach(b => b?.begin())
      const active = (t.street === 1 ? 880 : 570) + (t.openCards ? 600 : 0)
      this.schedule('street', now, t.expired ? FINISH.streets[t.street - 1] : active)
    }
  }
}
