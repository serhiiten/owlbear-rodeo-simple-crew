// У пакеті немає тексту гри: ні з SRD, ні з листа ’68. Дозволено рядок подяки за SRD, назви ігор в описі режимів і назви готових
// удосконалень «Класики» (рішення автора 2026-12-24): вони є в SRD під CC BY 3.0. З листа ’68 («All rights reserved») — нічого.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
const EXT = path.resolve(import.meta.dirname, '..', 'ext')
// Власні назви, здібності, покращення й володіння з листів ватаги. Самих назв тут немає, лише відбитки: sha256 від слів малими
// літерами через пробіл, без апострофів, перші 12 знаків. Додати назву — її mark().
const mark = s => createHash('sha256').update(s).digest('hex').slice(0, 12)
const words = t => t.toLowerCase().replace(/[’']s?\b/g, '').match(/[a-z]+/g) || []
const BANNED = new Set(`
  012e49daf23a 0275fca08c21 05681deae950 08234c948b5a 11ba74d865cb 1265c031bbfc 13bfabb07807 1bfa6d56ca73 1dc722022142 1f00fdff22b8
  20bb73938676 226ab4fd32d6 276c572a2ec6 27ec4ab2cc3f 2e7c9f5bebbd 3027b52a8b8f 30cd3d4667ed 313d320aebb6 34a7065a2e12 38011b43becd
  3c8002ec1b9a 400b7d9c5c49 44fa15f223a9 4baef153fc4c 554817121a7a 5694b05aa0d7 579afea455ce 5d27867852d3 5d9ad1697993 5e1d4954ab8a
  66d64f9c8669 671860cd70a8 68b481adc419 6cd5a9fe2147 6e753a6b0a37 79866542834f 7ae0cd5beffb 82a3a2752cd9 82cb45b1ee72 95ca972a1050
  971fa55cfccf 9784220977a7 97f7adba04f8 9e2201418761 a04090094c88 a7c750cafa15 aa461757d715 acef2c15bcd3 add455a8dde1 bb56cd6990fa
  bc0ca173cbe1 bd42238a1fc0 c1ae0d2798bf c2512fc1afd8 cf50273dd341 d133a66dd576 e292dbfc01a3 e48e26fd3c0c eb7d887a714a ed6b712d884d
  ee510d1a07ac ef5fe2424d9b f23eece213e8 f86a40fd9ec4 fd565dfa8c2f
`.trim().split(/\s+/)), LONGEST = 5
const found = t => { const w = words(t), out = new Set(); for (let i = 0; i < w.length; i++) for (let n = 1; n <= LONGEST; n++) { const s = w.slice(i, i + n).join(' '); if (BANNED.has(mark(s)) || BANNED.has(mark(s.replace(/s$/, '')))) out.add(s) } return [...out] }
test('в ext/ немає слів із листів, крім готових удосконалень', async () => {
  const { TEXTS } = await import('../ext/lib/texts.mjs'), { upg } = TEXTS.en, ready = new Set([upg.quality, upg.training, ...Object.keys(upg).filter(k => /^up/.test(k)).map(k => upg[k])].map(s => s.toLowerCase()))
  assert.equal(ready.size, 20)
  const files = fs.readdirSync(EXT, { recursive: true }).map(String).filter(f => /\.(mjs|html|css|json|svg)$/.test(f) && !/fflate\.mjs$/.test(f))
  assert.ok(files.length > 10); assert.equal(BANNED.size, 65); assert.equal(found('a tavern, two taverns').length, 2, 'пошук справді ловить')
  assert.deepEqual(files.flatMap(f => found(fs.readFileSync(path.join(EXT, f), 'utf8')).filter(w => !(ready.has(w) && ['texts.mjs', 'templates.mjs'].includes(path.basename(f)))).map(w => `${f}: ${w}`)), [])
})
test('рядок подяки за SRD є в налаштуваннях і README', async () => {
  const { SRD } = await import('../ext/lib/texts.mjs'), { settings } = await import('../ext/lib/view.mjs'), { TEXTS } = await import('../ext/lib/texts.mjs')
  assert.match(SRD, /John Harper.*Creative Commons Attribution 3\.0 Unported/)
  assert.ok(settings({ gm: false, edit: false, hidden: [], share: 0, lang: 'uk', T: TEXTS.uk }).includes('John Harper'))
  assert.ok(fs.readFileSync(path.join(EXT, '..', 'README.md'), 'utf8').includes(SRD))
})
