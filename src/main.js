import { Match } from './poker/match.js'
import { STACK } from './poker/table.js'
import { cardLabel, evaluate } from './poker/cards.js'
import { strategies, Observer } from './bots/index.js'
import { ready, printCard } from './view/print.js'
import { Renderer } from './view/renderer.js'
import { Sound } from './view/sound.js'
import { creditsPlayer } from './view/credits.js'
import movie from '../assets/video/credits.mp4'
import { renderEmblems } from './view/emblems.js'
import { guide } from './view/guide.js'
import { copy, formatChips } from './view/languages.js'
import { languagePicker } from './view/language-picker.js'
import { durationPicker } from './view/duration.js'
import { buttonMotion } from './view/motion.js'
import { allInLabel, bettingControls, potFits, wagerView } from './view/betting.js'
import { icon } from './view/icons.js'
import claude from '../assets/marks/claudecode.svg'
import codex from '../assets/marks/codex.svg'
import antigravity from '../assets/marks/antigravity.svg'

const mark = data => 'data:image/svg+xml;base64,' + data
const identities = [
  { id: 'claude', name: 'Claude Code', logo: mark(claude) },
  { id: 'codex', name: 'Codex', logo: mark(codex) },
  { id: 'antigravity', name: 'Antigravity', logo: mark(antigravity) }
]
const $ = id => document.getElementById(id)
const root = document.documentElement
const defaultRoom = root.dataset.room
const sound = new Sound()
const video = $('credits-video')
video.src = URL.createObjectURL(new Blob([movie], { type:'video/mp4' }))
const credits = creditsPlayer(video, $('restart'), $('play-credits'))
let match, renderer, players, selected = 0, drawn = -1, frame, actions, showGuide
const languageKey = 'ai-club.guide-language'
const hintsKey = 'ai-club.hints'
const languageOptions = $('language').querySelectorAll('button[lang]')
const headerLanguage = languagePicker($('language-picker'), languageOptions, setLanguage)
const peekLanguage = languagePicker($('peek-language'), languageOptions, setLanguage, 'peek-')
const duration = durationPicker($('duration'))
let lang = 'en', practiced = false, modalMode
try {
  // Keep the existing player's language after changing the club name.
  const saved = localStorage.getItem(languageKey) ?? localStorage.getItem('river-club.guide-language')
  if (Object.hasOwn(copy,saved)) lang = saved
  $('hints').checked = localStorage.getItem(hintsKey) !== 'off'
} catch { /* Local files and private browsing may restrict storage. */ }
const language = () => lang
const format = value => formatChips(value, lang)
const text = () => copy[lang].play
const tableText = () => copy[lang].table
const ranking = hand => copy[lang].guide.ranks[9 - hand.category]
let pausedAt = null, pausedTime = 0
const now = () => (pausedAt ?? performance.now()) - pausedTime

function screen(name) {
  headerLanguage.close()
  root.dataset.screen = name
  for (const id of ['lobby','preview','game','credits']) $(id).hidden = id !== name
  $('clock').hidden = $('pause').hidden = name !== 'game'
}

function setRoom(room) {
  root.dataset.room = room
  $('location-name').textContent = room === 'como' ? 'Lake Como' : 'Las Vegas'
  for (const btn of document.querySelectorAll('[data-view]'))
    btn.setAttribute('aria-pressed', btn.dataset.view === room)
}

function closePreview() {
  screen('lobby')
  $('location').focus({ preventScroll:true })
}

function choose(id) {
  selected = id
  Array.from($('choices').children).forEach((el, i) => el.setAttribute('aria-pressed', i === id))
}

function soundLabel() {
  const { mute, unmute } = copy[lang].menu
  $('sound').title = sound.enabled ? mute : unmute
  $('sound').setAttribute('aria-label', $('sound').title)
}

