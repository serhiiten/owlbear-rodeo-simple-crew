import test from 'node:test'
import assert from 'node:assert/strict'
import { windowBox, DICE_W, CLOCKS_W, GAP, LEFT, TOP, WIDTH, HEIGHT, RIGHT, isWide, sheetBox, sheetCap } from '../ext/lib/layout.mjs'
import { glue, fitList } from '../ext/lib/fit.mjs'
import { TEXTS, textsOf, guessLang } from '../ext/lib/texts.mjs'
import { isOpen, beat, stopBeat, FRESH_MS } from '../ext/lib/pulse.mjs'

test('вікно стоїть на x 778: не накриває ні кубиків, ні Simple Clocks, ні інструментів', () => {
  for (const [width, height] of [[1366, 650], [1920, 950], [2007, 1083]]) {
    const b = windowBox({ width, height })
    assert.equal(b.anchorPosition.left, 778); assert.equal(b.anchorPosition.top, TOP); assert.equal(b.height, HEIGHT)
    assert.equal(b.anchorPosition.left, LEFT + DICE_W + GAP + CLOCKS_W + GAP); assert.ok(b.anchorPosition.left + WIDTH <= width - RIGHT)
  }
  assert.equal(windowBox({ width: 1000, height: 500 }).anchorPosition.left, 1000 - RIGHT - WIDTH, 'не влазить — зсувається ліворуч')
  assert.equal(windowBox({ width: 380, height: 500 }).anchorPosition.left, LEFT, 'але не далі 16')
  assert.equal(windowBox({ width: 0, height: 0 }).height, HEIGHT)
})
test('однолітерне слово тримається наступного', () => {
  assert.equal(glue('Порозуміння з контрабандистами'), 'Порозуміння з\u00a0контрабандистами')
  assert.equal(glue('План А'), 'План А')
})
test('смуга прокрутки зникає, щойно список без неї влазить', () => {
  // без смуги рядки займають wide, зі смугою довга назва переноситься ще раз і список вищий
  const list = { style: {}, clientHeight: 440, wide: 440, names: ['a', 'b'], querySelectorAll: () => list.names, get scrollHeight() { return this.style.overflowY === 'hidden' ? this.wide : this.wide + 6 } }
  let fits = []
  const run = changed => { fits = []; fitList(list, changed, n => fits.push(n)); return list.style.overflowY }
  assert.equal(run(['a']), 'hidden'); assert.deepEqual(fits, ['a'])
  list.wide = 470; assert.equal(run([]), 'auto', 'форма: не влазить'); assert.deepEqual(fits, ['a', 'b'], 'колонка вужча: переносимо всі назви')
  list.wide = 440; assert.equal(run([]), 'hidden', 'форму закрито: смуги немає'); assert.deepEqual(fits, ['a', 'b'])
})
test('обидві мови мають ті самі тексти', () => {
  assert.deepEqual(Object.keys(TEXTS.uk), Object.keys(TEXTS.en))
  for (const k of Object.keys(TEXTS.uk)) { assert.equal(typeof TEXTS.uk[k], typeof TEXTS.en[k], k); if (typeof TEXTS.uk[k] === 'object') assert.deepEqual(Object.keys(TEXTS.uk[k]), Object.keys(TEXTS.en[k]), k) }
  assert.equal(guessLang(['uk-UA']), 'uk'); assert.equal(guessLang(['pl']), 'en'); assert.equal(guessLang(undefined), 'en')
})
test('позначка «вікно відкрите» старіє; без сховища не падає', () => {
  const m = new Map(), s = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }
  beat(s, 1000); assert.equal(isOpen(s, 1000 + FRESH_MS - 1), true); assert.equal(isOpen(s, 1000 + FRESH_MS), false)
  beat(s, 9000); stopBeat(s); assert.equal(isOpen(s, 9001), false)
  beat(null); stopBeat(null); assert.equal(isOpen(null), false)
})
test('аркуш: на 1366 — x 442 поверх Simple Clocks, від 1698 — на місці компактного; вужчий екран не вилазить за край', () => {
  assert.equal(isWide({ width: 1697 }), false); assert.equal(isWide({ width: 1698 }), true)
  const at = (width, height = 650) => { const b = sheetBox({ width, height }); return [b.anchorPosition.left, b.width, b.height] }
  assert.deepEqual(at(1366), [442, 840, 578]); assert.deepEqual(at(2007, 1083), [778, 840, 578]); assert.deepEqual(at(1024, 500), [104, 840, 428]); assert.deepEqual(at(375, 700), [16, 343, 578]); assert.deepEqual(at(0, 0), [442, 840, 578])
  assert.equal(sheetCap({ height: 1083 }), 1011); assert.equal(sheetCap({ height: 0 }), HEIGHT)
})
test('назви міняються разом із режимом, решта текстів та сама', () => {
  const a = textsOf('uk', 'classic'), b = textsOf('uk', 'funk'), c = textsOf('en', 'funk')
  assert.deepEqual([a.coin, a.base, b.coin, b.base, textsOf('en', 'classic').coin, textsOf('en', 'classic').base, c.coin, c.base], ['Золотий', 'Лігво', 'Пачки', 'База', 'Coin', 'Lair', 'Stacks', 'Base'])
  assert.deepEqual(Object.keys(b), Object.keys(a)); assert.equal(textsOf('uk', null).coin, 'Золотий')
  const said = t => Object.entries(t).filter(([k]) => k !== 'by68').flatMap(([, v]) => typeof v === 'object' ? Object.values(v) : typeof v === 'function' ? [v('x')] : [v]).join('|')
  assert.doesNotMatch(said(b), /[Лл]ігв|[Мм]онет/); assert.doesNotMatch(said(a), /[Пп]ачк|[Бб]аз[аиу]/); assert.doesNotMatch(said(c), /\b(lair|coin)\b/i); assert.doesNotMatch(said(textsOf('en', 'classic')), /\b(base|stacks)\b/i)
})
