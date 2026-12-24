// Вікно ватаги: компактне 320 px і аркуш 840 px. Стан, малювання, кліки. SDK, документ і сховища передає window.mjs.
import { createRoom, WATCH_MS } from './room.mjs'
import { hasData, fitOps, clean, clockSize, newId, NOTE_MAX, WARN_AT } from './store.mjs'
import { BASE_IDS, READY } from './templates.mjs'
import { sheetToFile, fileToSheet, fileName } from './file.mjs'
import { TEXTS, textsOf, guessLang } from './texts.mjs'
import { NS, STORAGE_PREFIX } from './config.mjs'
import { WIN_ID, BEAT_MS, beat, stopBeat, isAsk, takeAsk } from './pulse.mjs'
import { HEIGHT, SHEET_W, WIDTH, isWide, sheetBox, sheetCap, viewportSize, windowBox } from './layout.mjs'
import { fitCell, fitList, fitTitle } from './fit.mjs'
import { attachDrag } from './drag.mjs'
import * as V from './view.mjs'
import * as S from './sheet.mjs'

export const SURE_MS = 3000    // скільки кнопка чекає підтвердження (як у Simple Clocks)
export const SURE_MIN = 350    // другий клік раніше — це випадковий подвійний клік, а не згода
const CLOSE_MS = WATCH_MS + 1000   // нагляд за останнім записом і секунда на повтор загубленого; довше сховане вікно не тримаємо
const WIDTH_MS = 500              // рамка міняє ширину за ≈12 мс (вимір 2026-12-24); якщо події так і не було — досить чекати
const SHELF_ID = NS + '/sheet', SHELF_MS = 8000   // полиця важить 1 КБ; 8 с — запас на повільну мережу, далі кажемо, що не вийшло
const LOW = 520                // нижче вікно з відкритими налаштуваннями ділить висоту інакше: 578 — звична, 520 — ще влазить як звичайно
const DRAFT = STORAGE_PREFIX + 'draft', SENT = STORAGE_PREFIX + 'sent'