function localize() {
  const { menu, guide } = copy[lang]
  root.lang = lang
  headerLanguage.update(menu,lang)
  peekLanguage.update(menu,lang)
  duration.update(menu)
  for (const key of ['players','chips','pick']) $(key+'-label').textContent = menu[key]
  $('chips-count').textContent = format(STACK)
  $('play').querySelector('span').textContent = menu.play
  $('location').querySelector('small').textContent = menu.view
  $('rules').querySelector('span').textContent = guide.title
  $('rules').setAttribute('aria-label',guide.title)
  $('rules').title = guide.title
  $('pause').title = menu.pause
  $('pause').setAttribute('aria-label',menu.pause)
  $('preview').setAttribute('aria-label',menu.view)
  document.querySelector('.views').setAttribute('aria-label',menu.view)
  $('back').setAttribute('aria-label',guide.close)
  $('game').setAttribute('aria-label',menu.table)
  soundLabel()
}

function setLanguage(next) {
  if (!Object.hasOwn(copy,next)) return
  lang = next
  try { localStorage.setItem(languageKey,lang) } catch { /* Keep it for this session. */ }
  localize()
  if (!match) return
  actions.refresh()
  placeChips()
  showSeats()
  status(match.table,match.phase,true)
  if (!$('hand-hint').hidden) describeCards(match.table)
  if ($('peek').open) showHand($('peek').dataset.kind === 'chips')
}

function setup() {
  try { renderEmblems(identities) } catch { /* Keep the original SVGs without WebGL. */ }
  for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon)
  localize()
  identities.forEach(({ name, logo }, i) => {
    const button = document.createElement('button')
    button.className = 'identity'
    button.style.setProperty('--shape', 'url("' + logo + '")')
    button.innerHTML = '<span class="emblem"><img alt="" src="' + logo + '"></span><span>' + name + '</span>'
    button.onclick = () => choose(i)
    $('choices').append(button)
  })
  choose(selected)
  // The lobby thumbnail loads Vegas. Warm Como too, including in the standalone file.
  root.style.setProperty('--como', 'url("' + $('como-photo').src + '")')
  for (const btn of document.querySelectorAll('[data-view]')) btn.onclick = () => setRoom(btn.dataset.view)
  $('location').onclick = () => {
    screen('preview')
    $('preview').querySelector('[aria-pressed=true]').focus({ preventScroll:true })
  }
  setRoom(defaultRoom)
  $('back').onclick = closePreview
  $('sound').onclick = () => {
    sound.enabled = !sound.enabled
    soundLabel()
    $('sound').firstElementChild.innerHTML = icon(sound.enabled ? 'volume' : 'muted')
    if (!sound.enabled) sound.stop()
    else {
      sound.unlock()
      if (match) credits.prepare(true)
      sound.play('check', 0, .45)
    }
  }
  actions = bettingControls($('play-actions'), {
    submit, language, onToggle:placeChips
  })
  $('chip-bet').onclick = () => {
    if (match.waiting && match.table.legal().canRaise) actions.open()
    else showHand(true)
  }
  $('hand-peek').onclick = () => showHand(false)
  $('peek-close').onclick = () => $('peek').close()
  $('peek').onclose = () => { peekLanguage.close(); syncPause() }
  $('stage').onclick = () => { if (actions.choosing) actions.close() }
  showGuide = guide(language,setLanguage)
  buttonMotion()
  $('play').onclick = () => practiced ? start() : modal('first')
  $('again').onclick = () => {
    lobby()
    choose(0)
    duration.reset()
    setRoom(defaultRoom)
  }
  $('rules').onclick = () => modal(match ? 'help' : 'lobby')
  $('pause').onclick = () => modal('pause')
  const hints = $('hints')
  const applyHints = () => $('game').classList.toggle('no-hints', !hints.checked)
  applyHints()
  hints.onchange = () => {
    applyHints()
    try { localStorage.setItem(hintsKey, hints.checked ? 'on' : 'off') } catch { /* Session only. */ }
  }
  $('resume').onclick = () => {
    $('modal').close()
    syncPause()
    if (modalMode === 'first') {
      practiced = true
      start()
    } else if (modalMode === 'lobby') practiced = true
  }
  $('close').onclick = () => $('modal').close()
  $('modal').onclose = syncPause
  $('start-over').onclick = () => {
    $('modal').close()
    syncPause()
    start()
  }
  $('leave').onclick = () => { $('modal').close(); lobby() }
  document.addEventListener('visibilitychange', syncPause)
  watchViewport()
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return
    if (e.repeat) return e.preventDefault()
    if ($('modal').open || $('peek').open) return
    if (root.dataset.screen === 'preview') closePreview()
    else if (root.dataset.screen === 'game') {
      // The default Escape action would also dismiss the dialog opened below.
      e.preventDefault()
      if (actions.choosing) actions.close()
      else modal('pause')
    }
  })
}

