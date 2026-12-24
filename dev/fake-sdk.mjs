// Підробний Owlbear SDK для перевірки поза Owlbear (dev-server.mjs віддає його як /fake/sdk.js). Лише виклики, якими
// користуємося. Кімната живе в localStorage й ділиться між вкладками через BroadcastChannel: ГМ і гравець — дві вкладки.
// Поводиться не добріше за справжній: ≈10 записів за секунду, межа кімнати 16 000 байтів. Запис одразу видно в себе
// (setMetadata відповідає зі своєї копії), до інших він іде 2 × LAG ≈ 0,7 с; з двох одночасних лишається той, що прийшов на
// «сервер» пізніше, і той, хто програв, бачить це лише з події (живий вимір 2026-12-24: 0,65–1,05 с).
import { STORAGE_PREFIX } from './lib/config.mjs'
const as = sessionStorage.getItem('fake-as') || 'gm', theme = sessionStorage.getItem('fake-theme') || 'dark'
const KEY = 'fake-room', host = window.parent.__room || { open() {}, close() {}, setHeight() {}, setWidth() {}, onOpen() {}, setMenu() {}, openModal() {}, closeModal() {}, isMenuOpen: () => false, toast() {} }
const real = window.localStorage, clone = x => JSON.parse(JSON.stringify(x))
// «окремий браузер» на кожного: особисті ключі розширення з префіксом ролі
Object.defineProperty(window, 'localStorage', { configurable: true, value: {
  getItem: k => real.getItem(k.startsWith(STORAGE_PREFIX) ? as + ':' + k : k), setItem: (k, v) => real.setItem(k.startsWith(STORAGE_PREFIX) ? as + ':' + k : k, v),
} })
const load = () => JSON.parse(real.getItem(KEY) || '{}')
const bc = new BroadcastChannel('fake-room'), roomCbs = new Set(), playerCbs = new Set()
// читаємо після паузи: запис сусідньої вкладки доходить у localStorage пізніше за сигнал BroadcastChannel
const LAG = 350, pending = new Map()   // pending: свої записи, яких «сервер» ще не підтвердив
let known = load(), id = 0
const look = () => ({ ...known, ...Object.fromEntries([...pending].map(([k, x]) => [k, x.v])) })
const tell = () => { const m = look(); roomCbs.forEach(f => f(clone(m))) }
const fire = () => setTimeout(() => { known = load(); tell() }, LAG)
let role = as === 'gm' ? 'GM' : 'PLAYER'
bc.onmessage = e => { if (e.data === 'room') fire() }
window.__fake = { load, set role(r) { role = r } }
let stamps = [], drop = 0
window.__fake.dropNext = n => { drop = n }
export default {
  onReady: f => setTimeout(f, 0),
  player: { getRole: async () => role, onChange: f => { playerCbs.add(f); return () => playerCbs.delete(f) } },
  room: {
    getMetadata: async () => clone(look()),
    async setMetadata(patch) {
      const t = Date.now(); stamps = stamps.filter(x => t - x < 1000)
      if (stamps.length >= 10) throw { error: { name: 'RateLimitHit', message: 'Too many requests' } }
      stamps.push(t)
      if (drop > 0) { drop--; return }
      const mark = ++id, own = clone(patch)
      for (const [k, v] of Object.entries(own)) pending.set(k, { v, mark })
      setTimeout(tell, 10)
      setTimeout(() => {
        const next = { ...load(), ...own }
        if (new TextEncoder().encode(JSON.stringify(next)).length <= 16000) { real.setItem(KEY, JSON.stringify(next)); bc.postMessage('room') }   // інакше мовчки, як справжній
        setTimeout(() => { known = load(); for (const k of Object.keys(own)) if (pending.get(k)?.mark === mark) pending.delete(k); tell() }, LAG)
      }, LAG)
    },
    onMetadataChange: f => { roomCbs.add(f); return () => roomCbs.delete(f) },
  },
  notification: { show: async t => host.toast(t) },
  theme: { getTheme: async () => ({ mode: theme.toUpperCase() }), onChange: () => () => {} },
  viewport: { getWidth: async () => window.parent.innerWidth, getHeight: async () => window.parent.innerHeight },
  action: { isOpen: async () => host.isMenuOpen(), close: async () => host.setMenu(false), onOpenChange: f => { host.onOpen(f); return () => {} } },
  popover: { open: async p => host.open(p), close: async id => host.close(id), setHeight: async (id, h) => host.setHeight(id, h), setWidth: async (id, w) => host.setWidth(id, w) },
  modal: { open: async p => host.openModal(p), close: async id => host.closeModal(id) },
}
