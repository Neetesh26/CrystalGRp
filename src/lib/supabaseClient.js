import { createClient } from '@supabase/supabase-js'
import { INITIAL_SEED_REVIEWS } from '../data/team'

const STORAGE_KEY_CONFIG = 'crystal_people_runtime_config_v1'
const STORAGE_KEY_DEMO_REVIEWS = 'crystal_people_demo_reviews_v1'

function normalizeSupabaseUrl(url) {
  return (url || '')
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '')
}

export function getRuntimeConfig() {
  let stored = {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CONFIG)
    if (raw) stored = JSON.parse(raw)
  } catch {
    stored = {}
  }

  const rawStoredKey = (stored.supabaseAnonKey || '').trim()
  const safeStoredKey = rawStoredKey.startsWith('sb_secret_') ? '' : rawStoredKey

  return {
    supabaseUrl: normalizeSupabaseUrl(stored.supabaseUrl || import.meta.env.VITE_SUPABASE_URL || ''),
    supabaseAnonKey: (safeStoredKey || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim(),
    geminiApiKey: (stored.geminiApiKey || import.meta.env.VITE_GEMINI_API_KEY || '').trim(),
    groqApiKey: (stored.groqApiKey || import.meta.env.VITE_GROQ_API_KEY || '').trim(),
    aiProvider: (stored.aiProvider || import.meta.env.VITE_AI_PROVIDER || 'gemini').trim(),
  }
}

export function saveRuntimeConfig(nextConfig) {
  localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(nextConfig))
}

export function isSupabaseConfigured(config = getRuntimeConfig()) {
  return Boolean(
    config.supabaseUrl &&
      config.supabaseAnonKey &&
      !config.supabaseUrl.includes('your-project-id') &&
      !config.supabaseAnonKey.includes('your-supabase-anon-key')
  )
}

function getClient() {
  const config = getRuntimeConfig()
  if (!isSupabaseConfigured(config)) return null
  return createClient(config.supabaseUrl, config.supabaseAnonKey)
}

function readDemoReviews() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DEMO_REVIEWS)
    if (raw) return JSON.parse(raw)
  } catch {
    // ignore parse failure and fall back to seed
  }
  localStorage.setItem(STORAGE_KEY_DEMO_REVIEWS, JSON.stringify(INITIAL_SEED_REVIEWS))
  return [...INITIAL_SEED_REVIEWS]
}

function writeDemoReviews(reviews) {
  localStorage.setItem(STORAGE_KEY_DEMO_REVIEWS, JSON.stringify(reviews))
}

export async function fetchAllReviews() {
  const client = getClient()
  if (!client) {
    const demo = readDemoReviews()
    return {
      reviews: [...demo].sort(
        (a, b) => b.review_month.localeCompare(a.review_month) || b.created_at.localeCompare(a.created_at)
      ),
      source: 'local-demo',
    }
  }

  const { data, error } = await client
    .from('reviews')
    .select('*')
    .order('review_month', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`Supabase fetch failed: ${error.message}`)
  }

  return {
    reviews: data || [],
    source: 'supabase',
  }
}

export async function upsertMonthlyReview(payload) {
  const computedOverall = Number(
    ((Number(payload.output_quality) + Number(payload.attendance) + Number(payload.teamwork)) / 3).toFixed(2)
  )

  const record = {
    employee_id: payload.employee_id,
    employee_name: payload.employee_name,
    employee_role: payload.employee_role,
    department: payload.department,
    review_month: payload.review_month,
    output_quality: Number(payload.output_quality),
    attendance: Number(payload.attendance),
    teamwork: Number(payload.teamwork),
    comment: payload.comment.trim(),
    manager_id: payload.manager_id,
    manager_name: payload.manager_name,
    ai_insights: payload.ai_insights || null,
  }

  const client = getClient()
  if (!client) {
    const existing = readDemoReviews()
    const now = new Date().toISOString()
    const idx = existing.findIndex(
      (r) => r.employee_id === record.employee_id && r.review_month === record.review_month
    )
    let saved
    if (idx >= 0) {
      saved = {
        ...existing[idx],
        ...record,
        overall_score: computedOverall,
        updated_at: now,
      }
      existing[idx] = saved
    } else {
      saved = {
        id: `demo-${Date.now()}`,
        ...record,
        overall_score: computedOverall,
        created_at: now,
        updated_at: now,
      }
      existing.unshift(saved)
    }
    writeDemoReviews(existing)
    return { review: saved, source: 'local-demo' }
  }

  const { data, error } = await client
    .from('reviews')
    .upsert(record, { onConflict: 'employee_id,review_month' })
    .select()
    .single()

  if (error) {
    throw new Error(`Supabase save failed: ${error.message}`)
  }

  return { review: data, source: 'supabase' }
}

export async function seedSupabaseWithSampleData() {
  const client = getClient()
  if (!client) {
    writeDemoReviews(INITIAL_SEED_REVIEWS)
    return { count: INITIAL_SEED_REVIEWS.length, source: 'local-demo' }
  }

  const rows = INITIAL_SEED_REVIEWS.map((r) => ({
    employee_id: r.employee_id,
    employee_name: r.employee_name,
    employee_role: r.employee_role,
    department: r.department,
    review_month: r.review_month,
    output_quality: r.output_quality,
    attendance: r.attendance,
    teamwork: r.teamwork,
    comment: r.comment,
    manager_id: r.manager_id,
    manager_name: r.manager_name,
    created_at: r.created_at,
  }))

  const { data, error } = await client
    .from('reviews')
    .upsert(rows, { onConflict: 'employee_id,review_month', ignoreDuplicates: true })
    .select()

  if (error) {
    throw new Error(`Supabase seed failed: ${error.message}`)
  }

  return { count: data?.length || 0, source: 'supabase' }
}

