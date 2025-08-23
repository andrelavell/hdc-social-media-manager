import OpenAI from 'openai'

let client
export function getOpenAI() {
  if (!client) {
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) throw new Error('OPENAI_API_KEY not set')
    client = new OpenAI({ apiKey })
  }
  return client
}

export async function generatePostText({
  model = process.env.OPENAI_MODEL || 'gpt-5',
  topicHint = '',
  brand = { name: 'HearDirectClub', site: 'heardirectclub.com' },
  cta = null,
  basePrompt = ''
}) {
  const system = [
    `You are a witty, empathetic social media copywriter for ${brand.name}, a fun but professional hearing aid company selling affordable premium hearing aids.`,
    'Audience: adults 40-75 and caregivers. Tone: warm, helpful, credible, lightly humorous. Avoid fearmongering.',
    'Style: Though your style is down to earth, you provide inredible value with your posts. Include statistics when needed. Punchy hook + scannable tips + short paragraphs + emojis used sparingly. Encourage shares and discussion.',
    'Comply with Facebook policies. No sensitive claims about diseases. Do not impersonate medical advice.',
    basePrompt || ''
  ].filter(Boolean).join('\n')

  const user = [
    'Write one Facebook post that is educational, valuable and highly shareable about better hearing or hearing loss. Include practical, immediately useful tips.',
    topicHint ? `Topic hint: ${topicHint}` : '',
    cta ? `Soft CTA at the end linking to ${cta}. The cta must blend seamlessly with the angle/hook of the post. Do NOT make the whole post an ad.` : 'Do not include a link or CTA this time.'
  ].filter(Boolean).join('\n')

  const openai = getOpenAI()
  const res = await openai.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ]
  })
  const choice = res.choices?.[0]
  const content = choice?.message?.content
  const finish = choice?.finish_reason
  const trimmed = (content || '').trim()
  if (!trimmed) {
    throw new Error(`OpenAI returned empty post text (finish_reason=${finish || 'unknown'})`)
  }
  return trimmed
}

function parseJsonFromText(txt) {
  if (!txt) return null
  try { return JSON.parse(txt) } catch (_) {}
  const m = txt.match(/\{[\s\S]*\}/)
  if (m) {
    try { return JSON.parse(m[0]) } catch (_) {}
  }
  return null
}

export async function generatePostAndImagePrompt({
  model = process.env.OPENAI_MODEL || 'gpt-5',
  topicHint = '',
  brand = { name: 'HearDirectClub', site: 'heardirectclub.com' },
  cta = null,
  basePrompt = ''
}) {
  const system = [
    `You are a social media copywriter for ${brand.name}, a fun but professional hearing aid company selling affordable premium hearing aids.`,
    'Audience: adults 40-75 and caregivers. Tone: warm, helpful, credible, not over the top. Avoid fearmongering.',
    'Style: 150 words or less. Speak naturally and conversationally. Not too choppy. No bullet points. Though your style is down to earth, you provide inredible value with your posts to help people dealing with the hearing loss. Include statistics when needed. Encourage shares and discussion.',
    'Comply with Facebook policies.',
    basePrompt || ''
  ].filter(Boolean).join('\n')

  const user = [
    '150 words or lessm, Write one Facebook post that is educational, valuable-driven and highly shareable about better hearing or hearing loss. No cliche information. Give them information that isnt widely known so they feel as if they actually learned something. Not the same boring hearling loss tips and advice that everyone already knows. Start with a strong hook.',
    topicHint ? `Topic hint: ${topicHint}` : '',
    cta ? `Soft CTA at the end linking to ${cta}. The cta must blend seamlessly with the angle/hook of the post. Do NOT make the whole post an ad.` : 'Do not include a link or CTA this time.',
    '',
    'Then, create a concise image generation prompt for gpt-image-1 that complements this exact post. Requirements: 1:1 aspect, brand-safe, no text overlays, no logos, clear focal subject, high contrast, clean background, visually engaging. Do not reference text in the image. Output should be a single prompt sentence or two.',
    '',
    'Return ONLY valid JSON with the following shape (no extra commentary):',
    '{"post": "...", "image_prompt": "..."}'
  ].filter(Boolean).join('\n')

  const openai = getOpenAI()
  const res = await openai.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ]
  })
  const choice = res.choices?.[0]
  const content = choice?.message?.content
  const finish = choice?.finish_reason
  const raw = (content || '').trim()
  if (!raw) {
    throw new Error(`OpenAI returned empty JSON content (finish_reason=${finish || 'unknown'})`)
  }
  const data = parseJsonFromText(raw)
  if (!data || typeof data.post !== 'string') {
    throw new Error('OpenAI did not return valid JSON with a "post" string field')
  }
  const post = (data.post || '').trim()
  const imagePrompt = (data.image_prompt || '').trim()
  if (!post) {
    throw new Error('OpenAI returned an empty "post" field in JSON')
  }
  return { post, imagePrompt }
}

export async function generatePostImage({
  prompt,
  size = '1024x1024',
  model = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1'
}) {
  const openai = getOpenAI()
  const res = await openai.images.generate({
    model,
    prompt,
    size,
    quality: 'high'
  })
  const b64 = res.data?.[0]?.b64_json
  if (!b64) throw new Error('No image data returned')
  const buffer = Buffer.from(b64, 'base64')
  return buffer
}
