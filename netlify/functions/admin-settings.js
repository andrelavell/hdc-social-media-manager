import { getSettings, saveSettings, corsHeaders } from '../lib/storage.js'
import { preflight, requireAuth, ok, err } from '../lib/admin.js'

export async function handler(event, context) {
  const pf = preflight(event)
  if (pf) return pf

  const auth = requireAuth(event)
  if (!auth.ok) return auth.res

  if (event.httpMethod === 'GET') {
    try {
      const settings = await getSettings()
      return ok({ ok: true, settings })
    } catch (e) {
      console.error('admin-settings GET error:', e)
      return err(`admin-settings failed: ${e?.message || e}`, 500)
    }
  }

  if (event.httpMethod === 'PUT' || event.httpMethod === 'POST') {
    try {
      const body = typeof event.body === 'string' ? JSON.parse(event.body || '{}') : event.body
      const current = await getSettings()
      const next = { ...current, ...body }
      // sanity
      next.imageProbability = Math.max(0, Math.min(1, Number(next.imageProbability ?? current.imageProbability)))
      next.ctaProbability = Math.max(0, Math.min(1, Number(next.ctaProbability ?? current.ctaProbability)))
      if (!Array.isArray(next.topics)) next.topics = current.topics
      const saved = await saveSettings(next)
      return ok({ ok: true, settings: saved })
    } catch (e) {
      return err('Invalid JSON body')
    }
  }

  return {
    statusCode: 404,
    headers: { ...corsHeaders() },
    body: 'Not found'
  }
}
