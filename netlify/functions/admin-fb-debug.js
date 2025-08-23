import { preflight, requireAuth, ok, err } from '../lib/admin.js'

const GRAPH = 'https://graph.facebook.com/v21.0'

export async function handler(event) {
  const pf = preflight(event)
  if (pf) return pf

  const auth = requireAuth(event)
  if (!auth.ok) return auth.res

  try {
    const raw = process.env.FB_PAGE_ACCESS_TOKEN || ''
    const token = raw.trim()
    const pageId = process.env.FB_PAGE_ID || ''
    const fallbackId = process.env.FB_PAGE_ID_FALLBACK || ''

    if (!token) return err('FB_PAGE_ACCESS_TOKEN not set on server', 500)

    async function getJson(url) {
      const res = await fetch(url)
      let data
      try { data = await res.json() } catch (_) { data = null }
      return { ok: res.ok, status: res.status, data }
    }

    const meRes = await getJson(`${GRAPH}/me?fields=id,name&access_token=${encodeURIComponent(token)}`)
    if (!meRes.ok) {
      const msg = meRes.data?.error?.message || 'Unknown token error'
      const hint = msg.includes('could not be decrypted')
        ? 'Token could not be decrypted. Re-copy the Page Access Token, ensure no spaces/newlines and that it belongs to this app and Page.'
        : undefined
      return err(`Token validation failed: ${msg}${hint ? ` • ${hint}` : ''}`, 400)
    }

    const me = meRes.data
    let pageCheck = null
    if (pageId) {
      const pRes = await getJson(`${GRAPH}/${encodeURIComponent(pageId)}?fields=id,name&access_token=${encodeURIComponent(token)}`)
      pageCheck = {
        ok: pRes.ok,
        status: pRes.status,
        id: pRes.data?.id,
        name: pRes.data?.name,
        error: pRes.ok ? null : (pRes.data?.error || pRes.data)
      }
    }

    const tokenType = String(me.id) === String(pageId) || String(me.id) === String(fallbackId) ? 'page' : 'user'

    return ok({
      ok: true,
      tokenType,
      me,
      env: { pageId, fallbackId, tokenPresent: !!token },
      pageCheck
    })
  } catch (e) {
    console.error('admin-fb-debug error:', e)
    return err(`admin-fb-debug failed: ${e?.message || e}`, 500)
  }
}
