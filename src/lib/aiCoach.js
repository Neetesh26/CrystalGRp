import { getRuntimeConfig } from './supabaseClient'

export function getActiveAIProvider(config = getRuntimeConfig()) {
  const pref = config.aiProvider
  if (pref === 'groq' && config.groqApiKey) {
    return { provider: 'groq', apiKey: config.groqApiKey, label: 'Groq (Llama 3.3 70B)' }
  }
  if (pref === 'gemini' && config.geminiApiKey) {
    return { provider: 'gemini', apiKey: config.geminiApiKey, label: 'Google Gemini Flash' }
  }
  if (config.geminiApiKey) {
    return { provider: 'gemini', apiKey: config.geminiApiKey, label: 'Google Gemini Flash' }
  }
  if (config.groqApiKey) {
    return { provider: 'groq', apiKey: config.groqApiKey, label: 'Groq (Llama 3.3 70B)' }
  }
  return null
}

function extractJsonObject(rawText) {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim()

  try {
    return JSON.parse(cleaned)
  } catch {
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1))
    }
    throw new Error('AI returned an unexpected response format. Please retry.')
  }
}

const cachedWorkingModelByKey = new Map()
const cachedTextModelsByKey = new Map()

const NON_TEXT_MODEL_RE =
  /tts|image|audio|embedding|aqa|robotics|computer-use|native-audio|live|veo|imagen|lyria/i

const TRANSIENT_HTTP_STATUSES = new Set([429, 500, 502, 503, 504])

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function formatFriendlyAIError(err, providerName) {
  const raw = err?.message || 'Unexpected AI request error.'
  const jsonStart = raw.indexOf('{')
  let parsedMessage = null
  if (jsonStart >= 0) {
    try {
      const parsed = JSON.parse(raw.slice(jsonStart))
      parsedMessage = parsed?.error?.message || parsed?.message || null
    } catch {
      parsedMessage = null
    }
  }

  if (err?.status === 503 || raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return `${providerName} is temporarily busy (503 high demand across available models). Wait a few seconds and click Run again, or add a free Groq API key in Connections as an instant fallback.`
  }
  if (err?.status === 429 || raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return `${providerName} free-tier rate limit reached (429). Wait ~30 seconds and retry, or switch to Groq in Connections.`
  }
  if (err?.status === 401 || err?.status === 403) {
    return `${providerName} rejected the API key (${err.status}). Please verify your key in Connections.`
  }
  return parsedMessage ? `${providerName}: ${parsedMessage}` : raw
}

function scoreGeminiModel(id) {
  const lower = id.toLowerCase()
  let score = 0
  if (lower === 'gemini-2.5-flash-lite') score += 130
  else if (lower === 'gemini-2.5-flash') score += 125
  else if (lower === 'gemini-3.8-flash' || lower === 'gemini-3-flash-preview') score += 115
  else if (lower === 'gemini-flash-lite-latest') score += 110
  else if (lower === 'gemini-flash-latest') score += 100
  else if (lower.includes('flash-lite')) score += 95
  else if (lower.includes('flash')) score += 85
  else if (lower.includes('pro')) score += 70
  else score += 30

  if (lower.includes('preview') || lower.includes('exp')) score -= 10
  if (lower.includes('thinking')) score -= 15
  return score
}

async function discoverTextGeminiModels(apiKey) {
  if (cachedTextModelsByKey.has(apiKey)) {
    return cachedTextModelsByKey.get(apiKey)
  }

  try {
    const res = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      {},
      10000
    )
    if (res.ok) {
      const data = await res.json()
      const textModels = (data?.models || [])
        .filter(
          (m) =>
            m.name?.includes('gemini') &&
            !NON_TEXT_MODEL_RE.test(m.name) &&
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes('generateContent')
        )
        .map((m) => m.name.replace(/^models\//, ''))
        .sort((a, b) => scoreGeminiModel(b) - scoreGeminiModel(a))

      if (textModels.length > 0) {
        cachedTextModelsByKey.set(apiKey, textModels)
        return textModels
      }
    }
  } catch {
    // Fall back to known text model names below if ListModels fails
  }

  return ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-3.8-flash', 'gemini-flash-latest']
}

async function fetchWithTimeout(url, options, timeoutMs = 15000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('AI request timed out. Please retry or switch to Groq in Connections.')
      timeoutErr.isTransient = true
      throw timeoutErr
    }
    throw err
  } finally {
    clearTimeout(timer)
  }
}

