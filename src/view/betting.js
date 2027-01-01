import { copy, formatChips } from './languages.js'
import { icon } from './icons.js'

// The tutorial and table deliberately share the same controls. The view is
// a snapshot of public amounts only. No chips move until the owner submits.
export const demoWager = Object.freeze({
  paid:10, stack:990, bet:20, pot:30, call:10, min:40, max:1000, canRaise:true
})
export const demoFree = Object.freeze({
  paid:0, stack:980, bet:0, pot:60, call:0, min:20, max:980, canRaise:true
})

export function wagerView(table) {
  const { round:paid, stack } = table.seats[0]
  return { paid, stack, bet:table.bet, pot:table.pot, ...table.legal() }
}

// The panel already shows the pot. Keep the table badge only if it fits
// clear of the panel and its shadow, including after a rotation.
export function potFits(badge, panel) {
  const gap = 8
  return badge.right + gap <= panel.left || panel.right + gap <= badge.left ||
    badge.bottom + gap <= panel.top || panel.bottom + gap <= badge.top
}

export function target(view, value) {
  return Math.min(view.max, Math.max(view.min, Math.round(Number(value)) || 0))
}

export function preset(view, key, current) {
  const pot = view.pot + view.call
  const to = { min:view.min, half:view.bet + Math.round(pot/2), pot:view.bet + pot,
    max:view.max, add10:current + 10, add50:current + 50 }[key]
  return target(view, to)
}

export const allInLabel = (amount,lang) => 'All-in ' + formatChips(amount,lang)

export function wagerLabel(view, total, lang) {
  // The slider sets a street total. All-in always names the chips still in hand.
  if (total === view.max) return allInLabel(view.stack,lang)
  return (view.bet ? 'Raise to ' : 'Bet ') + formatChips(total,lang)
}

export function labels(v, lang) {
  const text = copy[lang].bet
  const all = v.call > 0 && v.call === v.stack
  return {
    fold:['Fold',text.fold],
    call:v.call ? [all ? allInLabel(v.call,lang) : 'Call ' + formatChips(v.call,lang), all ? text.all : text.call] :
      ['Check',text.check],
    raise:[v.bet ? 'Raise' : 'Bet',!v.canRaise ? text.unavailable : v.bet ? text.raise : text.bet]
  }
}

