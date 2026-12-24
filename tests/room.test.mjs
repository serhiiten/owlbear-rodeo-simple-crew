// Синхронізація: два клієнти на одній підробній кімнаті.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRoom } from '../ext/lib/room.mjs'
import { readRoom, applyOps, bytes, fieldKey, secKey, CFG } from '../ext/lib/store.mjs'

const wait = ms => new Promise(ok => setTimeout(ok, ms))
const start = (...ops) => ops.reduce((m, o) => ({ ...m, ...applyOps(m, [o], 'zero') }), applyOps({}, [{ type: 'cfg', t: 'classic' }], 'zero'))
function table(meta = start()) {
  const t = { meta, cbs: new Set(), ack: {}, drop: 0, limit: 0, writes: 0, log: [], delay: 1, gate: null }
  t.client = (o = {}) => {
    const id = o.w, errors = [], OBR = { room: {
      getMetadata: async () => { await wait(t.delay); return structuredClone(t.meta) },
      setMetadata: async p => {
        if (t.gate) await t.gate()
        if (t.limit > 0) { t.limit--; throw { error: { name: 'RateLimitHit', message: 'Too many requests' } } }
        t.writes++
        if (t.drop > 0) { t.drop--; return }
        t.meta = { ...t.meta, ...structuredClone(p) }; t.log.push(structuredClone(p))
        const m = structuredClone(t.meta); setTimeout(() => t.cbs.forEach(f => f(m)), 5)
        if (t.ack[id]) await wait(t.ack[id])   // Owlbear відповів пізніше, ніж прийшла подія
      },
      onMetadataChange: f => { t.cbs.add(f); return () => t.cbs.delete(f) },
    } }
    const room = createRoom({ OBR, gap: 10, retries: [5, 10], watchMs: 60, onError: e => errors.push(e.name || e), ...o })
    return Object.assign(room, { errors, f: id => room.view().fields.find(x => x.id === id).f })
  }
  /** Наступні два записи чекають одне одного: обидва клієнти прочитали те саме r. */
  t.collide = () => { let n = 0, go; const both = new Promise(ok => { go = ok }); t.gate = async () => { if (++n === 2) { t.gate = null; go() } await both } }
  t.pair = async () => { const a = t.client({ w: 'aaaa' }), b = t.client({ w: 'bbbb' }); await a.start(); await b.start(); return [a, b] }
  t.f = id => readRoom(t.meta).fields.find(x => x.id === id).f
  return t
}
const inc = (id, d = 1) => ({ type: 'inc', id, d }), set = (id, f) => ({ type: 'set', id, f })

