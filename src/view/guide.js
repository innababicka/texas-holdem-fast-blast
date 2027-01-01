import { bettingControls, demoWager, demoFree } from './betting.js'
import { copy } from './languages.js'
import { rankLabel, suitSymbol } from '../poker/cards.js'
import { handExamples } from './hand-examples.js'
import { guideCard, ready } from './print.js'

const $ = id => document.getElementById(id)

function showRankings(text) {
  $('suit-key').innerHTML = Object.entries(text.suits).map(([suit, name]) =>
    '<span><b data-suit="' + suit + '">' + suitSymbol('A' + suit) + '&#xfe0e;</b>' + name + '</span>').join('')
  $('ranking-intro').textContent = text.rankingIntro
  $('tie-break').textContent = text.tieBreak
  const rows = $('hands')
  // Create the illustrations only on the first visit. Later language
  // changes update the labels in place and preserve the reader's position.
  if (!rows.children.length) {
    for (const { cards, highlight } of handExamples) {
      const row = document.createElement('li')
      row.innerHTML = '<div><h3></h3><span></span></div><div class="hand-cards" role="img"></div>'
      rows.append(row)
      ready.then(() => {
        cards.forEach((card, index) => {
          const face = guideCard(card)
          if (index >= highlight) face.className = 'kicker'
          row.lastElementChild.append(face)
        })
      })
    }
  }
  handExamples.forEach(({ cards }, i) => {
    const row = rows.children[i]
    row.querySelector('h3').textContent = text.ranks[i]
    row.querySelector('span').textContent = text.patterns[i]
    const labels = cards.map(c => rankLabel(c) + ' ' + text.suits[c[1]])
    row.lastElementChild.setAttribute('aria-label', labels.join(', '))
  })
}

export function guide(language, setLanguage) {
  let mode, timing, example, sample
  const tabs = Array.from($('guide-tabs').children)
  function showTab(tab) {
    for (const item of tabs) {
      const active = item === tab
      item.tabIndex = active ? 0 : -1
      item.setAttribute('aria-selected',active)
      $(item.getAttribute('aria-controls')).hidden = !active
    }
    if (!$('rankings').hidden) showRankings(copy[language()].guide)
    $('guide').scrollTop = 0
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => showTab(tab)
    tab.onkeydown = event => {
      const next = { ArrowRight:i+1, ArrowLeft:i-1, Home:0, End:tabs.length-1 }[event.key]
      if (next === undefined) return
      event.preventDefault()
      const target = tabs[(next + tabs.length) % tabs.length]
      target.focus()
      showTab(target)
    }
  })
  const demo = bettingControls($('demo'), {
    prefix:'demo-', language,
    submit(action) {
      example = action
      explain()
      $('example-result').scrollIntoView({block:'nearest'})
    },
    onToggle(choosing) {
      explain(choosing)
      if (choosing) $('demo-raise-panel').scrollIntoView({block:'nearest'})
    }
  })
  function explain(choosing = demo.choosing) {
    const text = copy[language()].guide
    const { stack, paid } = sample
    $('example-result').textContent = choosing ? text.choosing :
      example?.type === 'raise' ? (paid ? text.raise(example.to, paid, stack + paid - example.to) :
        text.bet(example.to,stack - example.to)) :
      text[example?.type ?? (sample === demoFree ? 'free' : 'try')]
  }
  function practice(next) {
    sample = next
    example = null
    $('demo-facing').setAttribute('aria-pressed',sample === demoWager)
    $('demo-free').setAttribute('aria-pressed',sample === demoFree)
    demo.show(mode === 'pause' ? null : sample)
  }
  $('demo-facing').onclick = () => practice(demoWager)
  $('demo-free').onclick = () => practice(demoFree)
  function write() {
    const lang = language(), text = copy[lang].guide
    const paused = mode === 'pause'
    const first = mode === 'first'
    $('guide-tabs').hidden = $('guide').hidden = paused
    $('hint-setting').hidden = !paused
    $('hints-label').textContent = text.hints
    $('hints-detail').textContent = text.hintsDetail
    $('start-over').hidden = $('leave').hidden = !paused
    $('modal').lang = lang
    $('language').setAttribute('aria-label', text.language)
    for (const button of $('language').children) button.setAttribute('aria-pressed', button.lang === lang)
    $('modal-heading').textContent = paused ? text.pause : text.title
    $('close').setAttribute('aria-label', text.close)
    $('leave').textContent = text.leave
    $('start-over').textContent = text.startOver
    $('resume').textContent = first ? text.deal : mode === 'lobby' ? text.ok : text.resume
    $('timing-note').textContent = first ? text.start(timing.minutes) : mode === 'lobby' ? '' : text.frozen
    $('controls-label').textContent = text.controlsTitle
    $('how-controls').innerHTML = text.controls
    $('turn-note').innerHTML = text.time(timing)
    $('example-title').textContent = text.practice
    $('example-note').textContent = text.practiceNote
    $('demo-facing').textContent = text.facing
    $('demo-free').textContent = text.noBet
    $('poker-label').textContent = text.rulesTitle
    $('poker-text').innerHTML = text.rules(timing).map(p => '<p>' + p + '</p>').join('')
    $('ranking-label').textContent = text.rankingTitle
    if (!$('rankings').hidden) showRankings(text)
    demo.refresh()
    explain()
  }
  for (const button of $('language').children) {
    button.onclick = () => {
      if (language() === button.lang) return
      setLanguage(button.lang)
      write()
    }
  }
  $('modal').oncancel = event => {
    if (!$('practice').hidden && demo.choosing) {
      event.preventDefault()
      demo.close()
    }
  }
  return function open(next, selectedTiming) {
    mode = next
    timing = selectedTiming
    showTab(tabs[0])
    practice(demoWager)
    write()
    $('modal').showModal()
    $('modal').scrollTop = 0
    $('guide').scrollTop = 0
  }
}
