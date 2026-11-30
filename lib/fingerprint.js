import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { generateChallenges, loadDetector } from 'lmfpd-sdk'
import { probeChat } from './probe.js'

export const FINGERPRINT_REQUESTS = 3
const require = createRequire(import.meta.url)
let detectorPromise

function detector() {
  detectorPromise ??= Promise.resolve().then(() => {
    // Use the pinned CLI package only as a reference-data distribution. No CLI,
    // API keys, direct upstream TCP requests, or background bank updates.
    const source = join(dirname(require.resolve('lmfpd/package.json')), 'data')
    return loadDetector({ source })
  })
  return detectorPromise
}

export async function runFingerprint(llm, target, { signal, timeoutMs }) {
  let modelBank
  try { modelBank = await detector() }
  catch { return { status: 'unavailable', code: 'FINGERPRINT_UNAVAILABLE' } }
  const round = AbortSignal.timeout(2 * timeoutMs)
  const samplingSignal = AbortSignal.any([signal, round])
  const samples = []
  const summary = () => ({ sampleCount: samples.length, expectedCount: FINGERPRINT_REQUESTS })
  const failure = code => ({ status: code === 'CANCELLED' ? 'cancelled' : 'error', code, ...summary() })

  for (const { prompt, expected_count } of generateChallenges(FINGERPRINT_REQUESTS)) {
    if (signal.aborted) return failure('CANCELLED')
    if (round.aborted) return failure('TIMEOUT')
    const sample = await probeChat(llm, {
      ...target, prompt, maxTokens: 3072, timeoutMs, signal: samplingSignal, maxTextBytes: 24_576,
    })
    if (signal.aborted) return failure('CANCELLED')
    if (round.aborted) return failure('TIMEOUT')
    if (sample.textLimited) return failure('FINGERPRINT_TRUNCATED')
    if (!sample.ok) return failure(sample.code)
    if (sample.finishKind !== 'stop') return failure('FINGERPRINT_TRUNCATED')
    if (!sample.text.trim()) return failure('FINGERPRINT_INCONCLUSIVE')
    samples.push({ text: sample.text, expected_count })
  }

  let analysis
  try { analysis = modelBank.analyze(samples, { strict: true }) }
  catch { return { status: 'unavailable', code: 'FINGERPRINT_UNAVAILABLE', ...summary() } }
  const matches = (analysis.results ?? [])
    .filter(row => typeof row.model === 'string' && row.model.length > 0 && Number.isFinite(row.score))
    .slice(0, 3).map(({ model, score }) => ({ model, score }))
  if (analysis.decision !== 'scored' || analysis.used_outputs !== FINGERPRINT_REQUESTS || matches.length === 0) {
    return { status: 'unavailable', code: 'FINGERPRINT_INCONCLUSIVE',
      sampleCount: analysis.used_outputs, expectedCount: FINGERPRINT_REQUESTS }
  }
  return { status: 'ok', matches, ...summary() }
}
