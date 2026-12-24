// Дві вкладки (ГМ і гравець) на підробному Owlbear у справжньому Chrome. Не входить у npm test: потрібен playwright або
// playwright-core (без встановлення в проєкт: NODE_PATH=<тека>/node_modules) і встановлений Google Chrome.
//   npm run dev   (в іншому терміналі)      node tests/browser/e2e.cjs [тека для знімків]
// Частини 1–3 незалежні, тож їх можна пускати разом: PART=1 node …  PART=2 node …  PART=3 node …  (без PART — усе поспіль).
const assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs')
const { chromium } = (() => { try { return require('playwright') } catch { return require('playwright-core') } })()
const out = process.argv[2], URL0 = `http://localhost:${process.env.PORT || 5192}/fake/room.html`, FIX = path.join(__dirname, '..', 'fixtures', 'sample-sheet.json')
const NS = require('../../kit.config.json').ns
;(async () => {
  const b = await chromium.launch({ channel: 'chrome' }), ctx = await b.newContext({ viewport: { width: 1366, height: 650 }, deviceScaleFactor: 2, locale: 'uk-UA', acceptDownloads: true })
  const errors = [], WIN = 'iframe[name$="/window"]'
  const open = async q => { const p = await ctx.newPage(); p.on('pageerror', e => errors.push(String(e))); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.location().url) && errors.push(m.text())); await p.goto(URL0 + q); await p.click('#ext'); const f = p.frameLocator(WIN); await f.locator('.sc').waitFor(); return Object.assign(f, { p }) }
  const PARTS = { 1: /^(перше|поділка|двоє|повний|файл|у консолі)/, 2: /^(перше|когорта|дозвіл|«Вплив|найдовші|у консолі)/, 3: /^(перше|вікно|кнопка|мало|повна|запис|у консолі)/ }, part = process.env.PART
  let ready = false
  const step = async (t, f) => {
    if (part && !PARTS[part].test(t)) return
    if (part > 1 && !ready && !/^перше/.test(t)) { ready = true; await gm.locator('#file').setInputFiles(FIX); await eventually(async () => (await keys(pl)).includes('k:cohort2'), true); if (part === '3') { await click(pl, 'theme'); await click(gm, 'settings'); await click(gm, 'mode', 'funk'); await click(gm, 'settings'); await eventually(() => pl.locator('.sc.funk').count(), 1) } }
    await f(); console.log('ok', t)
  }
  const eventually = async (f, want) => { let v; for (let i = 0; i < 120; i++) { v = await f(); if (JSON.stringify(v) === JSON.stringify(want)) return; await new Promise(r => setTimeout(r, 50)) } assert.deepEqual(v, want) }
  const both = async (f, want) => { await eventually(() => f(gm), want); await eventually(() => f(pl), want) }
  const row = (f, k) => f.locator(`[data-key="${k}"]`), on = k => f => row(f, k).locator('.p.on').count(), cells = k => f => row(f, k).locator('.p').count()
  const keys = f => f.locator('.scr > *').evaluateAll(a => a.map(x => x.dataset.key)), click = (f, a, k) => f.locator(`[data-a=${a}]${k ? `[data-k="${k}"]` : ''}`).first().click()
  const shot = (f, n) => out && f.locator('.sc').screenshot({ path: `${out}/${n}.png` })
  const room = f => f.p.evaluate(() => JSON.parse(localStorage['fake-room'] || '{}')), put = (f, k, v) => f.p.evaluate(([k, v]) => { const r = JSON.parse(localStorage['fake-room']); if (v === null) delete r[k]; else r[k] = v; localStorage['fake-room'] = JSON.stringify(r); new BroadcastChannel('fake-room').postMessage('room') }, [k, v])
  const gm = await open('?as=gm&reset=1'), pl = await open('?as=Гість')

  await step('перше відкриття: ГМ обирає режим, гравець чекає й потім бачить те саме', async () => {
    assert.equal(await pl.locator('[data-a=start]').count(), 0); assert.match(await pl.locator('.scr').textContent(), /ГМ ще обирає/); await shot(pl, 'start-player')
    await click(gm, 'start', 'classic'); await both(keys, ['tier', 'rep', 'heat', 'want', 'coin', 'xp'])
  })
  await step('поділка, повторний клік, вісім швидких «+»', async () => {
    await row(gm, 'heat').locator('.p').nth(4).click(); await both(on('heat'), 5); await row(pl, 'heat').locator('.p').nth(4).click(); await both(on('heat'), 4)
    for (let i = 0; i < 8; i++) await row(pl, 'rep').locator('[data-a=inc]').click(); await both(on('rep'), 8)
    await row(gm, 'tier').locator('[data-a=hold]').click(); await eventually(() => row(pl, 'tier').locator('.hold').textContent(), 'Вплив: сильний')
  })
  await step('двоє в ту саму мить: різні поля і те саме поле — обидві зміни на місці', async () => {
    await Promise.all([row(gm, 'want').locator('[data-a=inc]').click(), row(pl, 'xp').locator('[data-a=inc]').click()]); await both(on('want'), 1); await both(on('xp'), 1)
    for (let i = 0; i < 3; i++) { await Promise.all([gm, pl].map(f => row(f, 'coin').locator(i < 2 ? '[data-a=inc]' : '[data-a=dec]').evaluate(e => e.click()))); await gm.p.waitForTimeout(3500); assert.deepEqual([await on('coin')(gm), await on('coin')(pl)], [[2, 2], [4, 4], [2, 2]][i], 'раунд ' + i) }
  })
  await step('повний шухер: обоє тиснуть «Скинути, рівень розшуку +1» — розшук +1', async () => {
    await row(gm, 'heat').locator('.p').nth(8).click(); await eventually(() => row(pl, 'heat').locator('[data-a=roll]').textContent(), 'Скинути, рівень розшуку +1'); await shot(gm, 'roll')
    await Promise.all([gm, pl].map(f => row(f, 'heat').locator('[data-a=roll]').evaluate(e => e.click()))); await gm.p.waitForTimeout(3500); await both(on('heat'), 0); await both(on('want'), 2)
  })
  await step('файл: спершу пропонує зберегти поточний, збережений файл повний, заміна приходить усім', async () => {
    assert.equal(await pl.locator('[data-a=fromfile]').count(), 0); await gm.locator('#file').setInputFiles(FIX); await gm.locator('[data-a=replace]').waitFor(); await shot(gm, 'replace')
    const [d] = await Promise.all([gm.p.waitForEvent('download'), click(gm, 'tofile')]); const saved = JSON.parse(fs.readFileSync(await d.path(), 'utf8')); assert.equal(d.suggestedFilename(), 'simple-crew.json'); assert.equal(saved.sheet['n/rep'].f, 8)
    await click(gm, 'replace'); await both(keys, ['tier', 'rep', 'heat', 'want', 'coin', 'xp', 'counter1', 'rule', 'k:cohort1', 'k:cohort2']); await both(f => f.locator('header b').textContent(), 'Night Shift'); await both(on('coin'), 15); await both(cells('rep'), 11)
    await gm.locator('#file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await eventually(() => gm.p.locator('#toast').textContent().then(t => /не файл листа/.test(t)), true)
  })
  await step('когорта: шкода й броня в обох', async () => {
    await row(pl, 'k:cohort1').locator('[data-a=harm]').nth(2).click(); await both(f => row(f, 'k:cohort1').locator('.hs').textContent(), 'Розбита'); await row(gm, 'k:cohort1').locator('[data-a=harm]').nth(2).click(); await both(on('k:cohort1'), 2)
    await row(gm, 'k:cohort2').locator('[data-a=armor]').click(); await eventually(() => row(pl, 'k:cohort2').locator('.sh.on').count(), 1)
  })
  await step('дозвіл, режим, поля — для столу; тема й мова — свої', async () => {
    await click(gm, 'settings'); await click(gm, 'allow'); await eventually(() => pl.locator('.scr button:not(:disabled)').count(), 0); await shot(pl, 'readonly'); await click(gm, 'allow'); await eventually(() => pl.locator('.scr button').count().then(n => n > 9), true)
    const coin = f => row(f, 'coin').locator('.nm').textContent(); await click(gm, 'mode', 'classic'); await eventually(() => pl.locator('.sc.classic').count(), 1); await both(coin, 'Золотий'); await click(gm, 'mode', 'funk'); await eventually(() => pl.locator('.sc.funk').count(), 1); await both(coin, 'Пачки'); await click(gm, 'fieldset', 'blank'); await gm.p.waitForTimeout(700); await both(on('coin'), 15); await both(on('counter1'), 2); await click(gm, 'fieldset', 'mode'); await gm.p.waitForTimeout(500)
    await click(pl, 'theme'); assert.equal(await pl.locator('.sc.light').count(), 1); assert.equal(await gm.locator('.sc.dark').count(), 1); await click(pl, 'settings'); assert.equal(await pl.locator('[data-a=allow],[data-a=mode],[data-a=fieldset],[data-a=fromfile]').count(), 0); assert.equal(await pl.locator('[data-a=tofile]').count(), 1)
    await click(pl, 'lang', 'en'); assert.match(await row(pl, 'heat').textContent(), /Heat/); assert.match(await row(gm, 'heat').textContent(), /Шухер/); await shot(pl, 'settings-player-en'); await click(pl, 'settings'); await shot(pl, 'en'); await click(gm, 'settings')
  })
  await step('«Вплив: слабкий» поруч із кружечками, зі смугою прокрутки й без', async () => {
    const one = async (d, open) => { const v = await gm.locator('[data-key=tier]').evaluate(e => { const b = e.querySelector('.hold').getBoundingClientRect(), p = e.querySelector('.pips').getBoundingClientRect(), r = e.getBoundingClientRect(), h = e.querySelector('.hold'); return { gap: b.left - p.right, over: b.right - r.right, clip: h.scrollWidth - h.clientWidth, bar: e.parentElement.style.overflowY } }); assert.ok(v.gap >= 3 && v.over <= .5 && v.clip <= 0, `${d} ${open} ${JSON.stringify(v)}`); return v.bar }
    await row(gm, 'tier').locator('.hold').click(); await eventually(() => row(gm, 'tier').locator('.hold').textContent(), 'Вплив: слабкий'); const bars = []
    for (const d of ['classic', 'funk']) { bars.push(await one(d, 0)); await click(gm, 'settings'); await click(gm, 'mode', d); await eventually(() => gm.locator('.sc.' + d).count(), 1); bars.push(await one(d, 1)); if (d === 'funk') await shot(gm, 'hold-weak'); await click(gm, 'settings') }
    assert.ok(bars.includes('auto') && bars.includes('hidden'), String(bars))
  })
  await step('найдовші назви не виходять за рядок', async () => {
    const r = await room(gm), k = Object.keys(r).filter(k => /\/[ck]\d$/.test(k))
    for (const [i, s] of ['Електроенергопостачання водонагрівальнообігрівальн', 'Secret maps, and various keys and passcards', 'Щ'.repeat(50)].entries()) if (k[i]) await put(gm, k[i], { ...r[k[i]], r: r[k[i]].r + 1, s })
    await eventually(() => gm.locator('.nm').allTextContents().then(a => a.some(x => /Щ{9}/.test(x))), true); await gm.p.waitForTimeout(200)
    for (const f of [gm, pl]) for (const x of await f.locator('.nm').evaluateAll(a => a.map(e => ({ t: e.textContent, over: e.scrollWidth > e.clientWidth, px: parseFloat(getComputedStyle(e).fontSize) })))) assert.ok(!x.over && x.px >= 13, JSON.stringify(x))
    await shot(gm, 'names')
  })
  await step('вікно на x 778, поруч із Simple Clocks; висота рамки збігається; ×, кнопка й F5 нічого не гублять', async () => {
    const box = await gm.p.locator(WIN).boundingBox(); assert.deepEqual([box.x, box.y, box.width], [778, 56, 320]); assert.ok(box.y + box.height <= 650); await eventually(async () => Math.abs((await gm.p.locator(WIN).boundingBox()).height - await gm.locator('.sc').evaluate(e => e.getBoundingClientRect().height)) <= 1, true); if (out) await gm.p.screenshot({ path: `${out}/room.png` })
    const n = await on('heat')(gm); await row(gm, 'heat').locator('[data-a=inc]').click(); await click(gm, 'close'); await eventually(() => gm.p.locator(WIN).count(), 0); await eventually(() => on('heat')(pl), n + 1)
    await gm.p.click('#ext'); await gm.locator('.sc').waitFor(); await eventually(() => on('heat')(gm), n + 1); await pl.p.reload(); await pl.p.waitForTimeout(400); await pl.p.click('#ext'); await pl.locator('.sc.light').waitFor(); await eventually(() => on('heat')(pl), n + 1)
  })
  await step('кнопка розширення: останній швидкий клік не губиться, вікно можна повернути, доки закривається', async () => {
    const n = await on('heat')(gm); await row(gm, 'heat').locator('.pm').first().click(); await row(gm, 'heat').locator('.pm').first().click(); await gm.p.click('#ext'); await eventually(() => gm.locator('.sc').isVisible(), false)
    await gm.p.waitForTimeout(400); await gm.p.click('#ext'); await eventually(() => gm.locator('.sc').isVisible(), true); await gm.p.waitForTimeout(400); await gm.p.click('#ext'); await eventually(() => gm.p.locator(WIN).count(), 0); await eventually(() => on('heat')(pl), n - 2)
    await gm.p.waitForTimeout(350); await gm.p.click('#ext'); await gm.locator('.sc').waitFor()
  })
  await step('мало місця — смужка; зламаний розділ — «Почати наново» з підтвердженням', async () => {
    let s = 7; const noise = Array.from({ length: 6300 }, () => String.fromCharCode(33 + (s = s * 16807 % 2147483647) % 90)).join(''); await put(gm, NS + '/ab', { v: 1, r: 90, z: noise }); await eventually(() => gm.locator('.warn').count(), 2); await shot(gm, 'warn')
    const x = gm.locator('[data-a=fresh]'); await x.dblclick(); assert.equal(await x.textContent(), 'Точно? Натисни ще раз'); assert.ok((await room(gm))[NS + '/ab'].z); await gm.p.waitForTimeout(450); await x.click(); await both(f => f.locator('.warn').count(), 0)
  })
  await step('повна кімната: зменшити можна, більше — сповіщення', async () => {
    const r = await room(gm), n = Buffer.byteLength(JSON.stringify({ ...r, other: '' })); await put(gm, 'other', 'x'.repeat(15985 - n)); await gm.p.waitForTimeout(200)
    const h = await on('heat')(gm); await row(gm, 'heat').locator('[data-a=dec]').click(); await both(on('heat'), h - 1); await gm.locator('[data-a=settings]').click(); await click(gm, 'mode', 'classic'); await eventually(() => gm.p.locator('#toast').textContent().then(t => /скінчилося місце/.test(t)), true)
    await put(gm, 'other', null); await click(gm, 'settings')
  })
  await step('запис новішої версії: лише перегляд і прохання оновити, запис цілий', async () => { await put(gm, NS + '/k9', { v: 2, нове: 1 }); await both(f => f.locator('.scr button').count(), 0); assert.match(await gm.locator('.warn').textContent(), /новіша версія/); await shot(pl, 'stale'); assert.equal((await room(gm))[NS + '/k9'].v, 2) })
  await step('у консолі немає помилок', async () => assert.deepEqual(errors, []))
  await b.close()
})().catch(e => { console.error(e); process.exit(1) })
