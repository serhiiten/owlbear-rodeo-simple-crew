// Дані листа ватаги в metadata кімнати: чисті функції без OBR і DOM.
// Кімнату читає й пише кожен гість, замка на даних Owlbear не має. Тому все прочитане проходить чистку, а дозвіл ГМа —
// правило наших сторінок, а не захист.
//
// Кожен запис — {v, r, w, …}: v версія формату, r номер зміни (лише росте), w id вікна, що писало.
//   cfg            {a дозвіл, t режим (дизайн, поля й назви разом), b порожній: без полів режиму}
//   n/<поле>       лічильник основи: {f}, і лише коли відрізняється від основи — s назва, n розмір, p у компактному,
//                  h прибрано, t територія, g відкриті сховища
//   c0…c9          свій лічильник {u, t, s, n, f, p}, c:1 — намальовано годинником (лише розміри CLOCKS), інакше шкала
//   k0…k9          когорта {u, t, s, y тип, g банда, e елітність, h шкода 0–3, a броня, d нотатка}
//   i ab up ct fa nt m   стиснуті розділи {z}: записи {поле: текст, 's.поле': своя назва поля}; списки [id, назва, нотатка, n, f];
//                  мапа {cols, rows, lair, c: [[назва, нотатка, взято] або 0, …25], l: ['r<номер>', 'd<номер>']}; номер квадрата
//                  завжди ряд × 5 + стовпчик, тож сховані ряди й стовпчики нічого не гублять
// setMetadata зливає ключі, тож двоє, що правлять різні лічильники, не затирають одне одного. Видалене лишає позначку
// x:1: запізнілий «+» його не воскрешає, а комірка вільна для нового.
import { NS } from './config.mjs'
import { FIELDS, FIELD_IDS, BASES, BASE_IDS, INFO_IDS, READY, sizeOf } from './templates.mjs'
import { pack, unpack, UNPACK_MAX } from './pack.mjs'

/* ---------- ліміти (рішення автора 2026-12-24, обґрунтування — у плані) ---------- */
export const CELLS = 10            // своїх лічильників і когорт
export const SIZE_MAX = 16         // поділок у лічильнику: гроші зі сховищем 4 + 4 + 8
export const CLOCKS = [4, 6, 8, 10, 12]   // поділок у годиннику (рішення автора)
export const NAME_MAX = 100, NOTE_MAX = 500
export const SHEET_MAX = 9900      // бюджет листа: 15 900 − 5 931 (двадцять годинників Simple Clocks), округлено вниз
export const WARN_AT = .8
// ≈16 000 байтів — межа metadata кімнати НА ВСІ розширення разом (вимір 2026-11-26). Запис понад межу Owlbear іноді
// мовчки губить, тож перевіряємо самі. 100 байтів — запас.
export const ROOM_MAX = 15900

export const LISTS = ['ab', 'up', 'ct', 'fa', 'nt']
export const SECTIONS = ['i', ...LISTS, 'm']
export const COLS = 5, SQUARES = 25, SIDES = [3, 4, 5]   // найбільше поле 5 × 5; стовпчиків і рядів буває 3–5
const key = k => `${NS}/${k}`
export const CFG = key('cfg'), fieldKey = id => key('n/' + id), secKey = s => key(s)
const range = n => Array.from({ length: n }, (_, i) => i)
export const C_KEYS = range(CELLS).map(i => key('c' + i)), K_KEYS = range(CELLS).map(i => key('k' + i))
export const KEYS = [CFG, ...FIELD_IDS.map(fieldKey), ...C_KEYS, ...K_KEYS, ...SECTIONS.map(secKey)]

const enc = new TextEncoder()
export const bytes = x => enc.encode(JSON.stringify(x === undefined ? null : x)).length
/** Скільки байтів у кімнаті займає сам лист. */
export const sheetBytes = room => bytes(Object.fromEntries(KEYS.filter(k => (room || {})[k] !== undefined).map(k => [k, room[k]])))

