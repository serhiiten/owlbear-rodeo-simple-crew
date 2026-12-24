// HTML аркуша 840 px: рядки {key, cls, html, sig?} для кожного списку. Аркуш малює й слухає page.mjs.
// data-list — чий це рядок: n лічильники, k когорти, ab up ct fa nt списки, i записи, m квадрати мапи; data-key — id запису.
import { FIELDS, BASES, INFO_IDS, UPGRADES, READY, CHAIN } from './templates.mjs'
import { CELLS, CLOCKS, clockSize, COLS, LISTS, NAME_MAX, NOTE_MAX, SIDES, SIZE_MAX, SQUARES, newId, clean } from './store.mjs'
import { esc, btn, icon, label, range, roman, nameOf, track, pm, pick, isFull } from './view.mjs'

export const TABS = ['m', 'k', 'lists', 'i']
/** Вкладка, на якій живе розділ; лічильники — завжди ліворуч. */
export const tabOf = sec => ['m', 'k'].includes(sec) ? sec : ['i', 'nt'].includes(sec) ? 'i' : sec === 'n' ? null : 'lists'
/** Кістяк вкладки: порожні списки, які наповнюють рядки. */
export const PANELS = {
  m: '<div data-list="mh"></div><div class="mapw"><div class="mapg" data-list="m"></div></div><div data-list="mf"></div>',
  k: '<div class="two" data-list="k"></div><div data-list="k" data-end="1"></div>',
  lists: '<div class="two"><div><div data-list="ab"></div><div data-list="ct"></div></div><div><div data-list="up"></div><div data-list="fa"></div></div></div>',
  i: '<div data-list="i"></div><div data-list="nt"></div>',
}
export const tabs = (cur, T) => TABS.map(k => btn('', 'tab', esc(T.tabs[k]), `role="tab" data-k="${k}" aria-selected="${k === cur}"`)).join('')

const none = T => ({ key: 'none', cls: 'none', html: esc(T.none) })
const del = (id, ask, T) => { const s = ask && ask.key === id; return btn(`ib s${s ? ' sure' : ''}`, 'del', s ? '?' : icon('x'), label(s ? T.sureDel : T.del)) }
const pen = T => btn('ib s', 'edit', icon('pen'), label(T.edit))
const addBtn = (text, off) => ({ key: 'new', cls: 'add', html: btn('b w', 'new', esc(text), off ? 'disabled' : '') })

/* ---------- лічильники ---------- */
function counter(x, { T, edit, ask, design }) {
  const name = nameOf(x, T), own = !FIELDS[x.id]
  const nm = edit ? btn('lb', 'edit', esc(name), `title="${esc(T.edit)}"`) : `<span class="lb">${esc(name)}</span>`
  if (x.id === 'hold') return `<div class="ch">${nm}<span class="v"></span>${edit ? pick('holdset', name, [[0, T.weak], [1, T.strong]], x.f) : `<b>${esc(x.f ? T.strong : T.weak)}</b>`}</div>`
  const v = x.id === 'tier' ? roman(x.f) : `${x.f}<small> / ${x.cap}</small>`
  const sub = (title, act, n, max) => `<div class="sub"><span>${esc(title)}</span>${edit ? btn('pm', act, icon('minus'), `data-k="-1" ${label(`${T.minus}: ${title}`)} ${n > 0 ? '' : 'disabled'}`) + btn('pm', act, icon('plus'), `data-k="1" ${label(`${T.plus}: ${title}`)} ${n < max ? '' : 'disabled'}`) : ''}</div>`
  const F = FIELDS[x.id] || {}
  return `<div class="ch">${nm}<span class="v">${v}</span>${edit ? pm(x, T) + (own ? del('n:' + x.id, ask, T) : '') : ''}</div>${track(x, name, design, T, edit)}`
    + (F.turf ? sub(`${T.turf}: ${x.t}`, 'turf', x.t, Math.min(F.turf, x.n)) : '') + (F.groups ? sub(`${T.vault}: ${x.g} / ${F.groups.length - 1}`, 'vault', x.g, F.groups.length - 1) : '')
    + (edit && isFull(x) ? `<div class="hint">${btn('b w pri', 'roll', esc(F.to && !x.alone ? T.roll : T.reset))}</div>` : '')
}
export function counterRows(data, c) {
  const alone = data.hidden.some(x => x.id === 'want')
  const rows = [...data.fields, ...data.counters].map(x => ({ key: x.id, cls: 'ct', html: counter({ ...x, alone }, c) }))
  return withForm('n', rows.length ? rows : [none(c.T)], c, addBtn(c.T.addCounter, data.counters.length >= CELLS))
}