// Folding the display, rotating and resizing a split view only change the
// projection. The hand, active timers and any unconfirmed bet stay in place.
function watchViewport() {
  let resizeFrame
  const viewport = window.visualViewport
  const pot = $('pot'), panel = $('raise-panel'), header = document.querySelector('header')
  const fitBet = () => {
    if (!panel.hidden && viewport && root.classList.contains('keyboard')) {
      // Keep the header unless the keyboard leaves room only for the bet.
      const top = Math.max(viewport.offsetTop, header.getBoundingClientRect().bottom) + 6
      const tight = top + panel.offsetHeight + 6 > viewport.offsetTop + viewport.height
      panel.classList.toggle('tight', tight)
      panel.style.setProperty('--bet-top', (tight ? viewport.offsetTop + 6 : top) + 'px')
    }
    pot.classList.toggle('covered', !panel.hidden && !pot.hidden &&
      !potFits(pot.getBoundingClientRect(), panel.getBoundingClientRect()))
  }
  const betObserver = new ResizeObserver(fitBet)
  betObserver.observe(panel)
  betObserver.observe(pot)
  const update = () => {
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(() => {
      if (viewport) {
        const input = document.activeElement?.type === 'number'
        // Keep the panel under the finger while the iOS keyboard retracts.
        const sizing = input || root.classList.contains('keyboard')
        root.classList.toggle('keyboard', sizing && viewport.height < innerHeight - 80 && viewport.scale === 1)
        root.style.setProperty('--visible-top', viewport.offsetTop + 'px')
        root.style.setProperty('--visible-area', viewport.height + 'px')
      }
      if (root.dataset.screen !== 'game' || !renderer) return
      if (actions.choosing) fitBet()
      const stage = $('stage')
      const { w,h } = renderer.geometry
      if (stage.clientWidth && stage.clientHeight && (w !== stage.clientWidth || h !== stage.clientHeight)) {
        renderer.resize()
        placeChips()
        // Resizing clears both canvases. Redraw before the browser paints.
        if (match && !document.hidden)
          renderer.draw(match,now(),root.dataset.room === 'vegas')
      }
    })
  }
  new ResizeObserver(update).observe($('stage'))
  window.addEventListener('resize', update)
  viewport?.addEventListener('resize', update)
  viewport?.addEventListener('scroll', update)
  document.addEventListener('focusin',update)
  document.addEventListener('focusout',update)
  update()
}

function modal(mode) {
  modalMode = mode
  showGuide(mode, duration.timing)
  syncPause()
}

function showHand(chips) {
  const t = match.table
  const hero = t.seats[0]
  const current = match.waiting ? t.legal() : null
  const words = text()
  const context = current ?
    (current.call ? words.match + (current.call === hero.stack ? allInLabel(current.call,lang) : 'Call ' + format(current.call)) + '.' :
      words.check) + (current.canRaise ? ' ' + words.size : '') :
    (hero.folded ? words.folded : words.wait)
  $('peek').lang = lang
  $('peek-title').textContent = chips ? words.chips + ' · ' + format(hero.stack) : words.cards
  $('peek-pair').innerHTML = chips ? '' : hero.hole.map(c =>
    '<img src="' + printCard(c).toDataURL() + '" alt="' + cardLabel(c) + '">').join('')
  $('peek-info').textContent = (chips ? '' : words.automatic + ' ') + context
  $('peek-close').textContent = words.resume
  $('peek').dataset.kind = chips ? 'chips' : 'cards'
  if (!$('peek').open) $('peek').showModal()
  syncPause()
}

