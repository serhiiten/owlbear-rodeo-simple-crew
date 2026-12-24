// Файл листа туди й назад.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { sheetToFile, fileToSheet, fileName } from '../ext/lib/file.mjs'
import { applyOps, fitOps, readRoom, hasData, sheetBytes, CFG, KEYS, C_KEYS, K_KEYS, fieldKey, secKey, SHEET_MAX } from '../ext/lib/store.mjs'

const run = (room, ...ops) => ops.reduce((m, o) => ({ ...m, ...applyOps(m, [o], 'aaaa') }), room)
const facts = room => { const { used, share, allow, ...d } = readRoom(room); const cut = l => l.map(({ slot, ...x }) => x); return { ...d, counters: cut(d.counters), cohorts: cut(d.cohorts) } }
const full = () => run({}, { type: 'cfg', t: 'funk', a: false }, { type: 'set', id: 'xp', f: 10 }, { type: 'inc', id: 'rep', d: 2, k: 't' }, { type: 'inc', id: 'coin', d: 1, k: 'g' }, { type: 'set', id: 'coin', f: 7 },
  { type: 'edit', id: 'heat', set: { s: 'Увага', n: 6, p: 0 } }, { type: 'del', id: 'anger' },
  { type: 'add', u: 'cccccc', t: 5, set: { s: 'Борг', n: 6 } }, { type: 'set', id: 'cccccc', f: 2 }, { type: 'k+', u: 'kkkkkk', t: 6, set: { s: 'Щури', y: 'Проникнення', e: 1, h: 1, a: 1, d: 'Їхня «нотатка»' } },
  { type: 'info', k: 'gname', s: 'Night Shift' }, { type: 'li+', sec: 'fa', id: 'ffffff', set: { s: 'Портова варта', n: 3, f: -2 } }, { type: 'li+', sec: 'ab', id: 'aaaaaa', set: { s: 'Тихі кроки', d: 'Разом', n: 3, f: 1 } },
  { type: 'li+', sec: 'nt', id: 'nnnnnn', set: { s: 'Тригер', d: 'Текст' } }, { type: 'size', cols: 4, rows: 5 }, { type: 'sq', i: 17, set: { s: 'Причал', f: 1 } }, { type: 'link', on: ['r0'] })

