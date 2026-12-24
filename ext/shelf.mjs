// Полиця: порожня рамка на всю сторінку Owlbear, над усіма вікнами. Лист на неї ставить lib/page.mjs з вікна ватаги.
// Сама лише стежить, щоб не лишитися порожньою: невидима рамка не дала б клацати мапу.
import OBR from './sdk.js'
import { NS } from './lib/config.mjs'

const ALONE_MS = 9000   // лист чекає на полицю до 8 с (SHELF_MS у page.mjs) і секунда запасу
const born = Date.now(), leave = () => OBR.onReady(() => OBR.modal.close(NS + '/sheet').catch(e => console.error('[simple-crew]', e)))
// стилі вантажаться до модуля, тож лист одразу стає в готовий вигляд
window.__shelf = new URLSearchParams(location.search).get('id')
setInterval(() => { if (window.__owner ? window.__owner.closed : Date.now() - born > ALONE_MS) leave() }, 500)
document.addEventListener('keydown', e => { if (e.key === 'Escape' && (!window.__owner || window.__owner.closed)) leave() })
