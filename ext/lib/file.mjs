// Лист у файл і назад. Файл — JSON {app, v, base режим, blank?, sheet}; відкриття проходить ту саму чистку, що й кімната.
// Дозвіл гравцям — налаштування столу, у файл не йде.
import { sheetOf, sheetData } from './store.mjs'
import { BASE_IDS } from './templates.mjs'

export const APP = 'simple-crew', FILE_V = 1

export function sheetToFile(room) {
  const { t, b, rec } = sheetOf(room)
  return JSON.stringify({ app: APP, v: FILE_V, base: t, ...(b && { blank: true }), sheet: rec }, null, 1)
}
/** Текст файлу → {data} для дії sheet або {error: 'BadFile' | 'NewerFile'}. */
export function fileToSheet(text) {
  let x
  try { x = JSON.parse(String(text).replace(/^\ufeff/, '')) } catch { return { error: 'BadFile' } }
  if (!x || x.app !== APP || !Number.isInteger(x.v) || x.v < 1) return { error: 'BadFile' }
  if (x.v > FILE_V) return { error: 'NewerFile' }
  if (!BASE_IDS.includes(x.base) || !x.sheet || typeof x.sheet !== 'object' || Array.isArray(x.sheet)) return { error: 'BadFile' }
  const { broken, ...data } = sheetData({ t: x.base, b: x.blank === true, rec: x.sheet })
  return broken.length ? { error: 'BadFile' } : { data }
}
/** Назва файлу з назви ватаги: без знаків, яких не приймає Windows. */
export const fileName = s => `${String(s || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '') || APP}.json`