test('зміна одного видна всім, у себе — одразу', async () => {
  const t = table(), [a, b] = await t.pair(); a.push(set('heat', 3)); assert.equal(a.f('heat'), 3)
  await a.flush(); await wait(20); assert.equal(b.f('heat'), 3)
})
test('швидкі «+» не губляться і йдуть малою кількістю записів', async () => {
  const t = table(), [a] = await t.pair(); for (let i = 0; i < 9; i++) a.push(inc('heat'))
  await a.flush(); await wait(80); assert.equal(t.f('heat'), 9); assert.ok(t.writes <= 3, String(t.writes)); assert.deepEqual(a.errors, [])
})
test('двоє водночас міняють різні лічильники: обидві зміни на місці', async () => {
  const t = table(), [a, b] = await t.pair(); t.collide(); a.push(inc('heat')); b.push(inc('want'))
  await wait(150); assert.deepEqual([t.f('heat'), t.f('want'), a.f('want'), b.f('heat')], [1, 1, 1, 1])
})
test('однаковий r із різним w: загублений «+» накладається ще раз, рівно +2', async () => {
  const t = table(), [a, b] = await t.pair(); t.collide(); a.push(inc('heat')); b.push(inc('heat'))
  // мить, коли один затер другого, дивимося в журналі записів, а не за годинником: на повільній машині повтор приходить раніше за перевірку
  await wait(220); const k = fieldKey('heat'); assert.deepEqual(t.log.slice(0, 2).map(p => [p[k].f, p[k].r]), [[1, 1], [1, 1]], 'один затер другого'); assert.notEqual(t.log[0][k].w, t.log[1][k].w)
  assert.deepEqual([t.f('heat'), a.f('heat'), b.f('heat')], [2, 2, 2]); assert.deepEqual([...a.errors, ...b.errors], [])
})
test('те саме, коли поверх уже встигли записати ще раз', async () => {
  const t = table(), [a, b] = await t.pair(); t.collide(); a.push(inc('heat')); b.push(inc('heat')); await wait(20)
  const w = t.meta[fieldKey('heat')].w; (w === 'aaaa' ? a : b).push(inc('heat')); await wait(250)
  assert.deepEqual([t.f('heat'), a.f('heat'), b.f('heat')], [3, 3, 3])
})
test('двоє водночас правлять різні записи того самого списку: обидві правки лишаються', async () => {
  const li = (id, s) => ({ type: 'li+', sec: 'ab', id, set: { s, n: 1 } }), ed = (id, d) => ({ type: 'li', sec: 'ab', id, set: { d } })
  const t = table(start(li('aaaaaa', 'один'), li('bbbbbb', 'два'))), [a, b] = await t.pair(); t.collide(); a.push(ed('aaaaaa', 'правка А')); b.push(ed('bbbbbb', 'правка Б'))
  await wait(250); for (const v of [readRoom(t.meta), a.view(), b.view()]) assert.deepEqual(v.lists.ab.map(x => x.d), ['правка А', 'правка Б'])
})
test('подвійне «Скинути» в ту саму мить: розшук +1, а не +2', async () => {
  const t = table(start(set('heat', 9), set('want', 1))), [a, b] = await t.pair(); t.collide(); a.push({ type: 'roll', id: 'heat' }); b.push({ type: 'roll', id: 'heat' })
  await wait(250); assert.deepEqual([t.f('heat'), t.f('want')], [0, 2]); assert.deepEqual([a.f('want'), b.f('want')], [2, 2])
})
test('«Скинути» й чужий «+» до розшуку в ту саму мить: обидва враховано', async () => {
  const t = table(start(set('heat', 9))), [a, b] = await t.pair(); t.collide(); a.push({ type: 'roll', id: 'heat' }); b.push(inc('want'))
  await wait(300); assert.deepEqual([t.f('heat'), t.f('want')], [0, 2])
})
test('загублену дію вже перекрила пізніша власна: старе не повертається', async () => {
  const t = table(), [a, b] = await t.pair(); t.collide(); a.push(set('heat', 3)); b.push(set('heat', 4)); await wait(18)
  const lost = t.meta[fieldKey('heat')].w === 'aaaa' ? b : a; lost.push(set('heat', 7)); await wait(250); assert.equal(t.f('heat'), 7)
})
test('шкода й нотатка тієї самої когорти водночас: обидві зміни', async () => {
  const t = table(start({ type: 'k+', u: 'kkkkkk', t: 1, set: { s: 'Щури' } })), [a, b] = await t.pair(); t.collide()
  a.push({ type: 'k', u: 'kkkkkk', set: { h: 2 } }); b.push({ type: 'k', u: 'kkkkkk', set: { d: 'нотатка' } }); await wait(250)
  const k = readRoom(t.meta).cohorts[0]; assert.deepEqual([k.h, k.d], [2, 'нотатка'])
})
test('один видалив, другий тисне «+»: лічильник не воскресає', async () => {
  const t = table(start({ type: 'add', u: 'cccccc', t: 1, set: { s: 'Борг', n: 6 } })), [a, b] = await t.pair()
  a.push({ type: 'del', id: 'cccccc' }); await wait(4); b.push(inc('cccccc')); await wait(150); assert.deepEqual(readRoom(t.meta).counters, [])
})
test('мовчазна втрата: один повтор рятує; двічі поспіль — помилка й справжній стан', async () => {
  const t = table(), [a] = await t.pair(); t.drop = 1; a.push(inc('heat')); await wait(200); assert.equal(t.f('heat'), 1); assert.deepEqual(a.errors, [])
  t.drop = 2; a.push(inc('heat')); await wait(250); assert.deepEqual(a.errors, ['NotWritten']); assert.deepEqual([t.f('heat'), a.f('heat')], [1, 1])
})
test('«Too many requests»: повторює й дописує; вичерпав повтори — помилка', async () => {
  const t = table(), [a] = await t.pair(); t.limit = 2; assert.equal(await a.push(inc('heat')), null); assert.equal(t.f('heat'), 1); assert.deepEqual(a.errors, [])
  t.limit = 9; assert.equal(await a.push(inc('heat')), 'Failed'); assert.equal(a.errors.length, 1); assert.equal(a.f('heat'), 1)
})
test('повна кімната: завелика дія пропущена з причиною, решта пачки записана, видалення проходить', async () => {
  const m = start({ type: 'k+', u: 'kkkkkk', t: 1, set: { s: 'Щури' } }, set('heat', 1)); m.other = 'x'.repeat(15880 - bytes({ ...m, other: '' }))
  const t = table(m), [a] = await t.pair(), big = { type: 'k+', u: 'gggggg', t: 2, set: { s: 'я'.repeat(50) } }
  const res = await Promise.all([a.push(inc('heat')), a.push(big), a.push(inc('heat')), a.push({ type: 'k-', u: 'kkkkkk' })])
  assert.deepEqual(res, [null, 'TooBig', null, null]); assert.deepEqual(a.errors, ['TooBig']); assert.deepEqual([t.f('heat'), readRoom(t.meta).cohorts], [3, []])
})
test('новіша версія записала поверх нашого: повтор її не затирає', async () => {
  const t = table(), [a] = await t.pair(); a.push(inc('heat')); await a.flush(); t.meta = { ...t.meta, [fieldKey('heat')]: { v: 2 } }
  await wait(120); a.push(inc('want')); await a.flush(); await wait(80)
  assert.deepEqual(t.meta[fieldKey('heat')], { v: 2 }); assert.equal(t.meta[fieldKey('want')], undefined); assert.deepEqual(a.errors, []); assert.equal(a.view().stale, true)
})
test('відкриття файлу й чужий клік у ту саму мить: лист із файлу лишається', async () => {
  const t = table(start(set('heat', 2))), [a, b] = await t.pair(); t.collide()
  a.push({ type: 'sheet', data: { t: 'funk', rec: { 'n/heat': { f: 5 } } } }); b.push(inc('heat')); await wait(300)
  assert.equal(readRoom(t.meta).base, 'funk'); assert.ok([5, 6].includes(t.f('heat')), String(t.f('heat'))); assert.equal(t.meta[CFG].t, 'funk'); assert.equal(t.meta[secKey('i')], undefined)
})
/** Чужий запис на нашому ж r+1: читали те саме, що й ми, записали пізніше. */
const foreign = (t, before, op) => { t.meta = { ...t.meta, ...applyOps(before, [op], 'cccc') }; const m = structuredClone(t.meta); setTimeout(() => t.cbs.forEach(f => f(m)), 5) }
test('чужа подія випередила відповідь Owlbear, а потім ще одна: нічого не загублено', async () => {
  const t = table(start(set('heat', 2))), [a, b] = await t.pair(); t.ack.aaaa = 60; const before = t.meta
  a.push(inc('heat')); while (t.meta === before) await wait(1); foreign(t, before, inc('heat')); await b.push(inc('heat')); await wait(300)
  assert.deepEqual([t.f('heat'), a.f('heat'), b.f('heat')], [5, 5, 5])
})
test('перший запис мовчки зник, другий ще летить під час перевірки: без подвоєння', async () => {
  for (const pause of [25, 30, 35, 40, 45, 50]) {
    const t = table(start(set('heat', 2))), [a] = await t.pair(); t.drop = 1; a.push(inc('heat')); await wait(pause); t.gate = async () => { t.gate = null; await wait(25) }; a.push(inc('heat')); await wait(330); assert.equal(t.f('heat'), 4, 'пауза ' + pause)
  }
})
test('свій клік одразу після загубленого: порядок збережено', async () => {
  const lose = async (first, op, ...next) => { const t = table(start(set('heat', first))), [a] = await t.pair(), before = t.meta; await a.push(op); foreign(t, before, inc(op.type === 'roll' ? 'want' : 'heat')); for (const o of next) a.push(o); await wait(300); return [t.f('heat'), t.f('want')] }
  assert.deepEqual(await lose(1, set('heat', 5), inc('heat')), [6, 0], 'поставив 5, тоді +1')
  assert.deepEqual(await lose(9, { type: 'roll', id: 'heat' }, set('heat', 3)), [3, 2], 'розшук: чужий +1 і наш +1')
  const t = table(start(set('heat', 1))), [a] = await t.pair(), before = t.meta; await a.push({ type: 'del', id: 'heat' }); foreign(t, before, inc('heat')); a.push({ type: 'back', id: 'heat' }); await wait(250); assert.equal(t.f('heat'), 2)
})
test('зміна основи й чужий клік по досвіду в ту саму мить: значення не обрізано', async () => {
  const m = [{ type: 'cfg', t: 'funk' }, set('xp', 10)].reduce((r, o) => ({ ...r, ...applyOps(r, [o]) }), {}), t = table(m), [a] = await t.pair()
  await a.push({ type: 'cfg', t: 'classic' }); foreign(t, m, inc('xp', -1)); await wait(200); assert.equal(t.f('xp'), 9)
})
test('двоє створюють в останню комірку: хто не влаштувався, той дізнався', async () => {
  const mk = u => ({ type: 'k+', u, t: 1, set: { s: u } }), t = table(start(...Array.from({ length: 9 }, (_, i) => mk('kkkkk' + i)))), [a, b] = await t.pair(); t.collide(); a.push(mk('aaaaaa')); b.push(mk('bbbbbb')); await wait(250)
  assert.deepEqual([...a.errors, ...b.errors], ['NoRoom']); assert.equal(readRoom(t.meta).cohorts.length, 10); assert.equal(await a.push(mk('dddddd')), 'NoRoom')
})
test('settle чекає перевірки: загублене встигає повернутися до закриття вікна; збій малювання чергу не зупиняє', async () => {
  const t = table(), a = t.client({ w: 'aaaa', onChange: () => { throw new Error('малювання') } }), log = console.error; console.error = () => {}
  try { await a.start(); const before = t.meta; await a.push(inc('heat')); foreign(t, before, inc('heat')); await a.settle(); assert.equal(t.f('heat'), 2) } finally { console.error = log }
})

