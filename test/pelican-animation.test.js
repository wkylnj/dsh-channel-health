import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import test from 'node:test'
import { createMonitor } from '../lib/monitor.js'
import { inspectPelican, PELICAN_PROMPT } from '../lib/pelican.js'

const makeSvg = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${body}</svg>`
const picture = '<circle cx="16" cy="16" r="8"/><path d="M8 16H24M16 8V24"/>'
const rotation = '<animateTransform attributeName="transform" type="rotate" from="0 16 16" to="360 16 16" dur="2s" repeatCount="indefinite"/>'
const makeWheel = (animation, attrs = '') => `<g${attrs ? ` ${attrs}` : ''}>${picture}${animation}</g>`
const still = makeSvg(picture)
const loop = makeSvg(makeWheel(rotation))

test('native transform or geometric loops are kept verbatim for SVG image playback', () => {
  assert.deepEqual(inspectPelican(loop), { svg: loop, animated: true })
  const movement = makeSvg('<circle cy="16" r="5"><animate attributeName="cx" values="6;22;6" dur="2500ms" repeatCount="indefinite"/></circle>')
  assert.deepEqual(inspectPelican(movement), { svg: movement, animated: true })
})

test('static SVGs, hidden, no-op, finite or interaction-only motion do not pass the animation check', () => {
  const nonLoops = [
    still,
    makeSvg(makeWheel(rotation.replace('360 16 16', '0 17 17'))),
    makeSvg(makeWheel(rotation.replace('dur="2s"', 'dur="0s"'))),
    makeSvg(makeWheel(rotation.replace('repeatCount="indefinite"', 'repeatCount="1"'))),
    makeSvg(makeWheel(rotation.replace('dur="2s"', 'dur="2s" end="4s"'))),
    makeSvg(makeWheel(rotation.replace('dur="2s"', 'dur="2s" begin="click"'))),
    makeSvg(makeWheel(rotation, 'display="none"') + picture),
    makeSvg('<defs>' + makeWheel(rotation) + '</defs>' + picture),
    makeSvg('<g>' + rotation + '</g>' + picture),
    makeSvg(makeWheel('<animate attributeName="cx" values="0;10" dur="2s" repeatCount="indefinite"/>')),
    makeSvg(makeWheel('<animate attributeName="opacity" values="1;0.5;1" dur="2s" repeatCount="indefinite"/>')),
    makeSvg('<style>@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}</style>' + picture),
  ]
  for (const candidate of nonLoops) assert.equal(inspectPelican(candidate).code, 'SVG_NOT_ANIMATED', candidate)
})

test('animation does not relax SVG safety: reference mutations and explicit targets are rejected', () => {
  for (const unsafe of [
    '<animate attributeName="href" from="#a" to="#b" dur="2s" repeatCount="indefinite"/>',
    '<animate attributeName="style" dur="2s" repeatCount="indefinite"/>',
    rotation.replace('type="rotate"', 'type="rotate" href="#target"'),
    '<animateMotion dur="3s" repeatCount="indefinite" path="M0 0L5 5"/>',
    '<set attributeName="display" to="none"/>',
    '<script/>',
  ]) assert.equal(inspectPelican(makeSvg(makeWheel(rotation + unsafe))).code, 'SVG_UNSAFE', unsafe)
})

test('the Pelican probe sends animation instructions, stores loops only, and retains old SVG previews', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-pelican-animation-test-'))
  let monitor
  t.after(async () => { await monitor?.dispose(); await rm(dir, { force: true, recursive: true }) })
  const provider = 'opencode-bridge'
  const legacyId = '11111111-1111-4111-8111-111111111111'
  const legacy = { provider, model: 'older', checks: { pelican: { status: 'ok', at: 1, artifactId: legacyId } } }
  await mkdir(join(dir, 'artifacts'))
  await writeFile(join(dir, 'artifacts', `${legacyId}.svg`), still)
  await writeFile(join(dir, 'results.json'), JSON.stringify({ version: 1, results: [legacy] }))
  const requests = []
  monitor = createMonitor({
    listProviders: () => [{ id: provider }],
    listModels: () => ['older', 'static', 'moving'].map(id => ({ id })),
    async *stream(request) {
      requests.push(request.messages[0].content[0].text)
      yield { type: 'text-delta', text: request.model === 'moving' ? loop : still }
      yield { type: 'finish', reason: { kind: 'stop' } }
    },
  }, { dataDir: dir })
  const { id } = await monitor.start({ checks: ['pelican'], targets: ['static', 'moving'].map(model => ({ provider, model })) })
  let snapshot
  for (const deadline = Date.now() + 3000; Date.now() < deadline;) {
    snapshot = await monitor.state()
    if (snapshot.lastRun?.id === id) break
    await delay(10)
  }
  assert.equal(snapshot?.lastRun?.id, id)
  assert.match(PELICAN_PROMPT, /wheels and spokes visibly rotate and the rider’s legs visibly pedal/u)
  assert.deepEqual(requests, [PELICAN_PROMPT, PELICAN_PROMPT])
  const results = Object.fromEntries(snapshot.results.map(row => [row.model, row.checks.pelican]))
  assert.equal(results.static.status, 'error')
  assert.equal(results.static.code, 'SVG_NOT_ANIMATED')
  assert.equal(results.static.artifactId, undefined)
  assert.equal(results.moving.status, 'ok')
  assert.equal(results.moving.animated, true)
  assert.deepEqual(await monitor.artifact(results.moving.artifactId), { svg: loop })
  assert.deepEqual(results.older, legacy.checks.pelican)
  assert.deepEqual(await monitor.artifact(legacyId), { svg: still })
})
