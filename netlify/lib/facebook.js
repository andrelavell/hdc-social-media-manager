const GRAPH = 'https://graph.facebook.com/v21.0'

function getCreds() {
  const token = process.env.FB_PAGE_ACCESS_TOKEN
  const pageId = process.env.FB_PAGE_ID
  if (!token) throw new Error('FB_PAGE_ACCESS_TOKEN not set')
  if (!pageId) throw new Error('FB_PAGE_ID not set')
  return { token, pageId }
}

export async function postText(message) {
  const { token, pageId } = getCreds()
  const url = `${GRAPH}/${pageId}/feed`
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

export async function postPhoto(caption, imageBuffer) {
  const { token, pageId } = getCreds()
  const url = `${GRAPH}/${pageId}/photos?access_token=${encodeURIComponent(token)}`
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
