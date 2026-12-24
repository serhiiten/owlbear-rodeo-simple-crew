// Вікно ватаги: лише справжній SDK і DOM браузера, логіка — у lib/page.mjs.
import OBR from './sdk.js'
import { startWindow } from './lib/page.mjs'
import { safeStorage } from './lib/storage.mjs'

const session = (() => { try { return window.sessionStorage } catch { return null } })()
OBR.onReady(() => startWindow({ OBR, doc: document, win: window, storage: safeStorage(), session }).catch(e => console.error('[simple-crew]', e)))
