// Кнопка розширення. Рідне меню кнопки в Owlbear стоїть на місці поля кубиків, тому воно тут порожнє: щойно
// відкрилося — відкриває або закриває справжнє вікно праворуч від кубиків і саме закривається. Логіка — у lib/menu.mjs.
import OBR from './sdk.js'
import { startMenu } from './lib/menu.mjs'

const base = location.pathname.replace(/[^/]*$/, '')
const session = (() => { try { return window.sessionStorage } catch { return null } })()
OBR.onReady(() => startMenu({ OBR, session, base }).catch(e => console.error('[simple-crew]', e)))