/* ---------- чистка ---------- */
/** Один рядок без керівних символів і зайвих пробілів, до max знаків (емодзі не ріжеться навпіл). */
export function clean(s, max = NAME_MAX) {
  if (typeof s !== 'string') return ''
  const flat = s.replace(/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]+/gu, ' ').replace(/\s+/g, ' ').trim()
  return [...flat].slice(0, max).join('').trim()
}
const ID = /^[a-z0-9]{6,16}$/      // id полів основи коротші, тож не сплутаються
const isId = u => typeof u === 'string' && ID.test(u)
export function newId(rand = Math.random) {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789'
  return range(10).map(() => abc[Math.floor(rand() * abc.length)]).join('')
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const int = (v, a, b, d = a) => Number.isInteger(v) ? clamp(v, a, b) : d
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k)

const plain = m => !!m && typeof m === 'object' && !Array.isArray(m)
/** Запис новішої версії розширення: читати його не вміємо, писати поверх не можна. */
export const isNewer = m => plain(m) && Number.isInteger(m.v) && m.v > 1
/** Чи є в кімнаті хоч один такий запис: тоді ця сторінка застаріла й лише показує. */
export const isStale = room => KEYS.some(k => isNewer((room || {})[k]))
/** Номер зміни запису; 0 — запису немає або він зламаний; запис новішої версії свіжіший за будь-який наш. */
export const revOf = m => isNewer(m) ? Infinity : plain(m) && m.v === 1 && Number.isSafeInteger(m.r) && m.r > 0 && m.r < 2 ** 50 ? m.r : 0
const alive = m => !isNewer(m) && revOf(m) > 0 && !m.x

/* ---------- читання ---------- */
/** Налаштування столу. Дозвіл гравцям типово ввімкнено; base — режим, null — ще не обрано; blank — без полів режиму. */
export function readConfig(m) {
  const c = alive(m) ? m : {}
  return { allow: typeof c.a === 'boolean' ? c.a : true, base: BASE_IDS.includes(c.t) ? c.t : null, blank: c.b === 1 }
}
/** Лічильник основи. data — чи є в ньому щось своє; rec — його вже чіпали: таке поле видно й на нулі, і тоді, коли в обраному режимі його немає. */
export function readField(id, m, base) {
  const F = FIELDS[id], a = alive(m) ? m : {}, own = !F.fixed && Number.isInteger(a.n) && a.n >= 1 && a.n <= SIZE_MAX
  const n = own ? a.n : sizeOf(id, base), t = F.turf ? int(a.t, 0, Math.min(F.turf, n)) : 0, g = F.groups ? int(a.g, 0, F.groups.length - 1) : 0
  const cap = F.groups ? F.groups[g] : n - t, raw = int(a.f, 0, SIZE_MAX), s = clean(a.s), pin = a.p === 0 || a.p === 1
  return { id, s, n, cap, f: Math.min(raw, cap), p: pin ? a.p : F.p, t, g, h: a.h === 1 ? 1 : 0, own, rec: alive(m), data: !!(raw || t || g || s || own || pin) }
}
export function readCounter(m) {
  if (!alive(m) || !isId(m.u)) return null
  const n = m.n
  return Number.isInteger(n) && n >= 1 && n <= SIZE_MAX ? { id: m.u, at: Number.isFinite(m.t) ? m.t : 0, s: clean(m.s), n, cap: n, f: int(m.f, 0, n), p: m.p === 0 ? 0 : 1, c: m.c === 1 && CLOCKS.includes(n) ? 1 : 0 } : null
}
const flag = v => v ? 1 : 0
export function readCohort(m) {
  if (!alive(m) || !isId(m.u)) return null
  return { id: m.u, at: Number.isFinite(m.t) ? m.t : 0, s: clean(m.s), y: clean(m.y), g: flag(m.g), e: flag(m.e), h: int(m.h, 0, 3), a: flag(m.a), d: clean(m.d, NOTE_MAX) }
}
const MARKS = { ab: [1, 4], up: [1, 4], ct: [1, 1], fa: [0, 6], nt: [1, 1] }   // межі n: позначки 1–4, у фракцій — ранг
const markRange = (sec, n) => sec === 'fa' ? [-3, 3] : [0, n]
function cleanItem(sec, x) {
  if (!Array.isArray(x) || !isId(x[0])) return null
  const ready = sec === 'up' && has(READY, x[0])
  if (ready) { const n = READY[x[0]], f = int(x[4], 0, n); return f ? { id: x[0], s: '', d: '', n, f } : null }   // готове удосконалення: лише позначки
  const n = int(x[3], ...MARKS[sec])
  return { id: x[0], s: clean(x[1]), d: clean(x[2], NOTE_MAX), n, f: int(x[4], ...markRange(sec, n), 0) }
}
const infoKey = k => INFO_IDS.includes(k.replace(/^s\./, ''))
const goodLink = k => { const m = /^([rd])(\d{1,2})$/.exec(k), i = m && Number(m[2]); return !!m && String(i) === m[2] && (m[1] === 'r' ? i < SQUARES && i % COLS < COLS - 1 : i < SQUARES - COLS) }
// cols і rows null — розміру ще не обирали: він за режимом (mapSize)
const EMPTY_MAP = () => ({ cols: null, rows: null, lair: -1, c: range(SQUARES).map(() => ({ s: '', d: '', f: 0 })), l: [] })