async function invokeGeminiModel({
  apiKey,
  model,
  systemPrompt,
  userPrompt,
  disableThinking = true,
  useJsonMime = true,
}) {
  const generationConfig = {
    temperature: 0.35,
    maxOutputTokens: 700,
  }
  if (useJsonMime) {
    generationConfig.responseMimeType = 'application/json'
  }
  if (disableThinking) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 }
  }

  const response = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig,
      }),
    },
    15000
  )

  if (!response.ok) {
    const errBody = await response.text()
    const lowerErr = errBody.toLowerCase()
    if (disableThinking && response.status === 400 && lowerErr.includes('thinking')) {
      return invokeGeminiModel({
        apiKey,
        model,
        systemPrompt,
        userPrompt,
        disableThinking: false,
        useJsonMime,
      })
    }
    if (useJsonMime && response.status === 400 && lowerErr.includes('responsemimetype')) {
      return invokeGeminiModel({
        apiKey,
        model,
        systemPrompt,
        userPrompt,
        disableThinking,
        useJsonMime: false,
      })
    }
    const err = new Error(`Gemini (${model}) error ${response.status}: ${errBody}`)
    err.status = response.status
    err.isTransient = TRANSIENT_HTTP_STATUSES.has(response.status)
    throw err
  }

  const data = await response.json()
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
  if (!text) throw new Error('Empty response from Gemini API.')
  return extractJsonObject(text)
}

async function callGemini({ apiKey, systemPrompt, userPrompt }) {
  const cached = cachedWorkingModelByKey.get(apiKey)
  if (cached) {
    try {
      const result = await invokeGeminiModel({ apiKey, model: cached, systemPrompt, userPrompt })
      return { result, modelUsed: cached }
    } catch (err) {
      if (err.isTransient) {
        await sleep(600 + Math.floor(Math.random() * 300))
        try {
          const retryResult = await invokeGeminiModel({ apiKey, model: cached, systemPrompt, userPrompt })
          return { result: retryResult, modelUsed: cached }
        } catch {
          // Fall through to try other models
        }
      }
      cachedWorkingModelByKey.delete(apiKey)
      if (err.status === 401 || err.status === 403) throw err
    }
  }

  const candidates = await discoverTextGeminiModels(apiKey)
  let lastErr = null

  for (const model of candidates.slice(0, 6)) {
    try {
      const result = await invokeGeminiModel({ apiKey, model, systemPrompt, userPrompt })
      cachedWorkingModelByKey.set(apiKey, model)
      return { result, modelUsed: model }
    } catch (err) {
      lastErr = err
      if (err.status === 401 || err.status === 403) {
        throw err
      }
      if (err.isTransient) {
        await sleep(450 + Math.floor(Math.random() * 250))
      }
    }
  }

  // Final single retry on the highest-priority model after brief backoff if all hit transient 503/429
  if (lastErr?.isTransient && candidates.length > 0) {
    await sleep(1100)
    const fallbackModel = candidates[0]
    try {
      const result = await invokeGeminiModel({ apiKey, model: fallbackModel, systemPrompt, userPrompt })
      cachedWorkingModelByKey.set(apiKey, fallbackModel)
      return { result, modelUsed: fallbackModel }
    } catch (err) {
      lastErr = err
    }
  }

  throw lastErr || new Error('No compatible text-generation Gemini model was available for this API key.')
}

async function callGroq({ apiKey, systemPrompt, userPrompt }) {
  const model = 'llama-3.3-70b-versatile'
  const attempt = async () => {
    const response = await fetchWithTimeout(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.35,
          max_tokens: 700,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      },
      15000
    )

    if (!response.ok) {
      const errBody = await response.text()
      const err = new Error(`Groq API error ${response.status}: ${errBody}`)
      err.status = response.status
      err.isTransient = TRANSIENT_HTTP_STATUSES.has(response.status)
      throw err
    }

    const data = await response.json()
    const text = data?.choices?.[0]?.message?.content
    if (!text) throw new Error('Empty response from Groq API.')
    return { result: extractJsonObject(text), modelUsed: model }
  }

  try {
    return await attempt()
  } catch (err) {
    if (err.isTransient) {
      await sleep(700)
      return await attempt()
    }
    throw err
  }
}

async function runStructuredAI({ systemPrompt, userPrompt }) {
  const config = getRuntimeConfig()
  const active = getActiveAIProvider(config)
  if (!active) {
    throw new Error(
      'No free AI API key configured. Open Connections in the header to add a free Google Gemini or Groq API key.'
    )
  }

  const secondary =
    active.provider === 'gemini' && config.groqApiKey
      ? { provider: 'groq', apiKey: config.groqApiKey, label: 'Groq (Llama 3.3 70B)' }
      : active.provider === 'groq' && config.geminiApiKey
        ? { provider: 'gemini', apiKey: config.geminiApiKey, label: 'Google Gemini Flash' }
        : null

  try {
    const { result, modelUsed } =
      active.provider === 'groq'
        ? await callGroq({ apiKey: active.apiKey, systemPrompt, userPrompt })
        : await callGemini({ apiKey: active.apiKey, systemPrompt, userPrompt })

    return {
      ...result,
      _providerLabel: active.provider === 'gemini' ? `Gemini (${modelUsed})` : active.label,
    }
  } catch (primaryErr) {
    if (secondary) {
      try {
        const { result, modelUsed } =
          secondary.provider === 'groq'
            ? await callGroq({ apiKey: secondary.apiKey, systemPrompt, userPrompt })
            : await callGemini({ apiKey: secondary.apiKey, systemPrompt, userPrompt })

        return {
          ...result,
          _providerLabel:
            secondary.provider === 'gemini' ? `Gemini (${modelUsed})` : `${secondary.label} (failover)`,
        }
      } catch (secondaryErr) {
        throw new Error(formatFriendlyAIError(secondaryErr, secondary.label))
      }
    }
    throw new Error(formatFriendlyAIError(primaryErr, active.label))
  }
}

