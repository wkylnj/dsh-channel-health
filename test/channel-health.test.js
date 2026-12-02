import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import { apply, inject } from '../index.js'
import { runFingerprint } from '../lib/fingerprint.js'
import { createMonitor } from '../lib/monitor.js'
import { inspectPelican, PELICAN_PROMPT } from '../lib/pelican.js'
import { probeChat, SPEED_PROMPT } from '../lib/probe.js'

const stop = { type: 'finish', reason: { kind: 'stop' } }
const text = value => ({ type: 'text-delta', text: value })
const draw = '<svg viewBox="0 0 24 24"><defs><linearGradient id="p"/></defs><svg x="1" y="1"><g><path fill="url(#p)" d="M0 0h8v8z"/><animateTransform attributeName="transform" type="rotate" from="0 4 4" to="360 4 4" dur="2s" repeatCount="indefinite"/></g></svg></svg>'
const openCode = { provider: 'opencode-bridge', model: 'deepseek-v4.1-flash-free' }
const fakeLlm = () => ({
  listProviders: () => [openCode.provider, 'qoder', 'qoder-global', 'trae-enterprise', 'workbuddy-global', 'local', 'unreadable'].map(id => ({ id, name: id })),
  async listModels(provider) {
    if (provider === 'unreadable') throw Error('private provider error')
    return [{ id: provider === openCode.provider ? openCode.model : 'custom/model' }]
  },
  async *stream(request) {
    const prompt = request.messages[0].content[0].text
    yield text(prompt === PELICAN_PROMPT ? `\`\`\`svg\n${draw}\n\`\`\`` : 'OK')
    yield { type: 'usage', usage: { outputTokens: 3 } }
    yield stop
  },
})

async function until(read, condition, timeoutMs = 4_000) {
  const end = Date.now() + timeoutMs
  do {
    const value = await read()
    if (condition(value)) return value
    await delay(15)
  } while (Date.now() < end)
  assert.fail('timed out waiting for monitor state')
}

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-channel-health-test-'))
  t.after(() => rm(dir, { force: true, recursive: true }))
  return dir
}

test('timing separates reasoning from visible output, and speed uses provider usage', async () => {
  const llm = { async *stream(input) {
    assert.equal(input.provider, openCode.provider)
    assert.equal(input.messages[0].content[0].text, SPEED_PROMPT)
    yield { type: 'reasoning-delta', text: 'private reasoning' }
    await delay(30)
    yield text(' ')
    yield text('1 2 3 ')
    await delay(110)
    yield text('4 5 6')
    yield { type: 'usage', usage: { outputTokens: 120 } }
    yield stop
  } }
  const result = await probeChat(llm, { ...openCode, prompt: SPEED_PROMPT, timeoutMs: 1000, maxTokens: 512, maxTextBytes: 100 })
  assert.equal(result.ok, true)
  assert.ok(result.firstTextMs > result.firstTokenMs)
  assert.ok(result.tokensPerSecond > 0)
  assert.equal(result.outputTokens, 120)
  assert.equal(result.text, ' 1 2 3 4 5 6')

  const batched = await probeChat(fakeLlm(), { ...openCode, prompt: SPEED_PROMPT, timeoutMs: 1000, maxTokens: 512 })
  assert.equal(batched.ok, true)
  assert.equal(batched.tokensPerSecond, null)
})

test('an unresponsive iterator cannot block timeouts; oversized output aborts its request', async () => {
  let signal
  let close = false
  const stalled = { stream(request) {
    signal = request.signal
    return { [Symbol.asyncIterator]() { return this }, next: () => new Promise(() => {}), return() { close = true } }
  } }
  const result = await probeChat(stalled, { ...openCode, prompt: 'OK', timeoutMs: 20, maxTokens: 100 })
  assert.equal(result.code, 'TIMEOUT')
  assert.ok(signal.aborted && close)

  const oversized = { async *stream(request) {
    signal = request.signal
    yield text('x'.repeat(64))
    assert.fail('no further data should be requested')
  } }
  const large = await probeChat(oversized, { ...openCode, prompt: 'OK', timeoutMs: 1000, maxTokens: 100, maxTextBytes: 20 })
  assert.equal(large.textLimited, true)
  assert.equal(large.text, '')
  assert.equal(signal.aborted, true)
})