export async function startWindow({ OBR, doc, win, storage, session }) {
  const $ = s => doc.querySelector(s)
  const root = $('.sc'), head = $('header'), deco = $('.deco'), warn = $('.warns'), set = $('.set'), list = $('.scr'), foot = $('footer'), file = $('#file')   // file лежить у .sc: вибір файлу Chrome дозволяє лише рамці, у якій клацнули
  const cols = $('.cols'), left = $('.left'), tabbar = $('.tabs'), panel = $('.panel')
  let cap = Number(new URLSearchParams(win.location.search).get('h')) || HEIGHT, big = false
  let shelf = null   // вікно полиці, коли лист там
  const page = () => root.ownerDocument
  const pref = (k, ok) => { try { const v = storage.getItem(STORAGE_PREFIX + k); return ok.includes(v) ? v : null } catch { return null } }
  const keep = (k, v) => { try { storage.setItem(STORAGE_PREFIX + k, v) } catch { /* лишиться до закриття вікна */ } }
  const log = e => console.error('[simple-crew]', e)

  let role = 'PLAYER', obrTheme = 'dark', myTheme = pref('theme', ['dark', 'light'])
  let lang = pref('lang', Object.keys(TEXTS)) || guessLang(win.navigator.languages)
  // incoming — прочитаний файл, що чекає згоди; ask — що просять підтвердити ще раз: {key, at}
  let data = null, open = false, incoming = null, ask = null, closing = null, height = 0, started = false
  // аркуш: вкладка, форма {sec, id, v, v0, n}, квадрати в правці {номер: {s, d, s0, d0, n}}, форми, які не записалися, поки відкрито іншу
  let tab = 'm', form = null, count = 0, tall = 0
  const cells = new Map(), late = [], scrolls = {}
  const theme = () => myTheme || obrTheme, tx = () => textsOf(lang, data && data.base)
  const gm = () => role === 'GM', canEdit = () => !data.stale && (gm() || data.allow)
  // WARNING, а не ERROR: червоне сповіщення Owlbear сам не ховає
  const say = (text, kind = 'WARNING') => Promise.resolve(OBR.notification.show(text, kind)).catch(() => {})
  const reason = why => { const T = tx(); return { TooBig: T.tooBig, SheetFull: T.sheetFull, NoRoom: T.noRoom, Broken: T.brokenSkip }[why] }

  const room = createRoom({
    OBR,
    onChange: d => { data = d; render() },
    onError: e => { const known = reason(e && e.name); if (!known) log(e); say(known || tx().failed) },
  })

  /* ---------- малювання ---------- */
  const find = (host, a, k, f) => [...host.querySelectorAll(`[data-a="${a}"]`)].find(b => b.dataset.k === k && b.dataset.f === f && !b.disabled)
  /** Міняємо HTML частини, лише коли він справді інший: чужа зміна не збиває клік, фокус і текст, який пишуть. */
  const html = (el, s, sig = s) => {
    if (el._sig === sig) return false
    const at = page().activeElement, on = el.contains(at) ? at.dataset : null
    el._sig = sig; el.innerHTML = s
    if (on && on.a) find(el, on.a, on.k, on.f)?.focus({ preventScroll: true })
    return true
  }
  /** Рядки {key, cls, html, sig?} у контейнер, без перемальовування незмінених. Повертає перемальовані. */
  function patch(host, rows) {
    const old = new Map([...host.children].map(el => [el.dataset.key, el])), changed = []
    // спершу прибрати зайве: інакше все нижче пересувалося б, а пересунуте поле губить фокус
    const keys = new Set(rows.map(r => r.key))
    old.forEach((el, k) => { if (!keys.has(k)) el.remove() })
    rows.forEach((r, i) => {
      let el = old.get(r.key)
      if (!el) { el = doc.createElement('div'); el.dataset.key = r.key }
      if (el.className !== r.cls) el.className = r.cls
      if (host.children[i] !== el) host.insertBefore(el, host.children[i] || null)
      if (html(el, r.html, r.sig)) changed.push(el)
    })
    return changed
  }
  const ready = () => !!data.base || data.stale

  /** Поле, у якому пишуть, не губить фокуса й курсора, хоч би що перемалювалося. */
  let drawing = false
  function render() {
    if (!started) return
    const el = page().activeElement, { f, c } = el?.dataset || {}, typed = cols.contains(el) && !el.dataset.a && (f || c)
    const cell = c && el.closest('.cell')?.dataset.key, caretAt = typed && el.type !== 'number' && el.type !== 'checkbox' ? [el.selectionStart, el.selectionEnd] : null
    drawing = true
    try { draw() } finally { drawing = false }
    if (rest.length && canEdit()) setTimeout(resend)
    if (!typed || page().activeElement === el) return
    const next = cols.querySelector(c ? `.cell[data-key="${cell}"] [data-c="${c}"]` : `form [data-f="${f}"]`)
    if (!next) return
    next.focus({ preventScroll: true })
    if (caretAt) next.setSelectionRange(...caretAt)
  }
  function draw() {
    const T = tx(), edit = canEdit(), design = data.base || 'classic', on = ready(), sheet = big && on
    if (incoming && (!gm() || data.stale)) incoming = null
    if (ask && !edit) ask = null
    page().documentElement.lang = lang
    root.className = `sc ${design} ${theme()}${big ? ' big' : ''}${shelf ? ' shelf' : ''}${cap < LOW ? ' low' : ''}`
    if (html(head, V.header({ title: on && data.info.gname || 'Simple Crew', kind: on && data.info.ctype, theme: theme(), open, started: on, big, T })) || render.look !== design) fitTitle(head.querySelector('b'))
    html(deco, design === 'funk' ? V.wave : '')
    html(warn, V.warnings({ ...data, warnAt: WARN_AT, edit, sure: ask && ask.key, T }))
    set.hidden = !open && !incoming
    if (!set.hidden) html(set, incoming ? V.replaceAsk(T) : V.settings({ ...data, gm: gm(), edit, lang, T }))
    list.hidden = sheet; cols.hidden = !sheet; foot.hidden = !on || sheet
    if (sheet) renderSheet(T, edit)
    else renderCompact(T, edit, on)
    render.look = design
    fitHeight()
  }

  function renderCompact(T, edit, on) {
    const rows = []
    if (!on) rows.push({ key: 'start', cls: 'start', html: V.start(gm(), T) })
    else {
      const pinned = [...data.fields, ...data.counters].filter(x => x.p), hold = pinned.find(x => x.id === 'hold'), tier = pinned.some(x => x.id === 'tier')
      const ctx = { T, lang, edit, design: data.base, hold, toWanted: !data.hidden.some(x => x.id === 'want') }
      for (const x of pinned) if (x.id !== 'hold' || !tier) rows.push({ key: x.id, cls: 'mini', html: V.mini(x, ctx) })
      if (rows.length && data.cohorts.length) rows.push({ key: 'rule', cls: 'rule', html: '' })
      for (const k of data.cohorts) rows.push({ key: 'k:' + k.id, cls: 'mini', html: V.miniCohort(k, ctx) })
      if (!rows.length) rows.push({ key: 'none', cls: 'none', html: V.esc(T.none) })
    }
    const names = patch(list, rows).flatMap(el => [...el.querySelectorAll('.nm')]), look = root.className
    if (list._look !== look) { list._look = look; names.splice(0, names.length, ...list.querySelectorAll('.nm')) }
    if (on) html(foot, V.footer(T))
    fitList(list, names)
  }

  function renderSheet(T, edit) {
    const c = { T, edit, ask, form, cells, design: data.base, look: lang + data.base }, host = k => panel.querySelectorAll(`[data-list="${k}"]`)
    html(tabbar, S.tabs(tab, T))
    if (html(panel, S.PANELS[tab])) panel.scrollTop = scrolls[tab] || 0
    patch(left, S.counterRows(data, c))
    if (tab === 'm') {
      patch(host('mh')[0], S.mapHead(data, c))
      host('m')[0].className = `mapg c${data.map.cols}`
      const m = host('m')[0], changed = patch(m, S.squareRows(data, c)), look = root.className + m.className
      ;(m._look === look ? changed : [...m.children]).forEach(fitCell)
      m._look = look
      // квадрат сховали, поки в ньому писали: зберігаємо написане
      for (const [i, q] of cells) if (!q.away && !S.shown(i, data.map)) { q.away = true; setTimeout(() => saveCell(i)) }
      patch(host('mf')[0], S.mapFoot(data, c))
    } else if (tab === 'k') S.cohortRows(data, c).forEach((rows, i) => patch(host('k')[i], rows))
    else {
      if (tab === 'i') patch(host('i')[0], S.infoRows(data, c))
      for (const sec of tab === 'i' ? ['nt'] : ['ab', 'up', 'ct', 'fa']) patch(host(sec)[0], S.listRows(sec, data, c))
    }
  }

  /** Компактне — рівно за вмістом. Аркуш — 578 px, вищає, коли вмістові мало, а екран дозволяє, і сам не нижчає: інакше стрибав би між вкладками. */
  function fitHeight() {
    if (closing) return
    let h
    if (big && !cols.hidden) {
      root.style.height = (tall = Math.max(tall, Math.min(HEIGHT, cap))) + 'px'
      left.style.overflowY = 'hidden'   // міряємо без смуги: вона звужує колонку, назви переносяться, і смуга вже не зникала б
      const more = Math.max(0, ...[left, panel, cols].map(p => p.scrollHeight - p.clientHeight))
      if (more && tall < cap) root.style.height = (tall = Math.min(cap, tall + more)) + 'px'
      if (left.scrollHeight > left.clientHeight) left.style.overflowY = ''
      h = tall
    } else { root.style.height = ''; h = Math.ceil(root.getBoundingClientRect().height) }
    if (h && h !== height && !shelf) { height = h; Promise.resolve(OBR.popover.setHeight(WIN_ID, h)).catch(log) }
  }

  /* ---------- вікно: закрити, розгорнути, згорнути ---------- */
  const refit = () => { list._look = render.look = ''; const m = panel.querySelector('.mapg'); if (m) m._look = ''; tall = height = 0; render() }
  async function close() {
    // вікно зникає одразу, а сторінка ще чекає, доки запис перевірено; кнопка розширення тим часом повертає його
    const mark = closing = {}
    saveCells()
    root.hidden = true
    if (asked && !shelf) dropShelf()   // полиця ще вантажиться: порожньою вона накрила б мапу
    home()
    Promise.resolve(OBR.popover.setHeight(WIN_ID, 2)).catch(log)   // сховане вікно не перехоплює клацань; 1 Owlbear читає як 100 % (вимір 2026-12-24)
    const done = await Promise.race([room.settle().then(() => true), new Promise(ok => setTimeout(ok, CLOSE_MS))])
    if (closing !== mark) return
    if (done) forget([...mine])
    clearInterval(pulse)
    stopBeat(session)
    await OBR.popover.close(WIN_ID)
  }
  function reopen() { closing = null; height = 0; room.relax(); root.hidden = false; render() }
  /** Широкий екран — міняємо ширину на місці. Вужчий — лист переїжджає на полицю: інакше Simple Clocks може лежати зверху. */
  let resizing = false
  async function resize() {
    if (resizing) return
    resizing = true
    try { await swap() } finally { resizing = false }
  }
  async function swap() {
    saveCells()
    if (shelf) return home()
    const vp = await viewportSize(OBR), to = !big
    if (closing) return
    if (to && !isWide(vp)) return moveOut()
    if (to) await OBR.popover.setWidth(WIN_ID, SHEET_W)
    else keepDraft()
    // рамка міняє ширину трохи згодом, тож міряємо одразу в майбутній ширині; далі ширину знову веде рамка
    root.style.width = (to ? SHEET_W : WIDTH) + 'px'
    big = to; tall = height = 0; cap = to ? sheetCap(vp) : windowBox(vp).height
    root.style.maxHeight = cap + 'px'
    if (to) loadDraft()
    render()
    if (!to) await OBR.popover.setWidth(WIN_ID, WIDTH)
    setTimeout(freeWidth, WIDTH_MS)
  }
  let frameW = win.innerWidth
  function freeWidth() { if (!shelf && root.style.width) { root.style.width = ''; frameW = win.innerWidth; refit() } }
  win.addEventListener('resize', () => { if (started) lookAround().catch(log); if (shelf || win.innerWidth === frameW) return; frameW = win.innerWidth; root.style.width = ''; refit() })

  /* ---------- полиця: порожній modal на всю сторінку, куди переїжджає лист на вузькому екрані ---------- */
  // Owlbear кладе вікна за порядком розширень, а modal — завжди над ними (жива перевірка 2026-12-24). На всю сторінку, бо
  // клац повз менший modal закриває його миттєво. Стан, запис і форми лишаються в цій сторінці: переїжджає лише розмітка.
  let small = HEIGHT, asked = null   // asked — id полиці, яку відкрито чи замовлено
  const dropShelf = () => { asked = null; Promise.resolve(OBR.modal.close(SHELF_ID)).catch(log) }
  async function moveOut() {
    const id = asked = newId()
    await OBR.modal.open({ id: SHELF_ID, url: `${win.location.pathname.replace(/[^/]*$/, '')}shelf.html?id=${id}`, fullScreen: true, hidePaper: true, hideBackdrop: true })
    let w = null
    for (const end = Date.now() + SHELF_MS; !w && asked === id && Date.now() < end;) {
      for (let i = 0; i < win.parent.frames.length && !w; i++) try { if (win.parent.frames[i].__shelf === id) w = win.parent.frames[i] } catch { /* чужа рамка */ }
      if (!w) await new Promise(ok => setTimeout(ok, 30))
    }
    if (asked !== id) return   // вікно тим часом закрили
    if (!w) { dropShelf(); return void say(tx().noSheet) }
    w.__owner = win
    shelf = w; big = true
    loadDraft()
    w.document.body.append(root)
    wire(w.document, w)
    const place = () => {
      if (shelf !== w) return
      const vp = { width: w.innerWidth, height: w.innerHeight }, box = sheetBox(vp)
      cap = sheetCap(vp); small = windowBox(vp).height
      Object.assign(root.style, { left: box.anchorPosition.left + 'px', top: box.anchorPosition.top + 'px', width: box.width + 'px', maxHeight: cap + 'px' })
      refit()
    }
    place()
    w.addEventListener('resize', place)
    w.addEventListener('pagehide', () => { if (shelf === w) home(true) })   // Owlbear сам закрив modal (Esc поза рамкою)
    w.document.fonts?.ready.then(place)
    w.focus(); root.focus({ preventScroll: true })
  }
  /** Лист повертається у своє вікно, полицю закриваємо (gone — її вже немає). */
  function home(gone) {
    if (!shelf) return
    saveCells(); keepDraft()
    shelf = null; big = false; cap = small
    Object.assign(root.style, { left: '', top: '', width: '', maxHeight: cap + 'px' })
    doc.body.prepend(root)
    refit()
    if (gone) asked = null; else dropShelf()
  }
  /** Сторінку Owlbear звузили чи змінили висоту: рамка про це не завжди дізнається, тож питаємо самі. */
  let seen = ''
  async function lookAround() {
    const vp = await viewportSize(OBR), key = vp.width + 'x' + vp.height
    if (shelf || asked || closing || resizing || !vp.width || key === seen) return
    const first = !seen
    seen = key
    if (first) return
    if (big && !isWide(vp)) return resize()   // аркуш тут стоїть лише на полиці; згорнути — найпростіше, введене ціле
    cap = big ? sheetCap(vp) : windowBox(vp).height
    root.style.maxHeight = cap + 'px'
    refit()
  }

  /* ---------- чернетка: форма й квадрати переживають перевідкриття вікна ---------- */
  // room.id є лише в справжньому Owlbear; чернетку чужої кімнати не показуємо
  const here = () => { try { return OBR.room.id || '' } catch { return '' } }
  function keepDraft() {
    if (!big) return
    try { session.setItem(DRAFT, JSON.stringify({ room: here(), tab, form, late, cells: [...cells] })) } catch { /* сховища немає */ }
  }
  function loadDraft() {
    try {
      const x = JSON.parse(session.getItem(DRAFT))
      if (!x || x.room !== here()) return
      if (S.TABS.includes(x.tab)) tab = x.tab
      const good = f => f && S.FORM_SECS.includes(f.sec) && f.v && f.v0
      form = good(x.form) ? { ...x.form, n: ++count } : null
      late.splice(0, late.length, ...(x.late || []).filter(good).map(f => ({ ...f, n: ++count })))
      cells.clear()
      for (const [i, q] of x.cells || []) if (Number.isInteger(i) && q && typeof q.s === 'string' && typeof q.d === 'string') cells.set(i, { ...q, n: ++count })
    } catch { /* чернетки немає або вона зламана */ }
  }

  /* ---------- збережений текст, поки Owlbear його не підтвердив ---------- */
  // Owlbear відповідає на запис одразу, а чи вцілів він, видно лише наприкінці нагляду. Доти збережене лежить у сховищі
  // вкладки: {id, f: форма, olds: попередні значення}. Після F5 наступне вікно звіряє його з кімнатою (planResend).
  const readSent = () => { try { const x = JSON.parse(session.getItem(SENT)); return x && x.room === here() && Array.isArray(x.list) ? x.list : [] } catch { return [] } }
  const writeSent = list => { try { session.setItem(SENT, JSON.stringify({ room: here(), list })) } catch { /* сховища немає */ } }
  const mine = new Set(), forget = ids => { writeSent(readSent().filter(x => !ids.includes(x.id))); ids.forEach(x => mine.delete(x)) }
  /** Записати форму (квадрат мапи — форма розділу m). → null або причина відмови. */
  async function send(f, ops) {
    const id = newId(), key = S.targetOf(f), list = readSent(), before = f.id === 'new' ? null : list.find(x => x.f.id !== 'new' && S.targetOf(x.f) === key)
    mine.add(id)
    writeSent([...list.filter(x => x !== before), { id, f: { sec: f.sec, id: f.id, u: f.u, v: { ...f.v }, v0: f.v0 }, olds: [...(before ? [...before.olds, before.f.v] : []), f.v0] }])
    const why = (await Promise.all(ops.map(o => room.push(o)))).find(Boolean) || null
    if (!why) setTimeout(() => forget([id]), CLOSE_MS)
    else forget([id])   // текст повертається у форму
    return why
  }
  let rest = readSent()
  /** Видалити запис. Видалення може чекати кінця нагляду за попереднім записом, тож пам'ятаємо і його: інакше після F5 запис лишився б. */
  function drop(op, sec, id0) {
    const key = `${sec}:${id0}`, v = S.formValues(sec, id0, data, tx()) || {}
    const list = readSent(), was = list.filter(x => S.targetOf(x.f) === key)
    const id = newId()
    mine.add(id)
    writeSent([...list.filter(x => !was.includes(x)), { id, f: { sec, id: id0, v, v0: v }, olds: was.flatMap(x => [...x.olds, x.f.v]), gone: op }])
    return room.push(op).then(why => { if (why) forget([id]); else setTimeout(() => forget([id]), CLOSE_MS); return why })
  }
  function resend() {
    if (!rest.length || !canEdit()) return   // без дозволу текст чекає у сховищі
    const list = rest
    rest = []
    for (const x of list) {
      forget([x.id])
      const { ops, f, clash } = S.planResend(x, data, tx())
      if (clash) park(f)
      else if (x.gone) ops.forEach(o => room.push(o))
      else if (ops.length) { const no = refusal(ops); if (no) { say(reason(no) || tx().failed); park(f) } else send(f, ops).then(why => { if (why) park(f) }) }
    }
  }
  /** Записати не вийшло: текст чекає у формі на аркуші, навіть якщо відкрито компактне вікно. */
  function park(f) {
    say(tx().parked)
    const q = f.sec === 'm' && { s: f.v.s, d: f.v.d, s0: f.v0.s, d0: f.v0.d }
    if (big) {
      if (q) { cells.set(Number(f.id), { ...q, n: ++count }); render(); return keepDraft() }
      f.n = ++count
      return keepOpen(f)
    }
    let x
    try { x = JSON.parse(session.getItem(DRAFT)) } catch { /* зламана */ }
    if (!x || x.room !== here()) x = { room: here(), tab, form: null, late: [], cells: [] }
    if (q) x.cells = [...(x.cells || []).filter(([i]) => i !== Number(f.id)), [Number(f.id), q]]
    else if (x.form) x.late = [...(x.late || []), f]
    else { x.form = f; x.tab = S.tabOf(f.sec) || x.tab }
    try { session.setItem(DRAFT, JSON.stringify(x)) } catch { /* сховища немає */ }
  }

  /* ---------- форми ---------- */
  const caret = el => { if (!el) return; el.focus({ preventScroll: true }); if (el.setSelectionRange && el.type !== 'number') el.setSelectionRange(el.value.length, el.value.length); el.closest('form, .cell').scrollIntoView({ block: 'nearest', inline: 'nearest' }) }
  // в «Основі» перше поле форми — назва поля, а вписують майже завжди текст
  const toForm = () => caret(cols.querySelector(form?.sec === 'i' ? 'form [data-f=s]' : 'form [data-f]'))
  const toRow = (sec, id, a) => cols.querySelector(`[data-list="${sec}"] [data-key="${id}"] [data-a="${a}"]`)?.focus({ preventScroll: true })
  const dirty = () => !!form && S.formOps({ ...form }, tx()).length > 0
  function goTab(k) { if (k && k !== tab) { scrolls[tab] = panel.scrollTop; tab = k } }
  function openForm(sec, id) {
    if (form && dirty()) { goTab(S.tabOf(form.sec)); render(); toForm(); return void say(tx().unsaved, 'INFO') }
    const v0 = S.formValues(sec, id, data, tx())
    if (!v0) return render()
    form = { sec, id, v0, v: { ...v0 }, n: ++count }
    ask = null
    render(); toForm(); keepDraft()
  }
  function closeForm() {
    const { sec, id } = form
    form = late.shift() || null
    if (form) goTab(S.tabOf(form.sec))
    render(); keepDraft()
    if (form) toForm()
    else toRow(sec, id, id === 'new' ? 'new' : 'edit')
  }
  /** Дії, які не влізуть, видно ще до запису: форма тоді не закривається. */
  const refusal = ops => fitOps(room.raw(), ops).skipped[0]?.why
  function keepOpen(f, why) {
    if (why === 'Gone') { f.id = 'new'; f.v0 = S.formValues(f.sec, 'new', data, tx()); f.v = { ...f.v0, ...f.v }; say(tx().gone) }
    if (form && form !== f) late.push(f)
    else { form = f; goTab(S.tabOf(f.sec)) }
    render(); keepDraft()
  }
  async function submit() {
    const f = form, ops = S.formOps(f, tx())
    if (!ops.length) return closeForm()
    const no = refusal(ops)
    if (no) { if (no !== 'Gone') say(reason(no) || tx().failed); return keepOpen(f, no) }
    closeForm()
    const why = await send(f, ops)
    if (why) keepOpen(f, why)   // чому саме — уже сказав onError
  }

  /* ---------- правка в квадраті: зберігає Enter або клік деінде ---------- */
  function openCell(i) {
    const q = data.map.c[i]
    cells.set(i, { s: q.s, d: q.d, s0: q.s, d0: q.d, n: ++count })
    ask = null
    render(); caret(panel.querySelector(`.cell[data-key="${i}"] textarea`)); keepDraft()
  }
  function saveCell(i) {
    const c = cells.get(i), set = {}
    if (!c || !canEdit()) return   // дозвіл забрали: текст чекає в чернетці
    if (clean(c.s) !== c.s0) set.s = c.s
    if (clean(c.d, NOTE_MAX) !== c.d0) set.d = c.d
    const op = { type: 'sq', i, set }, no = Object.keys(set).length ? refusal([op]) : null
    if (no) return void say(reason(no) || tx().failed)   // квадрат лишається відкритим, текст цілий
    cells.delete(i); keepDraft()
    if (!Object.keys(set).length) return render()
    send({ sec: 'm', id: String(i), v: { s: clean(c.s), d: clean(c.d, NOTE_MAX) }, v0: { s: c.s0, d: c.d0 } }, [op]).then(why => { if (why && !cells.has(i)) { cells.set(i, { ...c, n: ++count }); render(); keepDraft() } })
  }
  const saveCells = () => { if (canEdit()) for (const i of [...cells.keys()]) saveCell(i) }
  // клік, що закриває квадрат, спершу доходить до своєї кнопки, а вже тоді квадрат стискається: інакше кнопка втекла б з-під миші
  let down = false, after = []
  const flush = () => { down = false; after.splice(0).forEach(f => f()) }
  cols.addEventListener('focusout', e => {
    const ed = !drawing && e.target.isConnected && e.target.dataset.c && e.target.closest('.cell.ed')
    if (!ed || e.relatedTarget?.dataset.c && ed.contains(e.relatedTarget)) return   // кнопка зв'язку поруч — це вже «деінде»
    const i = Number(ed.dataset.key), f = () => saveCell(i)
    if (down) after.push(f); else setTimeout(f)
  })

  /* ---------- файл ---------- */
  function save() {
    const T = tx()
    if (data.broken.length) say(T.savedPart(data.broken.map(s => `«${T.sec[s]}»`).join(', ')))
    const url = win.URL.createObjectURL(new win.Blob([sheetToFile(room.raw())], { type: 'application/json' })), a = page().createElement('a')
    a.href = url; a.download = fileName(data.info.gname); page().body.append(a); a.click(); a.remove()
    setTimeout(() => win.URL.revokeObjectURL(url), 10000)   // браузер забирає файл уже після кліку
  }
  async function load(f) {
    const { data: sheet, error } = fileToSheet(await f.text())
    if (!gm() || data.stale) return
    if (error) return say(error === 'NewerFile' ? tx().newerFile : tx().badFile)
    incoming = sheet
    if (hasData(data)) return render()
    return replace()
  }
  async function replace() {
    const why = await room.push({ type: 'sheet', data: incoming })
    if (!why) { incoming = null; open = false }
    render()
  }

  /* ---------- кліки ---------- */
  /** Перший клік питає, другий (не випадковий подвійний) погоджується. */
  function sure(key) {
    if (ask && ask.key === key) { if (Date.now() - ask.at < SURE_MIN) return false; ask = null; return true }
    const mark = ask = { key, at: Date.now() }
    setTimeout(() => { if (ask === mark) { ask = null; render() } }, SURE_MS)
    render()
    return false
  }
  function act(a, k, sec, id, f) {
    if (a === 'close') return close().catch(log)
    if (a === 'big') return resize().catch(e => { log(e); say(tx().failed) })
    if (a === 'theme') { myTheme = theme() === 'dark' ? 'light' : 'dark'; keep('theme', myTheme); return render() }
    if (a === 'settings') { open = incoming ? false : !open; incoming = null; return render() }
    if (a === 'lang' && TEXTS[k]) { lang = k; keep('lang', k); return render() }
    if (a === 'tab') { goTab(k); render(); return keepDraft() }
    if (a === 'cancel') { if (sec) return form && closeForm(); incoming = null; return render() }
    if (data.stale) return render()
    if (a === 'tofile') return save()
    if (gm()) {
      if (a === 'start') return room.push({ type: 'cfg', t: k === 'blank' ? BASE_IDS[0] : k, b: k === 'blank' })
      if (a === 'mode') return room.push({ type: 'cfg', t: k })
      if (a === 'fieldset') return room.push({ type: 'cfg', b: k === 'blank' })
      if (a === 'fromfile') return file.click()
      if (a === 'replace' && incoming) return replace()
    }
    if (!canEdit()) return render()
    const n = Number(k)
    if (a === 'back') return room.push({ type: 'back', id: k })
    if (a === 'fresh') return sure('fresh:' + k) && room.push({ type: 'fresh', sec: k })
    if (a === 'new' || a === 'edit') return openForm(sec, a === 'new' ? 'new' : id)
    if (a === 'pk' && f === 'c' && form) {   // інший вид — інший вибір розміру: форма малюється наново, вписане лежить у form.v
      form.v.c = n
      if (n) form.v.n = clockSize(Number(form.v.n) || form.v0.n)
      form.n = ++count
      render(); cols.querySelector(`form [data-f=c][data-k="${k}"]`)?.focus({ preventScroll: true })
      return keepDraft()
    }
    if (a === 'pk' && form) { form.v[f] = n; cols.querySelectorAll(`form [data-a=pk][data-f="${f}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k))); return keepDraft() }
    if (a === 'hide' && form) { const x = form.id, ops = S.formOps(form, tx()); closeForm(); for (const o of [...ops, { type: 'del', id: x }]) room.push(o); return void say(tx().hiddenNow, 'INFO') }
    if (a === 'del') { if (!sure(`${sec}:${id}`)) return; return drop(sec === 'n' ? { type: 'del', id } : sec === 'k' ? { type: 'k-', u: id } : { type: 'li-', sec, id }, sec, id) }
    if (a === 'hold') { const h = data.fields.find(x => x.id === 'hold'); return h && room.push({ type: 'set', id: 'hold', f: h.f ? 0 : 1 }) }

    if (a === 'cell') return openCell(Number(id))
    if (a === 'own') return room.push({ type: 'sq', i: Number(id), set: { f: data.map.c[id].f ? 0 : 1 } })
    if (a === 'lair') return room.push({ type: 'lair', i: data.map.lair === Number(id) ? -1 : Number(id) })
    if (a === 'link') return room.push(data.map.l.includes(k) ? { type: 'link', off: [k] } : { type: 'link', on: [k] })
    if (a === 'size') return room.push({ type: 'size', [f]: n })

    const c = sec === 'k' && data.cohorts.find(x => x.id === id)
    // клік по останній заповненій поділці знімає її, по будь-якій іншій — заповнює до неї включно
    if (c && a === 'harm') return room.push({ type: 'k', u: c.id, set: { h: c.h === n ? n - 1 : n } })
    if (c && a === 'armor') return room.push({ type: 'k', u: c.id, set: { a: c.a ? 0 : 1 } })
    const y = data.lists[sec]?.find(x => x.id === id) || (sec === 'up' && Object.hasOwn(READY, id) ? { f: 0 } : null)
    if (y && a === 'box') return room.push({ type: 'li', sec, id, set: { f: y.f === n + 1 ? n : n + 1 } })
    if (y && a === 'star') return room.push({ type: 'li', sec, id, set: { f: y.f ? 0 : 1 } })
    if (y && a === 'stat') return room.push({ type: 'mark', sec, id, d: n })
    const x = sec === 'n' && [...data.fields, ...data.counters].find(x => x.id === id)
    if (!x) return
    if (a === 'inc' || a === 'dec') return room.push({ type: 'inc', id, d: a === 'inc' ? 1 : -1 })
    if (a === 'turf' || a === 'vault') return room.push({ type: 'inc', id, d: n, k: a === 'turf' ? 't' : 'g' })
    if (a === 'holdset') return room.push({ type: 'set', id, f: n })
    if (a === 'seg') return room.push({ type: 'set', id, f: x.f === n + 1 ? n : n + 1 })
    if (a === 'roll') return room.push({ type: 'roll', id })
  }

  const wireDrag = attachDrag({ root: cols, links: () => data.map.l, canDraw: () => started && canEdit(), onLinks: on => room.push({ type: 'link', on }) })
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-a]')
    if (!b || b.disabled || b.type === 'checkbox') return
    const key = b.closest('[data-key]')?.dataset.key, own = b.closest('[data-list]')?.dataset.list
    // у компактному вікні когорти й лічильники лежать в одному списку
    const sec = own || (key?.startsWith('k:') ? 'k' : key && 'n'), id = own ? key : key?.replace(/^k:/, '')
    act(b.dataset.a, b.dataset.k, sec, id, b.dataset.f)
  })
  root.addEventListener('change', e => { if (e.target.dataset.a === 'allow' && gm()) room.push({ type: 'cfg', a: e.target.checked }) })
  cols.addEventListener('input', e => {
    const { f, c } = e.target.dataset, cell = c && cells.get(Number(e.target.closest('.cell')?.dataset.key))
    if (cell) cell[c] = e.target.value
    else if (f && form) form.v[f] = e.target.type === 'checkbox' ? Number(e.target.checked) : e.target.value
    else return
    keepDraft()
    fitHeight()
  })
  cols.addEventListener('submit', e => { e.preventDefault(); if (form && canEdit()) submit() })
  file.addEventListener('change', () => { const f = file.files[0]; file.value = ''; if (f) load(f).catch(e => { log(e); say(tx().badFile) }) })
  const onKey = e => {
    const c = e.target.dataset?.c, i = c && Number(e.target.closest('.cell').dataset.key)
    if (c && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); saveCell(i); toRow('m', i, 'cell') }
    else if (e.key !== 'Escape') return
    else if (c) { cells.delete(i); render(); keepDraft(); toRow('m', i, 'cell') }
    else if (incoming || ask) { incoming = ask = null; render() }
    else if (form && e.target.closest?.('form')) closeForm()   // Esc деінде незбереженого тексту не чіпає
    else if (shelf) resize().catch(log)   // полиця накриває мапу, тож Esc має вивести
  }
  /** Слухачі сторінки й рамки: лист буває у двох — своїй і на полиці. */
  function wire(d, w) {
    d.addEventListener('keydown', onKey)
    w.addEventListener('pointerdown', () => { down = true }, true)
    for (const t of ['pointerup', 'pointercancel']) w.addEventListener(t, () => setTimeout(flush))
    w.addEventListener('blur', () => setTimeout(flush))
    wireDrag(w)
  }
  wire(doc, win)

  const putTheme = t => { obrTheme = t && t.mode === 'LIGHT' ? 'light' : 'dark'; render() }
  const putRole = r => { if (r && r !== role) { role = r; render() } }
  win.addEventListener('storage', e => { if (isAsk(e) && takeAsk(session)) { if (closing) reopen(); else close().catch(log) } })
  root.style.maxHeight = cap + 'px'
  beat(session)
  // роль перечитуємо щосекунди, як у Simple Clocks: гравця можуть зробити ГМом посеред гри
  const pulse = setInterval(() => { beat(session); if (shelf && shelf.closed) home(true); lookAround().catch(log); Promise.resolve(OBR.player.getRole()).then(putRole, () => {}) }, BEAT_MS)
  win.addEventListener('pagehide', () => stopBeat(session))
  OBR.theme.onChange(putTheme)
  OBR.player.onChange(p => putRole(p && p.role))
  const [t, r] = await Promise.all([OBR.theme.getTheme().catch(() => null), OBR.player.getRole().catch(() => 'PLAYER')])
  putTheme(t); role = r
  await room.start()
  started = true
  root.hidden = false
  render()
  doc.fonts?.ready.then(refit)
}