export async function analyzeManagerDraft({ employee, month, scores, comment, history }) {
  const systemPrompt = `You are a pragmatic People Operations & Engineering Management coach helping a manager write fair, specific, high-signal monthly check-ins for a 20-person team at Crystal Group.
Respond strictly as valid JSON matching this exact schema:
{
  "alignmentStatus": "aligned" | "mismatch" | "needs_context",
  "alignmentReason": "1-2 concise sentences explaining whether the 1-5 scores match the written feedback (flag any contradictions or unexplained low/high scores).",
  "actionabilityScore": number (integer 1-10),
  "coachingFeedback": "1-2 sentences on how specific, fair, and actionable the draft comment is.",
  "improvedComment": "A crisp, constructive, ready-to-paste rewrite (2-4 sentences) grounded ONLY in facts present in the draft or history. Keep a warm, direct tone. Do not invent fake metrics or events.",
  "oneOnOnePrompts": ["2-3 specific questions the manager should ask in this month's 1:1 based on the scores and historical trend"]
}`

  const historySummary =
    history.length > 0
      ? history
          .slice(0, 4)
          .map(
            (r) =>
              `- ${r.review_month}: Quality=${r.output_quality}/5, Attendance=${r.attendance}/5, Teamwork=${r.teamwork}/5 | Comment: "${r.comment}"`
          )
          .join('\n')
      : 'No prior monthly reviews recorded.'

  const userPrompt = `Employee: ${employee.name} (${employee.title}, ${employee.department})
Review Month: ${month}
Draft Scores (1-5):
- Output Quality: ${scores.output_quality}/5
- Attendance: ${scores.attendance}/5
- Teamwork: ${scores.teamwork}/5
Manager's Draft Comment:
"${comment.trim() || '(Empty draft)'}"

Recent Historical Reviews:
${historySummary}`

  return runStructuredAI({ systemPrompt, userPrompt })
}

export async function generateTeamBrief({ month, monthReviews, previousMonthReviews, totalTeamSize }) {
  const systemPrompt = `You are an executive People Ops analyst summarizing a monthly performance check-in cycle for a 20-person team at Crystal Group.
Respond strictly as valid JSON matching this exact schema:
{
  "headline": "Short 6-10 word pulse headline",
  "executiveSummary": "2-3 concise sentences summarizing overall team performance, completion coverage, and patterns across Output Quality, Attendance, and Teamwork.",
  "brightSpots": ["2-3 brief observations citing real employee names and specific strengths from the comments"],
  "attentionAreas": ["2-3 constructive patterns or employees needing support/follow-up, grounded strictly in the provided data"],
  "managerFocusNextMonth": "1 concrete recommendation for the manager next month."
}`

  const serialize = (list) =>
    list
      .map(
        (r) =>
          `- ${r.employee_name} (${r.department}): Quality ${r.output_quality}, Attendance ${r.attendance}, Teamwork ${r.teamwork} | "${r.comment}"`
      )
      .join('\n')

  const userPrompt = `Target Month: ${month}
Coverage: ${monthReviews.length} of ${totalTeamSize} employees reviewed.

Reviews for ${month}:
${monthReviews.length ? serialize(monthReviews) : 'None yet.'}

Prior Month Reviews for comparison:
${previousMonthReviews.length ? serialize(previousMonthReviews.slice(0, 12)) : 'None.'}`

  return runStructuredAI({ systemPrompt, userPrompt })
}

export async function generateEmployeeGrowthPlan({ employee, reviews }) {
  const systemPrompt = `You are a supportive career coach synthesizing an employee's monthly performance check-in history at Crystal Group.
Respond strictly as valid JSON matching this exact schema:
{
  "momentumSummary": "2 concise sentences describing the employee's trajectory across Output Quality, Attendance, and Teamwork.",
  "consistentStrengths": ["2-3 specific strengths directly evidenced in their manager's feedback"],
  "primaryGrowthFocus": "1 clear area to focus on next month based on scores and feedback.",
  "actionPlan": ["3 concrete, realistic actions the employee can take before their next monthly check-in"]
}`

  const timeline = reviews
    .slice(0, 8)
    .map(
      (r) =>
        `- ${r.review_month}: Quality=${r.output_quality}/5, Attendance=${r.attendance}/5, Teamwork=${r.teamwork}/5 (Avg ${r.overall_score}) | Manager comment: "${r.comment}"`
    )
    .join('\n')

  const userPrompt = `Employee: ${employee.name} (${employee.title}, ${employee.department})
Chronological Review History (newest first):
${timeline}`

  return runStructuredAI({ systemPrompt, userPrompt })
}

