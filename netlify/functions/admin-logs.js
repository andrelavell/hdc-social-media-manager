import { listLogs } from '../lib/storage.js'
import { preflight, requireAuth, ok } from '../lib/admin.js'

export default async function handler(event, context) {
  const pf = preflight(event)
  if (pf) return pf

  const auth = requireAuth(event)
  if (!auth.ok) return auth.res

  const limit = Number(event.queryStringParameters?.limit || 50)
  const logs = await listLogs(isNaN(limit) ? 50 : Math.max(1, Math.min(200, limit)))
  return ok({ ok: true, logs })
}
