import { handNames } from '../poker/cards.js'

const handCount = new Intl.PluralRules('uk')
const handForms = { one:'роздача', few:'роздачі', many:'роздач' }
const chipFormats = Object.fromEntries(['en','uk','cs'].map(lang =>
  [lang, new Intl.NumberFormat(lang, { useGrouping:'always' })]))
export const formatChips = (amount, lang = 'en') => chipFormats[lang].format(amount)

// Keep the poker verbs on the buttons identical to the ones in the guide.
// Only static, local rules and instructions contain markup.
export const copy = {
  uk: {
    menu: {
      code:'UA', language:'Вибір мови', players:'3 гравці', chips:'1 000 фішок',
      duration:'Тривалість гри', minute:'хв', perTurn:n => `До ${n} с на хід`,
      play:'Почати гру', pick:'Грати за', view:'Вид із вікна', mute:'Вимкнути звук', unmute:'Увімкнути звук',
      pause:'Пауза', table:'Покерний стіл'
    },
    table: {
      you:'Ти', hand:'Роздача', blinds:'Блайнди', pot:'Банк', main:'Основний', side:'Побічний',
      thinking:'Думає…', won:'Виграш', returned:'Повернено', out:'Вибув', split:'ділять',
      wins:'виграє', winner:'Переможець', total:n => `3 000 фішок · ${n} ${handForms[handCount.select(n)]}`,
      noShow:'Без розкриття', dealing:'Роздаємо карти…', board:'Спільні карти',
      allIn:'Ва-банк · Відкриваємо карти', pair:'Кишенькова пара', suited:'Однієї масті',
      streets:['Префлоп','Флоп','Терн','Рівер']
    },
    guide: {
      title:'Як грати', language:'Вибір мови', pause:'Пауза', close:'Закрити',
      hints:'Підказки', hintsDetail:'Назва твоєї комбінації та пояснення дій',
      leave:'Вийти зі столу', startOver:'Почати заново', deal:'Роздати карти', ok:'Зрозуміло', resume:'Продовжити',
      start:n => `Таймер на ${n} хв стартує з першої роздачі`, frozen:'Обидва таймери на паузі',
      controls:'Обидві карти вже в грі. На своєму ході <b>натисни кнопку внизу</b> мишею, тачпадом або пальцем. Фішки перемістяться самі.',
      time:({ minutes, turnSeconds }) => `На хід разом із вибором ставки є до <b>${turnSeconds} с</b>. Цей час входить у <b>${minutes} хв</b> гри.`,
      controlsTitle:'Дії', practice:'Як працюють ставки',
      practiceNote:'Натискай кнопки, щоб побачити, як працює кожна дія.',
      facing:'Суперник ставить 20', noBet:'Ставок ще немає',
      try:'У банку вже є твої 10. Натисни Call 10, щоб зрівняти ставку суперника.',
      free:'Натисни Check, щоб грати далі без доплати, або Bet, щоб зробити ставку.',
      check:'Check залишає тебе в роздачі без доплати. Якщо суперник поставить, ти знову матимеш хід.',
      bet:(to,left) => `Твоя ставка ${to}. У стосі залишилося ${left}. Тепер хід суперника.`,
      choosing:'Зміни суму кнопками +10, +50 або повзунком. Натисни кнопку із сумою ставки.',
      fold:'Fold скидає карти. Ті 10 фішок, що вже в банку, залишаються там. Спробуй іншу дію.',
      call:'Call додає 10 фішок до твоїх 10. Разом 20, як у суперника. Тепер спробуй Raise.',
      raise:(to,paid,left) => `Твоя ставка ${formatChips(to,'uk')}. У банку вже було ${paid}, тому зі стосу додано ${to-paid}. Залишилося ${left}.`,
      rulesTitle:'Правила',
      rules:({ minutes, turnSeconds:turn }) => [
        'У кожного по 1 000 віртуальних фішок. Щоб перемогти, збери всі 3 000. За двох суперників грає комп’ютер.',
        'На початку двоє автоматично ставлять блайнди 10 і 20. У тебе дві власні карти. На стіл виходять три спільні карти, потім четверта і п’ята. Гра сама знайде найсильніші п’ять карт із семи. Якщо решта скине карти, ти забереш банк без розкриття.',
        '<b>Check</b> залишає тебе в грі без доплати. <b>Call</b> додає вказану кількість фішок, щоб зрівняти ставку. <b>Fold</b> скидає карти до наступної роздачі.',
        '<b>Bet</b> відкриває торги, <b>Raise</b> підвищує ставку. Натисни кнопку або свій стос фішок. Вкажи загальну ставку за цей раунд. Уже внесені фішки враховуються. Підтвердь ставку кнопкою із сумою. <b>All-in</b> показує, скільки фішок у тебе залишилося. Усі вони підуть у банк.',
        `На вибір і підтвердження дії є до ${turn} секунд. Якщо до кінця гри залишилося менше, хід буде коротшим. Коли спливає час на хід, гра робить <b>Check</b>, якщо це можливо, інакше <b>Fold</b>. Непідтверджене підвищення скасовується.`,
        '<b>Пауза Ⅱ</b>, правила й перегляд своїх карт зупиняють обидва таймери. Вибрана сума зберігається. Після повернення до гри відлік триває з того самого місця.',
        `Коли час гри (${minutes} хв) спливе, торги зупиняться. Гра автоматично зрівняє відкриті ставки в межах залишку й завершить роздачу. Скинуті карти не повертаються.`,
        '<b>Примусовий All-In.</b> У кожній наступній роздачі всі, хто залишився в грі, автоматично йдуть ва-банк, доки один гравець не збере всі фішки.',
        'За різних ставок кожен банк розігрують лише ті, хто до нього долучився й не скинув карти. Незрівняний надлишок повертається. За нічиєї виграш ділиться порівну. Якщо твої фішки закінчаться, можна спостерігати за грою до кінця.'
      ],
      rankingTitle:'Комбінації',
      suits:{s:'Піки', h:'Черви', d:'Бубни', c:'Трефи'},
      rankingIntro:'Від найсильнішої до найслабшої. Усі масті рівні.',
      patterns:[
        'Від десятки до туза однієї масті.',
        'П’ять карт поспіль однієї масті.',
        'Чотири карти одного рангу. Тут чотири королі.',
        'Трійка й пара. Тут три дами та дві дев’ятки.',
        'П’ять карт однієї масті, які не йдуть поспіль.',
        'П’ять карт поспіль. Туз може йти перед двійкою або після короля.',
        'Три карти одного рангу. Тут три валети.',
        'Дві різні пари. Тут валети й вісімки.',
        'Дві карти одного рангу. Тут дві п’ятірки.',
        'Без сильнішої комбінації порівнюють старші карти. Тут найвища карта — король.'
      ],
      tieBreak:'Приглушені карти теж важливі. Наприклад, якщо в обох однакова пара, порівнюють решту карт від старшої до молодшої. Якщо всі п’ять рівні за рангом, банк ділять.',
      ranks:['Роял-флеш','Стріт-флеш','Каре','Фул-хаус','Флеш','Стріт','Трійка','Дві пари','Пара','Старша карта']
    },
    bet: {
      fold:'Пас', all:'Зрівняти на всі', call:'Зрівняти ставку', check:'Без доплати',
      unavailable:'Недоступно', raise:'Підвищити', bet:'Зробити ставку', cancel:'Закрити', title:'Ставка · банк ',
      cost:(paid,add,total) => `Внесено ${paid}   +   додаси ${add}   =   ${total}`,
      range:(min,max) => `Введи ціле число від ${min} до ${max}`,
      slider:'Сума ставки', less:'Зменшити на 1', more:'Збільшити на 1', back:'Назад', timer:'Час до кінця ходу'
    },
    play: {
      turn:'Твій хід', unit:'с', match:'Твій хід. Щоб зрівняти ставку, натисни ',
      check:'Твій хід. Check залишить тебе в грі без доплати.',
      size:'Щоб вибрати суму, натисни свій стос фішок.', folded:'Пас. Можна буде грати з наступної роздачі.',
      wait:'Зачекай. Кнопки внизу стануть активними, коли буде твій хід.', chips:'Твої фішки', cards:'Твої карти',
      automatic:'Обидві карти вже в грі. Вибирати їх не потрібно. Гра сама знайде найкращі п’ять карт.',
      resume:'До гри', inspect:'Роздивитися карти', choose:'Вибрати суму ставки', watching:'Спостерігаєш',
      buzzer:'Час вийшов · Завершуємо роздачу', watchAll:'Ти спостерігаєш · Суперники йдуть ва-банк',
      timeUp:'Час вийшов', forcedTitle:'Усі <em>ва-банк</em>', forcedCaption:'Усе вирішують карти.',
      all:'Усі автоматично йдуть ва-банк',
      runout:n => `${n} з 5 карт`,
      out:'Фішки закінчилися · Ти спостерігаєш', fold:'Пас · Дочекайся наступної роздачі',
      opponent:name => `Хід ${name} · Зачекай`, reveal:'Розкриття', active:'у грі', final:'Фінал'
    }
  },
  cs: {
    menu: {
      code:'CZ', language:'Výběr jazyka', players:'3 hráči', chips:'1 000 žetonů',
      duration:'Délka hry', minute:'min', perTurn:n => `Až ${n} s na tah`,
      play:'Začít hrát', pick:'Hrát za', view:'Výhled', mute:'Vypnout zvuk', unmute:'Zapnout zvuk',
      pause:'Pauza', table:'Pokerový stůl'
    },
    table: {
      you:'Ty', hand:'Rozdání', blinds:'Blindy', pot:'Pot', main:'Hlavní', side:'Vedlejší',
      thinking:'Přemýšlí…', won:'Výhra', returned:'Vráceno', out:'Mimo hru', split:'si dělí',
      wins:'vyhrává', winner:'Vítěz', total:n => `3 000 žetonů · ${n} rozdání`,
      noShow:'Bez odkrytí karet', dealing:'Rozdávají se karty…', board:'Společné karty',
      allIn:'All-in · Odkrytí karet', pair:'Pár v ruce', suited:'Stejná barva',
      streets:['Preflop','Flop','Turn','River']
    },
    guide: {
      title:'Jak hrát', language:'Výběr jazyka', pause:'Pauza', close:'Zavřít',
      hints:'Nápověda', hintsDetail:'Název tvé kombinace a popisy akcí',
      leave:'Odejít od stolu', startOver:'Začít znovu', deal:'Rozdat karty', ok:'Rozumím', resume:'Pokračovat',
      start:n => `Odpočet ${n} min začne prvním rozdáním`, frozen:'Oba časovače jsou pozastavené',
      controls:'Obě karty už hrají. Na tahu <b>stiskni tlačítko dole</b> myší, touchpadem nebo prstem. Žetony se přesunou samy.',
      time:({ minutes, turnSeconds }) => `Na tah i sázku máš až <b>${turnSeconds} s</b>. Tento čas se počítá do <b>${minutes} min</b> hry.`,
      controlsTitle:'Ovládání', practice:'Jak funguje sázení',
      practiceNote:'Vyzkoušej tlačítka a zjisti, co každé z nich dělá.',
      facing:'Soupeř sází 20', noBet:'Nikdo nevsadil',
      try:'Už máš vsazeno 10. Stiskni Call 10 a dorovnej soupeřovu sázku.',
      free:'Stiskni Check a zůstaň ve hře bez doplatku, nebo vsaď tlačítkem Bet.',
      check:'Po volbě Check zůstáváš ve hře bez doplatku. Pokud soupeř vsadí, dostaneš se znovu na tah.',
      bet:(to,left) => `Sázka je ${to}. Zbývá ti ${left} žetonů. Teď je na tahu soupeř.`,
      choosing:'Změň částku tlačítky +10, +50 nebo posuvníkem. Sázku potvrď tlačítkem s částkou.',
      fold:'Tlačítkem Fold zahodíš karty. Vsazených 10 žetonů zůstane v potu. Zkus jinou možnost.',
      call:'Tlačítkem Call přidáš ke svým 10 žetonům dalších 10. Teď máš vsazeno 20 jako soupeř. Zkus Raise.',
      raise:(to,paid,left) => `Sázka je ${formatChips(to,'cs')}. V potu už bylo ${paid} tvých žetonů, takže doplácíš ${to-paid}. Zbývá ti ${left}.`,
      rulesTitle:'Pravidla',
      rules:({ minutes, turnSeconds:turn }) => [
        'Každý hráč začíná s 1 000 virtuálními žetony. Vyhraješ, když získáš všech 3 000. Oba soupeře ovládá počítač.',
        'Dva hráči automaticky vloží povinné sázky 10 a 20 žetonů. Dostaneš dvě vlastní karty. Na stůl přijdou tři společné karty, pak čtvrtá a pátá. Hra automaticky vybere nejlepších pět ze sedmi karet. Když oba soupeři zahodí karty, získáš pot bez ukázání karet.',
        '<b>Check</b> tě nechá ve hře bez další sázky. Tlačítkem <b>Call</b> dorovnáš sázku o zobrazenou částku. Tlačítkem <b>Fold</b> zahodíš karty a počkáš na další rozdání.',
        '<b>Bet</b> je první sázka v kole, <b>Raise</b> ji zvyšuje. Klepni na tlačítko nebo na své žetony. Zvol celkovou sázku pro toto kolo včetně žetonů, které už jsou v potu od tebe. Potvrď ji tlačítkem s částkou. <b>All-in</b> ukazuje, kolik žetonů ti zbývá. Vsadíš je všechny.',
        `Na výběr a potvrzení tahu máš až ${turn} sekund. Pokud do konce hry zbývá méně času, tah je kratší. Jakmile čas na tah vyprší, hra zvolí <b>Check</b>, pokud je to možné, jinak <b>Fold</b>. Nepotvrzené zvýšení sázky se neprovede.`,
        '<b>Pauza Ⅱ</b>, otevření pravidel i prohlížení vlastních karet zastaví oba časovače. Zvolená částka zůstane nastavená. Po návratu do hry odpočet pokračuje tam, kde se zastavil.',
        `Po ${minutes} minutách hry sázení končí. Hra automaticky dorovná sázky do výše zbývajících žetonů a dokončí rozdání. Zahozené karty zůstávají mimo hru.`,
        '<b>Povinný all-in.</b> Při každém dalším rozdání jdou všichni zbývající hráči automaticky all-in, dokud jeden z nich nezíská všechny žetony.',
        'O každý pot hrají jen ti, kdo do něj přispěli a nezahodili karty. Nedorovnaná část sázky se vrací. Při shodě si vítězové pot rozdělí. Pokud ti dojdou žetony, můžeš hru sledovat až do konce.'
      ],
      rankingTitle:'Kombinace',
      suits:{s:'Piky', h:'Srdce', d:'Káry', c:'Kříže'},
      rankingIntro:'Od nejsilnější po nejslabší. Všechny barvy jsou rovnocenné.',
      patterns:[
        'Desítka až eso v jedné barvě.',
        'Pět karet za sebou v jedné barvě.',
        'Čtyři karty stejné hodnoty. Tady čtyři králové.',
        'Trojice a pár. Tady tři dámy a dvě devítky.',
        'Pět karet jedné barvy, které nejdou po sobě.',
        'Pět karet za sebou. Eso může být před dvojkou nebo za králem.',
        'Tři karty stejné hodnoty. Tady tři kluci.',
        'Dva různé páry. Tady kluci a osmičky.',
        'Dvě karty stejné hodnoty. Tady dvě pětky.',
        'Bez vyšší kombinace rozhoduje nejvyšší karta. Tady je to král.'
      ],
      tieBreak:'I ztlumené karty se počítají. Máte-li stejný pár, porovnají se zbývající karty od nejvyšší po nejnižší. Při shodě všech pěti hodnot si pot rozdělíte.',
      ranks:['Královská postupka','Čistá postupka','Čtveřice','Full house','Barva','Postupka','Trojice','Dva páry','Pár','Nejvyšší karta']
    },
    bet: {
      fold:'Zahodit karty', all:'Dorovnat vše', call:'Dorovnat sázku', check:'Bez doplatku',
      unavailable:'Nedostupné', raise:'Zvýšit sázku', bet:'Vsadit', cancel:'Zavřít', title:'Sázka · pot ',
      cost:(paid,add,total) => `Vsazeno ${paid}   +   doplatíš ${add}   =   ${total}`,
      range:(min,max) => `Zadej celé číslo od ${min} do ${max}`,
      slider:'Výše sázky', less:'Ubrat jeden žeton', more:'Přidat jeden žeton', back:'Zpět', timer:'Zbývající čas na tah'
    },
    play: {
      turn:'Tvůj tah', unit:'s', match:'Jsi na tahu. Pro dorovnání stiskni ',
      check:'Jsi na tahu. S tlačítkem Check zůstaneš ve hře bez doplatku.',
      size:'Částku zvolíš klepnutím na své žetony.', folded:'Karty jsou zahozené. Počkej na další rozdání.',
      wait:'Počkej. Až budeš na tahu, tlačítka dole se aktivují.', chips:'Tvé žetony', cards:'Tvé karty',
      automatic:'Obě karty už jsou ve hře. Nemusíš žádnou vybírat. Hra sama najde nejlepších pět karet.',
      resume:'Zpět do hry', inspect:'Prohlédnout karty', choose:'Zvolit výši sázky', watching:'Sleduješ hru',
      buzzer:'Čas vypršel · Dokončujeme rozdání', watchAll:'Sleduješ hru · Soupeři jdou all-in',
      timeUp:'Čas vypršel', forcedTitle:'Povinný <em>all-in</em>', forcedCaption:'Rozhodnou karty.',
      all:'Všichni jdou automaticky all-in',
      runout:n => `${n} z 5 karet`,
      out:'Došly ti žetony · Sleduješ hru', fold:'Karty jsou zahozené · Počkej na další rozdání',
      opponent:name => `Na tahu je ${name} · Počkej`, reveal:'Odkrytí', active:'ve hře', final:'Finále'
    }
  },
  en: {
    menu: {
      code:'EN', language:'Language', players:'3 players', chips:'1,000 chips',
      duration:'Game length', minute:'min', perTurn:n => `Up to ${n} s per turn`,
      play:'Start game', pick:'Play as', view:'Table view', mute:'Mute sounds', unmute:'Enable sounds',
      pause:'Pause game', table:'Poker table'
    },
    table: {
      you:'You', hand:'Hand', blinds:'Blinds', pot:'Pot', main:'Main', side:'Side',
      thinking:'Thinking…', won:'Won', returned:'Returned', out:'Out', split:'split',
      wins:'wins', winner:'Winner', total:n => `3,000 chips · ${n} ${n === 1 ? 'hand' : 'hands'}`,
      noShow:'Won without showdown', dealing:'Dealing…', board:'Board',
      allIn:'All-in · Cards face up', pair:'Pocket pair', suited:'Suited',
      streets:['Pre-flop','Flop','Turn','River']
    },
    guide: {
      title:'How to play', language:'Language', pause:'Game paused', close:'Close',
      hints:'Hints', hintsDetail:'Your hand rank and action descriptions',
      leave:'Leave table', startOver:'Restart game', deal:'Deal cards', ok:'Got it', resume:'Resume',
      start:n => `The ${n}-minute clock starts with the first deal`, frozen:'Both clocks are paused',
      controls:'Both cards are in play. On your turn, <b>tap a button below</b> or click with a mouse or trackpad. Chips move automatically.',
      time:({ minutes, turnSeconds }) => `Each turn uses up to <b>${turnSeconds} s</b> of your <b>${minutes} min</b> game clock, including time spent choosing a bet.`,
      controlsTitle:'Controls', practice:'How betting works',
      practiceNote:'Try the buttons to see what each action does.',
      facing:'Opponent bets 20', noBet:'No one has bet',
      try:'You’ve put in 10. Try Call 10 to match your opponent’s 20.',
      free:'Try Check to stay in for free, or Bet to open the betting.',
      check:'Check keeps you in for free. If an opponent bets, you’ll get another turn.',
      bet:(to,left) => `You bet ${to}. You have ${left} left. Your opponent acts next.`,
      choosing:'Use +10, +50 or the slider. Confirm with the button below.',
      fold:'Fold gives up the hand. The 10 already in the pot stay there. Try another action.',
      call:'Call adds 10 to your 10, matching the bet of 20. Try Raise next.',
      raise:(to,paid,left) => `Your bet is ${formatChips(to,'en')}. You added ${to-paid}, since ${paid} was already in. You have ${left} left.`,
      rulesTitle:'Rules',
      rules:({ minutes, turnSeconds:turn }) => [
        'Each player starts with 1,000 virtual chips. Win all 3,000. Two computer opponents play on this device.',
        'The automatic blinds are 10 and 20. You get two private cards. Three shared cards appear, then a fourth and a fifth. The game selects your best five cards out of seven. If the others fold, you win without showing your cards.',
        '<b>Check</b> to stay for free. <b>Call</b> adds the amount shown to match the bet. <b>Fold</b> gives up this hand.',
        '<b>Bet</b> opens the betting. <b>Raise</b> increases the bet. Click the button or your chips. Choose the total for this round, including chips you have already put in this round. Confirm with the button below. <b>All-in</b> shows how many chips you have left and commits them all.',
        `You have up to ${turn} seconds to choose and confirm an action. If less time remains in the game, your turn is shorter. When the turn timer expires you <b>Check</b> if possible or <b>Fold</b>. Unconfirmed raises are discarded.`,
        '<b>Pause Ⅱ</b>, opening the rules or inspecting your cards stops both clocks. Your chosen amount stays in place. The countdown continues where you left off when you resume.',
        `After ${minutes} minutes of play, betting closes. The game matches outstanding bets up to each remaining stack and deals out the hand. Folds stand.`,
        '<b>Forced All-In.</b> On every subsequent deal, the remaining players automatically bet all their chips. Play continues until one player has all 3,000.',
        'Each pot goes to its eligible winners. Ties split the pot. Unmatched chips return to their owner. You can spectate if you run out of chips.'
      ],
      rankingTitle:'Hand rankings',
      suits:{s:'Spades', h:'Hearts', d:'Diamonds', c:'Clubs'},
      rankingIntro:'Strongest to weakest. All suits are equal.',
      patterns:[
        'Ten through ace, all in one suit.',
        'Five cards in a row, all in one suit.',
        'Four cards of the same rank. Here, four kings.',
        'Three of a kind plus a pair. Here, three queens and two nines.',
        'Five cards of one suit that aren’t all in sequence.',
        'Five cards in a row. An ace can go below a two or above a king.',
        'Three cards of the same rank. Here, three jacks.',
        'Two different pairs. Here, jacks and eights.',
        'Two cards of the same rank. Here, two fives.',
        'With no other combination, compare the highest cards. Here, the king.'
      ],
      tieBreak:'The dimmed cards can break a tie. For example, with the same pair, compare the other cards from highest to lowest. If all five ranks match, split the pot.',
      ranks:handNames.slice().reverse()
    },
    bet: {
      fold:'Give up hand', all:'Call with all chips', call:'Match bet', check:'Pass for free',
      unavailable:'Unavailable', raise:'Increase bet', bet:'Open betting', cancel:'Close amount', title:'Bet · Pot ',
      cost:(paid,add,total) => `Already in ${paid}   +   add ${add}   =   ${total}`,
      range:(min,max) => `Enter a whole number from ${min} to ${max}`,
      slider:'Bet slider', less:'Subtract one chip', more:'Add one chip', back:'Back', timer:'Time left on your turn'
    },
    play: {
      turn:'Your turn', unit:'s', match:'Your turn. Match the bet with ',
      check:'Your turn. Check to stay in for free.',
      size:'Click your stack to choose an amount.', folded:'Folded. Wait for the next hand.',
      wait:'The buttons at the bottom become active on your turn.', chips:'Your chips', cards:'Your cards',
      automatic:'Both cards are in play. The game selects your best five automatically.',
      resume:'Resume', inspect:'Inspect cards', choose:'Choose bet amount', watching:'Watching',
      buzzer:'Time’s up · Finishing the hand', watchAll:'Spectating · Opponents go all-in',
      timeUp:'Time’s up', forcedTitle:'Forced <em>All-In</em>', forcedCaption:'The cards decide.',
      all:'Everyone goes all-in automatically',
      runout:n => `${n} of 5 cards`,
      out:'You’re out · Spectating', fold:'Folded · Waiting for the next hand',
      opponent:name => `${name} to act`, reveal:'Runout', active:'in play', final:'Final'
    }
  }
}
