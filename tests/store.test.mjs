import test from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from '../ext/lib/fflate.mjs'
import { applyOps, fitOps, readRoom, clean, hasData, bytes, sheetBytes, readSection, supersedes, follows, replayOf, CFG, KEYS, C_KEYS, K_KEYS, CELLS, LISTS, SECTIONS, fieldKey, secKey, NAME_MAX, NOTE_MAX, ROOM_MAX, SHEET_MAX, SIZE_MAX, CLOCKS, clockSize } from '../ext/lib/store.mjs'
import { pack, unpack, UNPACK_MAX } from '../ext/lib/pack.mjs'
import { BASES, BASE_IDS, FIELD_IDS, READY } from '../ext/lib/templates.mjs'

const run = (room, ...ops) => ops.reduce((m, o) => ({ ...m, ...applyOps(m, [o], 'aaaa') }), room)
const base = (t = 'classic', b = false) => run({}, { type: 'cfg', t, b })
const val = (room, id) => { const d = readRoom(room); return [...d.fields, ...d.counters].find(x => x.id === id) }
const inc = (id, d = 1, k) => ({ type: 'inc', id, d, ...(k && { k }) }), set = (id, f) => ({ type: 'set', id, f })
const add = (u, s = 'Борг', n = 6, t = 1) => ({ type: 'add', u, t, set: { s, n } })
const gang = (u, s = 'Щури', t = 1, x = {}) => ({ type: 'k+', u, t, set: { s, y: 'Проникнення', ...x } })
const item = (sec, id, s, x = {}) => ({ type: 'li+', sec, id, set: { s, d: '', n: 1, f: 0, ...x } })
const fill = (room, total) => ({ ...room, other: 'x'.repeat(total - bytes({ ...room, other: '' })) })

