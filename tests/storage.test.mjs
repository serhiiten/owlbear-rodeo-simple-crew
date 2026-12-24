// localStorage недоступний (приватний режим, Safari, чужа рамка) → сховище в пам'яті вкладки з тим самим інтерфейсом.
import test from 'node:test'
import assert from 'node:assert/strict'
import { safeStorage } from '../ext/lib/storage.mjs'

test('є localStorage — віддається він', () => {
  const ls = { getItem: () => null }
  assert.equal(safeStorage({ localStorage: ls }), ls)
})

test('localStorage кидає помилку — запасне сховище в пам\'яті', () => {
  const win = {}
  Object.defineProperty(win, 'localStorage', { get() { throw new Error('SecurityError') } })
  const s = safeStorage(win)
  assert.equal(s.memory, true)
  s.setItem('k', 1)
  assert.equal(s.getItem('k'), '1')
  assert.equal(s.length, 1)
  s.removeItem('k')
  assert.equal(s.getItem('k'), null)
})
