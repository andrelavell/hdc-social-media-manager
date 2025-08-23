import { runPost } from '../lib/postManager.js'
import { corsHeaders } from '../lib/storage.js'

export default async function handler(event, context) {
  // This function will be triggered by Netlify Scheduled Functions hourly
  try {
    const result = await runPost({ force: false })
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders() },
      body: JSON.stringify({ ok: true, result })
    }
  } catch (err) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders() },
      body: JSON.stringify({ ok: false, error: String(err) })
    }
  }
}

export const config = { schedule: '@hourly' }
