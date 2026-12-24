// Де стоїть вікно. Числа інтерфейсу Owlbear — виміри попередніх проєктів автора (2026-11-27…28, 2026-12-24):
// верхні іконки y 8–48; меню розширень починається з x 16, y 56; колонка інструментів праворуч — останні 64 px.
export const WIDTH = 320            // компактне вікно (затверджений макет В)
export const HEIGHT = 578           // макет: шапка 44, хвиля 12, рядки до 470, кнопка аркуша 52; на екрані 650 px це вся висота
export const MIN_H = 240
export const LEFT = 16, TOP = 56, GAP = 16, BOTTOM = 16, RIGHT = 80
// Поле кубиків: офіційне Dice 2.0.0 займає x 16–426. Далі вікно Simple Clocks 442–762, ми — праворуч від нього.
export const DICE_W = 410, CLOCKS_W = 320

/** Поля OBR.popover.open: праворуч від Simple Clocks; на вузькому екрані зсувається ліворуч. vp = {width, height}, 0 — невідомо. */
export function windowBox(vp) {
  const want = LEFT + DICE_W + GAP + CLOCKS_W + GAP
  const left = vp.width > 0 ? Math.max(LEFT, Math.min(want, vp.width - RIGHT - WIDTH)) : want
  const height = vp.height > 0 ? Math.max(MIN_H, Math.min(HEIGHT, vp.height - TOP - BOTTOM)) : HEIGHT
  return {
    width: WIDTH, height,
    anchorReference: 'POSITION', anchorPosition: { left, top: TOP },
    anchorOrigin: { horizontal: 'LEFT', vertical: 'TOP' }, transformOrigin: { horizontal: 'LEFT', vertical: 'TOP' },
    marginThreshold: LEFT,
  }
}

/* ---------- аркуш ---------- */
// 840 = 1366 − 80 (інструменти) − 442 (край кубиків) = 844, округлено вниз.
export const SHEET_W = 840
const HOME = LEFT + DICE_W + GAP + CLOCKS_W + GAP
/** Чи стане аркуш на місце компактного вікна, нічого не накривши: від 778 + 840 + 80 = 1698 px. */
export const isWide = vp => vp.width >= HOME + SHEET_W + RIGHT
/** Скільки висоти аркуш може взяти щонайбільше: до низу екрана. */
export const sheetCap = vp => vp.height > 0 ? Math.max(MIN_H, vp.height - TOP - BOTTOM) : HEIGHT
/** Місце й розмір аркуша: на широкому екрані x 778, на вужчому — x 442 поверх Simple Clocks; ще вужчий зсуває ліворуч і стискає. */
export function sheetBox(vp) {
  const box = windowBox(vp), width = vp.width > 0 ? Math.min(SHEET_W, vp.width - 2 * LEFT) : SHEET_W, want = isWide(vp) ? HOME : LEFT + DICE_W + GAP
  return { ...box, width, height: Math.min(HEIGHT, sheetCap(vp)), anchorPosition: { left: vp.width > 0 ? Math.max(LEFT, Math.min(want, vp.width - RIGHT - width)) : want, top: TOP } }
}
export async function viewportSize(OBR) {
  const get = f => Promise.resolve().then(f).then(x => x > 0 ? x : 0, () => 0)
  const [width, height] = await Promise.all([get(() => OBR.viewport.getWidth()), get(() => OBR.viewport.getHeight())])
  return { width, height }
}
