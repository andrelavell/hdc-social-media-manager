import { getStore, list } from '@netlify/blobs'

const SETTINGS_KEY = 'settings.json'
const LOGS_PREFIX = 'logs'

function getCorsOrigin() {
  return process.env.ALLOWED_ORIGIN || '*'
}

function blobsOptions() {
  const siteID = process.env.NETLIFY_SITE_ID || process.env.SITE_ID
  const token = process.env.NETLIFY_BLOBS_TOKEN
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
  const store = getStore('hdc-data', blobsOptions())
  const txt = await store.get(SETTINGS_KEY, { type: 'text' })
  if (txt) return JSON.parse(txt)
  const defaults = {
    enabled: true,
    imageProbability: 0.5,
    ctaProbability: 0.35,
    brand: { name: 'HearDirectClub', site: 'https://heardirectclub.com' },
    ctaUrl: 'https://heardirectclub.com/products/nova',
    topics: [
      'Hearing tips for crowded restaurants',
      'How to talk about hearing with family',
      'Misheard lyrics fun + science of hearing',
      'Phone call clarity tricks',
      'TV hearing hacks without blasting volume'
    ],
    basePrompt: '',
    lastPostedAt: null
  }
  await store.set(SETTINGS_KEY, JSON.stringify(defaults, null, 2))
  return defaults
}

export async function saveSettings(next) {
  const store = getStore('hdc-data', blobsOptions())
  await store.set(SETTINGS_KEY, JSON.stringify(next, null, 2))
  return next
}

export async function appendLog(entry) {
  const ts = new Date().toISOString()
  const key = `${LOGS_PREFIX}/${ts}.json`
  const store = getStore('hdc-data', blobsOptions())
  await store.set(key, JSON.stringify({ ts, ...entry }, null, 2))
}

export async function listLogs(limit = 50) {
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
