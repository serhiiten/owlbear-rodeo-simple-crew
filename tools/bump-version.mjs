// Підняти номер версії розширення перед викладанням: x.y.z → x.y.(z+1) в ext/manifest.json і package.json.
// Навіщо: браузер кешує manifest.json і файли рамок розширення ~10 хв, тож без номера не видно, що саме бачать гравці.
// build-pages.mjs не збирає тією самою версією, що вже лежить у вихідній теці.
//   node tools/bump-version.mjs            патч +1
//   node tools/bump-version.mjs 0.3.0      поставити точно (має бути більшою)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FILES = [path.join(ROOT, 'ext', 'manifest.json'), path.join(ROOT, 'package.json')]

export const parse = v => { const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(v)); return m ? m.slice(1).map(Number) : null }
/** a > b для версій x.y.z. */
export const newer = (a, b) => { const x = parse(a), y = parse(b); if (!x || !y) return false; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false }
export const bump = v => { const p = parse(v); if (!p) throw new Error(`версія не x.y.z: ${v}`); return `${p[0]}.${p[1]}.${p[2] + 1}` }

export function setVersion(to, files = FILES) {
  for (const f of files) {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'))
    if (!newer(to, j.version)) throw new Error(`${path.basename(f)}: ${to} не більша за ${j.version}`)
    j.version = to
    fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n')
  }
  return to
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cur = JSON.parse(fs.readFileSync(FILES[0], 'utf8')).version
  try { console.log('версія', setVersion(process.argv[2] || bump(cur))) } catch (e) { console.error(e.message); process.exit(1) }
}
