// Режими листа: які лічильники є, скільки в них поділок. Лише будова; назви полів і готових удосконалень — у texts.mjs.
// Id полів після публікації не міняти: за ними лежать дані кімнат.
//   n поділок (типово), p показувати в компактному вікні, fixed розмір не міняється,
//   turf скільки поділок може забрати територія, groups розмір за кількістю відкритих сховищ,
//   reset повний лічильник пропонує «Скинути», to … і +1 до іншого
export const FIELDS = {
  tier: { n: 4, p: 1, fixed: true },
  hold: { n: 1, p: 1, fixed: true },
  rep: { n: 12, p: 1, turf: 6, reset: true },
  heat: { n: 9, p: 1, reset: true, to: 'want' },
  want: { n: 4, p: 1 },
  coin: { n: 16, p: 1, fixed: true, groups: [4, 8, 16] },
  xp: { n: 8, p: 1, reset: true },
  anger: { n: 4, p: 0 },
}
export const FIELD_IDS = Object.keys(FIELDS)
const COMMON = ['tier', 'hold', 'rep', 'heat', 'want', 'coin', 'xp']
const NOTES = ['gname', 'ctype', 'repw', 'base', 'hunt', 'ops']
// Режим = дизайн + набір полів + назви (texts.mjs, by68) разом. map — типове поле володінь: [стовпчиків, рядів].
export const BASES = {
  classic: { fields: COMMON, sizes: {}, info: NOTES, map: [5, 3], ready: true },
  funk: { fields: [...COMMON, 'anger'], sizes: { xp: 10 }, info: [...NOTES, 'boss'], map: [5, 4] },
}
/**
 * Готові удосконалення ватаги (рішення автора 2026-12-24; є в SRD, CC BY 3.0): група → {id: позначок}. Назви — у texts.mjs, upg.
 * У кімнаті лежать лише позначені, звичайним записом списку up без назви. chain — позначки зв'язано: удосконалення діє, коли заповнено всі.
 */
export const UPGRADES = {
  lair: { upcarriage: 2, upboathouse: 2, uphidden: 1, upquarters: 1, upsecure: 2, upvault: 2, upworkshop: 1 },
  quality: { updocuments: 1, upgear: 1, upimplements: 1, upsupplies: 1, uptools: 1, upweapons: 1 },
  training: { upinsight: 1, upprowess: 1, upresolve: 1, uppersonal: 1, upmastery: 4 },
}
export const CHAIN = 'upmastery'
export const READY = Object.assign({}, ...Object.values(UPGRADES))
export const BASE_IDS = Object.keys(BASES)
export const INFO_IDS = [...NOTES, 'boss']
/** Кількість поділок поля в режимі. */
export const sizeOf = (id, base) => BASES[base]?.sizes[id] ?? FIELDS[id].n