/* ---------- когорти ---------- */
function cohort(k, { T, edit, ask }) {
  const harm = [1, 2, 3].map(i => edit ? btn(k.h >= i ? 'on' : '', 'harm', esc(T.harm[i]), `data-k="${i}" aria-pressed="${k.h >= i}"`) : `<span class="${k.h >= i ? 'on' : ''}">${esc(T.harm[i])}</span>`).join('')
  const armor = edit ? btn(`hold${k.a ? ' on' : ''}`, 'armor', esc(T.armor), `aria-pressed="${!!k.a}"`) : k.a ? `<b>${esc(T.armor)}</b>` : ''
  return `<div class="ch"><h4>${esc(k.s || T.untitled)}</h4><span class="tl">${armor}${edit ? pen(T) + del('k:' + k.id, ask, T) : ''}</span></div>`
    + `<p>${[k.g ? T.gang : T.exp, k.y, k.e ? T.elite : ''].filter(Boolean).map(esc).join(' · ')}</p>${k.d ? `<p>${esc(k.d)}</p>` : ''}<div class="harm">${harm}</div>`
}
/** Картки у дві колонки; кнопка й форма нової когорти — під ними на всю ширину. */
export function cohortRows(data, c) {
  const all = withForm('k', data.cohorts.map(k => ({ key: k.id, cls: 'co', html: cohort(k, c) })), c, addBtn(c.T.newK, data.cohorts.length >= CELLS))
  const end = all.filter(r => r.key === 'new' || r.key === 'form' && r.last), cards = all.filter(r => !end.includes(r))
  return [cards, data.cohorts.length || end.some(r => r.key === 'form') ? end : [none(c.T), ...end]]
}

/* ---------- списки ---------- */
const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n)
const boxes = (x, name, T, edit) => `<div class="pips${x.id === CHAIN ? ' chain' : ''}">${range(x.n).map(i => { const cls = `p sq${i < x.f ? ' on' : ''}`; return edit ? btn(cls, 'box', '', `data-k="${i}" ${label(T.at(name, i + 1))} aria-pressed="${i < x.f}"`) : `<span class="${cls}"></span>` }).join('')}</div>`
function item(sec, x, { T, edit, ask }) {
  const name = x.s || T.untitled
  const mark = sec === 'ct' ? (edit ? btn(`star${x.f ? ' on' : ''}`, 'star', icon('star'), `${label(T.fav)} aria-pressed="${!!x.f}"`) : `<span class="star${x.f ? ' on' : ''}">${icon('star')}</span>`)
    : ['ab', 'up'].includes(sec) ? boxes(x, name, T, edit) : ''
  const status = sec !== 'fa' ? '' : `<div class="fs">${edit ? btn('pm', 'stat', icon('minus'), `data-k="-1" ${label(T.minus)} ${x.f > -3 ? '' : 'disabled'}`) : ''}<b>${signed(x.f)}</b>${edit ? btn('pm', 'stat', icon('plus'), `data-k="1" ${label(T.plus)} ${x.f < 3 ? '' : 'disabled'}`) : ''}</div>`
  const side = status || edit ? `<span class="sd">${status}${edit ? pen(T) + del(`${sec}:${x.id}`, ask, T) : ''}</span>` : ''
  return `${mark}<div class="tx">${side}<h4>${esc(name)}</h4>${sec === 'fa' ? `<p>${esc(T.tier)} ${roman(x.n)}</p>` : ''}${x.d ? `<p>${esc(x.d)}</p>` : ''}</div>`
}
/** Готові удосконалення групами, як у буклеті. В іншому режимі й у порожньому листі — лише вже позначені. */
function readyRows(data, { T, edit }) {
  const all = !!BASES[data.base]?.ready && !data.blank, U = T.upg
  const one = x => `<div class="u" data-key="${x.id}">${boxes(x, U[x.id], T, edit)}<span>${esc(U[x.id])}</span></div>`
  const pickUp = ids => ids.map(id => data.lists.up.find(x => x.id === id) || { id, n: READY[id], f: 0 }).filter(x => all || x.f)
  const rows = Object.entries(UPGRADES).map(([g, ids]) => {
    const l = pickUp(Object.keys(ids).filter(id => id !== CHAIN))
    return l.length && { key: 'g:' + g, cls: 'ug', html: `<h5>${esc(g === 'lair' ? T.base : U[g])}</h5>${l.map(one).join('')}` }
  }).filter(Boolean)
  const last = pickUp([CHAIN]).map(x => ({ key: 'g:chain', cls: 'ug wide', html: one(x) }))   // чотири позначки з назвою займають обидві колонки
  return !all ? [...rows, ...last] : [...rows, { key: 'g:cost', cls: 'ug', html: `<h5>${esc(T.tabs.k)}</h5><p>${esc(U.cost)}</p>${U.costs.map(s => `<div class="u">${esc(s)}</div>`).join('')}` }, ...last]
}
export function listRows(sec, data, c) {
  const ready = sec === 'up' ? readyRows(data, c) : []
  const rows = data.lists[sec].filter(x => sec !== 'up' || !Object.hasOwn(READY, x.id)).map(x => ({ key: x.id, cls: 'it', html: item(sec, x, c) }))
  return [{ key: 'h', cls: 'h', html: esc(c.T.sec[sec]) }, ...ready, ...withForm(sec, rows.length || ready.length ? rows : [none(c.T)], c, addBtn(c.T.add))]
}
/* ---------- записи ---------- */
const infoName = (k, info, T) => info['s.' + k] || T[k]
/** Поля режиму й ті, де вже щось вписано. */
const infoIds = data => INFO_IDS.filter(k => BASES[data.base || 'classic'].info.includes(k) || data.info[k] || data.info['s.' + k])
export const infoRows = (data, c) => withForm('i', infoIds(data).map(k => {
  const v = data.info[k] || ''
  return { key: k, cls: 'inf', html: `<small>${esc(infoName(k, data.info, c.T))}</small>${c.edit ? btn('', 'edit', esc(v) || '…', v ? `title="${esc(c.T.edit)}"` : label(`${c.T.edit}: ${infoName(k, data.info, c.T)}`)) : `<span>${esc(v) || '…'}</span>`}` }
}), c)