const side = n => SIDES.includes(n) ? n : null
/** Мапа з розміром: обраним столом або типовим для режиму. */
const mapSize = (m, base) => { const [cols, rows] = (BASES[base] || BASES.classic).map; return { ...m, cols: m.cols || cols, rows: m.rows || rows } }

/** Розпакований вміст розділу → почищений; undefined — не той вигляд. */
function shape(sec, x) {
  if (LISTS.includes(sec)) {
    if (!Array.isArray(x)) return undefined
    const seen = new Set()
    return x.map(i => cleanItem(sec, i)).filter(i => i && !seen.has(i.id) && seen.add(i.id))
  }
  if (!plain(x)) return undefined
  if (sec === 'i') return Object.fromEntries(Object.keys(x).filter(infoKey).map(k => [k, clean(x[k])]).filter(([, v]) => v))
  if (!Array.isArray(x.c) || !Array.isArray(x.l)) return undefined
  return {
    cols: side(x.cols), rows: side(x.rows), lair: int(x.lair, -1, SQUARES - 1),
    c: range(SQUARES).map(i => { const q = Array.isArray(x.c[i]) ? x.c[i] : []; return { s: clean(q[0]), d: clean(q[1], NOTE_MAX), f: flag(q[2]) } }),
    l: [...new Set(x.l.filter(k => typeof k === 'string' && goodLink(k)))],
  }
}
const blank = sec => sec === 'i' ? {} : sec === 'm' ? EMPTY_MAP() : []
/** Розділ → {val, broken}. Зламаний не чіпаємо, доки стіл сам не почне його наново. */
export function readSection(sec, m) {
  if (m === undefined || m === null || isNewer(m) || (revOf(m) && m.x)) return { val: blank(sec), broken: false }
  const x = revOf(m) ? unpack(m.z) : undefined, val = x === undefined ? undefined : shape(sec, x)
  return val === undefined ? { val: blank(sec), broken: true } : { val, broken: false }
}
/** Почищений розділ → те, що лежить під стисненням. */
const raw = (sec, v) => LISTS.includes(sec) ? v.map(x => [x.id, x.s, x.d, x.n, x.f])
  : sec === 'm' ? { ...(v.cols && { cols: v.cols }), ...(v.rows && { rows: v.rows }), lair: v.lair, c: v.c.map(q => q.s || q.d || q.f ? [q.s, q.d, q.f] : 0), l: v.l } : v
const isBlank = (sec, v) => JSON.stringify(raw(sec, v)) === JSON.stringify(raw(sec, blank(sec)))

