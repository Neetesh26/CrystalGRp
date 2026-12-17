import { useMemo, useState } from 'react'
import {
  Calendar,
  Sparkles,
  TrendingUp,
  Award,
  Target,
  Loader2,
  AlertTriangle,
  MessageSquareQuote,
  CheckCircle2,
} from 'lucide-react'
import { SCORE_DIMENSIONS } from '../data/team'
import { computeOverall, formatMonthLabel, formatTimestamp } from '../utils/formatters'
import { DimensionBar, ScorePill, TrendSparkline } from './ScoreBadge'
import { generateEmployeeGrowthPlan } from '../lib/aiCoach'

export default function EmployeeDashboard({ currentUser, reviews, aiProvider, onOpenSettings }) {
  const [growthPlan, setGrowthPlan] = useState(null)
  const [loadingPlan, setLoadingPlan] = useState(false)
  const [planError, setPlanError] = useState(null)

  const myReviews = useMemo(
    () =>
      reviews
        .filter((r) => r.employee_id === currentUser.id)
        .sort((a, b) => b.review_month.localeCompare(a.review_month)),
    [reviews, currentUser.id]
  )

  const stats = useMemo(() => {
    if (myReviews.length === 0) {
      return {
        latest: null,
        delta: null,
        overallAvg: null,
        dimAverages: SCORE_DIMENSIONS.map((d) => ({ ...d, avg: null })),
      }
    }
    const latest = myReviews[0]
    const prev = myReviews[1]
    const latestScore = computeOverall(latest)
    const prevScore = prev ? computeOverall(prev) : null
    const delta = prevScore !== null ? Number((latestScore - prevScore).toFixed(2)) : null

    const overallAvg =
      myReviews.reduce((acc, r) => acc + computeOverall(r), 0) / myReviews.length

    const dimAverages = SCORE_DIMENSIONS.map((d) => ({
      ...d,
      avg: myReviews.reduce((acc, r) => acc + Number(r[d.key]), 0) / myReviews.length,
    }))

    return { latest, delta, overallAvg, dimAverages }
  }, [myReviews])

  const handleGenerateGrowthPlan = async () => {
    if (!aiProvider) {
      onOpenSettings()
      return
    }
    setLoadingPlan(true)
    setPlanError(null)
    try {
      const result = await generateEmployeeGrowthPlan({
        employee: currentUser,
        reviews: myReviews,
      })
      setGrowthPlan(result)
    } catch (err) {
      setPlanError(err.message)
    } finally {
      setLoadingPlan(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Employee Overview Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold ${currentUser.avatarColor}`}
            >
              {currentUser.initials}
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{currentUser.name}</h2>
              <p className="text-xs text-slate-500">
                {currentUser.title} · {currentUser.department} · Personal Performance Timeline
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateGrowthPlan}
            disabled={loadingPlan || myReviews.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loadingPlan ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {aiProvider ? 'AI Growth Synthesizer' : 'Configure AI for Growth Plan'}
          </button>
        </div>

        {/* Metrics Grid */}
        <div className="mt-6 grid gap-4 md:grid-cols-12">
          <div className="grid gap-3 sm:grid-cols-3 md:col-span-7">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <p className="text-xs text-slate-500">Latest Check-In</p>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {stats.latest ? computeOverall(stats.latest).toFixed(2) : '—'}
                </span>
                {stats.delta !== null && (
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      stats.delta >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {stats.delta >= 0 ? `+${stats.delta.toFixed(2)}` : stats.delta.toFixed(2)} vs prev
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {stats.latest ? formatMonthLabel(stats.latest.review_month) : 'No reviews yet'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <p className="text-xs text-slate-500">Cumulative Average</p>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {stats.overallAvg !== null ? stats.overallAvg.toFixed(2) : '—'}
                </span>
                <span className="text-xs text-slate-400">/ 5.00</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Across {myReviews.length} monthly check-in(s)
              </p>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <p className="text-xs text-slate-500">Dimension Averages</p>
              <div className="mt-1.5 space-y-1">
                {stats.dimAverages.map((d) => (
                  <div key={d.key} className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">{d.shortLabel}</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {d.avg !== null ? d.avg.toFixed(1) : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 md:col-span-5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <TrendingUp className="h-3.5 w-3.5 text-indigo-600" />
                Score Trend
              </span>
              <span className="text-[11px] text-slate-400">1–5 Scale</span>
            </div>
            <TrendSparkline reviews={myReviews} />
          </div>
        </div>

        {/* AI Growth Plan Error */}
        {planError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-800 ring-1 ring-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{planError}</span>
          </div>
        )}

        {/* AI Growth Plan Output */}
        {growthPlan && (
          <div className="mt-5 rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 to-white p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">Your AI Growth Plan</h3>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-700">{growthPlan.momentumSummary}</p>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <div className="rounded-lg bg-white p-3.5 ring-1 ring-slate-200/70">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-emerald-700 uppercase">
                  <Award className="h-3.5 w-3.5" />
                  Consistent Strengths
                </div>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                  {growthPlan.consistentStrengths?.map((s, idx) => (
                    <li key={idx} className="flex gap-1.5">
                      <span className="text-emerald-600">•</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg bg-white p-3.5 ring-1 ring-slate-200/70">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-amber-700 uppercase">
                  <Target className="h-3.5 w-3.5" />
                  Primary Growth Focus
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  {growthPlan.primaryGrowthFocus}
                </p>
              </div>

              <div className="rounded-lg bg-white p-3.5 ring-1 ring-slate-200/70">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-indigo-700 uppercase">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Next-Month Actions
                </div>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                  {growthPlan.actionPlan?.map((step, idx) => (
                    <li key={idx} className="flex gap-1.5">
                      <span className="font-semibold text-indigo-600">{idx + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Chronological Timeline */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900">Monthly Check-In Timeline</h3>
          </div>
          <span className="text-xs text-slate-500">Newest first</span>
        </div>

        {myReviews.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">No monthly check-ins recorded yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Switch to the Manager Dashboard as Elena Vance to submit a check-in for {currentUser.name}.
            </p>
          </div>
        ) : (
          <div className="relative space-y-6 pl-6 before:absolute before:top-2 before:bottom-2 before:left-[9px] before:w-0.5 before:bg-slate-200">
            {myReviews.map((rev, index) => (
              <div key={rev.id || rev.review_month} className="relative">
                {/* Timeline Dot */}
                <span
                  className={`absolute top-1.5 -left-6 flex h-5 w-5 items-center justify-center rounded-full ring-4 ring-white ${
                    index === 0 ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                </span>

                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition hover:bg-white hover:shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        {formatMonthLabel(rev.review_month)}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Reviewed by {rev.manager_name} · {formatTimestamp(rev.updated_at || rev.created_at)}
                      </p>
                    </div>
                    <ScorePill score={computeOverall(rev)} />
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <DimensionBar label="Output Quality" score={rev.output_quality} />
                    <DimensionBar label="Attendance" score={rev.attendance} />
                    <DimensionBar label="Teamwork" score={rev.teamwork} />
                  </div>

                  <div className="mt-4 rounded-lg border border-slate-200/80 bg-white p-3.5">
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase">
                      <MessageSquareQuote className="h-3.5 w-3.5 text-indigo-500" />
                      Manager Feedback
                    </div>
                    <p className="text-sm leading-relaxed text-slate-700">{rev.comment}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

