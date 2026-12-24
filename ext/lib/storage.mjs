// Сховище браузера для сторінок розширення.
// Сторінки розширення — чужі для Owlbear рамки (iframe іншого сайту): у приватному режимі чи в Safari localStorage може
// бути недоступний і кидає помилку на першому ж зверненні. Тоді все живе в пам'яті цієї вкладки й зникає з її закриттям
// (поле memory: true — сказати людині). Наживо в Safari й приватному режимі не перевірено.

/** localStorage або заміна в пам'яті вкладки з тим самим інтерфейсом. win — для тестів. */
export function safeStorage(win = globalThis.window) {
  try { const s = win.localStorage; s.getItem('x'); return s } catch {
    const m = new Map()
    return { memory: true, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i] ?? null, get length() { return m.size } }
  }
}
