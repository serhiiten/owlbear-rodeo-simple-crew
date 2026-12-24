// Стиснення розділів листа: JSON → deflate → base64 і назад. Синхронно, тож дії лишаються чистими функціями.
import { deflateSync, inflateSync } from './fflate.mjs'

// 64 КБ — у шість із лишком разів більше за весь бюджет листа (9 900 байтів). Захищає вкладку від запису, який
// розпаковується в мегабайти; більший вважаємо зламаним.
export const UNPACK_MAX = 65536
const buf = new Uint8Array(UNPACK_MAX + 1)   // зайвий байт: fflate мовчки обрізає вивід за розміром буфера
const CACHE = 64                             // записів у кеші: розділів сім, решта — недавні версії; далі кеш чистимо
const cache = new Map()

export function pack(x) {
  let s = ''
  for (const b of deflateSync(new TextEncoder().encode(JSON.stringify(x)), { level: 9 })) s += String.fromCharCode(b)
  return btoa(s)
}
/** Рядок → значення або undefined, якщо запис зламаний. Результат спільний (кеш): не міняти його на місці. */
export function unpack(z) {
  if (typeof z !== 'string' || !z) return undefined
  if (cache.has(z)) return cache.get(z)
  let x
  try {
    const out = inflateSync(Uint8Array.from(atob(z), c => c.charCodeAt(0)), { out: buf })
    if (out.length <= UNPACK_MAX) x = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(out))
  } catch { /* зламаний */ }
  if (cache.size >= CACHE) cache.clear()
  cache.set(z, x)
  return x
}