function cells(room, keys, read) {
  const out = [], seen = new Set()
  keys.forEach((k, slot) => { const c = read(room[k]); if (c && !seen.has(c.id)) { seen.add(c.id); out.push({ ...c, slot }) } })
  return out.sort((a, b) => a.at - b.at || a.slot - b.slot)
}
export function readRoom(room) {
  const m = room || {}, cfg = readConfig(m[CFG]), inBase = id => !!cfg.base && !cfg.blank && BASES[cfg.base].fields.includes(id)
  const fields = FIELD_IDS.map(id => readField(id, m[fieldKey(id)], cfg.base)).filter(x => inBase(x.id) || x.data || x.rec)
  const sec = Object.fromEntries(SECTIONS.map(s => [s, readSection(s, m[secKey(s)])])), used = sheetBytes(m)
  return {
    ...cfg, stale: isStale(m),
    fields: fields.filter(x => !x.h), hidden: fields.filter(x => x.h).map(x => ({ id: x.id, s: x.s })),
    counters: cells(m, C_KEYS, readCounter), cohorts: cells(m, K_KEYS, readCohort),
    info: sec.i.val, lists: Object.fromEntries(LISTS.map(s => [s, sec[s].val])), map: mapSize(sec.m.val, cfg.base), mapRaw: sec.m.val,
    broken: SECTIONS.filter(s => sec[s].broken), used, share: used / SHEET_MAX,
  }
}
/** Чи є в листі щось, що шкода замінити. */
export const hasData = d => d.fields.some(x => x.data) || d.hidden.length > 0 || d.counters.length > 0 || d.cohorts.length > 0
  || d.broken.length > 0 || SECTIONS.some(s => !isBlank(s, s === 'i' ? d.info : s === 'm' ? d.mapRaw : d.lists[s]))

/* ---------- дії ---------- */
const fieldBody = (x, base) => ({
  f: x.f, ...(x.s && { s: x.s }), ...((x.own || x.n !== sizeOf(x.id, base)) && { n: x.n }), ...(x.p !== FIELDS[x.id].p && { p: x.p }),
  ...(x.h && { h: 1 }), ...(x.t && { t: x.t }), ...(x.g && { g: x.g }),
})
const counterBody = c => ({ u: c.id, t: c.at, s: c.s, n: c.n, f: c.f, p: c.p, ...(c.c && { c: 1 }) })
/** Найближчий розмір годинника, не менший за n: заповнене не губиться, доки влазить у 12. */
export const clockSize = n => CLOCKS.find(x => x >= n) || CLOCKS.at(-1)
const cohortBody = k => ({ u: k.id, t: k.at, s: k.s, y: k.y, g: k.g, e: k.e, h: k.h, a: k.a, d: k.d })
const cfgBody = c => ({ a: c.allow, ...(c.base && { t: c.base }), ...(c.blank && { b: 1 }) })
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Одна дія поверх кімнати → {ключ: тіло запису}. Дія, якій уже нема до чого, нічого не дає. Дія несе лише змінені поля:
 * fail(why) — дію неможливо виконати: 'NoRoom' комірки скінчилися, 'Broken' розділ зламаний, 'Gone' запис уже видалили.
 * довга правка нотатки не зітре шкоди, яку поставили тим часом. id — поле основи («heat») або id свого лічильника.
 *   cfg {a?, t?, b?}           inc {id, d, k?: 'f' | 't' територія | 'g' сховище}   set {id, f}
 *   roll {id} «Скинути» (розголос ще й +1 до розшуку) — лише коли лічильник у свіжій кімнаті ще повний
 *   edit {id, set: {s?, n?, p?, c?}} (порожня назва поля основи — назва з основи; c — годинник, лише у своїх)
 *   add {u, t, set: {s, n, p?, c?}}   del {id} (поле основи ховається зі значенням)   back {id}
 *   k+ {u, t, set}   k {u, set}   k- {u}             когорти
 *   li+ {sec, id, set}   li {sec, id, set}   li- {sec, id}   mark {sec, id, d}      списки
 *   info {k, s}
 *   sq {i, set: {s?, d?, f?}}   lair {i}   size {cols?, rows?}   link {on?, off?}   мапа
 *   fresh {sec} почати зламаний розділ наново
 *   sheet {data, only?} замінити весь лист даними з файлу (sheetData), разом із режимом; дозвіл лишається
 */
