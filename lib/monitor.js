import { randomUUID } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { LIVENESS_PROMPT, SPEED_PROMPT, probeChat } from './probe.js'
import { inspectPelican, MAX_PELICAN_TEXT_BYTES, PELICAN_PROMPT } from './pelican.js'
import { FINGERPRINT_REQUESTS, runFingerprint } from './fingerprint.js'
import { atomicWrite, readJson } from './store.js'

const MIN_INTERVAL = 15
const MAX_INTERVAL = 7 * 24 * 60
const CATALOG_TTL_MS = 60_000
const MAX_RESULTS = 1_000
const CHECKS = ['liveness', 'ttft', 'speed', 'fingerprint', 'pelican']
const BASIC = new Set(['liveness', 'ttft', 'speed'])
const DEFAULT_EXCLUSIONS = ['workbuddy', 'trae', 'qoder']
const ARTIFACT_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const MINUTE = 60_000
// The pelican drawing is a long generation, so a fixed wall-clock limit scores slow-but-steady
// models as failures. The deadline is only a backstop; the idle guard is what detects a real stall.
const PELICAN_MAX_TOKENS = 8192
const PELICAN_MIN_DEADLINE_MS = 300_000
const PELICAN_IDLE_MS = 45_000
const BASIC_IDLE_MS = 30_000
const NO_SCHEDULE = { enabled: false, intervalMinutes: 360, scope: 'all', targets: [], checks: ['liveness'], nextAt: null }

export class HealthError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code }
}

function bounded(value, min, max, fallback) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : fallback
}

function validId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 512 && !/[\u0000-\u001f\u007f]/u.test(value)
}

function keyOf({ provider, model }) { return JSON.stringify([provider, model]) }

function pickTargets(targets, limit) {
  if (!Array.isArray(targets)) throw new HealthError(400, 'INVALID_TARGETS')
  if (targets.length > limit) throw new HealthError(422, 'TOO_MANY_TARGETS')
  const unique = new Map()
  for (const target of targets) {
    if (!validId(target?.provider) || !validId(target?.model)) throw new HealthError(400, 'INVALID_TARGETS')
    unique.set(keyOf(target), { provider: target.provider, model: target.model })
  }
  return [...unique.values()]
}

function pickChecks(checks, optional = false) {
  if (!Array.isArray(checks) || checks.length > CHECKS.length || checks.some(check => !CHECKS.includes(check))) {
    throw new HealthError(400, 'INVALID_CHECKS')
  }
  if (checks.length === 0 && !optional) throw new HealthError(400, 'NO_CHECKS')
  return CHECKS.filter(check => checks.includes(check))
}

function parseSchedule(body, limit) {
  if (typeof body?.enabled !== 'boolean' || !['all', 'selected'].includes(body.scope)
    || !Number.isInteger(body.intervalMinutes) || body.intervalMinutes < MIN_INTERVAL || body.intervalMinutes > MAX_INTERVAL) {
    throw new HealthError(400, 'INVALID_SCHEDULE')
  }
  const checks = pickChecks(body.checks, !body.enabled)
  const targets = body.scope === 'selected' ? pickTargets(body.targets, limit) : []
  if (body.enabled && body.scope === 'selected' && targets.length === 0) throw new HealthError(400, 'NO_TARGETS')
  return { enabled: body.enabled, intervalMinutes: body.intervalMinutes, scope: body.scope, targets, checks, nextAt: null }
}

async function boundedCatalogCall(call) {
  let timer
  try {
    const deadline = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('catalog timeout')), 8_000) })
    return await Promise.race([Promise.resolve().then(call), deadline])
  } finally { clearTimeout(timer) }
}

function catalogTargets(providers) {
  return providers.flatMap(provider => provider.models.map(model => ({ provider: provider.id, model: model.id })))
}

function failed(code) { return { status: code === 'CANCELLED' ? 'cancelled' : 'error', code } }

