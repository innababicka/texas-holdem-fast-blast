// The duration picker moves as one piece. On the table only the small
// plus badge moves, keeping the transparent chip and card targets fixed.
export function buttonMotion() {
  const allowed = matchMedia('(any-hover:hover) and (prefers-reduced-motion:no-preference)')
  for (const button of document.querySelectorAll('button:not(#hand-peek), #duration, #hints')) {
    let bounds, frame
    function release() {
      bounds = null
      cancelAnimationFrame(frame)
      button.classList.remove('tilting')
    }
    function track({ pointerType, clientX, clientY }) {
      if (pointerType === 'touch' || !allowed.matches || button.disabled) return
      bounds ??= button.getBoundingClientRect()
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const x = (clientX - bounds.left) / bounds.width - .5
        const y = (clientY - bounds.top) / bounds.height - .5
        // Ease the lift to zero near the lower edge so the button can't
        // move out from under a stationary pointer.
        const lift = Math.min(1.5, Math.max(0, (bounds.bottom - clientY - 1) / 2))
        const yaw = -x * Math.min(5, 720 / bounds.width)
        button.style.setProperty('--lift', -lift + 'px')
        button.style.setProperty('--tilt-x', (y * 4).toFixed(2) + 'deg')
        button.style.setProperty('--tilt-y', yaw.toFixed(2) + 'deg')
        button.classList.add('tilting')
      })
    }
    for (const name of ['pointerenter', 'pointermove'])
      button.addEventListener(name, track)
    for (const name of ['pointerleave', 'pointercancel', 'blur'])
      button.addEventListener(name, release)
  }
}
