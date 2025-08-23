const GRAPH = 'https://graph.facebook.com/v21.0'
const FALLBACK_PAGE_ID = process.env.FB_PAGE_ID_FALLBACK || '732555869936504'

let preflightChecked = false
let preflightError = null

async function preflight(token, pageId) {
  if (preflightChecked) {
    if (preflightError) throw preflightError
    return
  }
  preflightChecked = true
  try {
    const url = `${GRAPH}/me?fields=id,name&access_token=${encodeURIComponent(token)}`
    const res = await fetch(url)
    const data = await res.json()
    if (!res.ok) {
      // Provide clearer guidance for common token issues
      const message = data?.error?.message || 'Unknown error'
      if (message.includes('could not be decrypted')) {
        throw new Error('Facebook token could not be decrypted. Check FB_PAGE_ACCESS_TOKEN for stray spaces/newlines or incorrect app. Try re-copying the token and ensure it belongs to the same app and Page.')
      }
      throw new Error(`Facebook token validation failed: ${JSON.stringify(data)}`)
    }
    // Optional: warn if token resolves to a user instead of the configured page
    if (data?.id && String(data.id) !== String(pageId) && String(data.id) !== String(FALLBACK_PAGE_ID)) {
      // This is likely a User token; posting requires a Page token.
      throw new Error(`Facebook token resolves to id ${data.id} (${data.name}). Expected Page ID ${pageId}${FALLBACK_PAGE_ID && FALLBACK_PAGE_ID !== pageId ? ` or fallback ${FALLBACK_PAGE_ID}` : ''}. Use a Page Access Token.`)
    }
  } catch (e) {
    preflightError = e
    throw e
  }
}

function getCreds() {
  const token = (process.env.FB_PAGE_ACCESS_TOKEN || '').trim()
  const pageId = process.env.FB_PAGE_ID
  if (!token) throw new Error('FB_PAGE_ACCESS_TOKEN not set')
  if (!pageId) throw new Error('FB_PAGE_ID not set')
  return { token, pageId }
}

export async function postText(message, { draft = false } = {}) {
  // Refuse to post empty text under any circumstances
  if (!message || String(message).trim().length === 0) {
    throw new Error('Refusing to post empty message to Facebook')
  }
  const { token, pageId } = getCreds()

  await preflight(token, pageId)

  async function attempt(pid) {
    const url = `${GRAPH}/${pid}/feed`
    const params = new URLSearchParams({ message, access_token: token })
    if (draft) {
      // Create an unpublished (draft-like) post
      params.set('published', 'false')
      // Some endpoints support hinting it's intended as a draft
      params.set('unpublished_content_type', 'DRAFT')
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params
    })
    const data = await res.json()
    if (!res.ok) {
      throw new Error(`FB text post failed: ${res.status} ${JSON.stringify(data)}`)
    }
    return data
  }

  try {
    return await attempt(pageId)
  } catch (e) {
    // Retry with fallback ID if different
    if (FALLBACK_PAGE_ID && FALLBACK_PAGE_ID !== pageId) {
      try {
        return await attempt(FALLBACK_PAGE_ID)
      } catch (e2) {
        throw new Error(`${e.message}; fallback ${FALLBACK_PAGE_ID} also failed: ${e2.message}`)
      }
    }
    throw e
  }
}

export async function postPhoto(caption, imageBuffer, { draft = false } = {}) {
  const { token, pageId } = getCreds()

  await preflight(token, pageId)

  async function attempt(pid) {
    const url = `${GRAPH}/${pid}/photos?access_token=${encodeURIComponent(token)}`
    const fd = new FormData()
    const blob = new Blob([imageBuffer], { type: 'image/png' })
    fd.append('source', blob, 'post.png')
    if (caption) fd.append('caption', caption)
    if (draft) {
      // Unpublished photo; will not appear on the page timeline
      fd.append('published', 'false')
    }

    const res = await fetch(url, { method: 'POST', body: fd })
    const data = await res.json()
    if (!res.ok) {
      throw new Error(`FB photo post failed: ${res.status} ${JSON.stringify(data)}`)
    }
    return data
  }

  try {
    return await attempt(pageId)
  } catch (e) {
    if (FALLBACK_PAGE_ID && FALLBACK_PAGE_ID !== pageId) {
      try {
        return await attempt(FALLBACK_PAGE_ID)
      } catch (e2) {
        throw new Error(`${e.message}; fallback ${FALLBACK_PAGE_ID} also failed: ${e2.message}`)
      }
    }
    throw e
  }
}
