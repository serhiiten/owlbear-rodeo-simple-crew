// Збірка для статичного сайту: лише дозволені файли, без dev і фейків, шляхи маніфесту від кореня з префіксом із конфігу,
// версія мусить рости з кожним викладанням.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildPages, ALLOWED, FORBIDDEN, MANIFEST_PATHS } from '../tools/build-pages.mjs'
import { readConfig } from '../tools/sync-config.mjs'
import { newer, bump, parse } from '../tools/bump-version.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'kit-build-'))
const haveSdk = fs.existsSync(path.join(ROOT, 'ext', 'sdk.js'))

test('склад збірки й шляхи маніфесту', { skip: haveSdk ? false : 'немає ext/sdk.js (npm run sdk)' }, () => {
  const out = tmp()
  try {
    const files = buildPages(path.join(out, 'site'))
    for (const f of files) { assert.match(f, ALLOWED, f); assert.doesNotMatch(f, FORBIDDEN, f) }
    for (const must of ['manifest.json', 'menu.html', 'window.html', 'shelf.html', 'shelf.mjs', 'ui.css', 'fonts/fonts.css', 'sdk.js', 'lib/config.mjs', 'lib/room.mjs']) assert.ok(files.includes(must), must)
    for (const f of files.filter(f => /\.(html|mjs)$/.test(f))) assert.doesNotMatch(fs.readFileSync(path.join(out, 'site', f), 'utf8'), /localhost|fake-sdk/, f)
    const m = JSON.parse(fs.readFileSync(path.join(out, 'site', 'manifest.json'), 'utf8'))
    const base = readConfig().pagesBase
    for (const ks of MANIFEST_PATHS) {
      const u = ks.reduce((x, k) => x[k], m)
      assert.ok(u.startsWith(base), `${ks.join('.')}: ${u}`)
      assert.ok(fs.existsSync(path.join(out, 'site', u.slice(base.length))), u)
    }
  } finally { fs.rmSync(out, { recursive: true, force: true }) }
})

test('тією самою версією вдруге не збирає', { skip: haveSdk ? false : 'немає ext/sdk.js' }, () => {
  const out = tmp()
  try {
    buildPages(path.join(out, 'site'))
    assert.throws(() => buildPages(path.join(out, 'site')), /npm run bump/)
  } finally { fs.rmSync(out, { recursive: true, force: true }) }
})

test('зайвий файл в ext/ зупиняє збірку', () => {
  const out = tmp(), src = path.join(out, 'ext')
  try {
    fs.mkdirSync(src)
    fs.writeFileSync(path.join(src, 'manifest.json'), JSON.stringify({ version: '1.0.0', icon: '/i.svg' }))
    fs.writeFileSync(path.join(src, 'sdk.js'), '')
    fs.writeFileSync(path.join(src, 'notes.txt'), '')
    assert.throws(() => buildPages(path.join(out, 'site'), { base: '/x/', src }), /notes\.txt/)
  } finally { fs.rmSync(out, { recursive: true, force: true }) }
})

test('версії: bump і порівняння', () => {
  assert.equal(bump('0.1.9'), '0.1.10')
  assert.equal(newer('0.1.10', '0.1.9'), true)
  assert.equal(newer('0.1.9', '0.1.9'), false)
  assert.equal(newer('1.0.0', '0.9.99'), true)
})

test('маніфест і package.json мають ту саму версію x.y.z', () => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'ext', 'manifest.json'), 'utf8'))
  const p = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
  assert.ok(parse(m.version), m.version)
  assert.equal(m.version, p.version)
  assert.equal(m.manifest_version, 1)
  for (const ks of MANIFEST_PATHS) assert.ok(fs.existsSync(path.join(ROOT, 'ext', ks.reduce((x, k) => x[k], m).replace(/^\/+/, ''))), ks.join('.'))
})
