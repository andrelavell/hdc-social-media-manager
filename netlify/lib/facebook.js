const GRAPH = 'https://graph.facebook.com/v21.0'
const FALLBACK_PAGE_ID = process.env.FB_PAGE_ID_FALLBACK || '732555869936504'

function getCreds() {
  const token = process.env.FB_PAGE_ACCESS_TOKEN
  const pageId = process.env.FB_PAGE_ID
  if (!token) throw new Error('FB_PAGE_ACCESS_TOKEN not set')
  if (!pageId) throw new Error('FB_PAGE_ID not set')
  return { token, pageId }
}

export async function postText(message) {
  const { token, pageId } = getCreds()

  async function attempt(pid) {
    const url = `${GRAPH}/${pid}/feed`
    const params = new URLSearchParams({ message, access_token: token })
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

export async function postPhoto(caption, imageBuffer) {
  const { token, pageId } = getCreds()

  async function attempt(pid) {
    const url = `${GRAPH}/${pid}/photos?access_token=${encodeURIComponent(token)}`
    const fd = new FormData()
    const blob = new Blob([imageBuffer], { type: 'image/png' })
    fd.append('source', blob, 'post.png')
    if (caption) fd.append('caption', caption)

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
