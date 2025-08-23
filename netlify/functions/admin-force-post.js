import { runPost } from '../lib/postManager.js'
import { preflight, requireAuth, ok, err } from '../lib/admin.js'

export async function handler(event, context) {
  const pf = preflight(event)
  if (pf) return pf

  const auth = requireAuth(event)
  if (!auth.ok) return auth.res

  try {
    const result = await runPost({ force: true })
    return ok({ ok: true, result })
  } catch (e) {
    console.error('admin-force-post error:', e)
    return err(`admin-force-post failed: ${e?.message || e}`, 500)
  }
}
