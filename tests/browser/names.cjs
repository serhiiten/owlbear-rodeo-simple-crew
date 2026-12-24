// Довгі тексти: усі назви по 100 знаків (звичайні слова, довгі слова, одне слово без пробілів, широкі літери), обидва режими, теми й мови.
//   PART=1366x650 | 2007x1083 | 1366x430 | 1024x360 | 390x740   node tests/browser/names.cjs [тека для знімків]   (без PART — усі разом)
// Перевіряє на підробному Owlbear у справжньому Chrome: ніщо не ширше за своє місце без прокрутки, текст не лежить під
// кнопками й не обрізаний, слово до 12 літер у квадраті не розірване, немає трикрапок, низ кожного списку досяжний, вікно не вилазить за екран.
const assert = require('node:assert/strict'), path = require('node:path'), { pathToFileURL } = require('node:url')
const { chromium } = (() => { try { return require('playwright') } catch { return require('playwright-core') } })()
const out = process.argv[2], URL0 = `http://localhost:${process.env.PORT || 5192}/fake/room.html`, ANY = 'iframe[name$="/window"]', SHELF = 'iframe[name$="/sheet"]', PREFIX = require('../../kit.config.json').storagePrefix
const fit = (s, n) => [...s.repeat(Math.ceil(n / [...s].length))].slice(0, n).join('').trim().padEnd(n, 'я')
const KINDS = {
  words: n => fit('Старий причал біля затопленої друкарні, де ніхто не питає зайвого, крім сторожа з ліхтарем. ', n),
  solid: n => fit('Електроенергопостачанняводонагрівальнообігрівальних', n),
  // слова по 10–12 літер двома мовами: у квадраті вони лишаються цілими
  terms: n => fit('Домовленість. Intelligence, порозуміння: distribution, приміщеннях, engagement. Представники? Surveillance ', n),
  wide: n => fit('ЩЖМШЮФ', n),
}
/** Кімната, де кожна назва — 100 знаків; довгих нотаток дві: на картці й у квадраті. */
async function rooms() {
  const { applyOps } = await import(pathToFileURL(path.join(__dirname, '../../ext/lib/store.mjs')))
  const { INFO_IDS, FIELD_IDS } = await import(pathToFileURL(path.join(__dirname, '../../ext/lib/templates.mjs')))
  const make = (mode, text) => {
    const s = text(100), d = text(500), ops = [{ type: 'cfg', t: mode }, ...FIELD_IDS.map((id, i) => ({ type: 'edit', id, set: { p: 1, ...(i % 2 && { s }) } })), { type: 'set', id: 'heat', f: 9 }, { type: 'del', id: 'anger' },
      ...[1, 2].map(i => ({ type: 'add', u: 'counter' + i, t: i, set: { s, n: i === 1 ? 16 : 12, c: i - 1 } })), ...[1, 2, 3].map(i => ({ type: 'k+', u: 'cohort' + i, t: i, set: { s, y: s, e: 1, a: 1, h: 3, d: i === 1 ? d : '' } })),
      ...INFO_IDS.flatMap(k => [{ type: 'info', k, s }, { type: 'info', k: 's.' + k, s }]), ...['ab', 'up', 'ct', 'fa', 'nt'].flatMap(sec => [1, 2].map(i => ({ type: 'li+', sec, id: `${sec}item${i}`, set: { s, d: i === 1 ? d : '', n: sec === 'fa' ? 6 : 4, f: 1 } }))),
      { type: 'size', cols: 5, rows: 5 }, ...[0, 6, 7, 12, 24].map(i => ({ type: 'sq', i, set: { s, d: i === 6 ? d : i === 12 ? s : '', f: i % 2 } })), { type: 'lair', i: 12 }, { type: 'link', on: ['r0', 'd1', 'r6', 'd7'] }]
    return ops.reduce((m, o) => ({ ...m, ...applyOps(m, [o], 'test') }), {})
  }
  return Object.fromEntries(['classic', 'funk'].flatMap(m => Object.entries(KINDS).map(([k, f]) => [`${m} ${k}`, make(m, f)])))
}
/** Виконується в рамці вікна → список вад. */
function measure(_, whole) {
  const bad = [], root = document.querySelector('.sc'), seen = e => e.getClientRects().length > 0, name = e => `${e.tagName.toLowerCase()}.${e.className?.baseVal ?? e.className} «${(e.textContent || '').trim().slice(0, 24)}»`
  // ромби ’68 і перемички між квадратами навмисно виходять за свій прямокутник: на час виміру без них
  const st = document.createElement('style'); st.textContent = '.lk{display:none!important}.p{transform:none!important}'; document.head.append(st)
  const all = [...root.querySelectorAll('*')].filter(e => seen(e) && !(e instanceof SVGElement))
  for (const e of [root, ...all]) {
    const cs = getComputedStyle(e)
    if (cs.textOverflow === 'ellipsis') bad.push('трикрапка ' + name(e))
    if (e.tagName === 'INPUT') continue   // рядок уведення гортається сам
    if (e.clientWidth && e.scrollWidth > e.clientWidth && !['auto', 'scroll'].includes(cs.overflowX)) bad.push(`ширше на ${e.scrollWidth - e.clientWidth}: ${name(e)}`)
    if (cs.overflowX !== 'visible' && e !== root && e.scrollWidth > e.clientWidth && !e.matches('.mapw')) bad.push(`гортається вбік ${name(e)}`)
    if (['hidden', 'clip'].includes(cs.overflowY) && e !== root && e.scrollHeight > e.clientHeight + 1) bad.push('обрізано знизу ' + name(e))
  }
  if (whole) for (const el of root.querySelectorAll('.mapg.c5 :is(.cn, .cb)')) for (const t of el.childNodes) for (const w of t.data?.matchAll(/(?<!\p{L})\p{L}{2,12}(?!\p{L})/gu) || []) {
    const g = document.createRange(); g.setStart(t, w.index); g.setEnd(t, w.index + w[0].length)
    if (new Set([...g.getClientRects()].map(r => Math.round(r.top))).size > 1) bad.push(`слово розірвано: ${w[0]}, ${getComputedStyle(el).fontSize}`)
  }
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let t; (t = walk.nextNode());) {
    const p = t.parentElement; if (!t.data.trim() || !seen(p) || p.tagName === 'TEXTAREA') continue
    const g = document.createRange(); g.selectNodeContents(t); const row = p.closest('[data-key]') || p.closest('header')
    for (const r of g.getClientRects()) {
      if (r.right > innerWidth + 1 && !p.closest('.mapw') || r.left < -1) bad.push('текст за краєм ' + name(p))
      if (row) for (const b of row.querySelectorAll('button, .own')) { const q = b.getBoundingClientRect(); if (!b.contains(t) && seen(b) && Math.min(r.right, q.right) - Math.max(r.left, q.left) > 2 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 2) bad.push(`текст ${name(p)} під кнопкою ${name(b)}`) }
    }
  }
  for (const e of all) {
    if (getComputedStyle(e).overflowY !== 'auto' || e.scrollHeight <= e.clientHeight) continue
    if (e.tagName === 'TEXTAREA') e.scrollIntoView({ block: 'nearest' })   // поле форми гортається разом із вкладкою
    const was = e.scrollTop; e.scrollTop = 1e6; const box = e.getBoundingClientRect(), last = e.lastElementChild?.getBoundingClientRect()
    if (e.clientHeight < 40 && !e.matches('.warns, header b')) bad.push(`видно лише ${e.clientHeight} px: ${name(e)}`)
    if (last && last.bottom > box.bottom + 1 || box.bottom > innerHeight + 1 && !e.parentElement.closest('.cols[style*=auto]')) bad.push('низ недосяжний ' + name(e))
    e.scrollTop = was
  }
  if (root.getBoundingClientRect().bottom > innerHeight + 1) bad.push(`вікно вище за рамку: ${root.getBoundingClientRect().bottom} > ${innerHeight}`)
  st.remove()
  return [...new Set(bad)]
}
async function part(browser, size, all) {
  const [width, height] = size.split('x').map(Number), ctx = await browser.newContext({ viewport: { width, height }, locale: 'uk-UA' }), p = await ctx.newPage(), errors = [], found = []; let n = 0
  ctx.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(String(e)))
  const settle = f => f.locator('.sc').evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 30)))))
  for (const theme of ['dark', 'light']) for (const lang of ['uk', 'en']) {
    await p.goto(URL0 + '?as=gm&reset=1'); await p.evaluate(([k, t, l, r]) => { localStorage[`gm:${k}theme`] = t; localStorage[`gm:${k}lang`] = l; localStorage['fake-room'] = JSON.stringify(r) }, [PREFIX, theme, lang, all['classic words']]); await p.goto(URL0 + '?as=gm')
    const frame = async sel => { const f = p.frameLocator(sel); await f.locator('.sc').waitFor(); return f }
    const put = async (f, room) => { await p.evaluate(r => { localStorage['fake-room'] = JSON.stringify(r); const c = new BroadcastChannel('fake-room'); c.postMessage('room') }, room); await p.waitForTimeout(420); await settle(f) }
    const check = async (f, what) => {
      await settle(f); n++
      const bad = await f.locator('.sc').evaluate(measure, /words|terms/.test(what)), box = await f.locator('.sc').boundingBox().then(b => ({ r: Math.floor(b.x + b.width), b: Math.floor(b.y + b.height) }))
      if (box.r > width || box.b > height) bad.push('вікно за екраном ' + JSON.stringify(box))
      if (bad.length) found.push(`${size} ${theme} ${lang} ${what}:\n  ${bad.slice(0, 6).join('\n  ')}`)
      if (out && theme === 'dark' && lang === 'uk') await p.screenshot({ path: `${out}/${size} ${what}.png` })
    }
    await p.click('#ext'); let f = await frame(ANY); await p.evaluate(() => document.fonts.ready)
    for (const [k, room] of Object.entries(all)) { await put(f, room); await check(f, `${k} компактне`); await f.locator('[data-a=settings]').click(); await check(f, `${k} компактне, налаштування`); await f.locator('[data-a=settings]').click() }
    await f.locator('footer [data-a=big]').click(); f = await frame(width < 1698 ? SHELF : ANY); await f.locator('.cols:not([hidden])').waitFor()
    for (const [k, room] of Object.entries(all)) {
      await put(f, room)
      for (const t of ['m', 'k', 'lists', 'i']) { await f.locator(`.tabs [data-k=${t}]`).click(); await check(f, `${k} аркуш ${t}`) }
      if (theme === 'dark') {   // форми від теми не залежать
        for (const [t, sel] of [['k', '[data-list=k] [data-a=edit]'], ['lists', '[data-list=ab] [data-a=edit]'], ['i', '[data-list=i] [data-a=edit]']]) { await f.locator(`.tabs [data-k=${t}]`).click(); await f.locator(sel).first().click(); await check(f, `${k} форма ${t}`); await p.keyboard.press('Escape') }
        await f.locator('.tabs [data-k=m]').click(); await f.locator('.cell[data-key="6"] .c').click(); await check(f, `${k} правка в квадраті`); await p.keyboard.press('Escape')
      }
      await f.locator('[data-a=settings]').click(); await check(f, `${k} аркуш, налаштування`); await f.locator('[data-a=settings]').click()
    }
  }
  await ctx.close(); assert.deepEqual(errors, []); assert.ok(n > 100)
  if (found.length) { console.log(found.slice(0, 12).join('\n')); throw new Error(`${size}: вади у ${found.length} з ${n} виглядів`) }
  console.log(`ok ${size}: ${n} виглядів без обрізок`)
}
const SIZES = ['1366x650', '2007x1083', '1366x430', '1024x360', '390x740']
;(async () => {
  const all = await rooms(), b = await chromium.launch({ channel: 'chrome' })
  const res = await Promise.allSettled((process.env.PART ? [process.env.PART] : SIZES).map(s => part(b, s, all))); await b.close()
  for (const r of res) if (r.reason) { console.error(r.reason.stack || r.reason); process.exitCode = 1 }
})().catch(e => { console.error(e); process.exit(1) })