/** Stateful Host engine; construction never sends a model request. */
export function createMonitor(llm, config, { warn = () => {}, fingerprint = runFingerprint } = {}) {
  const timeoutMs = bounded(config.timeoutMs, 5_000, 300_000, 90_000)
  const concurrency = bounded(config.concurrency, 1, 8, 3)
  const maxTargets = bounded(config.maxTargets, 1, MAX_RESULTS, 300)
  const excluded = (Array.isArray(config.excludeProviders) ? config.excludeProviders : DEFAULT_EXCLUSIONS)
    .filter(validId).map(id => id.toLowerCase())
  const resultsPath = join(config.dataDir, 'results.json')
  const settingsPath = join(config.dataDir, 'schedule.json')
  const artifactPath = id => join(config.dataDir, 'artifacts', `${id}.svg`)
  const limits = { maxTargets, minIntervalMinutes: MIN_INTERVAL, maxIntervalMinutes: MAX_INTERVAL }

  const results = new Map()
  const artifactIds = new Set()
  const retired = new Set()
  let schedule = structuredClone(NO_SCHEDULE)
  let lastRun = null
  let active = null
  let resultsWrite = Promise.resolve()
  let settingsWrite = Promise.resolve()
  let disposed = false
  let timer
  let catalog = null
  let catalogFetch = null
  let generation = 0

  function isExcluded(id) {
    const lower = id.toLowerCase()
    return excluded.some(prefix => lower === prefix || lower.startsWith(`${prefix}-`) || lower.startsWith(`${prefix}_`))
  }

  async function discover(refresh = false) {
    if (!refresh && catalog && Date.now() - catalog.at < CATALOG_TTL_MS) return catalog.providers
    if (catalogFetch) return catalogFetch
    const version = generation
    const work = (async () => {
      let infos
      try { infos = await boundedCatalogCall(() => llm.listProviders()) }
      catch { throw new HealthError(503, 'CATALOG_UNAVAILABLE') }
      if (!Array.isArray(infos)) throw new HealthError(503, 'CATALOG_UNAVAILABLE')
      const unique = new Map(infos.filter(info => validId(info?.id) && !isExcluded(info.id)).map(info => [info.id, info]))
      const providers = await Promise.all([...unique.values()].map(async ({ id, name }) => {
        const entry = { id, name: typeof name === 'string' && name ? name : id, models: [] }
        try {
          const models = await boundedCatalogCall(() => llm.listModels(id))
          const ids = new Map()
          for (const model of models) {
            if (!validId(model?.id) || ids.has(model.id)) continue
            ids.set(model.id, { id: model.id, name: typeof model.name === 'string' && model.name ? model.name : model.id })
          }
          entry.models = [...ids.values()]
        } catch { entry.error = 'catalog_unavailable' }
        return entry
      }))
      providers.sort((a, b) => a.id.localeCompare(b.id))
      if (version === generation) catalog = { at: Date.now(), providers }
      return providers
    })()
    catalogFetch = work
    try { return await work } finally { if (catalogFetch === work) catalogFetch = null }
  }

  function rememberArtifact(id) {
    if (typeof id === 'string' && ARTIFACT_ID.test(id)) artifactIds.add(id)
  }

  function forgetArtifact(id) {
    if (artifactIds.delete(id)) retired.add(id)
  }

  function record(target, check, value, runId) {
    if (value.status === 'cancelled') return // Preserve results from earlier completed probes.
    const key = keyOf(target)
    const row = results.get(key) ?? { ...target, checks: {} }
    if (check === 'pelican') {
      forgetArtifact(row.checks.pelican?.artifactId)
      rememberArtifact(value.artifactId)
    }
    results.delete(key)
    results.set(key, { ...target, checks: { ...row.checks, [check]: { ...value, at: Date.now(), runId } } })
    if (results.size > MAX_RESULTS) {
      const [oldKey, oldRow] = results.entries().next().value
      results.delete(oldKey)
      forgetArtifact(oldRow.checks.pelican?.artifactId)
    }
  }

  function persistResults() {
    const text = JSON.stringify({ version: 1, lastRun, results: [...results.values()] })
    const obsolete = [...retired]
    resultsWrite = resultsWrite.then(async () => {
      await atomicWrite(resultsPath, text)
      await Promise.all(obsolete.map(async id => {
        if (artifactIds.has(id) || !retired.has(id)) return
        try { await rm(artifactPath(id), { force: true }); retired.delete(id) }
        catch { warn('ARTIFACT_CLEANUP_FAILED') }
      }))
    }).catch(() => warn('RESULTS_WRITE_FAILED'))
    return resultsWrite
  }

  async function runChecks(target, checks, signal, runId) {
    const publish = (check, value) => record(target, check, value, runId)
    const requestedSpeed = checks.includes('speed')
    if (checks.some(check => BASIC.has(check))) {
      const sample = await probeChat(llm, {
        ...target, prompt: requestedSpeed ? SPEED_PROMPT : LIVENESS_PROMPT,
        maxTokens: requestedSpeed ? 512 : 128, timeoutMs, idleTimeoutMs: BASIC_IDLE_MS, signal,
      })
      for (const check of checks.filter(check => BASIC.has(check))) {
        if (!sample.ok) publish(check, failed(sample.code))
        else if (check === 'liveness') publish(check, { status: 'ok', durationMs: sample.durationMs })
        else if (check === 'ttft') publish(check, {
          status: 'ok', firstTokenMs: sample.firstTokenMs, firstTextMs: sample.firstTextMs,
        })
        else publish(check, {
          status: sample.tokensPerSecond === null ? 'unavailable' : 'ok',
          code: sample.tokensPerSecond !== null ? undefined : sample.outputTokens === null || sample.outputTokens === 0
            ? 'OUTPUT_USAGE_MISSING' : 'STREAM_SAMPLE_TOO_SHORT',
          tokensPerSecond: sample.tokensPerSecond, outputTokens: sample.outputTokens, elapsedMs: sample.elapsedMs,
        })
      }
    }
    if (checks.includes('fingerprint') && !signal.aborted) {
      try { publish('fingerprint', await fingerprint(llm, target, { signal, timeoutMs })) }
      catch { if (!signal.aborted) publish('fingerprint', failed('FINGERPRINT_UNAVAILABLE')) }
    }
    if (checks.includes('pelican') && !signal.aborted) {
      const sample = await probeChat(llm, {
        ...target, prompt: PELICAN_PROMPT, maxTokens: PELICAN_MAX_TOKENS,
        timeoutMs: Math.max(PELICAN_MIN_DEADLINE_MS, timeoutMs), idleTimeoutMs: PELICAN_IDLE_MS,
        signal, maxTextBytes: MAX_PELICAN_TEXT_BYTES,
      })
      if (sample.code === 'CANCELLED') return
      if (sample.textLimited) { publish('pelican', failed('SVG_TOO_LARGE')); return }
      if (!sample.ok) { publish('pelican', failed(sample.code)); return }
      const image = inspectPelican(sample.text)
      if (!image.svg) { publish('pelican', failed(image.code)); return }
      const id = randomUUID()
      try { await atomicWrite(artifactPath(id), image.svg) }
      catch { publish('pelican', failed('ARTIFACT_WRITE_FAILED')); return }
      publish('pelican', { status: 'ok', artifactId: id, animated: image.animated })
    }
  }

  function summary(run, status, code) {
    const { id, source, startedAt, total, done, checks } = run
    return { id, source, status, startedAt, endedAt: Date.now(), total, done, checks, code }
  }

  function begin(targets, checks, source, code) {
    if (disposed) throw new HealthError(503, 'MONITOR_STOPPED')
    if (active) throw new HealthError(409, 'SCAN_BUSY')
    const controller = new AbortController()
    const run = {
      id: randomUUID(), source, status: 'running', startedAt: Date.now(), total: targets.length,
      done: 0, checks, items: targets.map(target => ({ ...target, status: 'queued' })),
    }
    const execution = { run, controller, task: null }
    active = execution
    execution.task = (async () => {
      let cursor = 0
      const worker = async () => {
        while (cursor < targets.length && !controller.signal.aborted) {
          const index = cursor++
          run.items[index].status = 'running'
          try { await runChecks(targets[index], checks, controller.signal, run.id) }
          catch {
            if (!controller.signal.aborted) {
              warn('PROBE_FAILED')
              for (const check of checks) record(targets[index], check, failed('PROBE_FAILED'), run.id)
            }
          }
          if (controller.signal.aborted) run.items[index].status = 'cancelled'
          else { run.items[index].status = 'done'; run.done++ }
        }
      }
      await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, worker))
      lastRun = summary(run, controller.signal.aborted ? 'cancelled' : 'done', code)
      active = null
      await persistResults()
    })()
    return { id: run.id, total: run.total }
  }

  async function validatePlan(body) {
    const checks = pickChecks(body?.checks)
    const targets = pickTargets(body?.targets, maxTargets)
    if (targets.length === 0) throw new HealthError(400, 'NO_TARGETS')
    const allowed = new Set(catalogTargets(await discover()).map(keyOf))
    if (targets.some(target => !allowed.has(keyOf(target)))) throw new HealthError(422, 'TARGET_NOT_FOUND')
    return { targets, checks }
  }

  function enqueueSettings(action) {
    const next = settingsWrite.then(action)
    settingsWrite = next.catch(() => {})
    return next
  }

  function arm() {
    clearTimeout(timer)
    if (disposed || !schedule.enabled) return
    const expected = schedule
    timer = setTimeout(() => {
      void tick(expected).catch(() => warn('SCHEDULE_TICK_FAILED'))
    }, Math.max(0, expected.nextAt - Date.now()))
    timer.unref?.()
  }

  async function commitSchedule(next) {
    try { await atomicWrite(settingsPath, JSON.stringify(next)) }
    catch { throw new HealthError(500, 'SCHEDULE_WRITE_FAILED') }
    schedule = next
    arm()
    return next
  }

  async function skipScheduled(checks, code) {
    lastRun = summary({ id: randomUUID(), source: 'scheduled', startedAt: Date.now(), total: 0, done: 0, checks }, 'skipped', code)
    await persistResults()
  }

  async function tick(expected) {
    const current = await enqueueSettings(async () => {
      if (disposed || schedule !== expected) return null
      try { return await commitSchedule({ ...expected, nextAt: Date.now() + expected.intervalMinutes * MINUTE }) }
      catch {
        warn('SCHEDULE_WRITE_FAILED')
        schedule = { ...expected, enabled: false, nextAt: null }
        arm()
        return null
      }
    })
    if (!current || disposed || active || schedule !== current) return
    let available
    try { available = catalogTargets(await discover(true)) }
    catch {
      if (!disposed && !active && schedule === current) await skipScheduled(current.checks, 'CATALOG_UNAVAILABLE')
      return
    }
    if (disposed || active || schedule !== current) return
    const valid = new Set(available.map(keyOf))
    const targets = current.scope === 'all' ? available : current.targets.filter(target => valid.has(keyOf(target)))
    if (targets.length === 0 || targets.length > maxTargets) {
      await skipScheduled(current.checks, targets.length === 0 ? 'NO_TARGETS' : 'TOO_MANY_TARGETS')
      return
    }
    begin(targets, current.checks, 'scheduled', current.scope === 'selected' && targets.length < current.targets.length
      ? 'SOME_TARGETS_MISSING' : undefined)
  }

  const ready = (async () => {
    try {
      const previous = await readJson(resultsPath)
      if (previous?.version === 1 && Array.isArray(previous.results)) {
        lastRun = previous.lastRun ?? null
        for (const row of previous.results.slice(-MAX_RESULTS)) {
          if (!validId(row?.provider) || !validId(row?.model) || isExcluded(row.provider) || !row.checks) continue
          results.set(keyOf(row), row)
          rememberArtifact(row.checks.pelican?.artifactId)
        }
      }
    } catch { warn('RESULTS_READ_FAILED') }
    try {
      const previous = await readJson(settingsPath)
      if (previous) {
        const settings = parseSchedule(previous, maxTargets)
        if (settings.enabled) {
          const now = Date.now()
          const next = now + settings.intervalMinutes * MINUTE
          if (Number.isSafeInteger(previous.nextAt) && previous.nextAt > now && previous.nextAt <= next) {
            schedule = { ...settings, nextAt: previous.nextAt }
          } else if (!disposed) await commitSchedule({ ...settings, nextAt: next })
        } else schedule = settings
      }
    } catch { warn('SCHEDULE_READ_FAILED') }
    arm()
  })()

  return {
    invalidateCatalog() { generation++; catalog = null },
    async catalog(refresh) { return { providers: await discover(refresh), limits, fingerprintRequests: FINGERPRINT_REQUESTS } },
    async state() { await ready; return { active: active?.run ?? null, lastRun, results: [...results.values()], schedule } },
    async start(body) {
      await ready
      if (active) throw new HealthError(409, 'SCAN_BUSY')
      const plan = await validatePlan(body)
      return begin(plan.targets, plan.checks, 'manual')
    },
    async cancel(body) {
      await ready
      if (!active || body?.id !== active.run.id) throw new HealthError(409, 'RUN_NOT_ACTIVE')
      active.run.status = 'cancelling'
      active.controller.abort()
      return { id: active.run.id }
    },
    async setSchedule(body) {
      await ready
      return enqueueSettings(async () => {
        if (disposed) throw new HealthError(503, 'MONITOR_STOPPED')
        const next = parseSchedule(body, maxTargets)
        if (next.enabled) {
          const available = catalogTargets(await discover())
          if (next.scope === 'selected') {
            const valid = new Set(available.map(keyOf))
            if (next.targets.some(target => !valid.has(keyOf(target)))) throw new HealthError(422, 'TARGET_NOT_FOUND')
          } else if (available.length === 0 || available.length > maxTargets) {
            throw new HealthError(422, available.length === 0 ? 'NO_TARGETS' : 'TOO_MANY_TARGETS')
          }
          next.nextAt = Date.now() + next.intervalMinutes * MINUTE
        }
        if (disposed) throw new HealthError(503, 'MONITOR_STOPPED')
        return commitSchedule(next)
      })
    },
    async artifact(id) {
      await ready
      if (typeof id !== 'string' || !ARTIFACT_ID.test(id) || !artifactIds.has(id)) throw new HealthError(404, 'ARTIFACT_NOT_FOUND')
      try { return { svg: await readFile(artifactPath(id), 'utf8') } }
      catch { throw new HealthError(404, 'ARTIFACT_NOT_FOUND') }
    },
    async dispose() {
      disposed = true
      clearTimeout(timer)
      const task = active?.task
      active?.controller.abort()
      await ready
      await Promise.all([task, resultsWrite, settingsWrite])
    },
  }
}
