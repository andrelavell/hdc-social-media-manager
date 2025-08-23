import React, { useEffect, useMemo, useState } from 'react'

const FN_BASE = '/.netlify/functions'

function useAdminToken() {
  const [token, setToken] = useState(localStorage.getItem('adminToken') || '')
  useEffect(() => {
    if (token) localStorage.setItem('adminToken', token)
  }, [token])
  return [token, setToken]
}

async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${FN_BASE}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || res.statusText)
  }
  // Handle background/empty responses gracefully
  if (res.status === 202 || res.status === 204) return {}
  const text = await res.text()
  if (!text) return {}
  try {
    return JSON.parse(text)
  } catch {
    // If server didn't return JSON, surface a generic object
    return { raw: text }
  }
}

function Section({ title, children, actions }) {
  return (
    <section className="card">
      <div className="card-head">
        <h2>{title}</h2>
        <div className="actions">{actions}</div>
      </div>
      <div className="card-body">{children}</div>
    </section>
  )
}

export default function App() {
  const [token, setToken] = useAdminToken()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [forcing, setForcing] = useState(false)
  const [settings, setSettings] = useState(null)
  const [logs, setLogs] = useState([])
  const [msg, setMsg] = useState('')
  const [sinceTs, setSinceTs] = useState(Date.now())
  const [showAll, setShowAll] = useState(false)
  const [forceDraft, setForceDraft] = useState(false)

  const authed = !!token

  async function loadAll({ resetView = false } = {}) {
    if (!authed) return
    setLoading(true)
    try {
      const [s, l] = await Promise.all([
        api('/admin-settings', { token }),
        api('/admin-logs?limit=50', { token })
      ])
      setSettings(s.settings)
      setLogs(l.logs)
      if (resetView) {
        setSinceTs(Date.now())
        setShowAll(false)
      }
    } catch (e) {
      setMsg(`Load failed: ${e.message}`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll({ resetView: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authed])

  async function save() {
    setSaving(true)
    try {
      const res = await api('/admin-settings', { method: 'PUT', token, body: settings })
      setSettings(res.settings)
      setMsg('Settings saved')
    } catch (e) {
      setMsg(`Save failed: ${e.message}`)
    } finally {
      setSaving(false)
    }
  }

  async function forcePost() {
    setForcing(true)
    try {
      // Use background endpoint so image generation won't time out
      const qs = forceDraft ? '?draft=1' : ''
      await api(`/admin-force-post-background${qs}`, { method: 'POST', token })
      setMsg('Posting started…')
      await loadAll()
      // Light polling to surface the result shortly after
      for (let i = 0; i < 3; i++) {
        await new Promise((r) => setTimeout(r, 3000))
        await loadAll()
      }
    } catch (e) {
      setMsg(`Force post failed: ${e.message}`)
    } finally {
      setForcing(false)
    }
  }

  return (
    <div className="wrap">
      <header className="topbar">
        <div className="brand">
          <img src="/favicon.svg" alt="logo" />
          <div>
            <h1>HearDirectClub Social Manager</h1>
            <p>Daily Facebook posts with optional AI images</p>
          </div>
        </div>
        <div className="token">
          <input
            placeholder="Admin token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            type="password"
          />
          <button onClick={() => loadAll({ resetView: true })} disabled={!authed || loading}>Connect</button>
        </div>
      </header>

      {msg && (
        <div className="notice" onClick={() => setMsg('')}>
          {msg}
        </div>
      )}

      <main className="grid">
        <Section title="Settings" actions={<button onClick={save} disabled={!authed || saving}>{saving ? 'Saving…' : 'Save'}</button>}>
          {!settings ? (
            <div className="muted">{loading ? 'Loading…' : 'Enter your admin token to load settings.'}</div>
          ) : (
            <form className="form" onSubmit={(e) => { e.preventDefault(); save() }}>
              <label>
                <span>Posting enabled</span>
                <input type="checkbox" checked={!!settings.enabled} onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })} />
              </label>

              <label>
                <span>Image probability</span>
                <input type="number" min="0" max="1" step="0.05" value={settings.imageProbability}
                  onChange={(e) => setSettings({ ...settings, imageProbability: parseFloat(e.target.value) })} />
              </label>

              <label>
                <span>CTA probability</span>
                <input type="number" min="0" max="1" step="0.05" value={settings.ctaProbability}
                  onChange={(e) => setSettings({ ...settings, ctaProbability: parseFloat(e.target.value) })} />
              </label>

              <label>
                <span>CTA URL</span>
                <input type="url" value={settings.ctaUrl}
                  onChange={(e) => setSettings({ ...settings, ctaUrl: e.target.value })} />
              </label>

              <label>
                <span>Topics (one per line)</span>
                <textarea rows={6} value={(settings.topics || []).join('\n')} onChange={(e) => setSettings({ ...settings, topics: e.target.value.split('\n').map(s => s.trim()).filter(Boolean) })} />
              </label>

              <label>
                <span>Additional prompt (optional)</span>
                <textarea rows={4} placeholder="Style tweaks or constraints for the writer"
                  value={settings.basePrompt || ''}
                  onChange={(e) => setSettings({ ...settings, basePrompt: e.target.value })} />
              </label>

              <label>
                <span>Brand name</span>
                <input value={settings.brand?.name || ''}
                  onChange={(e) => setSettings({ ...settings, brand: { ...(settings.brand || {}), name: e.target.value } })} />
              </label>
              <label>
                <span>Brand site</span>
                <input value={settings.brand?.site || ''}
                  onChange={(e) => setSettings({ ...settings, brand: { ...(settings.brand || {}), site: e.target.value } })} />
              </label>

              <div className="row">
                <div className="muted">Last posted: {settings.lastPostedAt ? new Date(settings.lastPostedAt).toLocaleString() : '—'}</div>
                <div className="spacer" />
                <label className="toggle">
                  <input type="checkbox" checked={forceDraft} onChange={(e) => setForceDraft(e.target.checked)} />
                  <span>Post as draft</span>
                </label>
                <div className="spacer" />
                <button type="button" onClick={forcePost} disabled={!authed || forcing}>{forcing ? 'Posting…' : 'Force Post'}</button>
              </div>
            </form>
          )}
        </Section>

        <Section title="Recent Activity" actions={
          <div className="row">
            <button onClick={() => loadAll({ resetView: true })} disabled={!authed || loading}>Refresh</button>
            <label className="toggle">
              <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
              <span>{showAll ? 'Showing all history' : 'Showing recent only'}</span>
            </label>
          </div>
        }>
          {!logs?.length ? (
            <div className="muted">No logs yet.</div>
          ) : (
            <ul className="loglist">
              {(showAll ? logs : logs.filter(l => new Date(l.ts).getTime() >= sinceTs)).map((l, i) => (
                <li key={i} className={`log ${l.level}`}>
                  <div className="row">
                    <strong>{l.event}</strong>
                    <span className="time">{new Date(l.ts).toLocaleString()}</span>
                  </div>
                  {l.topic && <div className="muted">Topic: {l.topic} {l.useImage ? '• Image' : ''} {l.useCTA ? '• CTA' : ''}</div>}
                  {l.error && <pre className="error">{l.error}</pre>}
                </li>
              ))}
            </ul>
          )}
        </Section>
      </main>

      <footer className="foot">
        <span>© {new Date().getFullYear()} HearDirectClub</span>
        <a href="https://heardirectclub.com" target="_blank" rel="noreferrer">Website</a>
      </footer>
    </div>
  )
}
