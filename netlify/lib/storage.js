import { getStore, list } from '@netlify/blobs'

const SETTINGS_KEY = 'settings.json'
const LOGS_PREFIX = 'logs'
const STORAGE_BACKEND = (process.env.STORAGE_BACKEND || 'blobs').toLowerCase()

function getCorsOrigin() {
  return process.env.ALLOWED_ORIGIN || '*'
}

function blobsOptions() {
  const siteID = process.env.NETLIFY_SITE_ID || process.env.SITE_ID
  const token = process.env.NETLIFY_BLOBS_TOKEN || process.env.NETLIFY_AUTH_TOKEN || process.env.BLOBS_TOKEN
  const opts = { consistency: 'strong' }
  if (siteID && token) {
    // When running outside Netlify-managed request contexts (or if auto-detection fails),
    // supply explicit credentials.
    opts.siteID = siteID
    opts.token = token
  }
  return opts
}

export function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': getCorsOrigin(),
    'Access-Control-Allow-Headers': 'authorization, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS'
  }
}

export async function getSettings() {
  if (STORAGE_BACKEND === 'gist') return getSettingsGist()
  return getSettingsBlobs()
}

export async function saveSettings(next) {
  if (STORAGE_BACKEND === 'gist') return saveSettingsGist(next)
  return saveSettingsBlobs(next)
}

export async function appendLog(entry) {
  if (STORAGE_BACKEND === 'gist') return appendLogGist(entry)
  return appendLogBlobs(entry)
}

export async function listLogs(limit = 50) {
  if (STORAGE_BACKEND === 'gist') return listLogsGist(limit)
  return listLogsBlobs(limit)
}

// ---------- Blobs backend ----------
async function getSettingsBlobs() {
  const store = getStore('hdc-data', blobsOptions())
  const txt = await store.get(SETTINGS_KEY, { type: 'text' })
  if (txt) return JSON.parse(txt)
  const defaults = defaultSettings()
  await store.set(SETTINGS_KEY, JSON.stringify(defaults, null, 2))
  return defaults
}

async function saveSettingsBlobs(next) {
  const store = getStore('hdc-data', blobsOptions())
  await store.set(SETTINGS_KEY, JSON.stringify(next, null, 2))
  return next
}

async function appendLogBlobs(entry) {
  const ts = new Date().toISOString()
  const key = `${LOGS_PREFIX}/${ts}.json`
  const store = getStore('hdc-data', blobsOptions())
  await store.set(key, JSON.stringify({ ts, ...entry }, null, 2))
}

async function listLogsBlobs(limit = 50) {
  const opts = blobsOptions()
  const store = getStore('hdc-data', opts)
  const items = await list({
    name: 'hdc-data',
    prefix: `${LOGS_PREFIX}/`,
    cursor: undefined,
    ...(opts.siteID ? { siteID: opts.siteID } : {}),
    ...(opts.token ? { token: opts.token } : {})
  })
  const keys = items.blobs.map(b => b.key).sort().reverse().slice(0, limit)
  const results = []
  for (const key of keys) {
    const txt = await store.get(key, { type: 'text' })
    if (txt) results.push(JSON.parse(txt))
  }
  return results
}

// ---------- Gist backend ----------
function ghToken() {
  const t = process.env.GITHUB_TOKEN || process.env.GH_TOKEN
  if (!t) throw new Error('Gist storage requires GITHUB_TOKEN')
  return t
}

function gistId() {
  const id = process.env.GIST_ID
  if (!id) throw new Error('Gist storage requires GIST_ID')
  return id
}

async function fetchGist() {
  const id = gistId()
  const res = await fetch(`https://api.github.com/gists/${id}`, {
    headers: { Authorization: `token ${ghToken()}`, 'User-Agent': 'hdc-social-manager' }
  })
  if (!res.ok) throw new Error(`Failed to fetch gist: ${res.status}`)
  return res.json()
}

async function updateGist(files) {
  const id = gistId()
  const res = await fetch(`https://api.github.com/gists/${id}`, {
    method: 'PATCH',
    headers: {
      Authorization: `token ${ghToken()}`,
      'Content-Type': 'application/json',
      'User-Agent': 'hdc-social-manager'
    },
    body: JSON.stringify({ files })
  })
  if (!res.ok) {
    const txt = await res.text()
    throw new Error(`Failed to update gist: ${res.status} ${txt}`)
  }
}

function defaultSettings() {
  return {
    enabled: true,
    imageProbability: 0.5,
    ctaProbability: 0.35,
    brand: { name: 'HearDirectClub', site: 'https://heardirectclub.com' },
    ctaUrl: 'https://heardirectclub.com/products/nova',
    topics: [
      'Hearing tips for crowded restaurants',
      'How to handle feedback/whistling',
      'Myths about hearing aids (debunked)',
      'Signs it’s time for a hearing check',
      'How to talk to family about hearing loss',
      'A quick tip for phone calls with hearing aids',
      'TV hearing hacks without blasting volume'
    ],
    basePrompt: '',
    lastPostedAt: null
  }
}

async function getSettingsGist() {
  const g = await fetchGist()
  const file = g.files?.[SETTINGS_KEY]
  if (file?.content) return JSON.parse(file.content)
  const defaults = defaultSettings()
  await updateGist({ [SETTINGS_KEY]: { content: JSON.stringify(defaults, null, 2) } })
  return defaults
}

async function saveSettingsGist(next) {
  await updateGist({ [SETTINGS_KEY]: { content: JSON.stringify(next, null, 2) } })
  return next
}

const LOGS_FILE = 'logs.jsonl'

async function appendLogGist(entry) {
  const g = await fetchGist()
  const current = g.files?.[LOGS_FILE]?.content || ''
  const ts = new Date().toISOString()
  const next = current + JSON.stringify({ ts, ...entry }) + '\n'
  await updateGist({ [LOGS_FILE]: { content: next } })
}

async function listLogsGist(limit = 50) {
  const g = await fetchGist()
  const txt = g.files?.[LOGS_FILE]?.content || ''
  const lines = txt.trim() ? txt.trim().split('\n') : []
  const last = lines.slice(-limit)
  return last.map(l => JSON.parse(l))
}
