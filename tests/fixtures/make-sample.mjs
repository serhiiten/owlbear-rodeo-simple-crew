// Пробний лист, усе вигадане: для e2e, знімків і живої перевірки.
//   node tests/fixtures/make-sample.mjs   → sample-sheet.json поруч
import fs from 'node:fs'
import { applyOps } from '../../ext/lib/store.mjs'
import { sheetToFile } from '../../ext/lib/file.mjs'

const f = (id, v) => ({ type: 'set', id, f: v }), li = (sec, i, s, d = '', n = 1, v = 0) => ({ type: 'li+', sec, id: `${sec}item${i}`, set: { s, d, n, f: v } })
const ops = [
  { type: 'cfg', t: 'funk' }, f('tier', 2), f('hold', 1), { type: 'inc', id: 'rep', d: 1, k: 't' }, f('rep', 2), f('heat', 3), f('want', 1), { type: 'inc', id: 'coin', d: 2, k: 'g' }, f('coin', 15), f('xp', 3),
  { type: 'add', u: 'counter1', t: 1, set: { s: 'Борг перед Щурами', n: 6 } }, f('counter1', 2),
  { type: 'k+', u: 'cohort1', t: 1, set: { s: 'Щури', y: 'Проникнення', g: 1, e: 1, h: 1, d: 'Рудий знає всі дахи району. Відпочивають після останньої справи.' } },
  { type: 'k+', u: 'cohort2', t: 2, set: { s: 'Док Ремезова', y: 'Лікування', g: 0, d: 'Лояльна, але забобонна.' } },
  ...Object.entries({ gname: 'Night Shift', repw: 'Уперті', base: 'Горище над пральнею', hunt: 'Старі доки', ops: 'Тихі справи, підробки', boss: 'Пані з ліхтарем' }).map(([k, s]) => ({ type: 'info', k, s })),
  li('ab', 1, 'Тихі кроки', 'Уся ватага рухається беззвучно, поки разом.', 1, 1), li('ab', 2, 'Запасний вихід', 'Раз на справу.', 1, 1), li('ab', 3, 'Чужа школа', 'Здібність іншої ватаги.', 3, 1),
  li('up', 1, 'Човен', '', 2, 1), li('up', 2, 'Сховище', '', 2, 2), li('up', 3, 'Голубник', '', 1, 1), li('up', 4, 'Майстерня'),
  li('ct', 1, 'Мірта, посередниця', 'Знає всіх у порту.', 1, 1), li('ct', 2, 'Орест, нічний портьє'),
  li('nt', 1, 'Домовленість', 'Половина здобичі йде Щурам, доки борг не сплачено.'),
  li('fa', 1, 'Портова варта', '', 3, -2), li('fa', 2, 'Ліхтарники', '', 2, 1), li('fa', 3, 'Дім Сойки', '', 4, 0),
  ...[[0, 'Старий причал', 'Сюди заходить човен.', 1], [1, 'Друкарня', '', 1], [6, 'Склад', 'Ключ у Щурів.', 1], [7, '', '', 0], [8, 'Нічний клуб', '', 0]].map(([i, s, d, v]) => ({ type: 'sq', i, set: { s, d, f: v } })), { type: 'lair', i: 7 }, { type: 'link', on: ['r0', 'd1', 'r6', 'r7'] },
]
const room = ops.reduce((m, o) => ({ ...m, ...applyOps(m, [o]) }), {})
fs.writeFileSync(new URL('./sample-sheet.json', import.meta.url), sheetToFile(room) + '\n')