test('the idle guard reports a stall separately from the wall-clock deadline', async () => {
  // Slow but never silent: finishes only if the deadline leaves room for it.
  const steady = () => ({ async *stream() {
    for (let index = 0; index < 15; index++) {
      await delay(10)
      yield text('x')
    }
    yield { type: 'usage', usage: { outputTokens: 15 } }
    yield stop
  } })

  const rushed = await probeChat(steady(), { ...openCode, prompt: 'OK', timeoutMs: 80, idleTimeoutMs: 40, maxTokens: 100 })
  assert.equal(rushed.code, 'TIMEOUT')

  const patient = await probeChat(steady(), { ...openCode, prompt: 'OK', timeoutMs: 5_000, idleTimeoutMs: 60, maxTokens: 100 })
  assert.equal(patient.ok, true)
  assert.ok(patient.durationMs >= 140)

  // Emits once, then goes silent past the idle window: a stall, not a deadline expiry.
  const stalling = { async *stream() {
    yield text('x')
    await new Promise(() => {})
  } }
  const stalled = await probeChat(stalling, { ...openCode, prompt: 'OK', timeoutMs: 5_000, idleTimeoutMs: 40, maxTokens: 100 })
  assert.equal(stalled.code, 'STALLED')
  assert.equal(stalled.ok, false)
})

test('pelican XML extracts the whole nested image; rejects unsafe, truncated and empty documents', () => {
  const { svg } = inspectPelican(`Result\n\`\`\`svg\n${draw}\n\`\`\``)
  assert.equal(svg, draw.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))
  assert.equal(inspectPelican('no model drawing').code, 'SVG_MISSING')
  assert.equal(inspectPelican('<svg><path d="M0 0"/>').code, 'SVG_INVALID')
  assert.equal(inspectPelican('<svg/>').code, 'SVG_INVALID')
  assert.equal(inspectPelican('<svg><path/><script/></svg>').code, 'SVG_UNSAFE')
  assert.equal(inspectPelican('<svg><image href="https://example.test/image.png"/></svg>').code, 'SVG_UNSAFE')
  assert.equal(inspectPelican('<svg><path fill="url(https://example.test/color)"/></svg>').code, 'SVG_UNSAFE')
})

test('authenticated DSH Fetch registrations validate scan targets, merge results, and serve only known preview IDs', async t => {
  const dataDir = await fixture(t)
  const cleanups = []
  const routes = new Map()
  const llm = fakeLlm()
  assert.deepEqual(inject, ['llm', 'connection'])
  apply({ llm, effect: f => cleanups.push(f()), on() {}, connection: { fetch: { register: route => routes.set(route.path, route) } } }, { dataDir })
  t.after(async () => { for (const cleanup of cleanups) await cleanup() })
  const request = async (path, body, mime = 'application/json') => {
    const url = new URL(`http://fixture.test/api/channel-health/${path}`)
    const route = routes.get(url.pathname)
    const method = body === undefined ? 'GET' : 'POST'
    assert.ok(route.methods.includes(method))
    const response = await route.fetch(new Request(url, body === undefined ? undefined : {
      method, headers: { 'content-type': mime }, body: JSON.stringify(body),
    }))
    assert.equal(response.headers.get('cache-control'), 'no-store')
    return { status: response.status, data: await response.json() }
  }
  assert.equal(routes.size, 6)
  const { data: catalog } = await request('catalog?refresh=1')
  assert.deepEqual(catalog.providers.map(p => p.id), ['local', 'opencode-bridge', 'unreadable'])
  assert.equal(catalog.providers.at(-1).error, 'catalog_unavailable')
  assert.equal(catalog.fingerprintRequests, 3)
  assert.equal((await request('scan', { targets: [{ ...openCode, provider: 'qoder-global' }], checks: ['liveness'] })).data.error, 'TARGET_NOT_FOUND')
  assert.equal((await request('scan', { targets: [], checks: ['liveness'] })).status, 400)
  assert.equal((await request('scan', {}, 'text/plain')).status, 415)

  const { status, data: scan } = await request('scan', { targets: [openCode, openCode], checks: ['ttft', 'speed', 'pelican'] })
  assert.equal(status, 202)
  assert.equal(scan.total, 1)
  const run = await until(async () => (await request('state')).data, s => s.lastRun?.id === scan.id)
  assert.equal(run.lastRun.done, 1)
  assert.equal(run.results[0].checks.liveness, undefined)
  assert.equal(run.results[0].checks.ttft.status, 'ok')
  assert.equal(run.results[0].checks.speed.code, 'STREAM_SAMPLE_TOO_SHORT')
  const artifactId = run.results[0].checks.pelican.artifactId
  assert.equal((await request(`artifact?id=${artifactId}`)).data.svg.includes('url(#p)'), true)
  assert.equal((await request('artifact?id=..%2F..%2Fpackage.json')).status, 404)

  const { data: second } = await request('scan', { targets: [openCode], checks: ['liveness'] })
  const updated = await until(async () => (await request('state')).data, s => s.lastRun?.id === second.id)
  assert.equal(updated.results[0].checks.pelican.artifactId, artifactId)
  assert.equal(updated.results[0].checks.pelican.runId, scan.id)
  assert.equal(updated.results[0].checks.liveness.runId, second.id)
  assert.equal(updated.results[0].checks.liveness.status, 'ok')
  for (const cleanup of cleanups.splice(0)) await cleanup()
  const reloaded = createMonitor(llm, { dataDir })
  t.after(() => reloaded.dispose())
  assert.deepEqual((await reloaded.state()).results, updated.results)
})

