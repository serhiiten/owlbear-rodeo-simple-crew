// Аркуш 840 px: ГМ і гравець у двох вкладках на підробному Owlbear. Запуск — як у e2e.cjs, сервер має працювати.
// Одинадцять незалежних частин, кожна до хвилини; пускати разом: PART=1…11 node tests/browser/sheet.cjs [тека для знімків]   (без PART — усі разом, самі)
const assert = require('node:assert/strict'), path = require('node:path')
const { chromium } = (() => { try { return require('playwright') } catch { return require('playwright-core') } })()
const out = process.argv[2], URL0 = `http://localhost:${process.env.PORT || 5192}/fake/room.html`, FIX = path.join(__dirname, '..', 'fixtures', 'sample-sheet.json')
const NS = require('../../kit.config.json').ns, ANY = 'iframe[name$="/window"]', SHELF = 'iframe[name$="/sheet"]'   // вікно ватаги й полиця, куди лист переїжджає на вузькому екрані

async function table(browser, { width = 1366, height = 650, sheets = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale: 'uk-UA', acceptDownloads: true }), errors = []
  ctx.setDefaultTimeout(8000)
  const open = async q => {
    const p = await ctx.newPage()
    p.on('pageerror', e => errors.push(String(e))); p.on('console', m => m.type() === 'error' && !/favicon/.test(m.location().url) && errors.push(m.text()))
    await p.goto(URL0 + q); await p.click('#ext')
    const t = { p, f: p.frameLocator(ANY).last() }
    await t.f.locator('.sc').waitFor()
    return t
  }
  const gm = await open('?as=gm&reset=1'), pl = await open('?as=Гість')
  await gm.f.locator('#file').setInputFiles(FIX)
  for (const t of [gm, pl]) await t.f.locator('[data-key="k:cohort2"]').waitFor()
  if (sheets) for (const t of [gm, pl]) await expand(t)
  return { ctx, gm, pl, errors }
}
async function expand(t) { await t.f.locator('footer [data-a=big]').click(); t.f = t.p.frameLocator(t.p.viewportSize().width < 1698 ? SHELF : ANY); await t.f.locator('.cols:not([hidden])').waitFor() }
async function collapse(t, how = () => t.f.locator('header [data-a=big]').click()) { await how(); await eventually(() => t.p.locator(SHELF).count(), 0); t.f = t.p.frameLocator(ANY); await t.f.locator('.scr:not([hidden])').waitFor() }
const eventually = async (f, want) => { let v; for (let i = 0; i < 100; i++) { v = await f().catch(e => String(e)); if (JSON.stringify(v) === JSON.stringify(want)) return; await new Promise(r => setTimeout(r, 50)) } assert.deepEqual(v, want) }
const both = async (T, f, want) => { await eventually(() => f(T.gm), want); await eventually(() => f(T.pl), want) }
const at = (t, sec, key) => t.f.locator(`[data-list="${sec}"] > [data-key="${key}"]`), go = (t, k) => t.f.locator(`.tabs [data-k="${k}"]`).click(), a = (l, act, k) => l.locator(`[data-a="${act}"]${k === undefined ? '' : `[data-k="${k}"]`}`)
const form = t => t.f.locator('form'), save = t => form(t).locator('[type=submit]').click(), toast = t => t.p.locator('#toast').textContent()
const keys = sec => t => t.f.locator(`[data-list="${sec}"] > *`).evaluateAll(l => l.map(e => e.dataset.key)), room = t => t.p.evaluate(() => JSON.parse(localStorage['fake-room']))
const put = (t, k, v) => t.p.evaluate(([k, v]) => { const r = JSON.parse(localStorage['fake-room']); if (v === null) delete r[k]; else r[k] = v; localStorage['fake-room'] = JSON.stringify(r); new BroadcastChannel('fake-room').postMessage('room') }, [k, v])
// навмисно зірване завантаження саме пише в консоль
const errors_ok = (T, re) => { T.errors.splice(0, T.errors.length, ...T.errors.filter(e => !re.test(e))) }
const mid = async (t, i) => { const r = await at(t, 'm', i).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2] }
const pull = async (t, path, end = 'up') => { await t.p.mouse.move(...await mid(t, path[0])); await t.p.mouse.down(); for (const i of path.slice(1)) await t.p.mouse.move(...await mid(t, i), { steps: 6 }); if (end === 'esc') await t.p.keyboard.press('Escape'); await t.p.mouse.up() }
const links = t => t.f.locator('button.lk.on').evaluateAll(l => l.map(e => e.dataset.k).sort())
const step = async (t, f) => { await f(); console.log('ok', t) }, shot = (t, n) => out && t.p.screenshot({ path: `${out}/${n}.png` })

