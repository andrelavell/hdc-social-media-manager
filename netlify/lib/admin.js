function corsHeaders() {
  const origin = process.env.ALLOWED_ORIGIN || '*'
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS'
  }
}

export function ok(body, status = 200) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders() },
    body: JSON.stringify(body)
  }
}

export function err(message, status = 400) {
  return ok({ ok: false, error: message }, status)
}

export function preflight(event) {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: { ...corsHeaders() },
      body: ''
    }
  }
  return null
}

export function requireAuth(event) {
  const token = process.env.ADMIN_TOKEN
  if (!token) return { ok: false, res: err('ADMIN_TOKEN not set on server', 500) }

  const hdr = event.headers?.authorization || event.headers?.Authorization
  const q = event.queryStringParameters?.token
  const provided = hdr?.startsWith('Bearer ') ? hdr.slice(7) : (q || '')
  if (provided !== token) return { ok: false, res: err('Unauthorized', 401) }
  return { ok: true }
}