/** Як справжній Owlbear (вимір 2026-12-24): відповідь зі своєї копії одразу, до інших запис іде lag × 2, лишається пізніший. */
function slowTable(meta, lag = 40) {
  const t = { meta, all: [] }
  t.client = w => {
    let known = meta, cb = () => {}, n = 0; const pend = new Map(), errors = [], look = () => structuredClone({ ...known, ...Object.fromEntries([...pend].map(([k, x]) => [k, x.v])) }), tell = () => cb(look())
    const c = { hear: () => setTimeout(() => { known = t.meta; tell() }, lag) }; t.all.push(c)
    const OBR = { room: { getMetadata: async () => look(), onMetadataChange: f => { cb = f }, setMetadata: async p => {
      const id = ++n; for (const [k, v] of Object.entries(p)) pend.set(k, { v, id })
      setTimeout(tell, 2); setTimeout(() => { t.meta = { ...t.meta, ...structuredClone(p) }; t.all.forEach(x => x !== c && x.hear()); setTimeout(() => { known = t.meta; for (const k of Object.keys(p)) if (pend.get(k)?.id === id) pend.delete(k); tell() }, lag) }, lag)
    } } }
    return Object.assign(createRoom({ OBR, w, gap: 10, watchMs: 200, onError: e => errors.push(e.name || e) }), { errors })
  }
  t.f = id => readRoom(t.meta).fields.find(x => x.id === id).f
  return t
}
test('справжні затримки: кліки в ту саму мить, поспіль і по різних полях когорти — усе на місці', async () => {
  const kk = { type: 'k+', u: 'kkkkkk', t: 1, set: { s: 'Щури' } }
  const once = async (...parts) => { const t = slowTable(start(kk)), rs = parts.map((_, i) => t.client('w' + i + 'aa')); for (const r of rs) await r.start(); parts.forEach((ops, i) => ops.forEach(o => rs[i].push(o))); await wait(1500); for (const r of rs) { assert.deepEqual(r.errors, []); assert.deepEqual(r.view().fields, readRoom(t.meta).fields) } return t }
  const four = [inc('rep'), inc('rep'), inc('rep'), inc('rep')]
  const [a, b, c, d] = await Promise.all([once([inc('heat')], [inc('heat')]), once(four, [inc('rep')]), once([inc('want')], [inc('want')], [inc('want')]), once([{ type: 'k', u: 'kkkkkk', set: { a: 1 } }], [{ type: 'k', u: 'kkkkkk', set: { h: 3 } }])])
  assert.deepEqual([a.f('heat'), b.f('rep'), c.f('want')], [2, 5, 3]); const k = readRoom(d.meta).cohorts[0]; assert.deepEqual([k.a, k.h], [1, 3])
})
test('справжні затримки: один клацає без упину, другий тисне посеред цього — сума точна', async () => {
  const run = async pause => { const t = slowTable(start()), [a, b] = ['aaaa', 'bbbb'].map(t.client); await a.start(); await b.start(); for (let i = 0; i < 8; i++) { a.push(inc('rep')); if (i % 3 === 1) b.push(inc('rep')); await wait(pause) } await wait(1600); return [t.f('rep'), t.meta] }
  for (const [f] of await Promise.all([15, 25, 35, 50, 70, 90].map(run))) assert.equal(f, 11)
})
test('settle пише одразу й те, що чекало кінця нагляду', async () => {
  const t = slowTable(start()), a = t.client('aaaa'); await a.start(); a.push(inc('heat')); await wait(30); a.push(inc('heat')); a.push(inc('heat')); const at = Date.now(); a.settle(); await wait(90); assert.equal(t.f('heat'), 3); assert.ok(Date.now() - at < 190)
})
