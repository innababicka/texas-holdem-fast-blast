import { icon } from './icons.js'

// The header and the modal each need a focusable picker in their own layer.
export function languagePicker(picker, options, choose, prefix = '') {
  picker.innerHTML = `
    <button class="locale-button" id="${prefix}locale-button" type="button" aria-expanded="false" aria-controls="${prefix}locale-options">
      <i data-icon="globe"></i>
      <span class="locale-name"></span><span class="locale-short"></span>
    </button>
    <div class="locale-options" id="${prefix}locale-options" role="group" inert></div>`
  const trigger = picker.querySelector('.locale-button')
  const list = picker.querySelector('.locale-options')
  const items = Array.from(options, option => {
    const item = option.cloneNode(true)
    item.insertAdjacentHTML('beforeend', icon('select'))
    item.onclick = () => {
      choose(item.lang)
      close(true)
    }
    list.append(item)
    return item
  })

  function expand(open) {
    trigger.setAttribute('aria-expanded',String(open))
    list.inert = !open
  }
  function close(restore = false) {
    if (list.inert) return
    expand(false)
    if (restore) trigger.focus({preventScroll:true})
  }
  trigger.onclick = () => {
    trigger.focus({preventScroll:true})
    expand(list.inert)
  }
  picker.addEventListener('keydown', event => {
    const { key, target } = event
    if (key === 'Escape' && !list.inert) {
      event.preventDefault()
      event.stopPropagation()
      close(true)
      return
    }
    if (!['ArrowDown','ArrowUp','Home','End'].includes(key)) return
    event.preventDefault()
    expand(true)
    const i = items.indexOf(target)
    const next = key === 'Home' ? 0 : key === 'End' ? items.length - 1 :
      i < 0 ? items.findIndex(item => item.getAttribute('aria-pressed') === 'true') :
      (i + (key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[next].focus({preventScroll:true})
  })
  const dismiss = event => {
    // WebKit may focus the enclosing dialog between a tap and its click.
    if (event.type === 'focusin' && event.target.contains(picker)) return
    if (!picker.contains(event.target)) close()
  }
  document.addEventListener('pointerdown', dismiss)
  document.addEventListener('focusin', dismiss)

  return {
    close,
    update(menu, lang) {
      const current = items.find(item => item.lang === lang).textContent
      trigger.querySelector('.locale-name').textContent = current
      trigger.querySelector('.locale-short').textContent = menu.code
      trigger.setAttribute('aria-label',menu.language + ', ' + current)
      list.setAttribute('aria-label',menu.language)
      for (const item of items) item.setAttribute('aria-pressed',String(item.lang === lang))
    }
  }
}