/* ---------- мапа ---------- */
export const shown = (i, map) => i % COLS < map.cols && i < map.rows * COLS
export const mapHead = (data, { T, edit }) => edit ? [{ key: 'size', cls: 'mh', html: ['cols', 'rows'].map(k => `<div class="sz"><span>${esc(T[k])}</span>${pick('size', T[k], SIDES.map(n => [n, String(n)]), data.map[k], `data-f="${k}"`)}</div>`).join('') + `<p>${esc(T.mhint)}</p>` }] : []
export const mapFoot = (data, { T }) => range(SQUARES).some(i => { const q = data.map.c[i]; return !shown(i, data.map) && (q.s || q.d || q.f || data.map.lair === i) }) || data.map.l.some(k => { const i = Number(k.slice(1)); return !shown(i, data.map) || !shown(k[0] === 'r' ? i + 1 : i + COLS, data.map) }) ? [{ key: 'hid', cls: 'none', html: esc(T.mhid) }] : []
export function squareRows(data, { T, edit, cells, look }) {
  const m = data.map
  const link = (d, i) => {
    if (!shown(d === 'r' ? i + 1 : i + COLS, m) || d === 'r' && i % COLS === COLS - 1) return ''
    const k = d + i, on = m.l.includes(k), cls = `lk ${d}${on ? ' on' : ''}`
    return edit ? btn(cls, 'link', '', `data-k="${k}" ${label(on ? T.link : T.nolink)} aria-pressed="${on}"`) : on ? `<span class="${cls}"></span>` : ''
  }
  return range(SQUARES).filter(i => shown(i, m)).map(i => {
    const q = m.c[i], lair = m.lair === i, cls = `cell${lair ? ' lair' : q.f ? ' on' : ''}`, links = link('r', i) + link('d', i), c = edit && cells.get(i)
    if (c) return {
      key: String(i), cls: cls + ' ed', sig: `ed:${c.n}:${look}:${links}`,
      html: [['s', T.name, NAME_MAX], ['d', T.note, NOTE_MAX]].map(([k, l, max]) => `<textarea data-c="${k}" rows="1" maxlength="${max}" placeholder="${esc(l)}" aria-label="${esc(l)}">${esc(c[k])}</textarea>`).join('') + links,
    }
    const name = esc(q.s || (lair ? T.base : '')), txt = `<span class="cn" data-ph="${esc(T.name)}">${name}</span>${q.d ? `<span class="cb">${esc(q.d)}</span>` : ''}`
    return {
      key: String(i), cls,
      html: (edit ? btn('c', 'cell', txt, name ? '' : `aria-label="${esc(T.square(i + 1))}"`) : `<div class="c">${txt}</div>`)
        + (lair ? '' : edit ? btn('own', 'own', '<i></i>', `${label(T.own)} aria-pressed="${!!q.f}"`) : '<span class="own"><i></i></span>')
        + (edit ? btn('ib', 'lair', icon('home'), `${label(lair ? T.unlair : T.lair)} aria-pressed="${lair}"`) : lair ? `<span class="ib">${icon('home')}</span>` : '') + links,
    }
  })
}