function step(room, o, fail) {
  const out = {}, cfg = readConfig(room[CFG]), set = o.set || {}
  const field = id => readField(id, room[fieldKey(id)], cfg.base), putField = x => { out[fieldKey(x.id)] = fieldBody(x, cfg.base) }
  const find = (keys, read, u) => keys.find(k => read(room[k])?.id === u)
  const free = (keys, read, u) => {   // комірка з id, а не перша вільна: двоє, що створюють водночас, майже напевно візьмуть різні
    const l = keys.filter(k => !read(room[k]))
    if (find(keys, read, u) || !isId(u)) return null
    if (!l.length) { fail('NoRoom'); return null }
    return l[parseInt(u.slice(0, 6), 36) % l.length]
  }
  const section = (sec, change) => {
    const { val, broken } = readSection(sec, room[secKey(sec)])
    if (broken) { fail('Broken'); return }
    let next = change(structuredClone(val))
    if (!next || same(next, val)) return
    if (sec === 'm') next = mapSize(next, cfg.base)   // мапу почато: зміна режиму вже не міняє їй розміру
    // однакові тексти стискаються в рази: у бюджет влізло б і таке, чого потім не дасть розпакувати UNPACK_MAX
    const x = raw(sec, next)
    if (bytes(x) > UNPACK_MAX && bytes(x) > bytes(raw(sec, val))) { fail('SheetFull'); return }
    out[secKey(sec)] = { z: pack(x) }
  }
  const isField = has(FIELDS, String(o.id))
  /** Змінити лічильник за id: своє поле чи поле основи. */
  const counter = change => {
    if (isField) { const x = field(o.id), y = change({ ...x }); if (!same(x, y)) putField(y); return }
    const k = find(C_KEYS, readCounter, o.id)
    if (!k) { fail('Gone'); return }
    const x = readCounter(room[k]), y = change({ ...x })
    if (!same(x, y)) out[k] = counterBody(y)
  }
  const recap = x => { x.cap = isField ? (FIELDS[o.id].groups ? FIELDS[o.id].groups[x.g] : x.n - x.t) : x.n; x.f = clamp(x.f, 0, x.cap); return x }

  switch (o.type) {
    case 'cfg': {
      const c = { allow: typeof o.a === 'boolean' ? o.a : cfg.allow, base: BASE_IDS.includes(o.t) ? o.t : cfg.base, blank: has(o, 'b') ? !!o.b : cfg.blank }
      if (!same(c, cfg)) out[CFG] = cfgBody(c)
      // заповнено більше, ніж поділок у новому режимі, — лишаємо полю його розмір, щоб нічого не зникло
      if (c.base !== cfg.base && cfg.base) for (const id of FIELD_IDS) {
        const x = field(id)
        if (x.f > readField(id, room[fieldKey(id)], c.base).f) out[fieldKey(id)] = fieldBody(x, c.base)
      }
      break
    }
    case 'inc': counter(x => {
      const F = isField ? FIELDS[o.id] : {}
      if (o.k === 't') { if (F.turf) x.t = clamp(x.t + o.d, 0, Math.min(F.turf, x.n)) }
      else if (o.k === 'g') { if (F.groups) x.g = clamp(x.g + o.d, 0, F.groups.length - 1) }
      else x.f += o.d
      return recap(x)
    }); break
    case 'set': counter(x => { x.f = int(o.f, 0, SIZE_MAX, x.f); return recap(x) }); break
    case 'roll': {
      if (!isField || !FIELDS[o.id].reset) break
      const x = field(o.id), to = FIELDS[o.id].to
      if (!x.cap || x.f < x.cap) break
      putField({ ...x, f: 0 })
      if (to) { const y = field(to); if (!y.h && y.f < y.cap) putField({ ...y, f: y.f + 1 }) }
      break
    }
    case 'edit': counter(x => {
      if (has(set, 's')) x.s = clean(set.s)
      if (has(set, 'n') && !(isField && FIELDS[o.id].fixed)) {
        x.n = int(set.n, 1, SIZE_MAX, x.n)
        if (isField) x.own = x.n !== sizeOf(o.id, cfg.base)   // свій розмір переживає зміну режиму, навіть якщо збігся з його типовим
        if (isField) x.f = int(room[fieldKey(o.id)]?.f, 0, SIZE_MAX, x.f)   // прочитане f уже обрізане старим розміром
      }
      if (has(set, 'p')) x.p = flag(set.p)
      if (!isField && has(set, 'c')) x.c = flag(set.c)
      if (x.c) x.n = clockSize(x.n)   // один змінив вид, другий водночас розмір — годинник однаково лишається з дозволеним
      if (isField) x.t = Math.min(x.t, x.n)
      return recap(x)
    }); break
    case 'add': {
      const k = free(C_KEYS, readCounter, o.u)
      const n = int(set.n, 1, SIZE_MAX), c = flag(set.c)
      if (k) out[k] = counterBody({ id: o.u, at: o.t, s: clean(set.s), n: c ? clockSize(n) : n, f: 0, p: set.p === undefined ? 1 : flag(set.p), c })
      break
    }
    case 'del': {
      if (isField) { counter(x => ({ ...x, h: 1 })); break }
      const k = find(C_KEYS, readCounter, o.id)
      if (k) out[k] = { x: 1 }
      break
    }
    case 'back': if (isField) counter(x => ({ ...x, h: 0 })); break

    case 'k+': {
      const k = free(K_KEYS, readCohort, o.u)
      if (k) out[k] = cohortBody(readCohort({ g: 1, ...set, v: 1, r: 1, u: o.u, t: o.t }))
      break
    }
    case 'k': case 'k-': {
      const k = find(K_KEYS, readCohort, o.u)
      if (!k) { fail('Gone'); break }
      const x = readCohort(room[k])
      if (o.type === 'k-') { out[k] = { x: 1 }; break }
      const pick = Object.fromEntries(['s', 'y', 'g', 'e', 'h', 'a', 'd'].filter(f => has(set, f)).map(f => [f, set[f]]))
      const y = readCohort({ ...cohortBody(x), ...pick, v: 1, r: 1 })
      if (!same(x, y)) out[k] = cohortBody(y)
      break
    }

    case 'li+': case 'li': case 'li-': case 'mark': if (LISTS.includes(o.sec)) section(o.sec, l => {
      const i = l.findIndex(x => x.id === o.id), x = l[i]
      if (o.type === 'li+') { const y = i < 0 && cleanItem(o.sec, [o.id, set.s, set.d, set.n, set.f]); return y ? [...l, y] : null }
      const ready = o.sec === 'up' && has(READY, String(o.id))
      if (ready && ['li', 'mark'].includes(o.type)) { const y = cleanItem('up', [o.id, '', '', 0, o.type === 'mark' ? (x?.f || 0) + o.d : set.f]); return [...l.filter(z => z !== x), ...(y ? [y] : [])] }
      if (!x) { fail('Gone'); return null }
      if (o.type === 'li-') return l.filter(y => y !== x)
      const y = o.type === 'mark' ? { ...x, f: x.f + o.d } : { ...x, ...Object.fromEntries(['s', 'd', 'n', 'f'].filter(f => has(set, f)).map(f => [f, set[f]])) }
      l[i] = cleanItem(o.sec, [x.id, y.s, y.d, y.n, y.f])
      return l
    }); break
    case 'info': if (infoKey(String(o.k))) section('i', v => { const s = clean(o.s); if (s) v[o.k] = s; else delete v[o.k]; return v }); break

    case 'sq': section('m', m => {
      const q = m.c[o.i]
      if (!q) return null
      if (has(set, 's')) q.s = clean(set.s)
      if (has(set, 'd')) q.d = clean(set.d, NOTE_MAX)
      if (has(set, 'f')) q.f = flag(set.f)
      return m
    }); break
    case 'lair': section('m', m => ({ ...m, lair: int(o.i, -1, SQUARES - 1) })); break
    case 'size': section('m', m => ({ ...m, cols: side(o.cols) || m.cols, rows: side(o.rows) || m.rows })); break
    case 'link': section('m', m => ({ ...m, l: [...new Set([...m.l.filter(k => !(o.off || []).includes(k)), ...(o.on || []).filter(goodLink)])] })); break

    case 'fresh': if (SECTIONS.includes(o.sec) && readSection(o.sec, room[secKey(o.sec)]).broken) out[secKey(o.sec)] = { x: 1 }; break
    case 'sheet': for (const k of KEYS) {
      if (o.only && !o.only.includes(k)) continue
      const short = k.slice(NS.length + 1)
      if (k === CFG) out[k] = cfgBody({ ...cfg, base: o.data.t, blank: !!o.data.b })
      else if (has(o.data.rec, short)) out[k] = o.data.rec[short]
      else if (room[k] !== undefined && !(revOf(room[k]) && room[k].x)) out[k] = { x: 1 }
    }
  }
  return out
}

