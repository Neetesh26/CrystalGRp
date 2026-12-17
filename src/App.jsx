import { useCallback, useEffect, useState } from 'react'
import {
  Database,
  LogOut,
  RefreshCw,
  Settings,
  Sparkles,
  AlertCircle,
} from 'lucide-react'
import {
  fetchAllReviews,
  getRuntimeConfig,
  upsertMonthlyReview,
} from './lib/supabaseClient'
import { getActiveAIProvider } from './lib/aiCoach'
import LoginScreen from './components/LoginScreen'
import ManagerDashboard from './components/ManagerDashboard'
import EmployeeDashboard from './components/EmployeeDashboard'
import SettingsModal from './components/SettingsModal'

export default function App() {
  const [currentUser, setCurrentUser] = useState(null)
  const [reviews, setReviews] = useState([])
  const [dataSource, setDataSource] = useState('local-demo')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [aiProvider, setAiProvider] = useState(() => getActiveAIProvider(getRuntimeConfig()))

  const loadData = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const result = await fetchAllReviews()
      setReviews(result.reviews)
      setDataSource(result.source)
    } catch (err) {
      setLoadError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleConfigUpdated = () => {
    setAiProvider(getActiveAIProvider(getRuntimeConfig()))
    loadData()
  }

  const handleSaveReview = async (payload) => {
    const { review, source } = await upsertMonthlyReview(payload)
    setDataSource(source)
    setReviews((prev) => {
      const idx = prev.findIndex(
        (r) => r.employee_id === review.employee_id && r.review_month === review.review_month
      )
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = review
        return next
      }
      return [review, ...prev]
    })
    return { review, source }
  }

  if (!currentUser) {
    return (
      <>
        <LoginScreen
          onLogin={setCurrentUser}
          dataSource={dataSource}
          aiProvider={aiProvider}
          onOpenSettings={() => setSettingsOpen(true)}
        />
        <SettingsModal
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          onConfigUpdated={handleConfigUpdated}
        />
      </>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white shadow-2xs">
              CP
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">Crystal People</span>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200">
                  {currentUser.role === 'manager' ? 'Manager View' : 'Employee View'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Signed in as <span className="font-medium text-slate-700">{currentUser.name}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium sm:inline-flex ${
                dataSource === 'supabase'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
              }`}
            >
              <Database className="h-3 w-3" />
              {dataSource === 'supabase' ? 'Supabase Live' : 'Local Demo Fallback'}
            </span>

            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium sm:inline-flex ${
                aiProvider
                  ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                  : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              {aiProvider ? 'AI Coach Ready' : 'AI Unconfigured'}
            </span>

            <button
              type="button"
              onClick={loadData}
              title="Refresh reviews"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Connections</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentUser(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Switch Role
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {loadError && (
          <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Database Connection Issue</p>
                <p className="mt-0.5">{loadError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="shrink-0 rounded-lg bg-white px-2.5 py-1 font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
            >
              Check Settings
            </button>
          </div>
        )}

        {currentUser.role === 'manager' ? (
          <ManagerDashboard
            currentUser={currentUser}
            reviews={reviews}
            onSaveReview={handleSaveReview}
            aiProvider={aiProvider}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        ) : (
          <EmployeeDashboard
            currentUser={currentUser}
            reviews={reviews}
            aiProvider={aiProvider}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onConfigUpdated={handleConfigUpdated}
      />
    </div>
  )
}