/* ---------- форма ---------- */
/** Форма стає на місце рядка, який править; нова, або якщо рядок уже видалили, — у кінець. */
function withForm(sec, rows, c, add) {
  if (!c.edit) return rows
  const f = c.form && c.form.sec === sec ? c.form : null, i = f ? rows.findIndex(r => r.key === f.id) : -1
  const row = f && { key: 'form', cls: 'fm', html: form(f, c.T), sig: `form:${f.n}:${f.id}:${c.look}`, last: i < 0 }
  if (i >= 0) return [...rows.slice(0, i), row, ...rows.slice(i + 1), ...(add ? [add] : [])]
  return [...(f ? rows.filter(r => r.key !== 'none') : rows), ...(f ? [row] : add ? [add] : [])]
}
export const isFixed = f => f.sec === 'n' && !!FIELDS[f.id]?.fixed
function form(f, T) {
  const v = f.v
  const text = (k, l) => `<input type="text" data-f="${k}" maxlength="${NAME_MAX}" autocomplete="off" value="${esc(v[k])}" placeholder="${esc(l)}" aria-label="${esc(l)}">`
  const area = l => `<textarea data-f="d" maxlength="${NOTE_MAX}" placeholder="${esc(l)}" aria-label="${esc(l)}">${esc(v.d)}</textarea>`
  const check = (k, l) => `<label class="ln"><input type="checkbox" data-f="${k}" ${v[k] ? 'checked' : ''}>${esc(l)}</label>`
  const some = (k, l, items) => pick('pk', l, items, v[k], `data-f="${k}"`), named = (l, body) => `<div class="lr"><span>${esc(l)}</span>${body}</div>`
  const body = {
    n: () => text('s', T.name) + ('c' in v ? some('c', T.look, [[0, T.bar], [1, T.clock]]) : '') + (isFixed(f) ? '' : v.c ? named(T.size, some('n', T.size, CLOCKS.map(n => [n, String(n)]))) : `<label class="ln"><input type="number" min="1" max="${SIZE_MAX}" data-f="n" value="${esc(v.n)}">${esc(T.size)}</label>`) + check('p', T.pin),
    k: () => text('s', T.name) + text('y', T.type) + some('g', T.kind, [[1, T.gang], [0, T.exp]]) + check('e', T.elite) + area(T.note),
    i: () => named(T.label, text('l', T.label)) + named(T.text, text('s', T.text)),
    ab: () => text('s', T.name) + named(T.boxes, some('n', T.boxes, [1, 2, 3, 4].map(n => [n, String(n)]))) + area(T.note),
    ct: () => text('s', T.name) + area(T.note),
    fa: () => text('s', T.name) + named(T.tier, some('n', T.tier, range(7).map(n => [n, String(roman(n))]))) + area(T.note),
    nt: () => text('s', T.name) + area(T.text),
  }
  body.up = body.ab
  return `<form>${body[f.sec]()}<div class="bt"><button class="b pri" type="submit">${esc(f.id === 'new' ? T.create : T.save)}</button>${f.sec === 'n' && FIELDS[f.id] ? btn('b', 'hide', esc(T.hide)) : ''}${btn('b', 'cancel', esc(T.cancel))}</div></form>`
}
/** Початкові значення форми або null, якщо запису вже немає. */
export function formValues(sec, id, data, T) {
  if (id === 'new') return { n: { s: '', n: 6, p: 1, c: 0 }, k: { s: '', y: '', g: 1, e: 0, d: '' }, ab: { s: '', n: 1, d: '' }, up: { s: '', n: 1, d: '' }, ct: { s: '', d: '' }, fa: { s: '', n: 0, d: '' }, nt: { s: '', d: '' } }[sec] || null
  if (sec === 'i') return INFO_IDS.includes(id) ? { l: infoName(id, data.info, T), s: data.info[id] || '' } : null
  const x = (sec === 'n' ? [...data.fields, ...data.counters] : sec === 'k' ? data.cohorts : data.lists[sec] || []).find(x => x.id === id)
  if (!x) return null
  if (sec === 'n') return { s: nameOf(x, { ...T, untitled: '' }), n: x.n, p: x.p, ...(!FIELDS[x.id] && { c: x.c }) }
  return sec === 'k' ? { s: x.s, y: x.y, g: x.g, e: x.e, d: x.d } : { s: x.s, d: x.d, ...(['ab', 'up', 'fa'].includes(sec) && { n: x.n }) }
}
/** Форма → дії: лише змінені поля. Назва, що збігається з назвою режиму, своєю не стає. */
export function formOps(f, T, now = Date.now()) {
  const isNew = f.id === 'new', v = { ...f.v }, set = {}
  if ('n' in v) { const n = Math.round(Number(v.n)); v.n = v.n !== '' && Number.isFinite(n) ? n : f.v0.n }
  for (const k of Object.keys(v)) if (typeof v[k] === 'string' ? clean(v[k], NOTE_MAX) !== f.v0[k] : v[k] !== f.v0[k]) set[k] = v[k]
  if (!isNew && set.c && set.n === clockSize(f.v0.n)) delete set.n   // округлить і кімната: чужу правку розміру не затираємо
  if (!Object.keys(set).length) return []   // і нова форма, у яку нічого не вписали
  if (isNew) Object.assign(set, v)
  const own = (k, s) => clean(s) === T[k] ? '' : s
  if (f.sec === 'i') return [...('l' in set ? [{ type: 'info', k: 's.' + f.id, s: own(f.id, set.l) }] : []), ...('s' in set ? [{ type: 'info', k: f.id, s: set.s }] : [])]
  if (isNew) {
    const id = f.u ||= newId()   // той самий id при повторі: запис, який усе ж дійшов, не подвоїться
    return [f.sec === 'n' ? { type: 'add', u: id, t: now, set } : f.sec === 'k' ? { type: 'k+', u: id, t: now, set } : { type: 'li+', sec: f.sec, id, set: { n: 1, f: 0, ...set } }]
  }
  if (f.sec === 'n') { if ('s' in set && FIELDS[f.id]) set.s = own(f.id, set.s); return [{ type: 'edit', id: f.id, set }] }
  return [f.sec === 'k' ? { type: 'k', u: f.id, set } : { type: 'li', sec: f.sec, id: f.id, set }]
}
/** Чий це текст: форма нового запису й подальша правка того самого запису — одне. */
export const targetOf = f => `${f.sec}:${f.id === 'new' ? f.u : f.id}`
/**
 * Збережене, але не підтверджене до F5, проти кімнати. x — {f, olds}. → {ops} дописати (порожньо — усе дійшло) або
 * {clash: true, f}: поле тим часом змінив хтось інший або запис видалили, тож вирішує людина у формі f.
 */
