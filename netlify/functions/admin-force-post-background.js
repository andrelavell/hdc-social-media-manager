import { preflight, requireAuth, ok, err } from '../lib/admin.js'
import { runPost } from '../lib/postManager.js'

// Background function: allows long-running work (like image generation)
// Netlify will return 202 Accepted immediately to the client.
export async function handler(event, context) {
  const pf = preflight(event)
  if (pf) return pf

  const auth = requireAuth(event)
  if (!auth.ok) return auth.res

  try {
    const q = event.queryStringParameters || {}
    const noImage = ['1', 'true', 'yes'].includes(String(q.noImage || '').toLowerCase())
    await runPost({ force: true, noImage })
    // Response body may be ignored by Netlify for background functions, but returning is fine.
    return ok({ ok: true })
  } catch (e) {
    return err(`admin-force-post-background failed: ${e?.message || e}`, 500)
  }
}
