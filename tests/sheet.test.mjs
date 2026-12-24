// Аркуш: форма → дії, зв'язки протягуванням, HTML без чужих тегів.
import test from 'node:test'
import assert from 'node:assert/strict'
import { formOps, formValues, squareRows, counterRows, cohortRows, listRows, infoRows, mapFoot, mapHead, planResend, targetOf, tabOf, FORM_SECS, TABS } from '../ext/lib/sheet.mjs'
import { advance, linkKey, way } from '../ext/lib/drag.mjs'
import { applyOps, readRoom, LISTS } from '../ext/lib/store.mjs'
import { TEXTS, textsOf } from '../ext/lib/texts.mjs'
import { READY } from '../ext/lib/templates.mjs'

const run = (room, ...ops) => ops.reduce((m, o) => ({ ...m, ...applyOps(m, [o], 'aaaa') }), room), T = textsOf('uk', 'classic'), T68 = textsOf('uk', 'funk')
const room = (...ops) => run({}, { type: 'cfg', t: 'classic' }, ...ops), open = (r, sec, id, t = T) => { const v0 = formValues(sec, id, readRoom(r), t); return { sec, id, v0, v: { ...v0 }, n: 1 } }
const ctx = (x = {}) => ({ T, edit: true, ask: null, form: null, cells: new Map(), look: 'uk', ...x })

