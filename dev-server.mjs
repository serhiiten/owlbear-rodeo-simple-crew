// Локальний сервер розширення (лише петля 127.0.0.1 і ::1, ніколи не публікується).
//   /…        → ext/: справжній Owlbear бере маніфест звідси: Профіль → Extensions → Add Custom Extension →
//               http://localhost:<devPort>/manifest.json
//   /fake/…   → ті самі сторінки з підробним Owlbear (dev/fake-sdk.mjs): /fake/room.html?as=gm&reset=1 — кімната ГМа,
//               /fake/room.html?as=<ім'я> у другій вкладці — гравець у тій самій кімнаті.
// Порт: devPort з kit.config.json, або змінна PORT.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readConfig, syncConfig } from './tools/sync-config.mjs'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const EXT = path.join(ROOT, 'ext')
const DEVDIR = path.join(ROOT, 'dev')
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }

const inside = (file, dir) => file === dir || file.startsWith(dir + path.sep)

/** URL-шлях → файл або null (поза ext/ нічого не віддається, крім підробного SDK). */
export function resolve(p) {
  const fake = p.startsWith('/fake/')
  const rel = fake ? p.slice('/fake'.length) : p
  if (fake && rel === '/sdk.js') return path.join(DEVDIR, 'fake-sdk.mjs')
  if (fake && rel === '/room.html') return path.join(DEVDIR, 'room.html')
  const file = path.normalize(path.join(EXT, rel === '/' ? 'menu.html' : rel))
  return inside(file, EXT) ? file : null
}

function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Private-Network', 'true')   // https-сторінка Owlbear тягне файли з localhost
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }
  try {
    const file = resolve(decodeURIComponent(new URL(req.url, 'http://localhost').pathname))
    if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found') }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' })
    fs.createReadStream(file).pipe(res)
  } catch (e) { res.writeHead(500); res.end(String(e)) }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  syncConfig()
  const port = Number(process.env.PORT || readConfig().devPort)
  http.createServer(handler).listen(port, '127.0.0.1', () => console.log(`dev server: http://localhost:${port}/manifest.json  (підробний Owlbear: http://localhost:${port}/fake/room.html?as=gm)`))
  http.createServer(handler).listen(port, '::1').on('error', e => console.log('ipv6 loopback skipped:', e.code))
}
