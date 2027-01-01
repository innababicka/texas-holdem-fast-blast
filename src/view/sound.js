import { DEAL_INTERVAL } from '../poker/match.js'
import card from '../../assets/audio/card.mp3'
import chips from '../../assets/audio/chips.mp3'
import check from '../../assets/audio/check.mp3'

const samples = { card, chips, check }

export class Sound {
  enabled = true
  clips = new Map()
  active = new Set()

  async unlock() {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext()
        for (const [name, data] of Object.entries(samples)) {
          const bytes = Uint8Array.from(atob(data.split(',')[1]), c => c.charCodeAt(0))
          this.clips.set(name, this.ctx.decodeAudioData(bytes.buffer).catch(() => null))
        }
      }
      await this.ctx.resume()
    } catch { /* The game is playable even with blocked audio. */ }
  }

  async play(name, delay = 0, volume = 1, rate = 1) {
    if (!this.enabled || !this.ctx) return
    const generation = this.epoch
    const buffer = await this.clips.get(name)
    if (generation !== this.epoch || !buffer || !this.enabled) return
    const source = this.ctx.createBufferSource()
    const gain = this.ctx.createGain()
    gain.gain.value = volume * .58
    source.buffer = buffer
    source.playbackRate.value = rate
    source.connect(gain).connect(this.ctx.destination)
    source.onended = () => {
      this.active.delete(source)
      source.disconnect()
      gain.disconnect()
    }
    this.active.add(source)
    source.start(this.ctx.currentTime + delay)
  }

  stop() {
    this.epoch = (this.epoch ?? 0) + 1
    for (const source of this.active) source.stop()
    this.active.clear()
  }

  event(match) {
    const { phase, table, lastAction } = match
    if (phase === 'deal' || phase === 'street') {
      const count = phase === 'deal' ? table.order.length * 2 : table.street === 1 ? 3 : 1
      for (let i = 0; i < count; i++) this.play('card', i * (phase === 'deal' ? DEAL_INTERVAL : 123) / 1000, .83, 1 + .15 * Math.random())
      if (phase === 'deal') this.play('chips', 0, .35, 1.3)
    }
    if (phase === 'action') {
      const file = lastAction.type === 'check' ? 'check' : lastAction.type === 'fold' ? 'card' : 'chips'
      this.play(file, 0, .63, 1 + .19 * Math.random())
    }
    if (phase === 'all-in' || (phase === 'reveal' && table.result.showdown && !table.result.wasOpen))
      this.play('card', 0, .68, .84)
    if (phase === 'award') {
      this.play('chips', 0, .6, .95)
      this.play('chips', .44, .68, 1.09)
    }
  }
}
