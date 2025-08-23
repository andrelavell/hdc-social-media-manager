import { generatePostAndImagePrompt, generatePostImage } from './openaiClient.js'
import { postText, postPhoto } from './facebook.js'
import { getSettings, saveSettings, appendLog } from './storage.js'

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function should(prob) {
  return Math.random() < prob
}

export async function runPost({ force = false, noImage = false, draft = false } = {}) {
  const startedAt = new Date().toISOString()
  const settings = await getSettings()
  if (!settings.enabled && !force) {
    await appendLog({ level: 'info', event: 'skipped', reason: 'disabled', startedAt })
    return { skipped: true, reason: 'disabled' }
  }

  // Only once per ~20 hours unless forced
  if (!force && settings.lastPostedAt) {
    const last = new Date(settings.lastPostedAt)
    const hours = (Date.now() - last.getTime()) / 36e5
    if (hours < 20) {
      await appendLog({ level: 'info', event: 'skipped', reason: `cooldown ${hours.toFixed(1)}h`, startedAt })
      return { skipped: true, reason: 'cooldown' }
    }
  }

  const useImage = !noImage && should(settings.imageProbability ?? 0.5)
  const useCTA = should(settings.ctaProbability ?? 0.35)
  const topic = settings.topics?.length ? pickRandom(settings.topics) : null

  try {
    const gen = await generatePostAndImagePrompt({
      topicHint: topic || '',
      brand: settings.brand,
      cta: useCTA ? settings.ctaUrl : null,
      basePrompt: settings.basePrompt || ''
    })

    // Ensure we never attempt to post an empty message
    const text = (gen.post || '').trim()
    const imagePrompt = gen.imagePrompt
    if (!text) throw new Error('Empty post text generated from OpenAI')

    let fbResult
    if (useImage) {
      const prompt = imagePrompt && imagePrompt.length > 0
        ? imagePrompt
        : 'A friendly modern flat illustration about better hearing tips. Show diverse adults smiling and interacting. Clean background, bright but tasteful colors. No text overlays. Social-media ready.'
      const buffer = await generatePostImage({ prompt })
      fbResult = await postPhoto(text, buffer, { published: !draft })
    } else {
      fbResult = await postText(text, { published: !draft })
    }

    const finishedAt = new Date().toISOString()
    const next = { ...settings, lastPostedAt: finishedAt }
    await saveSettings(next)
    await appendLog({ level: 'success', event: 'posted', useImage, useCTA, topic, draft, fbResult, startedAt, finishedAt })

    return { posted: true, useImage, useCTA, topic, draft, fbResult }
  } catch (err) {
    await appendLog({ level: 'error', event: 'failed', error: String(err?.stack || err), startedAt })
    return { posted: false, error: String(err?.message || err) }
  }
}
