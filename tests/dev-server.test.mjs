// Dev-сервер віддає лише ext/ і підробний SDK під /fake/; за межі ext/ не виходить.
import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { resolve } from '../dev-server.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')

test('шляхи dev-сервера', () => {
  assert.equal(resolve('/manifest.json'), path.join(ROOT, 'ext', 'manifest.json'))
  assert.equal(resolve('/'), path.join(ROOT, 'ext', 'menu.html'))
  assert.equal(resolve('/fake/sdk.js'), path.join(ROOT, 'dev', 'fake-sdk.mjs'))
  assert.equal(resolve('/sdk.js'), path.join(ROOT, 'ext', 'sdk.js'))
  assert.equal(resolve('/fake/window.html'), path.join(ROOT, 'ext', 'window.html'))
  assert.equal(resolve('/../kit.config.json'), null)
  assert.equal(resolve('/fake/../../package.json'), null)
})
