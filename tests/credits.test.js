import test from 'node:test'
import assert from 'node:assert/strict'
import { creditsPlayer, replayOpacity } from '../src/view/credits.js'

test('Play Again fades only during the last second of actual playback', () => {
  assert.equal(replayOpacity(5, NaN), 0)
  for (const duration of [6.85, 10]) {
    assert.equal(replayOpacity(0, duration), 0)
    assert.equal(replayOpacity(duration - 1, duration), 0)
    assert.ok(Math.abs(replayOpacity(duration - .55, duration) - .5) < .001)
    assert.equal(replayOpacity(duration - .05, duration), 1)
    assert.equal(replayOpacity(duration, duration), 1)
  }
})

function player(t) {
  let frame
  const previous = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame]
  globalThis.requestAnimationFrame = fn => { frame = fn; return 1 }
  globalThis.cancelAnimationFrame = () => { frame = null }
  t.after(() => { [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame] = previous })
  const video = {
    currentTime:0, duration:6.85, paused:true,
    async play() { this.paused = false },
    pause() { this.paused = true }
  }
  const restart = { hidden:true, style:{} }, playButton = { hidden:true }
  const credits = creditsPlayer(video, restart, playButton)
  return { video, restart, playButton, credits, advance:time => { video.currentTime = time; frame?.() } }
}

test('Cut, pause, replay during fade and the next muted game reuse one video', async t => {
  const { credits, video, restart, advance } = player(t)
  credits.prepare(true)
  assert.equal(video.paused, true)
  assert.equal(video.currentTime, 0)
  credits.start(true)
  await Promise.resolve()
  assert.equal(video.muted, false)
  assert.equal(video.paused, false)
  advance(5.8)
  assert.ok(restart.hidden)
  credits.pause()
  assert.equal(video.paused, true)
  await credits.resume()
  advance(6.3)
  assert.ok(!restart.hidden && restart.style.opacity > 0 && restart.style.opacity < 1)
  credits.reset()
  assert.ok(video.paused && restart.hidden)
  assert.equal(video.currentTime, 0)
  credits.prepare(false)
  credits.start(false)
  await Promise.resolve()
  assert.ok(video.muted && !video.paused)
  video.onended()
  assert.ok(!restart.hidden)
  assert.equal(restart.style.opacity, 1)
})

test('Playback restrictions allow a fresh gesture, and a decode error leaves a way back', async t => {
  const { credits, video, playButton, restart } = player(t)
  const normalPlay = video.play
  video.play = async () => { throw new DOMException('Gesture required', 'NotAllowedError') }
  credits.start(true)
  await Promise.resolve()
  assert.ok(!playButton.hidden && restart.hidden)
  video.play = normalPlay
  await playButton.onclick()
  assert.ok(playButton.hidden && !video.paused)
  video.onerror()
  assert.ok(!restart.hidden)
  credits.reset()
  video.onerror()
  assert.ok(restart.hidden)
})