/** Дія пише текст або новий запис: на неї діє бюджет листа. Клік зупиняє лише межа кімнати. */
const isText = o => /\+$/.test(o.type) || ['add', 'info', 'sheet'].includes(o.type) || !!o.set && ['s', 'd', 'y'].some(k => has(o.set, k))
const isDelete = o => ['del', 'k-', 'li-', 'fresh'].includes(o.type)
/**
 * Чому дія не влазить: 'TooBig' — кімната, 'SheetFull' — бюджет листа; null — влазить. Запис, що не збільшує, дозволено
 * завжди; зайва цифра в номері зміни (9 → 10) збільшенням не вважається.
 */
function refuse(room, patch, o) {
  if (isDelete(o)) return null
  const next = { ...room }
  for (const [k, x] of Object.entries(patch)) next[k] = { ...x, r: room[k]?.r ?? x.r }
  const n = bytes(next), s = sheetBytes(next)
  if (bytes({ ...room, ...patch }) > ROOM_MAX && n > bytes(room)) return 'TooBig'
  return isText(o) && s > SHEET_MAX && s > sheetBytes(room) ? 'SheetFull' : null
}
const nextRev = m => { const r = revOf(m) + 1; return revOf({ v: 1, r }) || 1 }   // номер на межі починаємо спочатку, а не губимо запис
/**
 * Дії поверх свіжої кімнати → {patch, done: [{op, keys}], skipped: [{op, why}]}. Не вийшла одна — пропускаємо її, решту пишемо.
 * why: 'TooBig', 'SheetFull', 'NoRoom', 'Broken', 'Gone', 'Stale' (у кімнаті новіша версія). Дія, що й так нічого не міняє, — не помилка.
 * Номер зміни росте на 1 за весь запис, а не за дію: так двоє, що прочитали те саме r, завжди запишуть однакове r+1,
 * і той, кого затерли, побачить свій r із чужим w (room.mjs).
 */
