// Один kit.config.json: згенерований ext/lib/config.mjs з ним збігається; в інструментах і коді немає вписаних
// абсолютних шляхів, адрес сайту й простору ключів (усе береться з конфігу).
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { readConfig, configSource, OUT, ROOT } from '../tools/sync-config.mjs'

test('ext/lib/config.mjs збігається з kit.config.json (інакше: npm run config)', () => {
  assert.equal(fs.readFileSync(OUT, 'utf8'), configSource(readConfig()))
})

test('конфіг перевіряється: зламаний ключ — зрозуміла помилка', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-config-')), tmp = path.join(dir, 'kit.config.json')
  fs.writeFileSync(tmp, JSON.stringify({ ns: 'no dots', storagePrefix: 'x-', pagesBase: '/a/', devPort: 5190 }))
  try { assert.throws(() => readConfig(tmp), /ns:/) } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

const files = dir => fs.readdirSync(path.join(ROOT, dir), { recursive: true }).map(f => path.join(dir, String(f))).filter(f => /\.(mjs|js|html|json|yaml)$/.test(f) && !f.includes('node_modules') && !f.endsWith('sdk.js'))
const SCAN = [...files('tools'), ...files('dev'), ...files('ext'), ...files('tests'), 'dev-server.mjs', 'package.json'].filter(f => !f.endsWith(path.join('lib', 'config.mjs')))

test('немає вписаних абсолютних шляхів і адрес сайтів', () => {
  const bad = []
  for (const f of SCAN) {
    const t = fs.readFileSync(path.join(ROOT, f), 'utf8')
    if (/[A-Za-z]:[\\/][A-Za-z]/.test(t.replace(/https?:\/\/[^\s'"`)]+/g, ''))) bad.push(f + ': шлях диска')
    if (/\/Users\/|\/home\/[a-z]/.test(t)) bad.push(f + ': домашня тека')
    if (/https?:\/\/(?!localhost)[a-z0-9.-]+\.(github\.io|netlify\.app|pages\.dev)/i.test(t)) bad.push(f + ': адреса сайту')
  }
  assert.deepEqual(bad, [])
})

test('простір ключів і префікс сховища вписано лише в kit.config.json', () => {
  const c = readConfig()
  const bad = SCAN.filter(f => { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); return t.includes(c.ns) || t.includes(`'${c.storagePrefix}`) })
  assert.deepEqual(bad, [])
})
