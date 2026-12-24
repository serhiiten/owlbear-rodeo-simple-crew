// Збірка розширення для статичного сайту (GitHub Pages тощо): копія ext/ без dev-файлів, шляхи маніфесту — від кореня сайту.
//   node tools/build-pages.mjs <вихідна тека>   (типово dist/extension; для викладання — тека в клоні репозиторію сайту)
// Чому кореневі шляхи: Owlbear клеїть шляхи маніфесту до origin сайту без «/» (відносний «icon.svg» з підтеки став
// «https://<user>.github.ioicon.svg/» і картка показала заглушку). Тому icon, action.icon, action.popover отримують префікс pagesBase з kit.config.json.
// Номер версії маніфесту мусить бути більшим за той, що вже лежить у вихідній теці (npm run bump), інакше збірка зупиняється.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readConfig, syncConfig } from './sync-config.mjs'
import { newer } from './bump-version.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const EXT = path.join(ROOT, 'ext')
// Дозволений склад збірки: усе інше (dev/, фейки, тести, нотатки) на сайт не йде. Нова тека чи тип файлу — дописати сюди й у тест.
export const ALLOWED = /^(manifest\.json|sdk\.js|ui\.css|[a-z0-9-]+\.(html|mjs|svg|png)|lib\/[a-z0-9-]+\.mjs|fonts\/(fonts\.css|OFL-[a-z-]+\.txt|[a-z0-9-]+\.woff2))$/
export const FORBIDDEN = /fake|__dev|probe|localhost/
export const MANIFEST_PATHS = [['icon'], ['action', 'icon'], ['action', 'popover']]

const walk = (d, base = d, out = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    e.isDirectory() ? walk(p, base, out) : out.push(path.relative(base, p).split(path.sep).join('/'))
  }
  return out
}
const get = (o, ks) => ks.reduce((x, k) => x && x[k], o)
const set = (o, ks, v) => { const last = ks[ks.length - 1]; ks.slice(0, -1).reduce((x, k) => x[k], o)[last] = v }

export function buildPages(outDir, { base = readConfig().pagesBase, src = EXT } = {}) {
  if (src === EXT) syncConfig()
  const m = JSON.parse(fs.readFileSync(path.join(src, 'manifest.json'), 'utf8'))
  const prevFile = path.join(outDir, 'manifest.json')
  if (fs.existsSync(prevFile)) {
    const prev = JSON.parse(fs.readFileSync(prevFile, 'utf8')).version
    if (!newer(m.version, prev)) throw new Error(`версія ${m.version} не більша за викладену ${prev}: спершу npm run bump`)
  }
  if (!fs.existsSync(path.join(src, 'sdk.js'))) throw new Error('немає ext/sdk.js: npm run sdk')
  const files = walk(src)
  const bad = files.filter(f => !ALLOWED.test(f) || FORBIDDEN.test(f))
  if (bad.length) throw new Error('у збірку не йдуть: ' + bad.join(', ') + ' (дописати в ALLOWED або прибрати з ext/)')
  fs.rmSync(outDir, { recursive: true, force: true })
  for (const f of files) {
    fs.mkdirSync(path.dirname(path.join(outDir, f)), { recursive: true })
    fs.copyFileSync(path.join(src, f), path.join(outDir, f))
  }
  for (const ks of MANIFEST_PATHS) { const v = get(m, ks); if (typeof v === 'string') set(m, ks, base + v.replace(/^\/+/, '')) }
  fs.writeFileSync(prevFile, JSON.stringify(m, null, 2) + '\n')
  return walk(outDir)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = path.resolve(process.argv[2] || path.join(ROOT, 'dist', 'extension'))
  try {
    const files = buildPages(out)
    console.log(`збірку складено: ${out} (${files.length} файлів, версія ${JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8')).version})`)
  } catch (e) { console.error(e.message); process.exit(1) }
}