function placeChips() {
  const chips = $('chip-bet'), cards = $('hand-peek')
  chips.hidden = cards.hidden = true
  if (!match || match.table.expired || match.table.result || match.table.openCards ||
      match.phase === 'deal' || actions.choosing) return
  const { unit, stacks, seats, w, h } = renderer.geometry
  const hero = match.table.seats[0]
  const canBet = match.waiting && match.table.legal().canRaise
  function spot(el,title,x,y,width,height) {
    el.hidden = false
    el.title = title
    el.setAttribute('aria-label', title)
    el.style.left = x + 'px'
    el.style.top = y + 'px'
    el.style.width = Math.max(44, width) + 'px'
    el.style.height = Math.max(44, height) + 'px'
  }
  if (!hero.folded) spot(cards, text().inspect,
    seats[0][0]*w, seats[0][1]*h,unit*1.94,unit*1.44)
  chips.classList.toggle('available',canBet)
  if (hero.stack > 0) spot(chips, canBet ? text().choose : text().chips, stacks[0][0], stacks[0][1]-.24*unit,unit*1.43,unit*1.28)
}

function syncPause() {
  const freeze = document.hidden || $('modal').open || $('peek').open
  if (freeze && pausedAt == null) {
    pausedAt = performance.now()
    if (match?.phase === 'credits') credits.pause()
    sound.ctx?.suspend().catch(() => {})
  } else if (!freeze && pausedAt !== null) {
    pausedTime += performance.now() - pausedAt
    pausedAt = null
    if (match?.phase === 'credits') credits.resume()
    if (sound.enabled) sound.ctx?.resume().catch(() => {})
  }
}

function lobby() {
  cancelAnimationFrame(frame)
  credits.reset()
  sound.stop()
  match = null
  screen('lobby')
}

async function start() {
  cancelAnimationFrame(frame)
  sound.stop()
  if (sound.enabled) sound.unlock()
  credits.prepare(sound.enabled)
  await ready
  players = [identities[selected], ...identities.filter((_, i) => i !== selected)]
  $('seats').innerHTML = players.map(({ logo, name }, i) =>
    '<div class="seat" id="seat-' + i + '"><img alt="" src="' + logo + '">' +
    '<div><strong>' + name + (i ? '' : ' <small></small>') +
    '</strong><span class="stack"></span></div><b class="move"></b></div>').join('')
  screen('game')
  renderer ??= new Renderer($('stage'))
  renderer.resize()
  match = new Match(players.map((p, i) => i ? new Observer(strategies[p.id]) : null))
  drawn = -1
  match.start(now(), duration.timing)
  loop()
}

function submit(action) {
  if (match?.waiting && pausedAt === null) {
    match.decide(action, now())
    refresh()
  }
}

function actionText(t, s, i) {
  const words = tableText()
  if (match.phase === 'forced-intro') return ''
  if (!s.hole.length) return !i ? text().watching : words.out
  if (s.folded) return 'Fold'
  if (t.result) {
    if (t.result.winnings[i]) return words.won + ' ' + format(t.result.winnings[i])
    return s.stack ? '' : words.out
  }
  if (t.actor === i && match.phase === 'think') return i ? words.thinking : text().turn
  if (match.pools.refunds[i]) return words.returned + ' ' + format(match.pools.refunds[i])
  if (s.action === 'Check') return 'Check'
  if (!s.stack) return allInLabel(s.allInAmount,lang)
  const label = { 'Small blind':'SB', 'Big blind':'BB' }[s.action] ?? s.action
  return s.round ? label + ' ' + format(s.round) : label
}