test('текст: межі, без керівних символів, емодзі ціле, не рядок — порожньо', () => {
  assert.equal([...clean('я'.repeat(150))].length, NAME_MAX); assert.equal([...clean('я'.repeat(900), NOTE_MAX)].length, NOTE_MAX)
  assert.equal(clean('  Док \n\t Ремезова '), 'Док Ремезова')
  assert.equal(clean('a'.repeat(99) + '🔥🔥'), 'a'.repeat(99) + '🔥')
  assert.equal(clean('a\u202eb'), 'a b'); assert.equal(clean(null), ''); assert.equal(clean({}), '')
})
test('режими: свої поля й розміри; без режиму чи з порожнім листом — порожньо', () => {
  assert.equal(readRoom({}).base, null); assert.deepEqual(readRoom({}).fields, [])
  assert.deepEqual(readRoom(base()).fields.map(x => [x.id, x.n]), [['tier', 4], ['hold', 1], ['rep', 12], ['heat', 9], ['want', 4], ['coin', 16], ['xp', 8]])
  assert.deepEqual(readRoom(base('funk')).fields.slice(-2).map(x => [x.id, x.n, x.p]), [['xp', 10, 1], ['anger', 4, 0]])
  assert.deepEqual(readRoom(base('classic', true)).fields, [])
})
test('лічильник: +, −, поставити, межі', () => {
  let r = run(base(), inc('heat', -1)); assert.equal(val(r, 'heat').f, 0); assert.equal(r[fieldKey('heat')], undefined, 'нічого не змінилося — не пишемо')
  r = run(r, set('heat', 8), inc('heat'), inc('heat')); assert.equal(val(r, 'heat').f, 9)
  assert.deepEqual(r[fieldKey('heat')], { v: 1, r: 2, w: 'aaaa', f: 9 }, 'у кімнаті лише значення')
})
test('територія вкорочує репутацію, сховище відкриває групи грошей', () => {
  let r = run(base(), set('rep', 12), inc('rep', 2, 't')); assert.deepEqual([val(r, 'rep').cap, val(r, 'rep').f, val(r, 'rep').t], [10, 10, 2])
  r = run(r, inc('rep', 9, 't')); assert.equal(val(r, 'rep').t, 6)
  r = run(r, set('coin', 9)); assert.deepEqual([val(r, 'coin').cap, val(r, 'coin').f], [4, 4])
  r = run(r, inc('coin', 1, 'g'), inc('coin', 1, 'g'), inc('coin', 1, 'g'), set('coin', 16)); assert.deepEqual([val(r, 'coin').cap, val(r, 'coin').f], [16, 16])
  r = run(r, inc('coin', -1, 'g')); assert.equal(val(r, 'coin').f, 8)
  assert.equal(val(run(base(), inc('heat', 1, 't')), 'heat').f, 0, 'у розголосу території немає')
})
test('«Скинути, рівень розшуку +1»: лише коли ще повний, удруге не спрацьовує', () => {
  const full = run(base(), set('heat', 9)), roll = { type: 'roll', id: 'heat' }
  assert.deepEqual(applyOps(run(base(), set('heat', 8)), [roll]), {})
  const once = run(full, roll); assert.deepEqual([val(once, 'heat').f, val(once, 'want').f], [0, 1])
  assert.deepEqual(applyOps(once, [roll]), {}); const both = { ...full, ...applyOps(full, [roll, roll]) }; assert.equal(val(both, 'want').f, 1, 'двічі в одній пачці')
  assert.equal(val(run(full, set('want', 4), roll), 'want').f, 4)
  assert.equal(val(run(base(), set('xp', 8), { type: 'roll', id: 'xp' }), 'xp').f, 0)
  assert.deepEqual(applyOps(run(base(), set('want', 4)), [{ type: 'roll', id: 'want' }]), {}, 'розшук кнопки не має')
})
test('назва, розмір, видимість; значення з основи в кімнату не йде', () => {
  let r = run(base(), set('heat', 9), { type: 'edit', id: 'heat', set: { s: 'Увага', n: 6 } })
  assert.deepEqual([val(r, 'heat').s, val(r, 'heat').n, val(r, 'heat').f], ['Увага', 6, 6])
  r = run(r, { type: 'edit', id: 'heat', set: { s: '', n: 9, p: 0 } }); assert.deepEqual(r[fieldKey('heat')], { v: 1, r: 3, w: 'aaaa', f: 6, p: 0 })
  assert.equal(val(run(base(), { type: 'edit', id: 'coin', set: { n: 5 } }), 'coin').n, 16, 'розмір грошей не міняється')
  assert.equal(val(run(base(), { type: 'edit', id: 'heat', set: { n: 99 } }), 'heat').n, SIZE_MAX)
})
test('прибраний лічильник основи ховається зі значенням і повертається', () => {
  let r = run(base(), set('xp', 5), { type: 'del', id: 'xp' })
  assert.equal(val(r, 'xp'), undefined); assert.deepEqual(readRoom(r).hidden, [{ id: 'xp', s: '' }])
  r = run(r, { type: 'back', id: 'xp' }); assert.equal(val(r, 'xp').f, 5); assert.deepEqual(readRoom(r).hidden, [])
})
test('зміна режиму без втрат: туди й назад, зайві поля з даними видно', () => {
  let r = run(base('funk'), set('xp', 10), set('anger', 3), set('tier', 2), set('rep', 4), add('cccccc'), gang('kkkkkk'), { type: 'info', k: 'boss', s: 'Пані з ліхтарем' })
  const before = readRoom(r)
  r = run(r, { type: 'cfg', t: 'classic' })
  assert.deepEqual([val(r, 'xp').f, val(r, 'xp').n, val(r, 'anger').f], [10, 10, 3])
  r = run(r, { type: 'cfg', b: true })
  assert.deepEqual(readRoom(r).fields.map(x => [x.id, x.f]), [['tier', 2], ['rep', 4], ['xp', 10], ['anger', 3]])
  assert.equal(readRoom(r).counters.length, 1); assert.equal(readRoom(r).info.boss, 'Пані з ліхтарем')
  const after = readRoom(run(r, { type: 'cfg', t: 'funk', b: false })), brief = d => d.fields.map(x => [x.id, x.n, x.f, x.s, x.p])
  assert.deepEqual(brief(after), brief(before)); assert.deepEqual(after.cohorts, before.cohorts)
  assert.equal(val(run(base('classic'), set('xp', 3), { type: 'cfg', t: 'funk' }), 'xp').n, 10, 'влазить — бере розмір нового режиму')
})
test('свої лічильники й когорти: порядок створення, десять — межа, видалене не воскресає', () => {
  let r = base()
  for (let i = 0; i < CELLS; i++) r = run(r, add('ccccc' + i, 'л' + i, 6, i), gang('kkkkk' + i, 'з' + i, i))
  assert.deepEqual(readRoom(r).counters.map(c => c.s), Array.from({ length: CELLS }, (_, i) => 'л' + i)); assert.deepEqual(readRoom(r).cohorts.map(c => c.s), Array.from({ length: CELLS }, (_, i) => 'з' + i))
  assert.deepEqual(applyOps(r, [add('zzzzzz'), gang('zzzzzz')]), {})
  r = run(r, { type: 'del', id: 'ccccc3' }, { type: 'k-', u: 'kkkkk3' }); assert.equal(readRoom(r).counters.length, 9)
  assert.deepEqual(applyOps(r, [inc('ccccc3'), { type: 'k', u: 'kkkkk3', set: { h: 1 } }]), {})
  assert.equal(readRoom(run(r, add('zzzzzz'), gang('zzzzzz'))).cohorts.length, CELLS)
})
test('годинник: лише 4–12 поділок, у який бік і в якому порядку не міняй; полям режиму не можна', () => {
  const ed = set => ({ type: 'edit', id: 'cccccc', set }), see = r => { const x = val(r, 'cccccc'); return [x.c, x.n, x.f] }, clock = (n, c = 1) => ({ type: 'add', u: 'cccccc', t: 1, set: { s: 'Варта', n, c } })
  assert.deepEqual([1, 5, 8, 11, 16].map(clockSize), [4, 6, 8, 12, 12])
  for (const n of CLOCKS) assert.deepEqual(see(run(base(), clock(n))), [1, n, 0])
  assert.deepEqual(see(run(base(), clock(7))), [1, 8, 0]); assert.deepEqual(see(run(base(), clock(7, 0))), [0, 7, 0]); assert.equal('c' in run(base(), clock(7, 0))[C_KEYS.find(k => run(base(), clock(7, 0))[k])], false, 'шкала зайвого не пише')
  const r = run(base(), clock(6, 0), set('cccccc', 5))
  assert.deepEqual(see(run(r, ed({ c: 1 }), ed({ n: 7 }))), [1, 8, 5]); assert.deepEqual(see(run(r, ed({ n: 7 }), ed({ c: 1 }))), [1, 8, 5], 'двоє водночас: порядок не важить')
  assert.deepEqual(see(run(r, ed({ n: 16 }), set('cccccc', 14), ed({ c: 1 }))), [1, 12, 12]); assert.deepEqual(see(run(r, ed({ c: 1 }), ed({ c: 0 }), ed({ n: 7 }))), [0, 7, 5])
  const k = C_KEYS.find(k => r[k]); assert.deepEqual(see({ ...r, [k]: { ...r[k], c: 1, n: 7 } }), [0, 7, 5], 'чужий розмір: шкала, нічого не губиться')
  assert.deepEqual(applyOps(base(), [{ type: 'edit', id: 'heat', set: { c: 1 } }]), {})
  assert.equal(follows(ed({ n: 7 }), ed({ c: 0 })), true); assert.equal(supersedes(ed({ c: 0 }), ed({ n: 7 })), false)
})
test('готові удосконалення: у кімнаті лише позначені, межі свої, нуль прибирає запис, свої записи не зачеплено', () => {
  const li = (id, f) => ({ type: 'li', sec: 'up', id, set: { f } }), up = r => readRoom(r).lists.up.map(x => [x.id, x.s, x.n, x.f])
  assert.deepEqual(applyOps(base(), [li('upvault', 0)]), {}); assert.equal(hasData(readRoom(base())), false)
  let r = run(base(), item('up', 'aaaaaa', 'Голубник'), li('upvault', 2), li('upmastery', 9), li('uphidden', 3)); assert.deepEqual(up(r), [['aaaaaa', 'Голубник', 1, 0], ['upvault', '', 2, 2], ['upmastery', '', 4, 4], ['uphidden', '', 1, 1]])
  r = run(r, li('upvault', 1), li('uphidden', 0), li('aaaaaa', 1)); assert.deepEqual(up(r).sort(), [['aaaaaa', 'Голубник', 1, 1], ['upmastery', '', 4, 4], ['upvault', '', 2, 1]])
  assert.deepEqual(up(run(r, { type: 'cfg', t: 'funk' })).length, 3, 'режим нічого не губить'); assert.deepEqual(fitOps(r, [{ type: 'li', sec: 'ab', id: 'upvault', set: { f: 1 } }]).skipped.map(x => x.why), ['Gone'])
  for (const id of Object.keys(READY)) assert.match(id, /^[a-z]{6,16}$/)
})
test('довга правка нотатки не стирає шкоди, яку поставили тим часом', () => {
  let r = run(base(), gang('kkkkkk')); r = run(r, { type: 'k', u: 'kkkkkk', set: { h: 2, a: 1 } }); r = run(r, { type: 'k', u: 'kkkkkk', set: { d: 'Рудий' } })
  const k = readRoom(r).cohorts[0]; assert.deepEqual([k.h, k.a, k.d, k.y, k.g], [2, 1, 'Рудий', 'Проникнення', 1])
})
test('списки: правка, позначки, статус −3…+3, видалення', () => {
  let r = run(base(), item('up', 'uuuuuu', 'Човен', { n: 2 }), { type: 'li', sec: 'up', id: 'uuuuuu', set: { f: 5 } }, item('fa', 'ffffff', 'Варта', { n: 3 }))
  assert.equal(readRoom(r).lists.up[0].f, 2)
  for (let i = 0; i < 5; i++) r = run(r, { type: 'mark', sec: 'fa', id: 'ffffff', d: -1 })
  assert.deepEqual([readRoom(r).lists.fa[0].f, readRoom(r).lists.fa[0].n], [-3, 3])
  r = run(r, { type: 'li-', sec: 'up', id: 'uuuuuu' }); assert.deepEqual(readRoom(r).lists.up, [])
  assert.deepEqual(applyOps(r, [{ type: 'li', sec: 'up', id: 'uuuuuu', set: { s: 'x' } }]), {})
})
test('записи: текст і своя назва поля, порожнє прибирає, чужих полів немає', () => {
  let r = run(base(), { type: 'info', k: 'gname', s: 'Night Shift' }, { type: 'info', k: 's.base', s: 'Штаб' }, { type: 'info', k: 'constructor', s: 'x' })
  assert.deepEqual(readRoom(r).info, { gname: 'Night Shift', 's.base': 'Штаб' })
  assert.deepEqual(readRoom(run(r, { type: 'info', k: 'gname', s: ' ' })).info, { 's.base': 'Штаб' })
})
test('мапа: квадрат, лігво, зв’язки лише між сусідами, менше поле нічого не губить, режим її не чіпає', () => {
  let r = run(base(), { type: 'size', rows: 5 }, { type: 'sq', i: 24, set: { s: 'Причал', f: 1 } }, { type: 'sq', i: 24, set: { d: 'нотатка' } }, { type: 'lair', i: 0 }, { type: 'link', on: ['r0', 'd12', 'r4', 'd19', 'd20', 'd99', 'x1', 'r01'] })
  assert.deepEqual(readRoom(r).map.l, ['r0', 'd12', 'd19'])
  r = run(r, { type: 'size', cols: 3 }, { type: 'size', rows: 3 }, { type: 'cfg', t: 'funk', b: true }, { type: 'link', off: ['r0'] })
  const m = readRoom(r).map; assert.deepEqual([m.cols, m.rows, m.lair, m.l, m.c[24]], [3, 3, 0, ['d12', 'd19'], { s: 'Причал', d: 'нотатка', f: 1 }])
  assert.deepEqual(applyOps(r, [{ type: 'size', rows: 6 }, { type: 'size', cols: 2 }]), {}, 'лише 3–5'); assert.deepEqual(applyOps(r, [{ type: 'sq', i: 25, set: { s: 'x' } }]), {})
})
test('стиснення туди й назад; зламане й бомба — undefined', () => {
  const x = [['aaaaaa', 'Їжак «Ґудзик» 🔥', 'нотатка', 1, 0]]; assert.deepEqual(unpack(pack(x)), x)
  for (const bad of ['', 'не base64', 'AAAA', btoa('hello'), pack(x).slice(0, -8), 5, null]) assert.equal(unpack(bad), undefined, String(bad))
  const zip = s => btoa(String.fromCharCode(...deflateSync(new TextEncoder().encode(s))))
  assert.equal(unpack(zip(JSON.stringify('x'.repeat(UNPACK_MAX - 2)))).length, UNPACK_MAX - 2); assert.equal(unpack(zip(JSON.stringify('x'.repeat(UNPACK_MAX - 1)))), undefined)
  const t = Date.now(); assert.equal(unpack(zip(' '.repeat(12e6) + '1')), undefined); assert.ok(Date.now() - t < 1000)
})
test('чужі й зламані дані не валять читання', () => {
  const good = applyOps(base(), [add('cccccc')])[C_KEYS.find(k => applyOps(base(), [add('cccccc')])[k])]
  for (const bad of [null, 5, 'x', [], {}, { ...good, n: 0 }, { ...good, u: '<b>' }, { ...good, r: -1 }, { ...good, r: 1.5 }]) assert.equal(readRoom({ [C_KEYS[0]]: bad }).counters.length, 0)
  assert.deepEqual([readRoom({ [C_KEYS[0]]: { ...good, f: 99, s: 7 } }).counters[0]].map(c => [c.f, c.s]), [[6, '']])
  for (const k of KEYS) for (const bad of [null, 5, 'x', [], {}, { v: 1, r: 1 }, { v: 1, r: 1, f: 'x', n: {}, u: [], z: {}, t: 'x' }]) assert.doesNotThrow(() => { readRoom({ [k]: bad }); applyOps({ [k]: bad }, [inc('heat'), add('cccccc'), gang('kkkkkk'), item('ab', 'aaaaaa', 'x')]) })
  const odd = secKey('ab'), m = z => ({ [odd]: { v: 1, r: 1, z: pack(z) } })
  assert.deepEqual(readRoom(m([1, null, ['x'], ['aaaaaa', 5, null, 9, 9], ['aaaaaa', 'двійник', '', 1, 0]])).lists.ab, [{ id: 'aaaaaa', s: '', d: '', n: 4, f: 4 }])
})
test('зламаний розділ: не пишемо поверх, «Почати наново» — лише поки він зламаний', () => {
  for (const [sec, op] of [['i', { type: 'info', k: 'gname', s: 'x' }], ['ab', item('ab', 'aaaaaa', 'x')], ['m', { type: 'lair', i: 1 }]]) for (const bad of [{ v: 1, r: 4, z: 'сміття' }, { v: 1, r: 4, z: pack(5) }, 'сміття']) {
    const r = { ...base(), [secKey(sec)]: bad }
    assert.deepEqual(readRoom(r).broken, [sec]); assert.deepEqual(applyOps(r, [op]), {})
    const f = run(r, { type: 'fresh', sec }); assert.deepEqual(readRoom(f).broken, []); assert.ok(readRoom(run(f, op)).broken.length === 0 && !readSection(sec, run(f, op)[secKey(sec)]).broken)
    assert.deepEqual(applyOps(f, [{ type: 'fresh', sec }]), {})
  }
})
test('запис новішої версії: лише перегляд, поверх не пишемо, комірка не вільна', () => {
  const r = run(base(), add('cccccc'), gang('kkkkkk'))
  for (const k of [CFG, fieldKey('heat'), C_KEYS[9], K_KEYS[0], secKey('m')]) {
    const m = { ...r, [k]: { v: 2, щось: 1 } }; assert.equal(readRoom(m).stale, true)
    for (const o of [add('dddddd'), gang('gggggg'), inc('heat'), { type: 'cfg', a: false }, { type: 'fresh', sec: 'm' }, { type: 'sheet', data: { t: 'classic', b: 1, rec: {} } }]) assert.deepEqual(applyOps(m, [o]), {})
  }
  assert.equal(readRoom(r).stale, false)
})
test('повна кімната: видалити й зменшити можна, додати — ні; решта пачки не губиться', () => {
  const r = fill(run(base(), set('heat', 3), add('cccccc'), gang('kkkkkk', 'x'), item('ab', 'aaaaaa', 'Тихі кроки'), item('ab', 'bbbbbb', 'Інше')), ROOM_MAX + 95)
  for (const o of [{ type: 'del', id: 'cccccc' }, { type: 'del', id: 'heat' }, { type: 'k-', u: 'kkkkkk' }, { type: 'li-', sec: 'ab', id: 'aaaaaa' }, inc('heat', -1)]) { const f = fitOps(r, [o]); assert.equal(f.skipped.length, 0, o.type); assert.ok(Object.keys(f.patch).length) }
  assert.deepEqual(fitOps(r, [gang('gggggg')]).skipped.map(x => x.why), ['TooBig'])
  const near = fill(run(base(), set('heat', 3)), ROOM_MAX - 30), f = fitOps(near, [inc('heat'), gang('gggggg', 'я'.repeat(100)), inc('heat')])
  assert.deepEqual(f.skipped.map(x => x.why), ['TooBig']); assert.equal(val({ ...near, ...f.patch }, 'heat').f, 5)
})
/** Лист, у якого до бюджету лишилося менше, ніж на одну когорту із нотаткою. */
function packed() {
  let r = base(), i = 0, seed = 7
  const noise = n => Array.from({ length: n }, () => 'абвгдежзиклмнопрстуфхцчшщ'[(seed = seed * 16807 % 2147483647) % 25]).join('')
  while (i < 200) { const o = item('ab', 'aaa' + String(i++).padStart(3, '0'), noise(40), { d: noise(180) }); if (fitOps(r, [o]).skipped.length) break; r = run(r, o) }
  return r
}
test('бюджет листа: стримує тексти й нові записи, клік і скорочення проходять', () => {
  const r = packed(), used = sheetBytes(r); assert.ok(used <= SHEET_MAX && used > SHEET_MAX - 800, String(used)); assert.ok(bytes(r) < ROOM_MAX)
  let full = r, i = 0; while (i < 10 && !fitOps(full, [gang('kkkkk' + i, 'я'.repeat(40), i)]).skipped.length) full = run(full, gang('kkkkk' + i, 'я'.repeat(40), i++))
  assert.deepEqual(fitOps(full, [{ type: 'k+', u: 'gggggg', t: 1, set: { s: 'я'.repeat(50), d: 'я'.repeat(200) } }]).skipped.map(x => x.why), ['SheetFull'])
  full[K_KEYS.find(k => !full[k])] = { v: 1, r: 1, w: 'aaaa', u: 'hhhhhh', t: 1, s: 'я'.repeat(50), y: 'я'.repeat(50), d: 'я'.repeat(200) }
  assert.ok(sheetBytes(full) > SHEET_MAX)
  for (const o of [set('heat', 4), { type: 'k', u: 'hhhhhh', set: { h: 2 } }, { type: 'k', u: 'hhhhhh', set: { d: 'коротко' } }, { type: 'li-', sec: 'ab', id: 'aaa000' }]) assert.deepEqual(fitOps(full, [o]).skipped, [], JSON.stringify(o))
  assert.deepEqual(fitOps(full, [{ type: 'info', k: 'gname', s: 'Нова назва' }]).skipped.map(x => x.why), ['SheetFull'])
  assert.ok(readRoom(r).share > .9)
})
test('номер зміни росте на 1 за запис, а не за дію', () => {
  const r = run(base(), set('heat', 1)), p = applyOps(r, [inc('heat'), inc('heat'), inc('heat')], 'bbbb')
  assert.deepEqual(p, { [fieldKey('heat')]: { v: 1, r: 2, w: 'bbbb', f: 4 } })
})
test('що повторювати, коли загубилася лише частина запису, і що вже перекрито', () => {
  const roll = { type: 'roll', id: 'heat' }, h = fieldKey('heat'), w = fieldKey('want')
  assert.deepEqual(replayOf(roll, [h, w], [h, w]), [roll]); assert.deepEqual(replayOf(roll, [h, w], [w]), [{ type: 'inc', id: 'want', d: 1 }]); assert.deepEqual(replayOf(roll, [h, w], [h]), [{ type: 'set', id: 'heat', f: 0 }])
  assert.equal(supersedes(set('heat', 5), set('heat', 3)), true); assert.equal(supersedes(inc('heat'), inc('heat')), false); assert.equal(supersedes(set('want', 5), set('heat', 3)), false)
  assert.equal(supersedes({ type: 'k', u: 'a', set: { h: 1 } }, { type: 'k', u: 'a', set: { d: 'x' } }), false); assert.equal(supersedes({ type: 'k-', u: 'a' }, gang('a')), true); assert.equal(supersedes({ type: 'k', u: 'a', set: { h: 1 } }, gang('a')), false)
})
test('є що губити: порожній лист — ні, будь-який запис — так', () => {
  assert.equal(hasData(readRoom(base('funk'))), false)
  for (const o of [set('heat', 1), add('cccccc'), gang('kkkkkk'), item('fa', 'ffffff', 'x'), { type: 'info', k: 'ops', s: 'x' }, { type: 'lair', i: 3 }]) assert.equal(hasData(readRoom(run(base(), o))), true, o.type)
})
test('id полів і розділів — ті, що в плані: за ними лежать дані кімнат', () => {
  assert.deepEqual(FIELD_IDS, ['tier', 'hold', 'rep', 'heat', 'want', 'coin', 'xp', 'anger']); assert.deepEqual(BASE_IDS, ['classic', 'funk'])
  assert.deepEqual(SECTIONS, ['i', 'ab', 'up', 'ct', 'fa', 'nt', 'm']); assert.equal(KEYS.length, new Set(KEYS).size); assert.ok(LISTS.every(s => SECTIONS.includes(s)))
  assert.ok(Object.values(BASES).every(b => b.fields.every(f => FIELD_IDS.includes(f))))
})
test('дію, якої не виконано, названо; та, що нічого не міняє, — не помилка', () => {
  const why = (r, ...ops) => fitOps(r, ops).skipped.map(x => x.why); let r = base()
  for (let i = 0; i < CELLS; i++) r = run(r, add('ccccc' + i), gang('kkkkk' + i))
  assert.deepEqual(why(r, add('zzzzzz'), gang('zzzzzz')), ['NoRoom', 'NoRoom']); assert.deepEqual(why(r, inc('yyyyyy'), { type: 'k', u: 'yyyyyy', set: { d: 'x' } }), ['Gone', 'Gone'])
  assert.deepEqual(why({ ...r, [secKey('ab')]: 'сміття' }, item('ab', 'aaaaaa', 'x')), ['Broken']); assert.deepEqual(why({ ...r, [CFG]: { v: 2 } }, inc('heat')), ['Stale'])
  assert.deepEqual(why(r, set('heat', 0), inc('heat', -1), { type: 'roll', id: 'heat' }, { type: 'cfg', t: 'classic' }), [])
})
test('кімната рівно на межі: «−» проходить, хоч номер зміни став довшим', () => {
  let r = base(); for (let i = 0; i < 9; i++) r = run(r, set('heat', i % 2 ? 4 : 5)); assert.equal(r[fieldKey('heat')].r, 9); r = fill(r, ROOM_MAX)
  assert.deepEqual(fitOps(r, [inc('heat', -1)]).skipped, []); assert.equal(fitOps(r, [set('want', 1)]).skipped[0].why, 'TooBig')
})
test('номер зміни на межі не ламає запис', () => {
  const r = run(base(), item('ab', 'aaaaaa', 'x')); r[secKey('ab')].r = 2 ** 50 - 1; const n = run(r, item('ab', 'bbbbbb', 'y')); assert.equal(readRoom(n).lists.ab.length, 2); assert.deepEqual(readRoom(n).broken, [])
})
test('розмір поля — за режимом, доки мапи не торкалися: Класика 5×3, ’68 5×4', () => {
  const size = r => { const m = readRoom(r).map; return [m.cols, m.rows] }, to = t => ({ type: 'cfg', t })
  assert.deepEqual([size(base()), size(base('funk')), size(run(base(), to('funk')))], [[5, 3], [5, 4], [5, 4]]); assert.equal(hasData(readRoom(base('funk'))), false)
  assert.deepEqual(size(run(base('funk'), { type: 'sq', i: 0, set: { s: 'Причал' } }, to('classic'))), [5, 4], 'вписали — розмір уже свій')
  assert.deepEqual(size(run(base(), { type: 'size', rows: 3 }, to('funk'))), [5, 3], 'обрали типовий — це теж вибір')
})
test('вільні нотатки: назва й текст', () => {
  const r = run(base(), item('nt', 'nnnnnn', 'Тригер', { d: 'я'.repeat(600) })); assert.deepEqual(readRoom(r).lists.nt.map(x => [x.s, x.d.length]), [['Тригер', NOTE_MAX]])
})
test('усі тексти найдовші: бюджет зупиняє чесно, записане читається, решта клацається', () => {
  let seed = 3; const noise = n => Array.from({ length: n }, () => 'абвгдежзиклмнопрстуфхцчшщьюяіїєґ'[(seed = seed * 16807 % 2147483647) % 32]).join('')
  for (const [name, text] of [['різні знаки', noise], ['широкі однакові', n => 'Щ'.repeat(n)]]) {
    let r = base('funk'), n = 0, why = null
    const ops = i => [item(['nt', 'ab', 'ct'][i % 3], 'aaa' + String(i).padStart(3, '0'), text(NAME_MAX), { d: text(NOTE_MAX) }), ...(i < 25 ? [{ type: 'sq', i, set: { s: text(NAME_MAX), d: text(NOTE_MAX) } }] : []), ...(i < 10 ? [gang('kkkkk' + i, text(NAME_MAX), i, { y: text(NAME_MAX), d: text(NOTE_MAX) })] : [])]
    for (let i = 0; i < 400 && !why; i++) for (const o of ops(i)) { const f = fitOps(r, [o], 'aaaa'); if (f.skipped.length) { why = f.skipped[0].why; break } r = { ...r, ...f.patch }; n++ }
    const d = readRoom(r); assert.equal(why, 'SheetFull', name); assert.ok(d.used <= SHEET_MAX && n > 5, `${name}: ${d.used}, записів ${n}`); assert.deepEqual(d.broken, [], name)
    assert.equal(Object.values(d.lists).flat().length + d.cohorts.length + d.map.c.filter(q => q.s).length, n, 'усе записане на місці'); assert.deepEqual(fitOps(r, [inc('heat'), { type: 'li-', sec: 'nt', id: 'aaa000' }]).skipped, [])
  }
})
test('пізніша дія, що перекрила лише частину ранньої: рання повторюється, пізніша лягає поверх', () => {
  const part = (later, earlier) => { assert.equal(supersedes(later, earlier), false); assert.equal(follows(later, earlier), true) }
  part({ type: 'link', off: ['r12'] }, { type: 'link', on: ['r10', 'r11', 'r12'] }); part({ type: 'li', sec: 'ab', id: 'aaaaaa', set: { s: 'x' } }, { type: 'li', sec: 'ab', id: 'aaaaaa', set: { s: 'y', d: 'z' } })
  assert.equal(supersedes({ type: 'link', off: ['r1', 'r2'] }, { type: 'link', on: ['r1'] }), true); assert.equal(follows({ type: 'link', off: ['r5'] }, { type: 'link', on: ['r1'] }), false); assert.equal(follows(inc('heat'), inc('heat')), false)
})
test('порожній лист: лічильник, що дійшов до нуля, лишається; незайманих немає', () => {
  let r = run(base(), set('heat', 1), { type: 'cfg', b: true }, inc('heat', -1)); assert.deepEqual(readRoom(r).fields.map(x => [x.id, x.f]), [['heat', 0]])
  r = run(r, { type: 'del', id: 'heat' }); assert.deepEqual(readRoom(r).hidden.map(x => x.id), ['heat']); assert.equal(readRoom(run(r, { type: 'back', id: 'heat' })).fields.length, 1)
})
test('свій розмір переживає режим, у якому він збігся з типовим', () => {
  const r = run(base(), { type: 'edit', id: 'xp', set: { n: 10 } }, { type: 'cfg', t: 'funk' }, inc('xp'), { type: 'cfg', t: 'classic' }); assert.deepEqual([val(r, 'xp').n, val(r, 'xp').f], [10, 1])
})
