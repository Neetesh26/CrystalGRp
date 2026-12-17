import { useState } from 'react'
import { Database, Sparkles, X, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react'
import { getRuntimeConfig, saveRuntimeConfig, isSupabaseConfigured, seedSupabaseWithSampleData } from '../lib/supabaseClient'
import { getActiveAIProvider } from '../lib/aiCoach'

export default function SettingsModal({ open, onClose, onConfigUpdated }) {
  const initial = getRuntimeConfig()
  const [form, setForm] = useState(initial)
  const [seeding, setSeeding] = useState(false)
  const [statusMsg, setStatusMsg] = useState(null)

  if (!open) return null

  const supabaseReady = isSupabaseConfigured(form)
  const aiActive = getActiveAIProvider(form)

  const handleSave = (e) => {
    e.preventDefault()
    saveRuntimeConfig(form)
    setStatusMsg({ type: 'success', text: 'Connection settings saved to this browser.' })
    onConfigUpdated()
  }

  const handleSeed = async () => {
    setSeeding(true)
    setStatusMsg(null)
    try {
      saveRuntimeConfig(form)
      const res = await seedSupabaseWithSampleData()
      setStatusMsg({
        type: 'success',
        text:
          res.source === 'supabase'
            ? `Seeded sample check-ins into Supabase (${res.count} rows added).`
            : 'Reset local demo data with 22 sample reviews.',
      })
      onConfigUpdated()
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message })
    } finally {
      setSeeding(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Connections & API Setup</h2>
            <p className="text-xs text-slate-500">
              Configure via <code className="rounded bg-slate-100 px-1 py-0.5">.env</code> or override here for quick testing.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="max-h-[78vh] space-y-5 overflow-y-auto px-6 py-5">
          {/* Supabase Section */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-emerald-600" />
                <span className="text-sm font-semibold text-slate-900">Supabase Database</span>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  supabaseReady
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {supabaseReady ? 'Configured' : 'Local Demo Fallback'}
              </span>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Supabase Project URL</label>
                <input
                  type="url"
                  value={form.supabaseUrl}
                  onChange={(e) => setForm({ ...form, supabaseUrl: e.target.value })}
                  placeholder="https://xyzcompany.supabase.co"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Supabase Anon Public Key</label>
                <input
                  type="password"
                  value={form.supabaseAnonKey}
                  onChange={(e) => setForm({ ...form, supabaseAnonKey: e.target.value })}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-slate-500">
                Run <code className="rounded bg-white px-1 py-0.5 ring-1 ring-slate-200">supabase/schema.sql</code> in SQL Editor first.
              </p>
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {seeding && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Seed 22 Sample Reviews
              </button>
            </div>
          </div>

          {/* Free AI Section */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                <span className="text-sm font-semibold text-slate-900">Free AI API (Gemini or Groq)</span>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  aiActive ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {aiActive ? aiActive.label : 'Key Needed for Live AI'}
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Preferred Provider</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'gemini', label: 'Google Gemini (Free Tier)' },
                  { id: 'groq', label: 'Groq Llama 3.3 (Free Tier)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setForm({ ...form, aiProvider: opt.id })}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                      form.aiProvider === opt.id
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Google Gemini API Key</span>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-indigo-600 hover:underline"
                >
                  Get free key
                </a>
              </label>
              <input
                type="password"
                value={form.geminiApiKey}
                onChange={(e) => setForm({ ...form, geminiApiKey: e.target.value })}
                placeholder="AIzaSy..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Groq API Key (Alternative)</span>
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] text-indigo-600 hover:underline"
                >
                  Get free key
                </a>
              </label>
              <input
                type="password"
                value={form.groqApiKey}
                onChange={(e) => setForm({ ...form, groqApiKey: e.target.value })}
                placeholder="gsk_..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          {statusMsg && (
            <div
              className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs ${
                statusMsg.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                  : 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              Close
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
            >
              Save & Reconnect
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

