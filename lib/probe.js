import { performance } from 'node:perf_hooks'

const ABORTED = Symbol('channel-health probe aborted')
const COMPLETE = new Set(['stop', 'max-tokens'])

export const LIVENESS_PROMPT = 'Reply with exactly one word: OK'
export const SPEED_PROMPT = 'Output the integers from 1 to 240 in order, separated by a space. Start immediately and output only the numbers, without commentary or a code block.'

function publicFailureCode(value, fallback) {
  return typeof value === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(value) ? value : fallback
}

/** Run one probe through DSH without retaining reasoning, headers, or raw errors. */
export async function probeChat(llm, {
  provider, model, prompt, maxTokens, timeoutMs, idleTimeoutMs = 0, signal: outer, maxTextBytes = 0,
}) {
  const start = performance.now()
  const timeout = new AbortController()
  const idle = new AbortController()
  const capture = new AbortController()
  const timer = setTimeout(() => timeout.abort(), timeoutMs)
  // A stall guard, not a duration limit: a slow model that keeps emitting is not a failure.
  let idleTimer
  const armIdle = () => {
    if (idleTimeoutMs <= 0) return
    clearTimeout(idleTimer)
    idleTimer = setTimeout(() => idle.abort(), idleTimeoutMs)
  }
  armIdle()
  const signal = AbortSignal.any(outer
    ? [outer, timeout.signal, idle.signal, capture.signal]
    : [timeout.signal, idle.signal, capture.signal])
  let wake
  const abortRead = () => wake?.()
  signal.addEventListener('abort', abortRead, { once: true })

  let iterator
  let ended = false
  let finishKind = null
  let code = null
  let firstTokenAt = null
  let firstTextAt = null
  let lastTokenAt = null
  let chunks = 0
  let outputTokens = null
  let text = ''
  let textBytes = 0
  try {
    if (!signal.aborted) {
      iterator = llm.stream({
        provider, model, maxTokens, signal,
        messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
      })[Symbol.asyncIterator]()
      while (!signal.aborted) {
        const step = await new Promise((resolve, reject) => {
          wake = () => resolve(ABORTED)
          Promise.resolve(iterator.next()).then(resolve, reject)
        })
        wake = null
        if (step === ABORTED) break
        if (step.done) { ended = true; break }
        const chunk = step.value
        if (chunk.type === 'finish') {
          finishKind = chunk.reason?.kind ?? null
          if (!COMPLETE.has(finishKind)) {
            code = publicFailureCode(chunk.reason?.failure?.code, finishKind === 'aborted' ? 'ABORTED' : 'INCOMPLETE')
          }
        } else if (chunk.type === 'usage') {
          const tokens = chunk.usage?.outputTokens
          if (Number.isSafeInteger(tokens) && tokens >= 0) outputTokens = tokens
        } else if ((chunk.type === 'text-delta' || chunk.type === 'reasoning-delta')
          && typeof chunk.text === 'string' && chunk.text.length > 0) {
          const now = performance.now()
          firstTokenAt ??= now
          lastTokenAt = now
          chunks++
          armIdle()
          if (chunk.type !== 'text-delta') continue
          if (/\S/u.test(chunk.text)) firstTextAt ??= now
          if (maxTextBytes > 0) {
            textBytes += Buffer.byteLength(chunk.text)
            if (textBytes > maxTextBytes) { capture.abort(); break }
            text += chunk.text
          }
        }
      }
    }
  } catch (error) {
    code ??= publicFailureCode(error?.code, 'PROBE_FAILED')
  } finally {
    clearTimeout(timer)
    clearTimeout(idleTimer)
    signal.removeEventListener('abort', abortRead)
    // Avoid hanging cancellation if a connector does not promptly settle its next().
    if (!ended && iterator) void Promise.resolve().then(() => iterator.return?.()).catch(() => {})
  }

  const textLimited = capture.signal.aborted
  if (outer?.aborted) code = 'CANCELLED'
  else if (timeout.signal.aborted) code = 'TIMEOUT'
  else if (idle.signal.aborted) code = 'STALLED'
  else if (textLimited) code = 'OUTPUT_TOO_LARGE'
  else if (!code && !COMPLETE.has(finishKind)) code = 'INCOMPLETE'
  else if (!code && firstTokenAt === null) code = 'EMPTY_OUTPUT'

  const elapsed = firstTokenAt === null ? 0 : lastTokenAt - firstTokenAt
  return {
    ok: code === null,
    code,
    finishKind,
    text: textLimited ? '' : text,
    textLimited,
    firstTokenMs: firstTokenAt === null ? null : Math.round(firstTokenAt - start),
    firstTextMs: firstTextAt === null ? null : Math.round(firstTextAt - start),
    durationMs: Math.round(performance.now() - start),
    outputTokens,
    elapsedMs: Math.round(elapsed),
    tokensPerSecond: outputTokens >= 16 && chunks >= 3 && elapsed >= 100
      ? Math.round(outputTokens * 10_000 / elapsed) / 10 : null,
  }
}
