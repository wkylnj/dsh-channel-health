import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

function loadDictionaryLiterals() {
  // Evaluate only the dictionary declarations, not React or the application.
  const start = source.indexOf('    const zh = {')
  const end = source.indexOf('\n    const CSS =', start)
  assert.ok(start >= 0 && end > start)
  return runInNewContext(`${source.slice(start, end)}\n;({ zh, en })`, {}, { timeout: 1000 })
}

function loadResultSorter() {
  // Evaluate the pure ordering function without initializing DSH or React.
  const start = source.indexOf('    function sortResultRows(')
  const end = source.indexOf('\n\n    function readSelection', start)
  assert.ok(start >= 0 && end > start)
  return runInNewContext(`${source.slice(start, end)}\n;sortResultRows`, {}, { timeout: 1000 })
}

function placeholderNames(template) {
  return [...template.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()
}

test('DSH locale templates are strings and match named arguments on the initial panel', () => {
  const { zh, en } = loadDictionaryLiterals()
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort())
  for (const key of Object.keys(zh)) {
    assert.equal(typeof zh[key], 'string', `zh.${key} must be a string, not a function`)
    assert.equal(typeof en[key], 'string', `en.${key} must be a string, not a function`)
    assert.deepEqual(placeholderNames(zh[key]), placeholderNames(en[key]), key)
  }
  assert.deepEqual(placeholderNames(zh.probeCost), ['count'])
  assert.match(source, /t\('probeCost', \{ count: fingerprintRequests \}\)/)
  assert.match(source, /name: 'main', key: 'channel-health', locale: NS/)
  assert.equal(zh.probeCost.replace(/\{(\w+)\}/g, (_match, name) => String({ count: 3 }[name])),
    '存活、首响应和速度共享 1 次请求；每个模型的指纹用 3 次请求，鹈鹕用 1 次。')
})

test('result records order by newest check; refreshed models move to the top and timestamp ties use persisted order', () => {
  const sort = loadResultSorter()
  const ordered = sort([
    { id: 'older', sortOrder: { active: false, currentAt: 0, latestAt: 100, resultOrder: 0, activeOrder: 0 } },
    { id: 'newest', sortOrder: { active: false, currentAt: 0, latestAt: 300, resultOrder: 1, activeOrder: 1 } },
    { id: 'tie-old', sortOrder: { active: false, currentAt: 0, latestAt: 200, resultOrder: 2, activeOrder: 2 } },
    { id: 'tie-new', sortOrder: { active: false, currentAt: 0, latestAt: 200, resultOrder: 3, activeOrder: 3 } },
    { id: 'retested', sortOrder: { active: false, currentAt: 0, latestAt: 400, resultOrder: 4, activeOrder: 4 } },
  ])
  assert.deepEqual(ordered.map(row => row.id), ['retested', 'newest', 'tie-new', 'tie-old', 'older'])
})

test('active scan stays above history and newly completed probes rise in real time', () => {
  const sort = loadResultSorter()
  const ordered = sort([
    { id: 'history', sortOrder: { active: false, currentAt: 0, latestAt: 900, resultOrder: 9, activeOrder: 0 } },
    { id: 'queued', sortOrder: { active: true, currentAt: 0, latestAt: 10, resultOrder: 0, activeOrder: 0 } },
    { id: 'completed-first', sortOrder: { active: true, currentAt: 1000, latestAt: 1000, resultOrder: 1, activeOrder: 1 } },
    { id: 'completed-newest', sortOrder: { active: true, currentAt: 1100, latestAt: 1100, resultOrder: 2, activeOrder: 2 } },
  ])
  assert.deepEqual(ordered.map(row => row.id), ['completed-newest', 'completed-first', 'queued', 'history'])
})
