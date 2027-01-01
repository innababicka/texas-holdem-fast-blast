// The replay button follows the decoded movie, even when playback is paused
// or begins later than the cut. Allow a short hold at full opacity.
export function replayOpacity(time, duration) {
  if (!Number.isFinite(duration) || duration <= 0) return 0
  const progress = Math.min(1, Math.max(0, (time - (duration - 1)) / .9))
  return progress * progress * (3 - 2 * progress)
}

export function creditsPlayer(video, restart, playButton) {
  let active = false, request = 0, frame

  function showButton(opacity) {
    restart.hidden = opacity === 0
    restart.style.opacity = opacity
  }

  function update() {
    if (!active || video.paused) return
    const opacity = replayOpacity(video.currentTime, video.duration)
    if (opacity > 0) showButton(opacity)
    if (opacity < 1) frame = requestAnimationFrame(update)
  }

  function pause() {
    request++
    cancelAnimationFrame(frame)
    video.pause()
  }

  function finish() {
    if (!active) return
    active = false
    cancelAnimationFrame(frame)
    playButton.hidden = true
    showButton(1)
  }

  async function resume() {
    if (!active) return
    if (video.error || video.ended) return finish()
    playButton.hidden = true
    const attempt = ++request
    try {
      await video.play()
      if (attempt === request) update()
    } catch (error) {
      if (attempt !== request || !active) return
      // Some browser settings require a fresh tap for playback with sound.
      if (error.name === 'NotAllowedError') playButton.hidden = false
      else finish()
    }
  }

  video.onended = video.onerror = finish
  playButton.onclick = resume
  return {
    prepare(enabled) {
      // Reuse the same inline player touched by the Deal cards gesture on iOS.
      video.muted = !enabled
      video.play().catch(() => {})
      video.pause()
      video.currentTime = 0
    },
    start(enabled) {
      active = true
      video.muted = !enabled
      resume()
    },
    pause, resume,
    reset() {
      active = false
      pause()
      video.currentTime = 0
      playButton.hidden = true
      showButton(0)
    }
  }
}
