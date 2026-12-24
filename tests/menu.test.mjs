// Кнопка розширення: що відкриває вікно, а що ні.
import test from 'node:test'
import assert from 'node:assert/strict'
import { startMenu } from '../ext/lib/menu.mjs'
import { WIN_ID, beat, stopBeat, takeAsk } from '../ext/lib/pulse.mjs'

async function room({ menuOpen = false } = {}) {
  const m = new Map(), calls = []
  let t = 10000, cb = null
  const session = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }
  const OBR = {
    action: { isOpen: async () => menuOpen, onOpenChange: f => { cb = f }, close: async () => { calls.push('menu closed'); cb(false) } },
    popover: { open: async p => { calls.push('open ' + p.url); assert.equal(p.id, WIN_ID); beat(session, t) }, close: async () => { calls.push('close') } },
    viewport: { getWidth: async () => 1366, getHeight: async () => 650 },
  }
  await startMenu({ OBR, session, base: '/x/', now: () => t, askMs: 0 })
  const tick = () => new Promise(ok => setTimeout(ok, 5))
  return { calls, async click(ms = 1000, then = () => {}) { t += ms; cb(true); then(); await tick() }, windowCloses() { if (takeAsk(session)) stopBeat(session) }, keepAlive: () => beat(session, t) }
}

test('Owlbear вантажить меню наперед: без кліку вікно не відкривається', async () => {
  const r = await room()
  assert.deepEqual(r.calls, [])
})
test('клік відкриває, другий просить вікно закритися самому, третій знову відкриває; меню щоразу зникає', async () => {
  const r = await room()
  await r.click(); r.keepAlive(); await r.click(1000, r.windowCloses); await r.click()
  assert.deepEqual(r.calls.map(c => c.split(' ')[0]), ['open', 'menu', 'menu', 'open', 'menu'])
})
test('позначка свіжа, а вікна вже немає: клік відкриває нове', async () => {
  const r = await room()
  await r.click(); r.keepAlive(); await r.click()
  assert.deepEqual(r.calls.map(c => c.split(' ')[0]), ['open', 'menu', 'menu', 'close', 'open'])
})
test('клік, що випередив завантаження меню, не губиться і не рахується двічі', async () => {
  const r = await room({ menuOpen: true })
  await r.click(10)
  assert.deepEqual(r.calls, ['open /x/window.html?h=578', 'menu closed'])
})