test('форма несе лише змінене; без змін — жодної дії', () => {
  const r = room({ type: 'k+', u: 'kkkkkk', t: 1, set: { s: 'Щури', d: 'Рудий' } }), f = open(r, 'k', 'kkkkkk'); assert.deepEqual(formOps(f, T), [])
  f.v.d = 'Рудий спить '; assert.deepEqual(formOps(f, T), [{ type: 'k', u: 'kkkkkk', set: { d: 'Рудий спить ' } }]); f.v.d = ' Рудий '; assert.deepEqual(formOps(f, T), [])
})
test('назва з режиму не стає своєю: зміна режиму міняє її далі', () => {
  const f = open(room(), 'n', 'coin'); assert.equal(f.v.s, 'Золотий'); f.v.p = 0; assert.deepEqual(formOps(f, T), [{ type: 'edit', id: 'coin', set: { p: 0 } }])
  const g = open(room({ type: 'edit', id: 'coin', set: { s: 'Кеш' } }), 'n', 'coin'); g.v.s = 'Золотий'; assert.deepEqual(formOps(g, T), [{ type: 'edit', id: 'coin', set: { s: '' } }])
  const i = open(room(), 'i', 'base', T68); assert.equal(i.v.l, 'База'); i.v.s = 'Дах'; assert.deepEqual(formOps(i, T68), [{ type: 'info', k: 'base', s: 'Дах' }]); i.v.l = 'Штаб'; assert.equal(formOps(i, T68)[0].k, 's.base')
})
test('кількість поділок: порожнє чи літери — лишається стара', () => {
  const f = open(room(), 'n', 'heat'); f.v.n = ''; assert.deepEqual(formOps(f, T), []); f.v.n = 'абв'; assert.deepEqual(formOps(f, T), []); f.v.n = '6'; assert.deepEqual(formOps(f, T)[0].set, { n: 6 })
})
test('новий запис: кожен розділ створюється; повтор не подвоює', () => {
  let r = room()
  for (const sec of FORM_SECS.filter(s => s !== 'i')) { const f = open(r, sec, 'new'); f.v.s = 'Назва ' + sec; const a = formOps(f, T, 5), b = formOps(f, T, 6); r = run(r, ...a, ...b) }
  const d = readRoom(r); assert.deepEqual([d.counters.length, d.cohorts.length, ...LISTS.map(s => d.lists[s].length)], [1, 1, ...LISTS.map(() => 1)]); assert.equal(d.lists.up[0].s, 'Назва up')
})
test('зв’язки: сусіди, пряма через кілька, крок назад, не навскоси', () => {
  assert.deepEqual([linkKey(0, 1), linkKey(1, 0), linkKey(4, 5), linkKey(2, 7), linkKey(0, 6), linkKey(3, 3)], ['r0', 'r0', '', 'd2', '', ''])
  assert.deepEqual(way(0, 3), [1, 2, 3]); assert.deepEqual(way(20, 5), [15, 10, 5]); assert.deepEqual(way(0, 6), [])
  const g = { path: [0], add: [] }, has = k => k === 'r1'; advance(g, 2, has); assert.deepEqual([g.path, g.add], [[0, 1, 2], ['r0']]); advance(g, 1, has); assert.deepEqual([g.path, g.add], [[0, 1], ['r0']]); advance(g, 0, has); assert.deepEqual([g.path, g.add], [[0], []])
})
test('мапа: видно лише обране поле, зв’язки не ведуть у сховане, про сховане сказано', () => {
  const r = room({ type: 'size', cols: 3, rows: 3 }, { type: 'link', on: ['r2', 'd12', 'r0'] }), d = readRoom(r), rows = squareRows(d, ctx()); assert.deepEqual(rows.map(x => x.key), ['0', '1', '2', '5', '6', '7', '10', '11', '12'])
  assert.doesNotMatch(rows[2].html, /data-k="r2"/); assert.doesNotMatch(rows[8].html, /data-k="d12"/); assert.match(rows[0].html, /lk r on/); assert.equal(mapFoot(d, ctx()).length, 1, 'сховані самі зв’язки'); assert.equal(mapFoot(readRoom(run(r, { type: 'link', off: ['r2', 'd12'] })), ctx()).length, 0)
  assert.equal(mapFoot(readRoom(run(r, { type: 'sq', i: 24, set: { f: 1 } })), ctx()).length, 1); assert.equal(mapFoot(readRoom(run(r, { type: 'lair', i: 3 })), ctx()).length, 1)
})
test('без дозволу на аркуші немає жодної кнопки; чужий HTML екрановано', () => {
  const bad = '<img src=x onerror=1>', li = (sec, s) => ({ type: 'li+', sec, id: sec + 'aaaa', set: { s, d: s } })
  const r = room({ type: 'add', u: 'cccccc', t: 1, set: { s: bad, n: 4 } }, { type: 'k+', u: 'kkkkkk', t: 1, set: { s: bad, y: bad, d: bad } }, ...LISTS.map(s => li(s, bad)), { type: 'info', k: 'hunt', s: bad }, { type: 'info', k: 's.hunt', s: bad }, { type: 'sq', i: 0, set: { s: bad, d: bad } }), d = readRoom(r)
  const all = c => [...counterRows(d, c), ...cohortRows(d, c).flat(), ...LISTS.flatMap(s => listRows(s, d, c)), ...infoRows(d, c), ...mapHead(d, c), ...squareRows(d, c)].map(x => x.html).join('')
  assert.doesNotMatch(all(ctx({ edit: false })), /<button|<input|<textarea/); assert.doesNotMatch(all(ctx({ edit: false })) + all(ctx()), /<img/)
  for (const [sec, id] of [['n', 'cccccc'], ['k', 'kkkkkk'], ['i', 'hunt'], ...LISTS.map(s => [s, s + 'aaaa'])]) assert.doesNotMatch(all(ctx({ form: open(r, sec, id) })), /<img/)
  assert.doesNotMatch(all(ctx({ cells: new Map([[0, { s: bad, d: bad, n: 1 }]]) })), /<img/)
})
test('форма стоїть замість рядка; якщо рядок видалили — у кінці, текст не губиться', () => {
  const r = room({ type: 'li+', sec: 'ab', id: 'aaaaaa', set: { s: 'А' } }, { type: 'li+', sec: 'ab', id: 'bbbbbb', set: { s: 'Б' } }), form = open(r, 'ab', 'aaaaaa'), keys = x => listRows('ab', readRoom(x), ctx({ form })).map(y => y.key)
  assert.deepEqual(keys(r), ['h', 'form', 'bbbbbb', 'new']); assert.deepEqual(keys(run(r, { type: 'li-', sec: 'ab', id: 'aaaaaa' })), ['h', 'bbbbbb', 'form'])
})
test('кожен розділ має вкладку', () => { for (const s of FORM_SECS) assert.ok(s === 'n' ? tabOf(s) === null : TABS.includes(tabOf(s)), s) })
test('нова форма, у яку нічого не вписали, запису не створює', () => { for (const sec of FORM_SECS.filter(s => s !== 'i')) assert.deepEqual(formOps(open(room(), sec, 'new'), T), [], sec) })
test('готові удосконалення: у «Класиці» всі, у ’68 і порожньому листі лише позначені, назви двома мовами', () => {
  const html = (r, x = {}) => listRows('up', readRoom(r), ctx(x)).map(y => y.html).join(''), n = s => (s.match(/data-key="up/g) || []).length
  const mark = { type: 'li', sec: 'up', id: 'upvault', set: { f: 2 } }, r = room({ type: 'cfg', t: 'classic', b: false }, mark)
  assert.equal(n(html(r)), 18); assert.match(html(r), /Возівня/); assert.match(html(r, { T: TEXTS.en }), /Carriage/); assert.doesNotMatch(html(r), /Поки порожньо/); assert.doesNotMatch(html(r, { edit: false }), /<button/)
  assert.equal(n(html(run(r, { type: 'cfg', t: 'funk' }))), 1); assert.equal(n(html(run(r, { type: 'cfg', b: true }))), 1); assert.match(html(room({ type: 'cfg', t: 'funk' })), /Поки порожньо/)
  for (const l of Object.values(TEXTS)) for (const id of Object.keys(READY)) assert.ok(l.upg[id], id)
})
test('годинник у формі: кнопки розмірів замість числа, лише у своїх лічильників; F5 після «16 → годинник» не сутичка', () => {
  const add = (n, c) => ({ type: 'add', u: 'cccccc', t: 1, set: { s: 'Варта', n, c } }), html = (r, id) => counterRows(readRoom(r), ctx({ form: open(r, 'n', id) })).find(x => x.key === 'form').html
  assert.match(html(room(add(8, 1)), 'cccccc'), /data-k="12" data-f="n"/); assert.doesNotMatch(html(room(add(8, 1)), 'cccccc'), /type="number"/); assert.match(html(room(add(8, 0)), 'cccccc'), /type="number"/); assert.doesNotMatch(html(room(), 'heat'), /data-f="c"/)
  const row = r => counterRows(readRoom(r), ctx()).find(x => x.key === 'cccccc').html; assert.match(row(room(add(8, 1))), /class="dial"/); assert.doesNotMatch(row(room(add(8, 0))), /class="dial"/)
  const r = room(add(16, 0)), f = open(r, 'n', 'cccccc'); f.v.c = 1; f.v.n = 12
  assert.deepEqual(formOps(f, T), [{ type: 'edit', id: 'cccccc', set: { c: 1 } }], 'округлить кімната'); f.v.n = 8; assert.deepEqual(formOps(f, T)[0].set, { n: 8, c: 1 }); f.v.n = 12
  const plan = r => planResend({ f, olds: [f.v0] }, readRoom(r), T); assert.deepEqual([plan(run(r, ...formOps(f, T))).ops, plan(run(r, ...formOps(f, T))).clash], [[], undefined]); assert.deepEqual(plan(r).ops, formOps(f, T))
})
test('збережене до F5 проти кімнати: дійшло, не дійшло, чужа новіша правка, запис видалено', () => {
  const li = (d, id = 'aaaaaa') => ({ type: 'li+', sec: 'nt', id, set: { s: 'Тригер', d } }), r0 = room(li('було')), f = open(r0, 'nt', 'aaaaaa'); f.v.d = 'моє'
  const plan = (r, x = { f, olds: [f.v0] }) => planResend(x, readRoom(r), T), put = (r, d) => run(r, { type: 'li', sec: 'nt', id: 'aaaaaa', set: { d } })
  assert.deepEqual(plan(r0).ops, [{ type: 'li', sec: 'nt', id: 'aaaaaa', set: { d: 'моє' } }]); assert.deepEqual(plan(put(r0, 'моє')), { f: plan(put(r0, 'моє')).f, ops: [] })
  const c = plan(put(r0, 'гість')); assert.deepEqual([c.clash, c.f.v.d, c.f.v0.d], [true, 'моє', 'гість']); assert.equal(plan(run(r0, { type: 'li', sec: 'nt', id: 'aaaaaa', set: { s: 'Інша назва' } })).clash, undefined, 'інше поле — не сутичка')
  const g = plan(room()); assert.deepEqual([g.clash, g.f.id, g.f.v.s, g.f.v.d], [true, 'new', 'Тригер', 'моє']); assert.equal(formOps(g.f, T)[0].type, 'li+')
  assert.equal(plan(put(r0, 'перша правка'), { f, olds: [f.v0, { s: 'Тригер', d: 'перша правка' }] }).ops.length, 1, 'дійшла лише перша з двох своїх правок')
  const n = open(r0, 'nt', 'new'); n.v.s = 'Нова'; n.u = 'bbbbbb'; assert.equal(plan(r0, { f: n, olds: [n.v0] }).ops.length, 1); assert.equal(plan(run(r0, li('', 'bbbbbb')), { f: n, olds: [n.v0] }).ops.length, 0); assert.equal(targetOf(n), 'nt:bbbbbb')
  const gone = { type: 'li-', sec: 'nt', id: 'bbbbbb' }, g2 = r => plan(r, { f: n, olds: [n.v0], gone }).ops
  assert.deepEqual([g2(run(r0, li('', 'bbbbbb'))).length, g2(r0).length], [0, 0], 'чужа правка й уже видалене — без дій'); assert.deepEqual(g2(run(r0, { type: 'li+', sec: 'nt', id: 'bbbbbb', set: { s: 'Нова', d: '' } })), [gone])
  const named = run(room(), { type: 'edit', id: 'heat', set: { s: 'Розшук' } }), h = open(named, 'n', 'heat'); h.v.s = ''
  assert.deepEqual([plan(room(), { f: h, olds: [h.v0] }).ops, plan(room(), { f: h, olds: [h.v0] }).clash], [[], undefined], 'назву очищено й дійшло'); assert.deepEqual(plan(named, { f: h, olds: [h.v0] }).ops, [{ type: 'edit', id: 'heat', set: { s: '' } }])
  const q = { sec: 'm', id: '7', v: { s: 'Маяк', d: '' }, v0: { s: '', d: '' } }; assert.deepEqual(plan(r0, { f: q, olds: [q.v0] }).ops, [{ type: 'sq', i: 7, set: { s: 'Маяк' } }]); assert.equal(plan(run(r0, { type: 'sq', i: 7, set: { s: 'Млин' } }), { f: q, olds: [q.v0] }).clash, true)
})