export function fitOps(room, ops, w = '') {
  const base = room || {}, patch = {}, done = [], skipped = []
  if (isStale(base)) return { patch, done, skipped: ops.map(op => ({ op, why: 'Stale' })) }
  for (const op of ops) {
    let failed = null
    const cur = { ...base, ...patch }, bodies = step(cur, op, x => { failed = x }), keys = Object.keys(bodies)
    const next = Object.fromEntries(keys.map(k => [k, { v: 1, r: nextRev(base[k]), w, ...bodies[k] }]))
    const why = keys.length ? refuse(cur, next, op) : failed
    if (why) { skipped.push({ op, why }); continue }
    Object.assign(patch, next)
    if (keys.length) done.push({ op, keys })
  }
  return { patch, done, skipped }
}
export const applyOps = (room, ops, w) => fitOps(room, ops, w).patch

/* ---------- повторне накладання загублених дій (room.mjs) ---------- */
/** Дія писала keys, з них загубилися lost: які дії накласти ще раз. patch — що було записано. */
export function replayOf(op, keys, lost, patch = {}) {
  const some = keys.length !== lost.length
  if (op.type === 'sheet') return [{ ...op, only: lost }]
  // основа на місці, а розмір, який вона лишила лічильнику, затерто: повертаємо лише розмір
  if (op.type === 'cfg' && !lost.includes(CFG)) return lost.filter(k => patch[k]?.n).map(k => ({ type: 'edit', id: k.slice(fieldKey('').length), set: { n: patch[k].n } }))
  if (op.type !== 'roll' || !some) return [op]
  const own = lost.includes(fieldKey(op.id))   // половина «Скинути, рівень розшуку +1» уже на місці: повторюємо лише другу
  return [own ? { type: 'set', id: op.id, f: 0 } : { type: 'inc', id: FIELDS[op.id].to, d: 1 }]
}
/** Дія → [що міняє, які поля]; '*' — усе разом, '+' — створення. */
function target(o) {
  const keys = Object.keys(o.set || {})
  switch (o.type) {
    case 'cfg': return ['cfg', ['a', 't', 'b'].filter(k => has(o, k))]
    case 'inc': return ['c:' + o.id, [o.k || 'f']]
    case 'set': case 'roll': return ['c:' + o.id, ['f']]
    case 'edit': return ['c:' + o.id, keys]
    case 'add': return ['c:' + o.u, ['+']]
    case 'del': return ['c:' + o.id, [has(FIELDS, String(o.id)) ? 'h' : '*']]
    case 'back': return ['c:' + o.id, ['h']]
    case 'k+': return ['k:' + o.u, ['+']]
    case 'k': return ['k:' + o.u, keys]
    case 'k-': return ['k:' + o.u, ['*']]
    case 'li+': return [o.sec + o.id, ['+']]
    case 'li': return [o.sec + o.id, keys]
    case 'mark': return [o.sec + o.id, ['f']]
    case 'li-': return [o.sec + o.id, ['*']]
    case 'info': return ['i', [o.k]]
    case 'size': return ['size', ['cols', 'rows'].filter(k => has(o, k))]
    case 'sq': return ['sq' + o.i, keys]
    case 'link': return ['link', [...(o.on || []), ...(o.off || [])]]
    default: return [o.type + (o.sec || ''), ['f']]
  }
}
/** Чи пізніша власна дія later вже перекрила earlier повністю: тоді повторювати earlier не можна, вона повернула б старе. */
export function supersedes(later, earlier) {
  if (later.type === 'sheet') return true
  if (later.type === 'inc' || later.type === 'mark') return false   // відносна: обидві мають додатися
  const [a, fa] = target(later), [b, fb] = target(earlier)
  return a === b && (fa.includes('*') || fb.every(k => fa.includes(k)))
}

