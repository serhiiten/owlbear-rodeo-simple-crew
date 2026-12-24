// Зв'язки на мапі: тягнемо від квадрата до сусіднього. Один рух може пройти кілька; крок назад тим самим шляхом знімає
// щойно протягнуте; Esc скасовує все. Рух до 6 px — це ще клік (погоджено в макеті).
import { COLS, SQUARES } from './store.mjs'
const START = 6
/** Ключ зв'язку двох сусідніх квадратів або '' — не сусіди. */
export const linkKey = (a, b) => { const x = Math.min(a, b), y = Math.max(a, b); return y - x === COLS ? 'd' + x : y - x === 1 && y % COLS ? 'r' + x : '' }
/** Квадрати від a до b по прямій, без a; не на одній лінії — порожньо (швидкий рух перескакує квадрати). */
export function way(a, b) {
  const s = a % COLS === b % COLS ? COLS : Math.floor(a / COLS) === Math.floor(b / COLS) ? 1 : 0, out = []
  if (s && b >= 0 && b < SQUARES) for (let i = a; i !== b;) out.push(i += b > a ? s : -s)
  return out
}
/** Наступний квадрат шляху. g — {path, add}; has(k) — чи є такий зв'язок уже. */
export function advance(g, to, has) {
  for (const j of way(g.path.at(-1), to)) {
    const k = linkKey(g.path.at(-1), j)
    if (j === g.path.at(-2)) { if (g.add.at(-1) === k) g.add.pop(); g.path.pop(); continue }
    if (!has(k) && !g.add.includes(k)) g.add.push(k)
    g.path.push(j)
  }
}

/** links() — зв'язки зараз, canDraw() — чи можна правити, onLinks(ключі) — протягнуто. → wire(win): слухати рамку, у якій лист. */
export function attachDrag({ root, links, canDraw, onLinks }) {
  let g = null, eat = false
  const cellOf = el => el && el.closest('.cell'), idOf = el => Number(el.dataset.key)
  const paint = () => {
    root.querySelectorAll('.lk').forEach(b => b.classList.toggle('on', links().includes(b.dataset.k) || !!g && g.add.includes(b.dataset.k)))
    root.querySelectorAll('.mapg .cell').forEach(x => x.classList.toggle('src', !!g && idOf(x) === g.path.at(-1)))
  }
  function drop(undo) {
    if (!g) return
    const { on, add } = g
    g = null
    if (!on) return
    root.querySelector('.draw')?.remove()
    paint()
    eat = true   // клік, яким закінчується рух, квадрата не відкриває
    if (undo) return   // кнопку миші ще тримають: клік прийде пізніше
    setTimeout(() => { eat = false })
    if (add.length) onLinks(add)
  }
  root.addEventListener('pointerdown', e => {
    eat = false
    const b = e.target.closest('button.c')
    if (b && e.button === 0 && e.isPrimary && canDraw()) g = { path: [idOf(cellOf(b))], add: [], x: e.clientX, y: e.clientY, on: false }
  })
  function move(e) {
    if (!g) return
    if (!e.buttons) return drop(false)   // кнопку відпустили за межами рамки
    const map = root.querySelector('.mapw')
    if (!map || !canDraw()) return drop(true)
    if (!g.on) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < START) return
      g.on = true
      map.insertAdjacentHTML('beforeend', '<svg class="draw" aria-hidden="true"><line/></svg>')
    }
    const c = cellOf(root.ownerDocument.elementFromPoint(e.clientX, e.clientY))
    if (c && map.contains(c)) advance(g, idOf(c), k => links().includes(k))
    paint()
    const from = map.querySelector(`.cell[data-key="${g.path.at(-1)}"]`), line = map.querySelector('.draw line')
    if (!from) return drop(true)   // квадрат сховали, поки тягнули
    const o = map.getBoundingClientRect(), q = from.getBoundingClientRect()
    Object.entries({ x1: q.left + q.width / 2 - o.left, y1: q.top + q.height / 2 - o.top, x2: e.clientX - o.left, y2: e.clientY - o.top }).forEach(([k, v]) => line.setAttribute(k, v))
  }
  root.addEventListener('click', e => { if (eat) { eat = false; e.stopPropagation(); e.preventDefault() } }, true)
  return win => {
    win.addEventListener('pointermove', move)
    win.addEventListener('pointerup', () => drop(false))
    win.addEventListener('pointercancel', () => drop(true))
    win.addEventListener('keydown', e => { if (e.key === 'Escape' && g && g.on) { drop(true); e.stopImmediatePropagation() } }, true)
  }
}
