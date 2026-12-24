// Перенос назви в компактному вікні. Порядок: звичайний шрифт → менший, доки найдовше слово й усі рядки не влізуть у
// колонку → назва стає над лічильником на всю ширину звичайним шрифтом і росте вниз, а слово, ширше за вікно, переноситься.
// Назва ніколи не обрізається.
const MIN = 13, ROW = 64   // 64: три рядки звичайним шрифтом; довша назва займає менше місця над лічильником
/** Однолітерне слово («з», «у», «a») тримається наступного, а не висить у кінці рядка. */
export const glue = s => s.replace(/(^|\s)(\p{L})\s+(?=\S)/gu, '$1$2\u00a0')

export function fitName(el) {
  if (!el.clientWidth) return
  const plain = el.textContent.replace(/\u00a0/g, ' ')
  const set = t => { if (el.textContent !== t) el.textContent = t }
  const wide = () => el.scrollWidth > el.clientWidth, bad = () => wide() || el.scrollHeight > ROW
  el.style.fontSize = ''
  el.classList.remove('long', 'tall')
  set(glue(plain))
  if (wide()) set(plain)
  let px = parseFloat(getComputedStyle(el).fontSize)
  while (px > MIN && bad()) el.style.fontSize = --px + 'px'
  if (!bad()) return
  el.classList.add('tall')
  el.style.fontSize = ''
  set(glue(plain))
  if (wide()) { set(plain); el.classList.add('long') }
}
/**
 * Квадрат мапи: слово не рветься посередині. Не влазить — кегль менший (окремо назві й нотатці), до 9,5 px,
 * бо саме там слово на 12 літер ще вміщається ціле. Довше рвемо, звичайним кеглем і з переносом.
 */
export function fitCell(cell) {
  for (const el of cell.querySelectorAll('.cn, .cb')) {
    el.style.fontSize = ''
    el.classList.add('whole')
    let px = parseFloat(getComputedStyle(el).fontSize)
    while (px > 9.5 && el.scrollWidth > el.clientWidth) el.style.fontSize = (px -= .5) + 'px'
    if (el.scrollWidth > el.clientWidth) { el.style.fontSize = ''; el.classList.remove('whole') }
  }
}
/** Назва ватаги в шапці: до двох рядків звичайним шрифтом, далі менший (14 px); що не влізло в п'ять рядків, прокручується. */
export function fitTitle(el) {
  el.style.fontSize = el.style.overflowY = ''
  let px = parseFloat(getComputedStyle(el).fontSize)
  while (px > 14 && el.scrollHeight > 60) el.style.fontSize = --px + 'px'
  // літери трохи вищі за рядок: через ці 2–3 px смуга з'являлася біля будь-якої назви
  if (el.scrollHeight - el.clientHeight > 4) el.style.overflowY = 'auto'
}

/**
 * Назви й смуга прокрутки разом. Смуга звужує колонку, від цього довга назва займає більше рядків, а список стає вищим:
 * раз з'явившись (наприклад, від відкритої форми), смуга вже не зникала, хоча без неї все влазило. Тому щоразу приміряємо
 * список без смуги. changed — назви, які щойно перемалювали.
 */
export function fitList(list, changed, fit = fitName) {
  const was = list.style.overflowY === 'auto'
  list.style.overflowY = 'hidden'
  changed.forEach(fit)
  const scroll = list.scrollHeight > list.clientHeight
  if (scroll) list.style.overflowY = 'auto'
  if (scroll !== was) list.querySelectorAll('.nm').forEach(fit)   // ширина колонки змінилася для всіх
  else if (scroll) changed.forEach(fit)
}