function showSeats() {
  const t = match.table
  t.seats.forEach((s, i) => {
    const node = $('seat-' + i)
    if (!i) node.querySelector('small').textContent = tableText().you
    const acting = t.actor === i && match.phase === 'think'
    node.classList.toggle('acting', acting)
    node.classList.toggle('out', !s.hole.length || s.folded)
    node.classList.toggle('winner', !!t.result?.winnings[i])
    const pending = t.result && match.phase === 'reveal'
      ? t.result.winnings[i] : 0
    node.querySelector('.stack').textContent = format(s.stack - pending + (t.result ? 0 : match.pools.refunds[i]))
    node.querySelector('.move').textContent = actionText(t, s, i)
  })
}

function potResult(result) {
  const words = tableText()
  return result.pots.map((pot,i) => {
    const names = pot.winners.map(n => players[n].name).join(' & ')
    const prefix = result.pots.length > 1 ? (i ? words.side : words.main) + ' · ' : ''
    return prefix + names + ' ' + (pot.winners.length > 1 ? words.split : words.wins) + ' ' + format(pot.amount)
  }).join('  /  ')
}

function showSummary(t) {
  headerLanguage.close()
  const r = t.result
  const winner = t.seats.findIndex(s => s.stack > 0)
  const best = r.hands[winner]
  const words = tableText()
  $('result').innerHTML = '<img alt="" src="' + players[winner].logo + '"><strong class="winner-label">' + words.winner +
    '</strong><h2>' + players[winner].name + '</h2><p>' + words.total(t.number) +
    '</p>' + (best ? '<strong>' + ranking(best) + '</strong><div class="mini-cards" role="img"></div>' :
      '<strong>' + words.noShow + '</strong>')
  if (best) {
    // Reuse the printed faces immediately instead of encoding five PNGs
    // during the winner's three seconds on screen.
    const cards = $('result').querySelector('.mini-cards')
    cards.setAttribute('aria-label',best.cards.map(cardLabel).join(' '))
    cards.append(...best.cards.map(printCard))
  }
}

function message(t, phase) {
  if (t.result) {
    if (phase === 'final') return ''
    if (phase === 'reveal' && t.result.showdown) {
      const winners = t.result.pots[0].winners
      return winners.map(i => players[i].name).join(' & ') + ' · ' + ranking(t.result.hands[winners[0]])
    }
    return potResult(t.result)
  }
  const words = text()
  if (phase === 'buzzer') return words.buzzer
  if (phase === 'street' && t.expired)
    return tableText().streets[t.street] + ' · ' + words.runout(t.board.length)
  // Use one caption through the deal and flip so it stays readable.
  if (t.forced) return !t.seats[0].hole.length ? words.watchAll : words.all
  if (!t.seats[0].hole.length) return words.out
  if (t.seats[0].folded) return words.fold
  if (t.openCards) return tableText().allIn
  if (phase === 'deal') return tableText().dealing
  if (phase === 'think' && t.actor !== 0) return words.opponent(players[t.actor].name)
  if (phase === 'action') {
    const i = match.lastAction.actor
    return players[i].name + ' · ' + actionText(t, t.seats[i], i)
  }
  return tableText().streets[t.street]
}

function status(t,phase,relabel = false) {
  const words = text()
  const table = tableText()
  const intro = phase === 'forced-intro'
  $('forced-intro').hidden = !intro
  $('info').hidden = intro
  if (intro) {
    $('forced-intro').querySelector('h2').innerHTML = words.forcedTitle
    $('forced-intro').querySelector('p').textContent = words.forcedCaption
  }
  $('hand-no').textContent = table.hand + ' ' + t.number
  const { pots } = match.pools
  $('pot-label').textContent = pots.length > 1 ? table.main : table.pot
  $('pot-amount').textContent = format(pots[0]?.amount ?? 0)
  $('side').textContent = pots.length > 1 ? table.side + ' ' + format(pots[1].amount) : ''
  $('level').textContent = intro ? words.timeUp : t.forced ? ('All-in ' + match.forcedHands) : t.expired ? words.reveal :
    t.result?.showdown ? words.reveal : table.streets[t.street]
  // Keep the action row in place while the player is still in the betting.
  // Inactive controls never queue decisions for a later turn.
  const hero = t.seats[0]
  const pending = !match.waiting && !hero.folded && hero.stack > 0 &&
    !t.result && !t.expired && !t.openCards && t.live.length > 1
  const info = match.waiting || intro ? '' : message(t,phase)
  if (!relabel || !match.waiting) actions.show(match.waiting ? wagerView(t) : null, pending ? info : '')
  $('message').lang = lang
  $('message').hidden = match.waiting || pending
  const caption = pending ? '' : info
  if ($('message').textContent !== caption) $('message').textContent = caption
  $('blinds').textContent = t.expired ?
    (t.result ? t.funded.length : t.live.length) + ' ' + words.active : table.blinds + ' 10 / 20'
}