test('scan concurrency is capped, cancel is scoped to the run, and cancelled probes preserve prior results', async t => {
  const dataDir = await fixture(t)
  const llm = fakeLlm()
  llm.listModels = async () => ['one', 'two', 'three'].map(id => ({ id }))
  const calls = []
  let release
  const blocked = new Promise(resolve => { release = resolve })
  llm.stream = async function* (request) {
    calls.push(request)
    if (calls.length > 1) await blocked
    yield text('OK')
    yield stop
  }
  const monitor = createMonitor(llm, { dataDir, concurrency: 2 })
  t.after(async () => { release(); await monitor.dispose() })
  const targets = ['one', 'two', 'three'].map(model => ({ provider: openCode.provider, model }))
  const first = await monitor.start({ targets: targets.slice(0, 1), checks: ['liveness'] })
  const last = await until(monitor.state, state => state.lastRun?.id === first.id)
  const second = await monitor.start({ targets, checks: ['liveness'] })
  assert.equal(calls.length, 3)
  await assert.rejects(monitor.start({ targets, checks: ['liveness'] }), e => e.code === 'SCAN_BUSY')
  await assert.rejects(monitor.cancel({ id: first.id }), e => e.code === 'RUN_NOT_ACTIVE')
  await monitor.cancel({ id: second.id })
  const cancelled = await until(monitor.state, state => state.lastRun?.id === second.id)
  assert.equal(cancelled.lastRun.status, 'cancelled')
  assert.equal(cancelled.lastRun.done, 0)
  assert.equal(calls.length, 3)
  assert.ok(calls.slice(1).every(call => call.signal.aborted))
  assert.deepEqual(cancelled.results, last.results)
})

test('saved periodic plan fires once, discovers new models, and can be disabled', async t => {
  const dataDir = await fixture(t)
  const saved = { enabled: true, intervalMinutes: 15, scope: 'all', targets: [], checks: ['liveness'], nextAt: Date.now() + 300 }
  await writeFile(join(dataDir, 'schedule.json'), JSON.stringify(saved))
  const llm = fakeLlm()
  llm.listProviders = () => [{ id: openCode.provider }]
  let models = [openCode.model]
  llm.listModels = async () => models.map(id => ({ id }))
  const monitor = createMonitor(llm, { dataDir })
  t.after(() => monitor.dispose())
  await monitor.catalog() // Prove a cached catalog is not used as the recurring scope.
  await monitor.state()
  models = [...models, 'new-model']
  const completed = await until(monitor.state, state => state.lastRun?.source === 'scheduled')
  assert.equal(completed.lastRun.total, 2)
  assert.equal(completed.lastRun.done, 2)
  assert.ok(completed.schedule.nextAt > saved.nextAt)
  const disabled = await monitor.setSchedule({ ...saved, enabled: false, checks: [] })
  assert.equal(disabled.nextAt, null)
  await monitor.dispose()
  const reloaded = createMonitor(llm, { dataDir })
  t.after(() => reloaded.dispose())
  assert.equal((await reloaded.state()).schedule.enabled, false)
})

test('an overdue schedule rolls forward without queuing a catch-up or making a model call', async t => {
  const dataDir = await fixture(t)
  await writeFile(join(dataDir, 'schedule.json'), JSON.stringify({
    enabled: true, intervalMinutes: 30, scope: 'all', targets: [], checks: ['liveness'], nextAt: Date.now() - 1000,
  }))
  const llm = fakeLlm()
  let called = false
  llm.stream = async function* () { called = true; yield stop }
  const monitor = createMonitor(llm, { dataDir })
  t.after(() => monitor.dispose())
  const state = await monitor.state()
  assert.equal(state.schedule.enabled, true)
  assert.ok(state.schedule.nextAt > Date.now())
  assert.equal(state.lastRun, null)
  assert.equal(called, false)
})

test('lmfpd uses the pinned local bank and three DSH text samples, never external fetch', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected network') })
  const calls = []
  const llm = { async *stream(request) {
    calls.push(request)
    yield { type: 'reasoning-delta', text: 'never saved' }
    yield text(Array(320).fill('22').join(' '))
    yield stop
  } }
  const controller = new AbortController()
  const result = await runFingerprint(llm, openCode, { signal: controller.signal, timeoutMs: 1000 })
  assert.equal(calls.length, 3)
  assert.ok(calls.every(call => call.provider === openCode.provider && call.model === openCode.model && call.maxTokens === 3072))
  assert.equal(new Set(calls.map(call => call.messages[0].content[0].text)).size, 3)
  assert.equal(result.code, 'FINGERPRINT_INCONCLUSIVE')
  assert.equal(result.expectedCount, 3)
  assert.equal(result.sampleCount, 3)
  assert.equal(fetchMock.mock.callCount(), 0)
})