test('лист у файл і в іншу кімнату: усе на місці, режим із файлу, дозвіл столу свій', () => {
  const from = full(), { data, error } = fileToSheet(sheetToFile(from)); assert.equal(error, undefined)
  const other = run({}, { type: 'cfg', t: 'classic', a: true }, { type: 'sheet', data })
  assert.deepEqual(facts(other), facts(from)); assert.deepEqual([readRoom(other).allow, readRoom(other).base], [true, 'funk'])
  assert.equal(sheetToFile(other), sheetToFile(from))
})
test('заміна йде одним записом; чого у файлі немає, отримує x:1', () => {
  const room = run({}, { type: 'cfg', t: 'classic' }, { type: 'set', id: 'heat', f: 4 }, { type: 'add', u: 'dddddd', t: 1, set: { s: 'Старий', n: 4 } }, { type: 'k+', u: 'gggggg', t: 1, set: { s: 'Старі' } }, { type: 'li+', sec: 'ct', id: 'tttttt', set: { s: 'Мірта' } })
  room[secKey('up')] = 'сміття'
  const { data } = fileToSheet(sheetToFile(run({}, { type: 'cfg', t: 'classic', b: true }, { type: 'set', id: 'tier', f: 1 })))
  const { patch, done } = fitOps(room, [{ type: 'sheet', data }], 'bbbb'), next = { ...room, ...patch }
  assert.equal(done.length, 1)
  for (const k of [fieldKey('heat'), secKey('ct'), secKey('up'), ...[...C_KEYS, ...K_KEYS].filter(k => room[k])]) assert.equal(patch[k].x, 1, k)
  const d = readRoom(next); assert.deepEqual([d.blank, d.fields.map(x => [x.id, x.f]), d.counters, d.cohorts, d.lists.ct, d.broken], [true, [['tier', 1]], [], [], [], []])
  for (const k of KEYS) if (room[k]?.r) assert.ok(!patch[k] || patch[k].r === room[k].r + 1, k)
})
test('чужий, зламаний і новіший файл не відкриваються', () => {
  for (const bad of ['', '{', 'null', '[]', '{"app":"other","v":1}', '{"app":"simple-crew"}', '{"app":"simple-crew","v":1,"base":"x","sheet":{}}', '{"app":"simple-crew","v":1,"base":"classic","sheet":[]}', '{"app":"simple-crew","v":1,"base":"classic","sheet":{"ab":5}}']) assert.deepEqual(fileToSheet(bad), { error: 'BadFile' }, bad)
  assert.deepEqual(fileToSheet('{"app":"simple-crew","v":2}'), { error: 'NewerFile' })
})
test('файл проходить ту саму чистку, що й кімната', () => {
  const { data } = fileToSheet(JSON.stringify({ app: 'simple-crew', v: 1, base: 'classic', sheet: { 'n/heat': { f: 99, s: 'я'.repeat(150) }, 'n/__proto__': { f: 1 }, c0: { u: '<b>', n: 4 }, k0: { u: 'kkkkkk', s: 'Загін', h: 9 }, cfg: { a: false }, зайве: 1 } }))
  const d = readRoom(run({}, { type: 'sheet', data })); assert.equal(d.fields.find(x => x.id === 'heat').f, 9); assert.equal(d.fields.find(x => x.id === 'heat').s.length, 100)
  assert.deepEqual([d.counters.length, d.cohorts[0].h, d.allow], [0, 3, true])
})
test('файл, більший за бюджет, не відкривається', () => {
  let s = 1; const noise = n => Array.from({ length: n }, () => String.fromCharCode(0x430 + (s = s * 16807 % 2147483647) % 32)).join('')
  const sheet = { ab: Array.from({ length: 60 }, (_, i) => ['aaaa' + String(i).padStart(2, '0'), noise(40), noise(180), 1, 0]) }
  const { data } = fileToSheet(JSON.stringify({ app: 'simple-crew', v: 1, base: 'classic', sheet })), room = run({}, { type: 'cfg', t: 'classic' })
  assert.deepEqual(fitOps(room, [{ type: 'sheet', data }]).skipped.map(x => x.why), ['TooBig'])
  const half = fileToSheet(JSON.stringify({ app: 'simple-crew', v: 1, base: 'classic', sheet: { ab: sheet.ab.slice(0, 36) } })), f = fitOps(room, [{ type: 'sheet', data: half.data }])
  assert.deepEqual(f.skipped.map(x => x.why), ['SheetFull'])
})
test('пробний лист для живої перевірки відкривається й влазить у бюджет', () => {
  const { data, error } = fileToSheet(fs.readFileSync(new URL('./fixtures/sample-sheet.json', import.meta.url), 'utf8')); assert.equal(error, undefined)
  const r = run({}, { type: 'sheet', data }); assert.ok(sheetBytes(r) < SHEET_MAX * .8); assert.equal(readRoom(r).cohorts.length, 2); assert.equal(r[CFG].t, 'funk')
})
test('назва файлу', () => { assert.equal(fileName('Night: Shift?'), 'Night Shift.json'); assert.equal(fileName(''), 'simple-crew.json'); assert.equal(fileName('..'), 'simple-crew.json') })
test('порожня мапа з розміром чи лігвом: файл їх несе, і це вже дані', () => {
  for (const ops of [[{ type: 'size', rows: 4 }], [{ type: 'lair', i: 12 }], [{ type: 'size', cols: 3 }, { type: 'lair', i: 24 }]]) {
    const from = run({}, { type: 'cfg', t: 'classic', b: true }, ...ops), to = run({}, { type: 'sheet', data: fileToSheet(sheetToFile(from)).data })
    assert.deepEqual(readRoom(to).map, readRoom(from).map); assert.equal(hasData(readRoom(from)), true)
  }
})