function refresh() {
  if (match.revision === drawn) return
  drawn = match.revision
  sound.event(match)
  const { table:t, phase } = match
  if (phase === 'credits') {
    sound.stop()
    screen('credits')
    credits.start(sound.enabled)
    return
  }
  showSeats()
  $('clock').classList.toggle('automatic', t.expired)
  $('pot').hidden = ['award', 'forced-intro', 'final'].includes(phase)
  $('pot').classList.toggle('split', match.pools.pots.length > 1)
  $('result').hidden = phase !== 'final'
  if (phase === 'final') showSummary(t)
  status(t,phase)
  // Postpone the hint and screen reader announcement until the fronts are up.
  $('hand-hint').hidden = true
  if (phase === 'deal' || phase === 'forced-intro') $('visible-cards').textContent = ''
}

function describeCards(t) {
  const cards = t.seats.map((s, i) => (!s.folded && (i === 0 || match.cardsExposed))
    ? players[i].name + ' ' + s.hole.map(cardLabel).join(' ') : '').filter(Boolean)
  if (t.board.length) cards.push(tableText().board + ' ' + t.board.map(cardLabel).join(' '))
  const message = cards.join('. ')
  if ($('visible-cards').textContent !== message) $('visible-cards').textContent = message
  const hero = t.seats[0]
  let hint = ''
  if (hero.hole.length && !hero.folded) {
    hint = t.board.length ? ranking(evaluate(hero.hole.concat(t.board))) :
      hero.hole[0][0] === hero.hole[1][0] ? tableText().pair :
      hero.hole[0][1] === hero.hole[1][1] ? tableText().suited : ''
  }
  $('hand-hint').textContent = hint
  $('hand-hint').hidden = false
}

function loop() {
  if (!match) return
  frame = requestAnimationFrame(loop)
  if (pausedAt !== null) return
  const at = now()
  match.tick(at)
  refresh()
  if (match.phase === 'credits') {
    cancelAnimationFrame(frame)
    return
  }
  const seconds = Math.ceil(match.timeLeft(at) / 1000)
  const label = match.table.forced ? text().final : String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
  if ($('time').textContent !== label) $('time').textContent = label
  $('clock').classList.toggle('last-seconds', seconds <= 10 && seconds > 0)
  if (match.waiting) {
    const left = match.turnLeft(at)
    const remaining = Math.ceil(left / 1000)
    actions.countdown(remaining)
    $('turn-fill').style.transform = 'scaleX(' + left / match.turnTime + ')'
    const node = $('seat-0').querySelector('.move')
    const caption = text().turn + ' · ' + remaining + ' ' + text().unit
    if (node.textContent !== caption) node.textContent = caption
  }
  renderer.draw(match, at, root.dataset.room === 'vegas')
  if (match.phase === 'forced-intro') {
    // Use the match clock so opening the rules also pauses the fade.
    const p = renderer.motion.matches ? 1 : Math.min(1, (at - match.since) / 240, (match.until - at) / 280)
    $('forced-intro').style.setProperty('--intro-fade', p * p * (3 - 2 * p))
    return
  }
  if ($('hand-hint').hidden && (!renderer.animating ||
    (match.phase === 'action' && !match.table.openCards) || match.phase === 'award')) {
    describeCards(match.table)
  }
}

setup()
