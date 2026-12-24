// Збирає бібліотеки в файли, які сторінки розширення імпортують напряму (версії — у package.json, без «^»):
//   @owlbear-rodeo/sdk → ext/sdk.js
//   fflate (лише стиснення й розпакування deflate) → ext/lib/fflate.mjs, з текстом ліцензії MIT на початку файла
// Запускається сам у postinstall (npm install, npm ci). Нова версія: змінити її в package.json, npm install, прогнати
// тести й живу перевірку, записати дату й версію в docs/decisions.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const common = { bundle: true, format: 'esm', logLevel: 'warning' }

await build({ ...common, entryPoints: [path.join(ROOT, 'sdk-entry.js')], outfile: path.join(ROOT, 'ext', 'sdk.js') })
await build({
  ...common,
  stdin: { contents: 'export { deflateSync, inflateSync } from "fflate"', resolveDir: ROOT },
  platform: 'browser',
  outfile: path.join(ROOT, 'ext', 'lib', 'fflate.mjs'),
  banner: { js: `/* fflate\n${fs.readFileSync(path.join(ROOT, 'node_modules', 'fflate', 'LICENSE'), 'utf8').trim()}\n*/` },
})
console.log('ext/sdk.js і ext/lib/fflate.mjs зібрано')