/** Після повтору earlier пізнішу дію треба накласти знову: вона відносна або перекриває лише частину earlier. */
export function follows(later, earlier) {
  if (['inc', 'mark'].includes(earlier.type)) return false
  const [a, fa] = target(later), [b, fb] = target(earlier)
  if (a === b && later.type === 'edit' && fa.includes('n') && fb.includes('c')) return true   // від виду залежить, які розміри дозволено
  return a === b && fa.some(k => fb.includes(k))
}

/* ---------- лист ↔ дані для файлу (file.mjs) ---------- */
/** Кімната → {t, b?, rec: {короткий ключ: тіло}} без службових полів. */
export function sheetOf(room) {
  const m = room || {}, d = readRoom(m), rec = {}
  for (const id of FIELD_IDS) { const x = readField(id, m[fieldKey(id)], d.base); if (x.data || x.h || x.rec) rec['n/' + id] = fieldBody(x, d.base) }
  d.counters.forEach((c, i) => { rec['c' + i] = counterBody(c) })
  d.cohorts.forEach((k, i) => { rec['k' + i] = cohortBody(k) })
  for (const s of SECTIONS) { const v = readSection(s, m[secKey(s)]).val; if (!isBlank(s, v)) rec[s] = raw(s, v) }
  return { t: d.base || 'classic', ...((d.blank || !d.base) && { b: 1 }), rec }
}
/** Те, що прочитали з файлу → дані дії sheet: та сама чистка, що й для кімнати. */
export function sheetData({ t, b, rec }) {
  const room = { [CFG]: { v: 1, r: 1, t, ...(b && { b: 1 }) } }
  for (const [k, body] of Object.entries(plain(rec) ? rec : {})) {
    if (!KEYS.includes(key(k)) || k === 'cfg') continue
    room[key(k)] = SECTIONS.includes(k) ? { v: 1, r: 1, z: pack(body) } : { ...(plain(body) ? body : {}), v: 1, r: 1 }
  }
  const out = sheetOf(room), broken = readRoom(room).broken
  for (const s of SECTIONS) if (out.rec[s]) out.rec[s] = { z: pack(out.rec[s]) }
  return { ...out, broken }
}
