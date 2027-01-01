import { claude } from './claude.js'
import { codex } from './codex.js'
import { antigravity } from './antigravity.js'

export const strategies = { claude, codex, antigravity }

export class Observer {
  constructor(decide, random = Math.random) {
    this.decide = decide
    this.random = random
    this.stats = Array.from({ length: 3 }, () =>
      ({ faced: 0, actions: 0, raises: 0, folds: 0, last: '' }))
  }

  begin() {
    this.stats.forEach(s => { s.last = '' })
  }

  observe(id, action, facing) {
    const s = this.stats[id]
    s.actions++
    s.last = action
    if (facing) s.faced++
    if (action === 'fold') s.folds++
    if (action === 'raise') s.raises++
  }

  choose(view) {
    return this.decide(view, this.stats.map(s => ({ ...s })), this.random)
  }
}
