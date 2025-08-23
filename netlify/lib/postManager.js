import { generatePostText, generatePostImage } from './openaiClient.js'
import { postText, postPhoto } from './facebook.js'
import { getSettings, saveSettings, appendLog } from './storage.js'

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function should(prob) {
  return Math.random() < prob
}

export async function runPost({ force = false } = {}) {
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

  const useImage = should(settings.imageProbability ?? 0.5)
  const useCTA = should(settings.ctaProbability ?? 0.35)
  const topic = pickRandom(settings.topics?.length ? settings.topics : ['Better hearing every day'])

  try {
    const text = await generatePostText({
      topicHint: topic,
      brand: settings.brand,
      cta: useCTA ? settings.ctaUrl : null,
      basePrompt: settings.basePrompt || ''
    })

    let fbResult
    if (useImage) {
      const imgPrompt = `A friendly modern flat illustration about: ${topic}. Show diverse adults smiling and interacting. Clean background, bright but tasteful colors. No text overlay. Social-media ready.`
      const buffer = await generatePostImage({ prompt: imgPrompt })
      fbResult = await postPhoto(text, buffer)
    } else {
      fbResult = await postText(text)
    }

    const finishedAt = new Date().toISOString()
    const next = { ...settings, lastPostedAt: finishedAt }
    await saveSettings(next)
    await appendLog({ level: 'success', event: 'posted', useImage, useCTA, topic, fbResult, startedAt, finishedAt })

    return { posted: true, useImage, useCTA, topic, fbResult }
  } catch (err) {
    await appendLog({ level: 'error', event: 'failed', error: String(err?.stack || err), startedAt })
    return { posted: false, error: String(err?.message || err) }
  }
}
