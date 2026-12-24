// Кнопка розширення: клік відкриває або закриває вікно. SDK і сховище передає menu.mjs.
// Owlbear вантажить сторінку меню наперед, разом із кімнатою (жива перевірка 2026-12-24), тож «сторінка готова» ще не
// означає «кнопку натиснули»: на старті питаємо action.isOpen(), далі слухаємо onOpenChange.
import { windowBox, viewportSize } from './layout.mjs'
import { WIN_ID, isOpen, stopBeat, askClose, takeAsk } from './pulse.mjs'

const TWICE_MS = 300   // той самий клік може прийти двічі: з isOpen() і з onOpenChange
const ASK_MS = 1000    // вікно в тій самій вкладці чує прохання за мілісекунди; секунда — запас на зайнятий комп'ютер

export async function startMenu({ OBR, session, base, now = () => Date.now(), askMs = ASK_MS }) {
  let last = -Infinity
  async function open() {
    const box = windowBox(await viewportSize(OBR))
    // disableClickAway: інакше перший же клік по мапі закриє вікно
    await OBR.popover.open({ id: WIN_ID, url: `${base}window.html?h=${box.height}`, ...box, disableClickAway: true, hidePaper: true })
  }
  async function toggle() {
    if (now() - last < TWICE_MS) return
    last = now()
    try {
      if (!isOpen(session, now())) await open()
      else {
        askClose(session)
        // прохання ніхто не забрав: вікна вже немає, а свіжа позначка лишилася від нього
        setTimeout(() => { if (takeAsk(session)) { stopBeat(session); Promise.resolve(OBR.popover.close(WIN_ID)).then(open).catch(e => console.error('[simple-crew]', e)) } }, askMs)
      }
    } catch (e) { console.error('[simple-crew]', e) }
    await OBR.action.close()
  }
  OBR.action.onOpenChange(open => { if (open) toggle() })
  if (await OBR.action.isOpen()) await toggle()   // клік прийшов раніше, ніж сторінка почала слухати
}