const PARTS = {
  async 1(b) {
    const T = await table(b), { gm, pl } = T, val = (id, sel = '.v') => t => at(t, 'n', id).locator(sel).textContent()
    await step('аркуш на x 442, компактне вікно зникає, лічильник клацається в обох', async () => {
      const r = await gm.f.locator('.sc').boundingBox(); assert.deepEqual([r.x, r.y, r.width, r.height], [442, 56, 840, 578])
      await a(at(gm, 'n', 'heat'), 'inc').click(); await both(T, val('heat'), '4 / 9'); await a(at(pl, 'n', 'heat'), 'seg', 0).click(); await both(T, val('heat'), '1 / 9')
      await a(at(gm, 'n', 'hold'), 'holdset', 0).click(); await eventually(() => a(at(pl, 'n', 'hold'), 'holdset', 0).getAttribute('aria-pressed'), 'true')
    })
    await step('територія вкорочує репутацію, сховище закриває пачки', async () => {
      await a(at(gm, 'n', 'rep'), 'turf', 1).click(); await both(T, val('rep'), '2 / 10'); await a(at(pl, 'n', 'coin'), 'vault', -1).click(); await both(T, val('coin'), '8 / 8')
    })
    await step('назва, розмір і «показувати в компактному» — одною формою', async () => {
      await at(gm, 'n', 'heat').locator('.lb').click(); await form(gm).locator('[data-f=s]').fill('Увага'); await form(gm).locator('[data-f=n]').fill('6'); await form(gm).locator('[data-f=p]').uncheck(); await gm.p.keyboard.press('Tab'); await form(gm).locator('[data-f=s]').press('Enter')
      await both(T, val('heat', '.lb'), 'Увага'); await both(T, val('heat'), '1 / 6'); assert.equal(await form(gm).count(), 0)
      assert.equal((await room(gm))[NS + '/n/heat'].p, 0)
    })
    await step('свій лічильник: додати, видалити з другого кліку; лічильник режиму прибрати й повернути', async () => {
      await a(at(pl, 'n', 'new'), 'new').click(); await form(pl).locator('[data-f=s]').fill('Паливо'); await save(pl); await both(T, t => t.f.locator('[data-list=n] .lb', { hasText: 'Паливо' }).count(), 1)
      const x = t => t.f.locator('[data-list=n] > .ct', { hasText: 'Паливо' }), n = await keys('n')(gm); await a(x(gm), 'del').dblclick(); assert.equal(await x(gm).count(), 1); await gm.p.waitForTimeout(400); await a(x(gm), 'del').click(); await both(T, t => x(t).count(), 0); assert.equal((await keys('n')(gm)).length, n.length - 1)
      await at(gm, 'n', 'xp').locator('.lb').click(); await a(form(gm), 'hide').click(); await both(T, t => at(t, 'n', 'xp').count(), 0); assert.match(await toast(gm), /налаштуваннях/)
      await gm.f.locator('header [data-a=settings]').click(); await shot(gm, 'sheet-settings'); await a(gm.f.locator('.set'), 'back', 'xp').click(); await both(T, val('xp'), '3 / 10'); await gm.f.locator('header [data-a=settings]').click()
    })
    await step('годинник: вибрати вид і поділки, клацнути в обох вікнах, перетворити на шкалу й назад', async () => {
      const x = t => t.f.locator('[data-list=n] > .ct', { hasText: 'Варта' }), v = t => x(t).locator('.v').textContent(), pk = (t, f, k) => form(t).locator(`[data-f=${f}][data-k="${k}"]`)
      await a(at(gm, 'n', 'new'), 'new').click(); await form(gm).locator('[data-f=s]').fill('Варта'); await form(gm).locator('[data-f=n]').fill('7'); await pk(gm, 'c', 1).click()
      assert.equal(await form(gm).locator('[data-f=s]').inputValue(), 'Варта'); assert.deepEqual(await form(gm).locator('[data-f=n]').allTextContents(), ['4', '6', '8', '10', '12']); assert.equal(await pk(gm, 'n', 8).getAttribute('aria-pressed'), 'true')
      await pk(gm, 'n', 10).click(); await shot(gm, 'clock-form'); await save(gm); await both(T, v, '0 / 10'); await both(T, t => x(t).locator('.dial').count(), 1)
      await x(pl).locator('.hit').nth(5).click(); await both(T, v, '6 / 10'); await x(gm).locator('.hit').nth(5).click(); await both(T, v, '5 / 10'); await a(x(gm), 'inc').click(); await both(T, v, '6 / 10'); await shot(gm, 'clock')
      await x(gm).locator('.lb').click(); await pk(gm, 'c', 0).click(); await form(gm).locator('input[data-f=n]').fill('7'); await save(gm); await both(T, v, '6 / 7'); await both(T, t => x(t).locator('.dial').count(), 0)
      await x(gm).locator('.lb').click(); await pk(gm, 'c', 1).click(); await save(gm); await both(T, v, '6 / 8'); await both(T, t => x(t).locator('.dial').count(), 1)
    })
    await step('згорнути: компактне на x 778 без «Уваги», свіжий клік не загублено; × закриває все', async () => {
      await a(at(gm, 'n', 'want'), 'inc').click(); await collapse(gm); assert.equal(await gm.p.locator(ANY).evaluate(e => e.offsetLeft), 778); await eventually(() => gm.f.locator('.scr [data-key=want] .p.on').count(), 2); assert.equal(await gm.f.locator('.scr [data-key=heat]').count(), 0)
      await pl.f.locator('header [data-a=close]').click(); await eventually(() => pl.p.locator(SHELF).count(), 0); await eventually(() => pl.p.locator(ANY).count(), 0)
    })
    return T
  },
  async 2(b) {
    const T = await table(b), { gm, pl } = T, text = i => t => at(t, 'm', i).locator('.cn').textContent()
    await step('правка в квадраті: Enter і клік деінде зберігають, Esc скасовує', async () => {
      await at(gm, 'm', 12).locator('.c').click(); await gm.p.keyboard.type('Маяк'); await gm.p.keyboard.press('Enter'); await both(T, text(12), 'Маяк')
      await at(gm, 'm', 13).locator('.c').click(); await gm.p.keyboard.type('Млин'); await gm.p.keyboard.press('Tab'); await gm.p.keyboard.type('Стоїть'); await a(at(gm, 'm', 14), 'own').click(); await both(T, text(13), 'Млин'); await both(T, t => at(t, 'm', 13).locator('.cb').textContent(), 'Стоїть'); await both(T, t => a(at(t, 'm', 14), 'own').getAttribute('aria-pressed'), 'true')
      await at(gm, 'm', 12).locator('.c').click(); await gm.p.keyboard.type(' ні'); await gm.p.keyboard.press('Escape'); await gm.p.waitForTimeout(100); assert.equal(await text(12)(gm), 'Маяк')
    })
    await step('чужі зміни не чіпають квадрата, у якому пишуть; обидві правки лишаються', async () => {
      await at(gm, 'm', 12).locator('.c').click(); await gm.p.keyboard.type(' старий'); await a(at(pl, 'm', 12), 'own').click(); await eventually(() => at(gm, 'm', 12).getAttribute('class'), 'cell on ed'); assert.equal(await at(gm, 'm', 12).locator('textarea').first().inputValue(), 'Маяк старий')
      await gm.p.keyboard.type('!'); await at(gm, 'n', 'tier').locator('.v').click(); await both(T, text(12), 'Маяк старий!'); await both(T, t => at(t, 'm', 12).getAttribute('class'), 'cell on')
    })
    await step('лігво одне: нове знімає старе', async () => { await a(at(pl, 'm', 5), 'lair').click(); await both(T, t => t.f.locator('.cell.lair').evaluateAll(l => l.map(e => e.dataset.key + e.textContent.trim())), ['5База']) })
    await step('бюджет скінчився: квадрат лишається відкритим із текстом, вікно каже чому', async () => {
      let s = 7; const noise = Array.from({ length: 6300 }, () => String.fromCharCode(33 + (s = s * 16807 % 2147483647) % 90)).join('')
      await put(gm, NS + '/k9', { v: 1, r: 1, w: 'zzzz', u: 'zzzzzzz', t: 9, s: 'x', z: noise }); await eventually(() => gm.f.locator('.warn').count(), 1); await at(gm, 'm', 15).locator('.c').click()
      const long = Array.from({ length: 500 }, () => String.fromCharCode(0x430 + (s = s * 16807 % 2147483647) % 32)).join(''); for (const i of [15, 16, 17, 18]) { await at(gm, 'm', i).locator('.c, textarea').first().click(); await at(gm, 'm', i).locator('[data-c=d]').fill(long.slice(i) + long.slice(0, i) + i); await gm.p.keyboard.press('Enter'); await gm.p.waitForTimeout(100); if (await gm.f.locator('.cell.ed').count()) break }
      const ed = gm.f.locator('.cell.ed'); assert.equal(await ed.count(), 1); assert.match(await toast(gm), /Лист заповнено/); assert.ok((await ed.locator('[data-c=d]').inputValue()).length > 400)
      await put(gm, NS + '/k9', null); await eventually(() => gm.f.locator('.warn').count(), 0); await ed.locator('[data-c=d]').press('Enter'); await eventually(() => gm.f.locator('.cell.ed').count(), 0)
    })
    return T
  },
  async 5(b) {
    const T = await table(b), { gm, pl } = T, text = i => t => at(t, 'm', i).locator('.cn').textContent()
    await step('зв’язки: протягнути через кілька, крок назад, Esc, клік прибирає; короткий рух — це клік', async () => {
      const l0 = ['d1', 'r0', 'r6', 'r7']; await both(T, links, l0)
      await pull(gm, [10, 11, 12]); await both(T, links, [...l0, 'r10', 'r11'].sort()); assert.equal(await gm.f.locator('.cell.ed').count(), 0, 'після протягування квадрат не відкривається')
      await pull(gm, [13, 14, 13, 8]); await both(T, links, [...l0, 'r10', 'r11', 'd8'].sort()); await pull(gm, [3, 4], 'esc'); await gm.p.waitForTimeout(150); assert.equal((await links(gm)).includes('r3'), false); assert.equal(await gm.f.locator('.cell.ed,.draw,.src').count(), 0)
      await a(gm.f.locator('.cols'), 'link', 'r10').click(); await both(T, links, [...l0, 'r11', 'd8'].sort()); await a(pl.f.locator('.cols'), 'link', 'r3').focus(); await pl.p.keyboard.press('Enter'); await both(T, t => links(t).then(l => l.includes('r3')), true)
      const [x, y] = await mid(gm, 9); await gm.p.mouse.move(x, y); await gm.p.mouse.down(); await gm.p.mouse.move(x + 3, y + 2); await gm.p.mouse.up(); await eventually(() => gm.f.locator('.cell.ed').count(), 1); await gm.p.keyboard.press('Escape'); await shot(gm, 'sheet-map')
    })
    await step('розмір: 3–5 окремо, сховане ціле, вікно про це каже', async () => {
      const size = (t, f, k) => t.f.locator(`[data-a=size][data-f=${f}][data-k="${k}"]`).click(), n = t => t.f.locator('.cell').count()
      await size(gm, 'cols', 3); await both(T, n, 12); await size(pl, 'rows', 3); await both(T, n, 9); await both(T, t => t.f.locator('[data-list=mf]').textContent(), 'Частину поля сховано, записи в ній збережено.'); await size(gm, 'cols', 5); await size(gm, 'rows', 5); await both(T, n, 25); await both(T, text(8), 'Нічний клуб'); await both(T, t => links(t).then(l => l.length), 7); assert.equal(await gm.f.locator('[data-list=mf] > *').count(), 0)
    })
    return T
  },
  async 3(b) {
    const T = await table(b), { gm, pl } = T
    await step('когорта: створити, змінити, видалити; шкода й броня', async () => {
      for (const t of [gm, pl]) await go(t, 'k')
      await gm.f.locator('[data-list=k] [data-a=new]').click(); await form(gm).locator('[data-f=s]').fill('Круки'); await form(gm).locator('[data-f=y]').fill('Стеження'); await a(form(gm), 'pk', 0).click(); await form(gm).locator('[data-f=e]').check(); await form(gm).locator('[data-f=d]').fill('Бачать усе'); await shot(gm, 'sheet-form'); await save(gm)
      const card = t => t.f.locator('.co', { hasText: 'Круки' }); await both(T, t => card(t).locator('p').allTextContents(), ['Експерт · Стеження · Елітна', 'Бачать усе'])
      await a(card(pl), 'harm', 2).click(); await a(card(pl), 'armor').click(); await both(T, t => card(t).locator('.harm .on').count(), 2); await both(T, t => card(t).locator('.hold.on').count(), 1)
      await a(card(gm), 'edit').click(); await form(gm).locator('[data-f=d]').fill('Бачать майже все'); await a(at(pl, 'k', await card(pl).getAttribute('data-key')), 'harm', 3).click(); await gm.p.waitForTimeout(1200); await save(gm); await both(T, t => card(t).locator('p').last().textContent(), 'Бачать майже все'); await both(T, t => card(t).locator('.harm .on').count(), 3)
      await a(card(gm), 'del').click(); await gm.p.waitForTimeout(400); await a(card(gm), 'del').click(); await both(T, t => card(t).count(), 0)
    })
    await step('списки: додати, позначки, зірка, статус від −3 до +3, двоє правлять різне', async () => {
      for (const t of [gm, pl]) await go(t, 'lists')
      await gm.f.locator('[data-list=up] [data-a=new]').click(); await form(gm).locator('[data-f=s]').fill('Дзвін'); await a(form(gm), 'pk', 4).click(); await save(gm); const it = (t, s) => t.f.locator('.it', { hasText: s }); await a(it(pl, 'Дзвін'), 'box', 2).click(); await both(T, t => it(t, 'Дзвін').locator('.on').count(), 3)
      await a(it(gm, 'Орест'), 'star').click(); await both(T, t => it(t, 'Орест').locator('.star.on').count(), 1); for (let i = 0; i < 2; i++) await a(it(gm, 'Портова варта'), 'stat', -1).click({ timeout: i ? 500 : 8000 }).catch(() => {}); await both(T, t => it(t, 'Портова варта').locator('.fs b').textContent(), '−3'); assert.equal(await a(it(gm, 'Портова варта'), 'stat', -1).isDisabled(), true)
      await a(it(gm, 'Тихі кроки'), 'edit').click(); await a(it(pl, 'Запасний вихід'), 'edit').click(); await form(gm).locator('[data-f=d]').fill('Правка А'); await form(pl).locator('[data-f=d]').fill('Правка Б'); await Promise.all([save(gm), save(pl)]); await gm.p.waitForTimeout(3500); await both(T, t => t.f.locator('[data-list=ab] .it p').allTextContents().then(l => l.slice(0, 2)), ['Правка А', 'Правка Б'])
    })
    return T
  },
  async 6(b) {
    const T = await table(b), { gm, pl } = T
    await step('записи, своя назва поля й вільні нотатки', async () => {
      for (const t of [gm, pl]) await go(t, 'i')
      await a(at(gm, 'i', 'gname'), 'edit').click(); await form(gm).locator('[data-f=s]').fill('Нічна зміна'); await save(gm); await both(T, t => t.f.locator('header b').textContent(), 'Нічна зміна')
      await a(at(gm, 'i', 'ctype'), 'edit').click(); await gm.p.keyboard.type('Крадії'); await gm.p.keyboard.press('Enter'); await both(T, t => t.f.locator('header b small').textContent(), 'Крадії'); assert.equal(await gm.f.locator('.tabs [data-k=i]').textContent(), 'Основа')
      await a(at(gm, 'i', 'hunt'), 'edit').click(); await form(gm).locator('[data-f=l]').fill('Район'); await save(gm); await both(T, t => at(t, 'i', 'hunt').locator('small').textContent(), 'Район')
      await pl.f.locator('[data-list=nt] [data-a=new]').click(); await form(pl).locator('[data-f=s]').fill('Тригер'); await form(pl).locator('[data-f=d]').fill('Раз на гру'); await save(pl); await both(T, t => t.f.locator('[data-list=nt] .it', { hasText: 'Тригер' }).locator('p').textContent(), 'Раз на гру'); await shot(gm, 'sheet-info')
    })
    await step('чернетка: незбережена форма переживає згортання й не дає відкрити іншу; видалений запис створюється наново', async () => {
      await a(gm.f.locator('[data-list=nt] .it', { hasText: 'Тригер' }), 'edit').click(); await form(gm).locator('[data-f=d]').fill('Чернетка'); await go(gm, 'lists'); await a(gm.f.locator('.it', { hasText: 'Човен' }), 'edit').click(); assert.match(await toast(gm), /Спершу збережи/); assert.equal(await form(gm).locator('[data-f=d]').inputValue(), 'Чернетка')
      await collapse(gm); await expand(gm); assert.equal(await form(gm).locator('[data-f=d]').inputValue(), 'Чернетка')
      const x = pl.f.locator('[data-list=nt] .it', { hasText: 'Тригер' }); await a(x, 'del').click(); await pl.p.waitForTimeout(400); await a(x, 'del').click(); await eventually(async () => (await keys('nt')(gm)).join(), 'h,ntitem1,form'); await save(gm); assert.match(await toast(gm), /уже видалили/); await save(gm); await both(T, t => t.f.locator('[data-list=nt] .it', { hasText: 'Тригер' }).locator('p').textContent(), 'Чернетка')
    })
    await step('готові удосконалення «Класики»: клік в обох, другий клік знімає, у ’68 лишаються позначені', async () => {
      const on = id => t => t.f.locator(`[data-list=up] [data-key=${id}] .p.on`).count(), box = (t, id, i) => t.f.locator(`[data-list=up] [data-key=${id}] .p`).nth(i).click(), mode = async k => { await gm.f.locator('header [data-a=settings]').click(); await a(gm.f.locator('.set'), 'mode', k).click(); await gm.f.locator('header [data-a=settings]').click() }
      await mode('classic'); for (const t of [gm, pl]) await go(t, 'lists'); await both(T, t => t.f.locator('[data-list=up] .u[data-key]').count(), 18)
      await Promise.all([box(gm, 'upvault', 1), box(pl, 'upmastery', 2)]); await gm.p.waitForTimeout(3500); await both(T, on('upvault'), 2); await both(T, on('upmastery'), 3); await box(pl, 'upvault', 1); await both(T, on('upvault'), 1); await shot(gm, 'ready')
      await mode('funk'); await both(T, t => t.f.locator('[data-list=up] .u[data-key]').count(), 2); await box(gm, 'upvault', 0); await both(T, t => t.f.locator('[data-list=up] .u[data-key]').count(), 1)
    })
    await step('дозвіл вимкнено: гравець лише дивиться, усі вкладки читаються', async () => {
      await gm.f.locator('header [data-a=settings]').click(); await gm.f.locator('[data-a=allow]').uncheck(); await eventually(() => pl.f.locator('.pane button, .pane input, .pane textarea').count(), 0)
      for (const k of ['m', 'k', 'lists', 'i']) { await go(pl, k); assert.equal(await pl.f.locator('.panel button').count(), 0, k); assert.ok((await pl.f.locator('.panel').textContent()).length > 20, k) } await shot(pl, 'sheet-readonly')
    })
    return T
  },
  async 4(b) {
    const T = await table(b, { width: 2007, height: 1083, sheets: false }), { gm, pl } = T
    await step('2007 px: аркуш на x 778, Simple Clocks видно поруч, вікно вищає за вмістом', async () => {
      const box = () => gm.p.locator(ANY).evaluateAll(l => l.filter(e => e.offsetHeight > 9).map(e => [e.offsetLeft, e.offsetWidth])); await expand(gm); await eventually(box, [[778, 840]]); await gm.p.waitForTimeout(200)
      const h = await gm.p.locator(ANY).evaluate(e => e.offsetHeight); assert.ok(h > 578 && h <= 1011, String(h)); assert.equal(await gm.f.locator('.panel').evaluate(e => e.scrollHeight <= e.clientHeight), true); await shot(gm, 'sheet-2007')
      await collapse(gm); await eventually(box, [[778, 320]]); await gm.f.locator('.scr [data-key=heat]').waitFor(); await expand(gm); await eventually(box, [[778, 840]])
    })
    await step('режим міняє дизайн, поля й назви разом; своє лишається', async () => {
      await expand(pl)
      const lb = id => t => at(t, 'n', id).locator('.lb').textContent(), lair = t => t.f.locator('.cell.lair .cn').textContent(); await both(T, lb('coin'), 'Пачки'); await both(T, lair, 'База'); await go(gm, 'i')
      const names = ['Назва ватаги', 'Тип ватаги', 'Репутація', 'База', 'Мисливські угіддя', 'Улюблені справи', 'Хазяїн району'], labels = () => gm.f.locator('.inf small').allTextContents(); assert.deepEqual(await labels(), names)
      await at(gm, 'n', 'want').locator('.lb').click(); await form(gm).locator('[data-f=s]').fill('Пачки справ'); await save(gm); await gm.f.locator('header [data-a=settings]').click(); await a(gm.f.locator('.set'), 'mode', 'classic').click()
      await both(T, lb('coin'), 'Золотий'); await eventually(() => lair(pl), 'Лігво'); await both(T, lb('want'), 'Пачки справ'); await eventually(labels, names.map(x => x === 'База' ? 'Лігво' : x)); await both(T, t => t.f.locator('.sc.classic').count(), 1); assert.equal(await at(gm, 'n', 'anger').count(), 0); assert.equal(await pl.f.locator('.cell').count(), 20, 'поле не зменшилося')
      await a(gm.f.locator('.set'), 'fieldset', 'blank').click(); await both(T, t => at(t, 'n', 'coin').count(), 1); await a(gm.f.locator('.set'), 'fieldset', 'mode').click(); await a(gm.f.locator('.set'), 'lang', 'en').click(); await eventually(() => lb('coin')(gm), 'Coin'); await a(gm.f.locator('.set'), 'mode', 'funk').click(); await eventually(() => lb('coin')(gm), 'Stacks'); await eventually(() => gm.f.locator('.inf small').nth(3).textContent(), 'Base')
    })
    return T
  },
  // вади, які знайшла ревізія: кожна губила текст або клік
  async 7(b) {
    const T = await table(b), { gm, pl } = T, d = t => form(t).locator('[data-f=d]'), kill = async (t, sec, s) => { const x = t.f.locator(`[data-list=${sec}] .it`, { hasText: s }); await a(x, 'del').click(); await t.p.waitForTimeout(400); await a(x, 'del').click() }
    await step('Esc поза формою згортає аркуш, але тексту не стирає', async () => {
      await go(gm, 'lists'); await go(pl, 'lists'); await a(gm.f.locator('.it', { hasText: 'Чужа школа' }), 'edit').click(); await d(gm).fill('Довга нотатка'); await go(gm, 'm'); await collapse(gm, () => gm.p.keyboard.press('Escape')); await expand(gm); await go(gm, 'lists'); assert.equal(await d(gm).inputValue(), 'Довга нотатка')
    })
    await step('чуже видалення й зміна режиму посеред набору: жодна літера не губиться', async () => {
      await d(gm).fill(''); await gm.p.keyboard.type('Перша половина'); await kill(pl, 'ab', 'Тихі кроки'); await eventually(() => gm.f.locator('.it', { hasText: 'Тихі кроки' }).count(), 0); await gm.p.keyboard.type(' друга'); assert.equal(await d(gm).inputValue(), 'Перша половина друга')
      await save(gm); await a(pl.f.locator('.it', { hasText: 'Орест' }), 'edit').click(); await pl.p.keyboard.press('Home'); await pl.p.keyboard.type('Пан'); await gm.f.locator('header [data-a=settings]').click(); await a(gm.f.locator('.set'), 'mode', 'classic').click(); await eventually(() => pl.f.locator('.sc.classic').count(), 1); await pl.p.keyboard.type(' '); assert.match(await form(pl).locator('[data-f=s]').inputValue(), /^Пан Орест/); await form(pl).locator('[data-f=s]').press('Escape'); await gm.f.locator('header [data-a=settings]').click()
    })
    await step('порожня нова форма не блокує інших і запису не створює; Enter кілька разів — один запис', async () => {
      await go(gm, 'i'); const n = () => gm.f.locator('[data-list=nt] .it').count(), n0 = await n(); await gm.f.locator('[data-list=nt] [data-a=new]').click(); await a(at(gm, 'i', 'hunt'), 'edit').click(); assert.equal(await form(gm).locator('[data-f=l]').count(), 1); await gm.p.keyboard.press('Escape')
      await gm.f.locator('[data-list=nt] [data-a=new]').click(); await gm.p.keyboard.type('Один'); for (let i = 0; i < 4; i++) await gm.p.keyboard.press('Enter'); await gm.p.waitForTimeout(200); assert.equal(await n(), n0 + 1)
    })
    await step('два записи поспіль і одразу F5: обидва дійшли', async () => {
      const add = async s => { if (!await form(gm).count()) await gm.f.locator('[data-list=nt] [data-a=new]').click(); await form(gm).locator('[data-f=s]').fill(s); await save(gm) }
      await add('Перший'); await add('Другий'); await gm.p.waitForTimeout(500); await gm.p.goto(URL0 + '?as=gm'); await gm.p.waitForTimeout(300); await gm.p.click('#ext'); gm.f = gm.p.frameLocator(ANY); await go(pl, 'i')
      await eventually(() => pl.f.locator('[data-list=nt] h4').allTextContents().then(l => ['Один', 'Перший', 'Другий'].map(s => l.filter(x => x === s).length)), [1, 1, 1])
    })
    return T
  },
  async 8(b) {
    const T = await table(b), { gm, pl } = T, text = i => t => at(t, 'm', i).locator('.cn').textContent()
    await step('поле зменшили посеред набору: квадрат лишається у правці й набирається далі', async () => {
      await at(gm, 'm', 6).locator('.c').click(); await gm.p.keyboard.type(' один'); await pl.f.locator('[data-a=size][data-f=cols][data-k="3"]').click(); await eventually(() => gm.f.locator('.cell').count(), 12); await gm.p.keyboard.type(' два'); await gm.p.keyboard.press('Enter'); await both(T, text(6), 'Склад один два')
      await pl.f.locator('[data-a=size][data-f=cols][data-k="5"]').click(); await eventually(() => gm.f.locator('.cell').count(), 20); await at(gm, 'm', 9).locator('.c').click(); await gm.p.keyboard.type('Сховок'); await pl.f.locator('[data-a=size][data-f=cols][data-k="4"]').click(); await gm.p.waitForTimeout(3500); await pl.f.locator('[data-a=size][data-f=cols][data-k="5"]').click(); await both(T, text(9), 'Сховок')
    })
    await step('клік по зв’язку квадрата, у якому пишуть: зв’язок є в обох, текст збережено', async () => {
      await at(gm, 'm', 12).locator('.c').click(); await gm.p.keyboard.type('Маяк'); await a(gm.f.locator('.cols'), 'link', 'r12').click(); await both(T, t => links(t).then(l => l.includes('r12')), true); await both(T, text(12), 'Маяк'); assert.equal(await gm.f.locator('.cell.ed').count(), 0)
    })
    await step('протягнуті зв’язки не губляться, коли двоє пишуть водночас, а один зв’язок одразу прибрали', async () => {
      await gm.p.waitForTimeout(2700); await gm.p.mouse.move(...await mid(gm, 15)); await gm.p.mouse.down(); for (const i of [16, 17, 18]) await gm.p.mouse.move(...await mid(gm, i), { steps: 5 }); await Promise.all([gm.p.mouse.up(), a(at(pl, 'm', 19), 'own').evaluate(e => e.click())]); await a(gm.f.locator('.cols'), 'link', 'r17').click(); await gm.p.waitForTimeout(6000)
      await both(T, t => links(t).then(l => l.filter(k => /^r1[567]$/.test(k))), ['r15', 'r16']); await both(T, t => a(at(t, 'm', 19), 'own').getAttribute('aria-pressed'), 'true')
    })
    await step('порожній лист: лічильник на нулі лишається; два кліки «Згорнути» — одне вікно', async () => {
      await gm.f.locator('header [data-a=settings]').click(); await a(gm.f.locator('.set'), 'fieldset', 'blank').click(); await a(at(gm, 'n', 'heat'), 'seg', 0).click(); await a(at(gm, 'n', 'heat'), 'dec').click(); await both(T, t => at(t, 'n', 'heat').locator('.v').textContent(), '0 / 9')
      await gm.f.locator('header [data-a=big]').evaluate(e => { e.click(); e.click() }).catch(() => {}); await gm.p.waitForTimeout(1500); assert.deepEqual([await gm.p.locator(ANY).count(), await gm.p.locator(SHELF).count()], [1, 0])
    })
    return T
  },
  // F5 одразу після збереження: текст або доходить, або чекає у формі
  async 9(b) {
    const T = await table(b), { gm, pl } = T; for (const t of [gm, pl]) await go(t, 'i')
    const edit = async (t, s, text) => { await a(t.f.locator('.it', { hasText: s }), 'edit').click(); await form(t).locator('[data-f=d]').fill(text); await save(t) }, add = async (t, s) => { await t.f.locator('[data-list=nt] [data-a=new]').click(); await form(t).locator('[data-f=s]').fill(s); await save(t) }
    const f5 = async (t, as) => { await t.p.goto(URL0 + '?as=' + as); await t.p.waitForTimeout(300) }, back = async t => { await t.p.click('#ext'); t.f = t.p.frameLocator(ANY); await t.f.locator('.scr [data-key=heat]').waitFor() }, names = t => t.f.locator('[data-list=nt] h4').allTextContents().then(l => l.filter(x => /^F5/.test(x)).sort()), note = t => t.f.locator('[data-list=nt] .it', { hasText: 'Домовленість' }).locator('p').textContent()
    await step('двоє зберегли водночас, один одразу F5: обидва записи на місці', async () => {
      for (const [t, s] of [[gm, 'F5 ГМ'], [pl, 'F5 гість']]) { await t.f.locator('[data-list=nt] [data-a=new]').click(); await form(t).locator('[data-f=s]').fill(s) }
      await Promise.all([gm, pl].map(t => form(t).locator('[type=submit]').evaluate(e => e.click()))); await gm.p.waitForTimeout(600); await f5(gm, 'gm'); await back(gm); await eventually(() => names(pl), ['F5 ГМ', 'F5 гість'])
    })
    await step('F5, поки дозволу немає: текст чекає й доходить, коли дозвіл повернуто', async () => {
      await add(pl, 'F5 один'); await add(pl, 'F5 два'); await pl.p.waitForTimeout(100); await f5(pl, 'Гість'); await gm.f.locator('header [data-a=settings]').click(); await gm.f.locator('[data-a=allow]').uncheck(); await gm.p.waitForTimeout(1200); await back(pl); await pl.p.waitForTimeout(500); await gm.f.locator('[data-a=allow]').check()
      await expand(gm); await go(gm, 'i'); await eventually(() => names(gm), ['F5 ГМ', 'F5 гість', 'F5 два', 'F5 один']); await gm.f.locator('header [data-a=settings]').click(); await expand(pl); await go(pl, 'i')
    })
    await step('F5, а запис тим часом змінив інший: його правка ціла, свій текст чекає у формі', async () => {
      await edit(gm, 'Домовленість', 'перша'); await edit(gm, 'Домовленість', 'текст ГМа'); await gm.p.waitForTimeout(100); await f5(gm, 'gm'); await pl.p.waitForTimeout(3000); await edit(pl, 'Домовленість', 'новіше гостя'); await pl.p.waitForTimeout(1200); await back(gm); await eventually(() => toast(gm).then(t => /чекає у формі/.test(t)), true)
      await expand(gm); assert.equal(await form(gm).locator('[data-f=d]').inputValue(), 'текст ГМа'); assert.equal(await note(pl), 'новіше гостя'); await save(gm); await eventually(() => note(pl), 'текст ГМа')
    })
    await step('щойно створене й видалене після F5 не воскресає', async () => {
      await go(gm, 'i'); await add(gm, 'F5 зайве'); const it = gm.f.locator('.it', { hasText: 'F5 зайве' }); await a(it, 'del').click(); await a(it, 'del').click(); await eventually(() => names(gm).then(l => l.includes('F5 зайве')), false)
      await gm.p.waitForTimeout(300); await f5(gm, 'gm'); await back(gm); await gm.p.waitForTimeout(1200); await eventually(() => names(pl), ['F5 ГМ', 'F5 гість', 'F5 два', 'F5 один'])
    })
    await step('F5 без дозволу, аркуш розгорнуто до повернення дозволу: текст доходить', async () => {
      await add(pl, 'F5 три'); await add(pl, 'F5 чотири'); await pl.p.waitForTimeout(100); await f5(pl, 'Гість'); await gm.f.locator('header [data-a=settings]').click(); await gm.f.locator('[data-a=allow]').uncheck(); await gm.p.waitForTimeout(1200)
      await back(pl); await expand(pl); await pl.p.waitForTimeout(500); await go(pl, 'i'); await gm.f.locator('[data-a=allow]').check(); await eventually(() => names(pl), ['F5 ГМ', 'F5 гість', 'F5 два', 'F5 один', 'F5 три', 'F5 чотири'])
    })
    return T
  },
  // живі вади вікна (2026-12-24): шар, висота, невидима рамка
  async 10(b) {
    const T = await table(b, { sheets: false }), { gm, pl } = T, hit = (t, x, y) => t.p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e.name?.split('/').pop() || e.id || e.tagName }, [x, y])
    await step('Simple Clocks над нашим вікном: аркуш усе одно зверху, після «Згорнути» й Esc нічого невидимого не лишається', async () => {
      for (const t of [gm, pl]) await t.p.evaluate(() => document.body.classList.add('top'))
      await expand(gm); assert.equal(await hit(gm, 500, 100), 'sheet'); await a(at(gm, 'n', 'heat'), 'inc').click()
      await gm.f.locator('header [data-a=big]').click(); await eventually(() => hit(gm, 500, 100), 'clocks'); assert.equal(await hit(gm, 700, 640), 'BODY'); gm.f = gm.p.frameLocator(ANY); await gm.f.locator('.scr [data-key=heat]').waitFor()
      await expand(gm); await collapse(gm, () => gm.p.keyboard.press('Escape')); assert.equal(await hit(gm, 500, 100), 'clocks')
    })
    await step('Owlbear сам закрив аркуш: лист вертається в компактне вікно, набране в квадраті й формі ціле', async () => {
      await expand(gm); await go(gm, 'i'); await gm.f.locator('[data-list=nt] [data-a=new]').click(); await form(gm).locator('[data-f=s]').fill('Недописане'); await go(gm, 'm'); await at(gm, 'm', 8).locator('.c').click(); await gm.p.keyboard.type('Причал')
      await collapse(gm, () => gm.p.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))); await expand(pl); await eventually(() => at(pl, 'm', 8).locator('.cn').textContent().then(x => /Причал/.test(x)), true)
      await expand(gm); await go(gm, 'i'); assert.equal(await form(gm).locator('[data-f=s]').inputValue(), 'Недописане'); await a(form(gm), 'cancel').click()
    })
    await step('× після кліку: рамка стискається до 2 px, поки дописує; кнопка розширення одразу повертає вікно', async () => {
      await a(at(gm, 'n', 'heat'), 'inc').click(); await gm.f.locator('header [data-a=close]').click(); await eventually(() => gm.p.locator(ANY).evaluate(e => e.offsetHeight), 2); assert.equal(await gm.p.locator(SHELF).count(), 0)
      await gm.p.click('#ext'); gm.f = gm.p.frameLocator(ANY); await gm.f.locator('.scr [data-key=heat]').waitFor(); await eventually(() => gm.p.locator(ANY).evaluate(e => e.offsetHeight > 300), true)
    })
    await step('файл з аркуша: зберегти й відкрити', async () => {
      await expand(gm); await gm.f.locator('header [data-a=settings]').click(); const [d] = await Promise.all([gm.p.waitForEvent('download'), a(gm.f.locator('.set'), 'tofile').click()]); assert.match(d.suggestedFilename(), /\.json$/)
      const [c] = await Promise.all([gm.p.waitForEvent('filechooser'), a(gm.f.locator('.set'), 'fromfile').click()]); await c.setFiles(FIX); await gm.f.locator('[data-a=replace]').waitFor(); await collapse(gm)
    })
    await step('2007 px: висота за вмістом одразу після зміни ширини, кнопку «Відкрити аркуш» видно з довгими назвами', async () => {
      const long = 'Порозуміння з контрабандистами '.repeat(4).slice(0, 99); await gm.f.locator('[data-a=cancel]').click().catch(() => {}); await gm.p.setViewportSize({ width: 2007, height: 1083 }); await gm.p.waitForTimeout(200)
      const h = () => gm.p.locator(ANY).evaluate(e => e.offsetHeight), fits = () => gm.f.locator('.sc').evaluate(e => [e.getBoundingClientRect().bottom <= innerHeight + 1, Math.abs(e.getBoundingClientRect().height - innerHeight) <= 1])
      await expand(gm); await gm.p.waitForTimeout(700); const big = await h(); assert.ok(big < 1000, 'на всю висоту: ' + big); assert.ok(await gm.f.locator('.left').evaluate(e => e.offsetWidth - e.clientWidth) <= 3, 'смуга зліва, хоч усе влазить'); assert.deepEqual(await fits(), [true, true]); await collapse(gm)
      const r = await room(gm); r[NS + '/n/heat'] = { ...r[NS + '/n/heat'], s: long }; r[NS + '/n/rep'] = { ...r[NS + '/n/rep'], s: long }; for (const k of ['heat', 'rep']) await put(gm, NS + '/n/' + k, r[NS + '/n/' + k]); await gm.p.waitForTimeout(600)
      const h0 = await h(); await expand(gm); await gm.p.waitForTimeout(700)
      await collapse(gm); await gm.p.waitForTimeout(700); assert.equal(await h(), h0); assert.deepEqual(await fits(), [true, true]); const f = await gm.f.locator('footer [data-a=big]').boundingBox(), w = await gm.p.locator(ANY).boundingBox(); assert.ok(f.y + f.height <= w.y + w.height)
    })
    await step('біля короткої назви ватаги немає смужки прокрутки', async () => {
      for (const w of [1366, 2007]) { await gm.p.setViewportSize({ width: w, height: 1000 }); assert.deepEqual(await gm.f.locator('header b').evaluate(e => [getComputedStyle(e).overflowY, e.offsetWidth - e.clientWidth]), ['hidden', 0]) }
    })
    return T
  },
  // полиця вантажиться повільно чи не вантажиться; вікно браузера звужують
  async 11(b) {
    const T = await table(b, { sheets: false }), { gm, pl } = T, count = async t => [await t.p.locator(ANY).count(), await t.p.locator(SHELF).count()]
    await step('× з клавіатури, поки полиця вантажиться: невидимої рамки не лишається, наступний аркуш відкривається', async () => {
      await gm.p.route('**/shelf.html*', async r => { await new Promise(ok => setTimeout(ok, 1200)); await r.continue().catch(() => {}) })
      await gm.f.locator('footer [data-a=big]').evaluate(e => { e.click(); setTimeout(() => e.ownerDocument.querySelector('header [data-a=close]').click(), 100) }); await gm.p.waitForTimeout(400); assert.equal((await count(gm))[1], 0); await eventually(() => count(gm), [0, 0])
      await gm.p.unroute('**/shelf.html*'); await gm.p.click('#ext'); gm.f = gm.p.frameLocator(ANY); await expand(gm); await collapse(gm)
    })
    await step('полиця не завантажилась: вікно на місці й каже, що аркуш не відкрився', async () => {
      await pl.p.route('**/shelf.html*', r => r.abort()); await pl.f.locator('footer [data-a=big]').click(); await pl.p.waitForTimeout(8300); await eventually(() => toast(pl), 'Аркуш не відкрився. Спробуй ще раз.'); assert.deepEqual(await count(pl), [1, 0]); await pl.p.unroute('**/shelf.html*'); await expand(pl)
    })
    await step('широке вікно звузили з відкритим аркушем: згорнувся, форма ціла, на вузькому відкривається над усім; лише нижче — висота за екраном', async () => {
      await gm.p.setViewportSize({ width: 2007, height: 1083 }); await gm.p.waitForTimeout(1300); await expand(gm); await go(gm, 'i'); await gm.f.locator('[data-list=nt] [data-a=new]').click(); await form(gm).locator('[data-f=s]').fill('Недописане')
      await gm.p.setViewportSize({ width: 1800, height: 620 }); await eventually(() => gm.f.locator('.sc').evaluate(e => e.getBoundingClientRect().height <= innerHeight + 1 && innerHeight <= 548), true); assert.equal(await form(gm).locator('[data-f=s]').inputValue(), 'Недописане')
      await gm.p.setViewportSize({ width: 1366, height: 650 }); await gm.f.locator('.scr:not([hidden]) [data-key=heat]').waitFor(); await eventually(() => gm.p.locator(ANY).evaluate(e => [e.offsetLeft, e.offsetWidth]), [778, 320]); await expand(gm); await go(gm, 'i'); assert.equal(await form(gm).locator('[data-f=s]').inputValue(), 'Недописане')
    })
    errors_ok(T, /ERR_FAILED/)
    return T
  },
}
const run = async k => { const b = await chromium.launch({ channel: 'chrome' }); try { const T = await PARTS[k](b); assert.deepEqual(T.errors, []); console.log('ok у консолі немає помилок, частина', k) } finally { await b.close() } }
Promise.all((process.env.PART ? [process.env.PART] : Object.keys(PARTS)).map(run)).catch(e => { console.error(e); process.exit(1) })
