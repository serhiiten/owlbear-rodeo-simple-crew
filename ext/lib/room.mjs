// Господар даних кімнати: єдиний шлях запису. Дія одразу видна тут (view), а в Owlbear іде чергою.
// - Перед записом читаємо свіжу кімнату й накладаємо на неї ДІЇ, а не готовий стан.
// - Між записами пауза gap; на «Too many requests» — повтори. Числа 200 / 500, 1000, 2000 мс — з попереднього проєкту
//   автора (межа Owlbear там виміряна: ≈10 записів за секунду).
// - Owlbear відповідає на запис за 2 мс зі СВОЄЇ копії кімнати, а чужий запис приходить за 0,65–1,05 с (живий вимір
//   2026-12-24, два профілі). Тож двоє легко читають те саме r і пишуть однакове r+1; лишається один із записів, а
//   другий гравець дізнається про це аж з події: r наш, а w чужий. Тоді накладаємо свої дії на свіжу кімнату ще раз.
// - WATCH_MS = 2500: стільки стежимо за своїм записом. Інший може писати, доки не почув про наш (один шлях, до 1,05 с), і
//   його запис іде до нас ще стільки ж: 2,1 с і запас на повільнішу мережу. Замало — загублений клік лишиться загубленим;
//   забагато — швидкі кліки по тому самому лічильнику довше йдуть до інших (перший — одразу, решта разом).
// - Поки запис під наглядом, той самий ключ удруге не пишемо: нові дії чекають і йдуть одним записом. Інакше поверх
//   загубленого вже лежало б наше r+2, і той, кого ми затерли, не побачив би чужого w на своєму r. Різні ключі не чекають.
// - Мовчки не записане (r менший за наш) повторюємо один раз, далі onError.
import { fitOps, applyOps, readRoom, revOf, replayOf, supersedes, follows, newId } from './store.mjs'

export const WATCH_MS = 2500
export const isRateLimit = e => /too many requests|ratelimit/i.test(String((e && (e.message || (e.error && (e.error.message || e.error.name)))) || e || ''))

