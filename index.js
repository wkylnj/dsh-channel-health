import { homedir } from 'node:os'
import { join } from 'node:path'
import { createMonitor, HealthError } from './lib/monitor.js'

export const name = 'channel-health'
export const inject = ['llm', 'connection']

const BASE = '/api/channel-health'
const MAX_REQUEST_BYTES = 2 * 1024 * 1024

function json(value, status = 200) {
  return Response.json(value, {
    status,
    headers: {
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'same-origin',
    },
  })
}

async function readBody(request) {
  const mediaType = request.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase()
  if (mediaType !== 'application/json') throw new HealthError(415, 'CONTENT_TYPE')
  if (Number(request.headers.get('content-length')) > MAX_REQUEST_BYTES) throw new HealthError(413, 'BODY_TOO_LARGE')
  const text = await request.text()
  if (Buffer.byteLength(text) > MAX_REQUEST_BYTES) throw new HealthError(413, 'BODY_TOO_LARGE')
  try {
    const body = JSON.parse(text)
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new SyntaxError()
    return body
  } catch { throw new HealthError(400, 'INVALID_JSON') }
}

export function apply(ctx, config = {}) {
  const profileDir = process.env.DSH_PROFILE_DIR || join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'profiles', process.env.DSH_PROFILE || 'default')
  const warn = code => { try { ctx.logger?.warn?.('channel-health: %s', code) } catch {} }
  const monitor = createMonitor(ctx.llm, { ...config, dataDir: config.dataDir ?? join(profileDir, 'channel-health') }, { warn })
  ctx.effect(() => () => monitor.dispose(), 'channel-health: monitor lifecycle')
  ctx.on('llm/models-updated', () => monitor.invalidateCatalog())

  // This registry is behind DSH's authenticated /api carrier and requires an owner Peer.
  const register = (method, slug, handle, status = 200) => ctx.connection.fetch.register({
    path: `${BASE}/${slug}`,
    methods: [method],
    requestBody: 'buffered',
    async fetch(request) {
      try { return json(await handle(request), status) }
      catch (error) {
        if (error instanceof HealthError) return json({ error: error.code }, error.status)
        warn('INTERNAL')
        return json({ error: 'INTERNAL' }, 500)
      }
    },
  })
  register('GET', 'catalog', req => monitor.catalog(new URL(req.url).searchParams.get('refresh') === '1'))
  register('GET', 'state', () => monitor.state())
  register('GET', 'artifact', req => monitor.artifact(new URL(req.url).searchParams.get('id')))
  register('POST', 'scan', async req => monitor.start(await readBody(req)), 202)
  register('POST', 'cancel', async req => monitor.cancel(await readBody(req)))
  register('POST', 'schedule', async req => monitor.setSchedule(await readBody(req)))
}