export function bettingControls(host, { prefix='', submit, language, onToggle }) {
  const id = name => prefix + name
  host.innerHTML = `
    <div id="${id('controls')}" class="wager-actions">
      ${prefix ? '' : '<span id="pending" role="status"></span><div id="turnbar"><div id="turn-fill"></div></div>'}
      ${['fold','call','raise'].map(key =>
        '<button class="'+(key === 'raise' ? 'primary' : 'glass')+'" id="'+id(key)+'"><b></b><small></small></button>').join('')}
    </div>
    <div id="${id('raise-panel')}" class="wager-panel" role="group" hidden>
      <div class="wager-title"><label for="${id('bet')}"></label>
        ${prefix ? '' : '<span id="bet-time" role="timer">' + icon('timer') + '<span></span></span>'}
        <button id="${id('cancel-bet')}" class="icon-button">×</button></div>
      <div class="wager-count">
        <button id="${id('lower')}" class="icon-button">−</button>
        <input id="${id('bet')}" type="number" step="1" inputmode="numeric">
        <button id="${id('higher')}" class="icon-button">+</button>
        <input id="${id('slider')}" type="range" step="1">
      </div>
      <div class="wager-presets">
        ${[['min','Min'],['add10','+10'],['add50','+50'],['half','½ pot'],['pot','Pot'],['max','All-in']].map(([key,title]) =>
          '<button data-size="'+key+'">'+title+'</button>').join('')}
      </div>
      <div class="wager-cost" aria-live="polite"></div>
      <button id="${id('confirm')}" class="primary confirm"></button>
    </div>`
  const get = name => host.querySelector('#' + id(name))
  const panel = get('raise-panel'), input = get('bet'), slider = get('slider')
  const confirm = get('confirm')
  const timer = get('bet-time')
  const seconds = timer?.querySelector('span')
  const keys = [...host.querySelectorAll('[data-size]')]
  let view, total
  function update(n, typing = false) {
    total = target(view,n)
    const valid = !typing || (input.validity.valid && input.valueAsNumber === total)
    if (!typing) input.value = total
    slider.value = total
    const lang = language(), text = copy[lang].bet
    const format = value => formatChips(value,lang)
    confirm.disabled = !valid
    confirm.textContent = wagerLabel(view,total,lang)
    const cost = total - view.paid
    host.querySelector('.wager-cost').textContent = valid ?
      text.cost(format(view.paid),format(cost),format(total)) : text.range(format(view.min),format(view.max))
    get('lower').disabled = total === view.min
    get('higher').disabled = total === view.max
    for (const btn of keys)
      btn.disabled = (btn.dataset.size.startsWith('add') && total === view.max)
  }
  function writeLabel(key, pair) {
    const [main, desc] = key === 'raise' && !panel.hidden ?
      ['Cancel',copy[language()].bet.cancel] : pair
    get(key).querySelector('b').textContent = main
    get(key).querySelector('small').textContent = desc
  }
  function toggle(open, focus=false) {
    open = !!(open && view?.canRaise && !host.hidden)
    host.classList.toggle('choosing',open)
    panel.hidden = !open
    get('raise').setAttribute('aria-expanded',String(open))
    if (view) writeLabel('raise', labels(view,language()).raise)
    if (open) {
      for (const el of [input,slider]) Object.assign(el, {min:view.min, max:view.max})
      slider.disabled = view.min === view.max
      update(view.min)
      if (focus) get('cancel-bet').focus({preventScroll:true})
    } else if (focus && !host.hidden) get('raise').focus({preventScroll:true})
    onToggle?.(open)
  }
  function refresh() {
    if (!view) return
    const lang = language(), text = copy[lang].bet
    host.lang = lang
    for (const [key, pair] of Object.entries(labels(view,lang))) writeLabel(key, pair)
    get('fold').disabled = !view.call
    get('raise').disabled = !view.canRaise
    get('raise').setAttribute('aria-controls',panel.id)
    const title = text.title + formatChips(view.pot,lang)
    panel.querySelector('label').textContent = title
    panel.setAttribute('aria-label',title)
    timer?.setAttribute('aria-label',text.timer)
    slider.setAttribute('aria-label',text.slider)
    get('lower').setAttribute('aria-label',text.less)
    get('higher').setAttribute('aria-label',text.more)
    get('cancel-bet').setAttribute('aria-label',text.back)
    if (!panel.hidden) update(input.value,true)
  }
  function chooseAction(type) {
    if (!panel.hidden) toggle(false)
    submit({type})
  }
  get('fold').onclick = () => chooseAction('fold')
  get('call').onclick = () => chooseAction(view.call ? 'call':'check')
  get('raise').onclick = e => toggle(panel.hidden, e.detail === 0)
  get('cancel-bet').onclick = () => toggle(false,true)
  get('lower').onclick = () => update(total - 1)
  get('higher').onclick = () => update(total + 1)
  slider.oninput = () => update(slider.value)
  input.onfocus = () => input.select()
  input.oninput = () => update(input.value,true)
  input.onkeydown = e => {
    if (e.key === 'Enter' && !e.repeat && !e.isComposing) {
      e.preventDefault()
      confirm.click()
    }
  }
  for(const btn of keys) btn.onclick = () => update(preset(view,btn.dataset.size,total))
  confirm.onclick = () => {
    if (panel.hidden || confirm.disabled || total !== input.valueAsNumber) return
    const to = total
    toggle(false)
    submit({type:'raise',to})
  }
  return {
    get choosing() { return !panel.hidden },
    open:() => toggle(true), close:() => toggle(false,true), refresh,
    countdown(left) {
      if (!timer) return
      const label = left + ' ' + copy[language()].play.unit
      if (seconds.textContent === label) return
      seconds.textContent = label
      timer.classList.toggle('urgent',left <= 5)
    },
    show(next, waiting = '') {
      view = next
      host.hidden = !next && !waiting
      host.classList.toggle('waiting',!!waiting)
      toggle(false)
      if (!prefix) get('pending').textContent = waiting
      if (waiting) {
        host.lang = language()
        for (const [key,label] of Object.entries({fold:'Fold',call:'Check / Call',raise:'Bet / Raise'})) {
          get(key).disabled = true
          writeLabel(key,[label,''])
        }
        return
      }
      get('call').disabled = false
      refresh()
    }
  }
}
