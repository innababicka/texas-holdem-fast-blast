import { TIMINGS } from '../poker/match.js'

// Native radio controls keep touch, focus and keyboard navigation in sync.
export function durationPicker(group) {
  const choices = TIMINGS.map(({ minutes }, index) => {
    const label = document.createElement('label')
    const input = document.createElement('input')
    const caption = document.createElement('span')
    input.type = 'radio'
    input.name = 'duration'
    input.value = minutes
    input.onchange = () => select(index)
    label.append(input, caption)
    group.append(label)
    return { label, input, caption }
  })

  let selected
  function select(index) {
    selected = TIMINGS[index]
    choices[index].input.checked = true
    group.style.setProperty('--step', index)
  }
  select(0)

  return {
    get timing() { return selected },
    reset() { select(0) },
    update(menu) {
      group.setAttribute('aria-label', menu.duration)
      choices.forEach(({ label, input, caption }, i) => {
        const { minutes, turnSeconds } = TIMINGS[i]
        caption.textContent = minutes + ' ' + menu.minute
        label.title = menu.perTurn(turnSeconds)
        input.setAttribute('aria-label', caption.textContent + ', ' + label.title)
      })
    }
  }
}
