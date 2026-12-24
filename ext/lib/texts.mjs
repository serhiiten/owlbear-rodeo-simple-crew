// Усі тексти вікна двома мовами. У коді сторінок рядків для людей немає. Українські терміни — з офіційного буклета ватаги «Клинків у пітьмі» (автор, 2026-12-24; docs/decisions/main.md).
// by68 — назви, інші в режимі ’68: textsOf накладає їх поверх решти, тож назви міняються разом із режимом.
export const LANGS = { uk: 'Українська', en: 'English' }
const uk = {
  tier: 'Ранг', hold: 'Вплив', weak: 'Слабкий', strong: 'Сильний', rep: 'Реп', turf: 'Територія', heat: 'Шухер', want: 'Рівень розшуку',
  coin: 'Золотий', vault: 'Сховище', xp: 'ПД ватаги', anger: 'Гнів',
  harm: ['', 'Втомлена', 'Слабка', 'Розбита'], armor: 'Броня', untitled: 'Без назви',
  sec: { i: 'Основа', ab: 'Особливі здібності', up: 'Удосконалення ватаги', ct: 'Контакти', fa: 'Фракції', m: 'Володіння', nt: 'Нотатки' },
  at: (name, i) => `${name}: ${i}`, of: (name, f, n) => `${name}: ${f} з ${n}`,
  roll: 'Скинути, рівень розшуку +1', reset: 'Скинути', minus: 'Менше', plus: 'Більше',
  open: 'Відкрити аркуш', light: 'Світла тема', dark: 'Темна тема', settings: 'Налаштування', close: 'Закрити вікно',
  mode: 'Режим', fieldset: 'Поля листа', bymode: 'За режимом', classic: 'Класика', funk: '’68', blank: 'Порожній', lang: 'Мова', allow: 'Гравці можуть редагувати',
  tofile: 'Зберегти у файл', fromfile: 'Відкрити файл', space: 'Зайнято місця для листа', addCounter: '+ Лічильник',
  cancel: 'Скасувати', none: 'Поки порожньо.',
  start: 'Обери режим листа. Потім його можна змінити, вписане не зникне.', wait: 'ГМ ще обирає режим листа.',
  about: { classic: 'Поля буклета ватаги «Клинки в пітьмі»', funk: 'Поля листа Blades ’68: хазяїн району, гнів', blank: 'Лише те, що додасте самі' },
  low: p => `Місця лишилося мало: ${p}%. Скоротіть нотатки або приберіть зайве.`,
  broken: s => `Розділ «${s}» пошкоджено, прочитати його не вийшло.`, fresh: 'Почати наново', sureFresh: 'Точно? Натисни ще раз',
  replaceAsk: 'Файл замінить увесь лист. Спершу збережи поточний, якщо він ще потрібен.', replace: 'Замінити',
  badFile: 'Це не файл листа Simple Crew, або його пошкоджено.', newerFile: 'Цей файл зробила новіша версія Simple Crew. Онови сторінку й спробуй ще раз.',
  tooBig: 'У кімнаті скінчилося місце для даних розширень: зміну не збережено.',
  sheetFull: 'Лист заповнено: зміну не збережено. Скоротіть нотатки або приберіть зайве.',
  stale: 'За столом уже новіша версія Simple Crew. Онови сторінку, щоб бачити все й редагувати.',
  noRoom: 'Своїх лічильників і когорт може бути по десять, вільного місця немає.', brokenSkip: 'Цей розділ пошкоджено: зміну не збережено.',
  savedPart: s => `У файл не потрапило пошкоджене: ${s}.`,
  noSheet: 'Аркуш не відкрився. Спробуй ще раз.', failed: 'Owlbear не зберіг зміну. Спробуй ще раз.',
  // аркуш
  shrink: 'Згорнути', tabs: { m: 'Володіння', k: 'Когорти', lists: 'Списки', i: 'Основа' },
  gname: 'Назва ватаги', ctype: 'Тип ватаги', repw: 'Репутація', base: 'Лігво', hunt: 'Мисливські угіддя', ops: 'Улюблені справи', boss: 'Хазяїн району',
  gang: 'Банда', exp: 'Експерт', elite: 'Елітна', newK: '+ Когорта', add: '+ Додати', save: 'Зберегти', create: 'Створити', del: 'Видалити', sureDel: 'Точно видалити? Натисни ще раз', edit: 'Змінити', hide: 'Прибрати',
  name: 'Назва', label: 'Назва поля', note: 'Нотатка', text: 'Текст', type: 'Тип', kind: 'Банда чи експерт', size: 'Поділок', look: 'Вигляд лічильника', bar: 'Шкала', clock: 'Годинник', boxes: 'Позначок', pin: 'Показувати в компактному вікні', fav: 'Улюблений контакт',
  cols: 'Стовпчиків', rows: 'Рядів', square: i => `Квадрат ${i}`, own: 'Взято', lair: 'Позначити як лігво', unlair: 'Зняти позначку лігва', link: 'Зв’язок: клацни, щоб прибрати', nolink: 'З’єднати',
  mhint: 'Клацни квадрат, щоб писати. Потягни від квадрата до сусіднього, щоб з’єднати.', mhid: 'Частину поля сховано, записи в ній збережено.',
  hiddenNow: 'Лічильник прибрано. Повернути його можна в налаштуваннях.', unsaved: 'Спершу збережи або скасуй відкриту форму.', gone: 'Цей запис уже видалили. Збережи ще раз, щоб створити його наново.',
  parked: 'Збережене не встигло дійти, а запис тим часом змінився. Твій текст чекає у формі на аркуші.',
  // готові удосконалення: українською — з буклета ватаги, англійською — з оригінального
  upg: {
    quality: 'Якість', training: 'Тренування', cost: 'Вартість вдосконалення', costs: ['Нова когорта: 2', 'Додати тип: 2'],
    upcarriage: 'Возівня', upboathouse: 'Елінг', uphidden: 'Приховане', upquarters: 'Кімнати', upsecure: 'Захищене', upvault: 'Сховище', upworkshop: 'Майстерня',
    updocuments: 'Папери', upgear: 'Спорядження', upimplements: 'Знаряддя', upsupplies: 'Приладдя', uptools: 'Інструменти', upweapons: 'Зброя',
    upinsight: 'Проникливість', upprowess: 'Хист', upresolve: 'Рішучість', uppersonal: 'Особисте', upmastery: 'Майстерність',
  },
  by68: { coin: 'Пачки', base: 'База', lair: 'Позначити як базу', unlair: 'Зняти позначку бази' },
}
const en = {
  tier: 'Tier', hold: 'Hold', weak: 'Weak', strong: 'Strong', rep: 'Rep', turf: 'Turf', heat: 'Heat', want: 'Wanted',
  coin: 'Coin', vault: 'Vault', xp: 'Crew XP', anger: 'Anger',
  harm: ['', 'Weak', 'Impaired', 'Broken'], armor: 'Armor', untitled: 'Untitled',
  sec: { i: 'Basics', ab: 'Abilities', up: 'Upgrades', ct: 'Contacts', fa: 'Factions', m: 'Claims', nt: 'Notes' },
  at: (name, i) => `${name}: ${i}`, of: (name, f, n) => `${name}: ${f} of ${n}`,
  roll: 'Clear, wanted +1', reset: 'Clear', minus: 'Less', plus: 'More',
  open: 'Open the sheet', light: 'Light theme', dark: 'Dark theme', settings: 'Settings', close: 'Close window',
  mode: 'Mode', fieldset: 'Sheet fields', bymode: 'By mode', classic: 'Classic', funk: '’68', blank: 'Blank', lang: 'Language', allow: 'Players can edit',
  tofile: 'Save to file', fromfile: 'Open file', space: 'Sheet space used', addCounter: '+ Tracker',
  cancel: 'Cancel', none: 'Nothing here yet.',
  start: 'Choose a sheet mode. You can change it later and keep what you wrote.', wait: 'The GM is choosing a sheet mode.',
  about: { classic: 'Blades in the Dark crew fields', funk: 'Blades ’68 fields: ward boss, anger', blank: 'Only what you add' },
  low: p => `Little space left: ${p}%. Shorten notes or remove entries.`,
  broken: s => `The “${s}” section is damaged and could not be read.`, fresh: 'Start over', sureFresh: 'Sure? Click again',
  replaceAsk: 'The file will replace the whole sheet. Save the current one first if you still need it.', replace: 'Replace',
  badFile: 'This is not a Simple Crew sheet file, or it is damaged.', newerFile: 'This file was made by a newer version of Simple Crew. Reload the page and try again.',
  tooBig: 'This room is out of space for extension data. The change was not saved.',
  sheetFull: 'The sheet is full, the change was not saved. Shorten notes or remove entries.',
  stale: 'This table uses a newer version of Simple Crew. Reload the page to see everything and edit.',
  noRoom: 'There can be ten trackers and ten cohorts of your own, no space is left.', brokenSkip: 'This section is damaged. The change was not saved.',
  savedPart: s => `The damaged part is not in the file: ${s}.`,
  noSheet: 'The sheet did not open. Try again.', failed: 'Owlbear did not save the change. Try again.',
  shrink: 'Collapse', tabs: { m: 'Claims', k: 'Cohorts', lists: 'Lists', i: 'Basics' },
  gname: 'Crew name', ctype: 'Crew type', repw: 'Reputation', base: 'Lair', hunt: 'Hunting grounds', ops: 'Preferred operations', boss: 'Ward boss',
  gang: 'Gang', exp: 'Expert', elite: 'Elite', newK: '+ Cohort', add: '+ Add', save: 'Save', create: 'Create', del: 'Delete', sureDel: 'Really delete? Click again', edit: 'Edit', hide: 'Remove',
  name: 'Name', label: 'Field name', note: 'Note', text: 'Text', type: 'Type', kind: 'Gang or expert', size: 'Segments', look: 'Tracker look', bar: 'Track', clock: 'Clock', boxes: 'Boxes', pin: 'Show in the compact window', fav: 'Favourite contact',
  cols: 'Columns', rows: 'Rows', square: i => `Square ${i}`, own: 'Held', lair: 'Mark as lair', unlair: 'Unmark lair', link: 'Link: click to remove', nolink: 'Connect',
  mhint: 'Click a square to write. Drag from a square to its neighbour to connect them.', mhid: 'Part of the grid is hidden, its notes are kept.',
  hiddenNow: 'Tracker removed. You can bring it back in settings.', unsaved: 'Save or cancel the open form first.', gone: 'This entry was deleted. Save again to create it anew.',
  parked: 'Your saved text did not arrive in time and the entry has changed. The text is waiting in its form on the sheet.',
  upg: {
    quality: 'Quality', training: 'Training', cost: 'Upgrade costs', costs: ['New Cohort: 2', 'Add Type: 2'],
    upcarriage: 'Carriage', upboathouse: 'Boat', uphidden: 'Hidden', upquarters: 'Quarters', upsecure: 'Secure', upvault: 'Vault', upworkshop: 'Workshop',
    updocuments: 'Documents', upgear: 'Gear', upimplements: 'Implements', upsupplies: 'Supplies', uptools: 'Tools', upweapons: 'Weapons',
    upinsight: 'Insight', upprowess: 'Prowess', upresolve: 'Resolve', uppersonal: 'Personal', upmastery: 'Mastery',
  },
  by68: { coin: 'Stacks', base: 'Base', lair: 'Mark as base', unlair: 'Unmark base' },
}
export const TEXTS = { uk, en }
/** Тексти мовою lang із назвами режиму. */
export const textsOf = (lang, mode) => mode === 'funk' ? { ...TEXTS[lang], ...TEXTS[lang].by68 } : TEXTS[lang]
/** Обов'язковий рядок ліцензії SRD (CC BY 3.0), дослівно, тому лише англійською. */
export const SRD = 'This work is based on Blades in the Dark (found at http://www.bladesinthedark.com/), product of One Seven Design, developed and authored by John Harper, and licensed for our use under the Creative Commons Attribution 3.0 Unported license (http://creativecommons.org/licenses/by/3.0/).'
/** Мова за замовчуванням — за мовою браузера. */
export const guessLang = (langs = []) => /^uk\b/i.test(String(langs[0] || '')) ? 'uk' : 'en'