export function createRoom({ OBR, onChange = () => {}, onError = () => {}, gap = 200, retries = [500, 1000, 2000], watchMs = WATCH_MS, now = () => Date.now(), setT = (f, ms) => setTimeout(f, ms), w = newId().slice(0, 4) } = {}) {
  let meta = {}, queue = [], flight = [], running = false, held = null, last = -Infinity, idle = [], calm = [], seq = 0, clock = 0, hurry = false
  const mine = new Map()   // ключ → {val, until}: наш останній запис, поки його не видно в подіях
  let sent = []            // записи в дорозі й під наглядом: {seq, patch, done, tries, lost, flying}
  let past = []            // недавні власні дії {seq, op}, і ті, що нічого не змінили: чи не перекрили ми загублену пізнішою
  const carried = new WeakSet()   // дії, які вже накладено знову разом із попередньою
  const sleep = ms => new Promise(ok => setT(ok, ms))

  function overlay(m) {
    const out = { ...(m || {}) }
    for (const [k, x] of mine) {
      if (now() > x.until) mine.delete(k)
      else if (revOf(out[k]) < x.val.r) out[k] = x.val
    }
    return out
  }
  const raw = () => { const m = overlay(meta); return { ...m, ...applyOps(m, [...flight, ...queue].map(q => q.op), w) } }
  const view = () => readRoom(raw())
  const emit = () => { try { onChange(view()) } catch (e) { console.error('[simple-crew]', e) } }   // збій малювання не зупиняє чергу

  /** Хто останній писав наше r: ми чи хтось інший. Чуже — перевіряємо невдовзі, не чекаючи кінця нагляду. */
  function observe(m) {
    for (const s of sent) for (const [k, val] of Object.entries(s.patch)) {
      if (revOf(m?.[k]) !== val.r) continue
      if (m[k].w === val.w) s.lost.delete(k)
      else if (!s.lost.has(k)) { s.lost.add(k); if (!s.flying) setT(() => verify(s, false), gap) }
    }
  }
  function receive(m) { observe(m); if (flight.length) held = m || {}; else { meta = m || {}; emit() } }

  const wake = () => {
    if (queue.length && !running) run()
    if (!running && !queue.length && !sent.length) calm.splice(0).forEach(ok => ok())
  }
  /** final — нагляд скінчився; раніше сюди веде лише чуже w на нашому r. */
  async function verify(s, final) {
    if (!sent.includes(s)) return
    try {
      const mark = ++clock, newer = k => sent.some(x => x.seq > s.seq && k in x.patch && (x.flying || x.landed >= mark))
      const cur = (await OBR.room.getMetadata()) || {}
      if (!sent.includes(s)) return
      observe(cur)
      const dropped = final ? Object.keys(s.patch).filter(k => revOf(cur[k]) < s.patch[k].r) : [], lost = [...new Set([...dropped, ...s.lost])]
      if (!lost.length && !final) return
      // новіший власний запис того самого ключа вже несе й цю дію, але ще летить: рано казати, що вона загубилася
      if (dropped.some(newer)) return void setT(() => verify(s, true), gap)
      sent = sent.filter(x => x !== s)
      const written = [...past.filter(p => p.seq > s.seq).map(p => p.op), ...flight.map(q => q.op)], later = [...written, ...queue.map(q => q.op)]
      if (!sent.length) past = []
      if (!lost.length) return
      for (const k of dropped) mine.delete(k)   // інакше наша ж копія виглядала б як уже записана
      const again = [], failed = [], safe = []
      s.done.forEach(({ op, keys }, i) => {
        const gone = keys.filter(k => lost.includes(k))
        if (!gone.length) return void safe.push(i)
        if (carried.has(op)) return
        const drop = gone.some(k => dropped.includes(k)), re = replayOf(op, keys, gone, s.patch).filter(o => !later.some(l => supersedes(l, o)))
        if (!re.length) return
        if (drop && s.tries[i] > 0) { failed.push(op); return }
        const tail = written.filter(l => !carried.has(l) && re.some(o => follows(l, o)))
        tail.forEach(l => carried.add(l))
        for (const o of [...re, ...tail.map(l => ({ ...l }))]) again.push({ op: o, tries: s.tries[i] + (drop ? 1 : 0), ok: () => {} })
      })
      // решта ключів того самого запису лишається під наглядом
      const rest = Object.fromEntries(Object.entries(s.patch).filter(([k]) => !lost.includes(k)))
      if (!final && Object.keys(rest).length) {
        const x = { ...s, patch: rest, done: safe.map(i => s.done[i]), tries: safe.map(i => s.tries[i]), lost: new Set() }
        sent.push(x); setT(() => verify(x, true), Math.max(0, s.at + watchMs - now()))
      }
      if (failed.length && !flight.length) meta = cur
      queue = [...again, ...queue]   // повтори — перед діями, яких ще не писали: порядок кліків лишається
      emit()
      if (failed.length) onError({ name: 'NotWritten' })
    } catch (e) { sent = sent.filter(x => x !== s); onError(e) } finally { wake() }
  }

  /** Дії, які можна писати зараз: їхні ключі не під наглядом і не чекають попередньої дії. */
  function ready(fresh) {
    if (hurry) return queue.slice()
    const busy = new Set(sent.flatMap(s => Object.keys(s.patch))), out = []
    let cur = fresh
    for (const q of queue) {
      const { patch } = fitOps(cur, [q.op], w), keys = Object.keys(patch)
      cur = { ...cur, ...patch }
      if (keys.some(k => busy.has(k))) keys.forEach(k => busy.add(k))
      else out.push(q)
    }
    return out
  }

  async function run() {
    running = true
    while (queue.length) {
      const wait = last + gap - now()
      if (wait > 0) await sleep(wait)
      let err = null, skipped = [], batch = null
      for (let i = 0; ; i++) {
        let s = null
        try {
          const got = (await OBR.room.getMetadata()) || {}
          observe(got)
          const fresh = overlay(got)
          if (!batch) {
            batch = ready(fresh)
            if (!batch.length) break
            queue = queue.filter(q => !batch.includes(q)); flight = batch
          }
          const fit = fitOps(fresh, batch.map(q => q.op), w), { patch } = fit
          skipped = fit.skipped
          const tried = batch.filter(q => !skipped.some(x => x.op === q.op)).map(q => q.op)
          if (!Object.keys(patch).length) { seq++; if (sent.length) for (const op of tried) past.push({ seq, op }); meta = fresh; break }
          last = now()
          // до запису, а не після: чужа подія може випередити відповідь Owlbear
          s = { seq: ++seq, at: now(), patch, done: fit.done, tries: fit.done.map(d => batch.find(q => q.op === d.op).tries), lost: new Set(), flying: true }
          sent.push(s)
          await OBR.room.setMetadata(patch)
          s.flying = false; s.landed = ++clock
          meta = { ...fresh, ...patch }
          for (const [k, val] of Object.entries(patch)) mine.set(k, { val, until: now() + watchMs })
          for (const op of tried) past.push({ seq, op })
          const mark = s
          if (s.lost.size) setT(() => verify(mark, false), gap)
          setT(() => verify(mark, true), watchMs)
          break
        } catch (e) {
          sent = sent.filter(x => x !== s)
          if (isRateLimit(e) && i < retries.length) { await sleep(retries[i]); continue }
          err = e; batch = batch || queue.splice(0); break
        }
      }
      flight = []
      if (held) { meta = held; held = null }
      if (!batch.length) break   // усе чекає кінця нагляду: розбудить verify
      emit()
      for (const q of batch) q.ok(err ? 'Failed' : skipped.find(x => x.op === q.op)?.why || null)
      if (err) onError(err)
      // видалене іншим і застарілу сторінку вікно показує саме
      for (const why of new Set(skipped.map(x => x.why).filter(x => x !== 'Gone' && x !== 'Stale'))) onError({ name: why })
    }
    running = false
    if (!queue.length) idle.splice(0).forEach(ok => ok())
    if (!sent.length) wake()
  }

  return {
    async start() {
      const off = OBR.room.onMetadataChange(receive)
      receive(await OBR.room.getMetadata())
      return off
    },
    /** Проміс → null, коли дію прийнято, або причина: 'Failed' чи why з fitOps (форма з текстом тоді лишається відкритою). */
    push: op => new Promise(ok => { queue = [...queue, { op, tries: 0, ok }]; emit(); wake() }),
    view, raw,
    /** Проміс «усе записано». */
    flush: () => running || queue.length ? new Promise(ok => idle.push(ok)) : Promise.resolve(),
    /** Перед закриттям вікна: пишемо все одразу, без черги за наглядом, і чекаємо, доки нагляд скінчиться. */
    settle: () => { hurry = true; wake(); return running || queue.length || sent.length ? new Promise(ok => calm.push(ok)) : Promise.resolve() },
    /** Закриття скасовано. */
    relax: () => { hurry = false },
  }
}