export function planResend({ f, olds, gone }, data, T) {
  const nm = f.id === 'new' ? null : f.sec === 'i' ? 'l' : f.sec === 'n' && FIELDS[f.id] ? 's' : null   // порожня назва поля = назва режиму
  if (nm) { const norm = o => nm in o ? { ...o, [nm]: clean(o[nm]) || T[f.id] || '' } : o; f = { ...f, v: norm(f.v) }; olds = olds.map(norm) }
  const at = id => f.sec === 'm' ? data.map.c[id] && { s: data.map.c[id].s, d: data.map.c[id].d } : formValues(f.sec, id, data, T)
  const eq = (a, b) => (typeof a === 'string' ? clean(a, NOTE_MAX) : String(a)) === (typeof b === 'string' ? clean(b, NOTE_MAX) : String(b))
  if (gone) { const x = at(f.id === 'new' ? f.u : f.id); return { f, ops: x && Object.keys(f.v).every(k => [f.v, ...olds].some(o => eq(o[k], x[k]))) ? [gone] : [] } }   // видалене; чужу новішу правку не чіпаємо
  if (f.id === 'new') return { f, ops: at(f.u) ? [] : formOps(f, T) }
  const cur = at(f.id)
  if (!cur) { const v0 = formValues(f.sec, 'new', data, T); return { clash: true, ops: [], f: { ...f, id: 'new', u: undefined, v0, v: { ...v0, ...f.v } } } }
  const mine = Object.keys(f.v).filter(k => !eq(cur[k], f.v[k]) && olds.some(o => !eq(o[k], f.v[k])))   // що змінила людина, а в кімнаті цього немає
  const next = { ...f, v0: cur, v: { ...cur, ...Object.fromEntries(mine.map(k => [k, f.v[k]])) } }
  if (next.v.c) next.v.n = clockSize(Number(next.v.n) || cur.n)
  if (mine.some(k => !olds.some(o => eq(o[k], cur[k])))) return { clash: true, ops: [], f: next }
  if (f.sec === 'm') return { f: next, ops: mine.length ? [{ type: 'sq', i: Number(f.id), set: Object.fromEntries(mine.map(k => [k, f.v[k]])) }] : [] }
  return { f: next, ops: formOps(next, T) }
}
export const FORM_SECS = ['n', 'k', 'i', ...LISTS]
