import { runPost } from '../lib/postManager.js'
import { preflight, requireAuth, ok } from '../lib/admin.js'

export default async function handler(event, context) {
  const pf = preflight(event)
  if (pf) return pf

  const auth = requireAuth(event)
  if (!auth.ok) return auth.res

  const result = await runPost({ force: true })
  return ok({ ok: true, result })
}
