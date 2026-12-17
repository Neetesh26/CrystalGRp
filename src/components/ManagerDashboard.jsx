import { useMemo, useState, useEffect, useRef } from 'react'
import {
  CheckCircle2,
  Clock,
  Search,
  Sparkles,
  Send,
  AlertTriangle,
  Loader2,
  BarChart3,
  MessageSquarePlus,
  ChevronDown,
  ChevronUp,
  History,
  Wand2,
} from 'lucide-react'
import { EMPLOYEES, SCORE_DIMENSIONS, SCORE_LABELS } from '../data/team'
import {
  computeOverall,
  formatMonthLabel,
  formatTimestamp,
  getCurrentMonthKey,
  getPreviousMonthKey,
  getRecentMonths,
} from '../utils/formatters'
import { DimensionBar, ScorePill, TrendSparkline } from './ScoreBadge'
import { analyzeManagerDraft, generateTeamBrief } from '../lib/aiCoach'

export default function ManagerDashboard({
  currentUser,
  reviews,
  onSaveReview,
  aiProvider,
  onOpenSettings,
}) {
  const recentMonths = useMemo(() => getRecentMonths(6), [])
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey())
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(EMPLOYEES[0].id)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const [scores, setScores] = useState({ output_quality: 4, attendance: 4, teamwork: 4 })
  const [comment, setComment] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveNotice, setSaveNotice] = useState(null)
  const [showHistory, setShowHistory] = useState(true)

  // AI Draft Coach state
  const [coachLoading, setCoachLoading] = useState(false)
  const [coachResult, setCoachResult] = useState(null)
  const [coachError, setCoachError] = useState(null)

  // AI Team Pulse Brief state
  const [briefLoading, setBriefLoading] = useState(false)
  const [teamBrief, setTeamBrief] = useState(null)
  const [briefError, setBriefError] = useState(null)

  // Index reviews by month and employee
  const monthReviewsMap = useMemo(() => {
    const map = new Map()
    for (const r of reviews) {
      if (r.review_month === selectedMonth) {
        map.set(r.employee_id, r)
      }
    }
    return map
  }, [reviews, selectedMonth])

  const selectedEmployee = useMemo(
    () => EMPLOYEES.find((e) => e.id === selectedEmployeeId) || EMPLOYEES[0],
    [selectedEmployeeId]
  )

  const selectedEmployeeHistory = useMemo(
    () =>
      reviews
        .filter((r) => r.employee_id === selectedEmployee.id && r.review_month !== selectedMonth)
        .sort((a, b) => b.review_month.localeCompare(a.review_month)),
    [reviews, selectedEmployee.id, selectedMonth]
  )

  const selectedEmployeeAllReviews = useMemo(
    () =>
      reviews
        .filter((r) => r.employee_id === selectedEmployee.id)
        .sort((a, b) => b.review_month.localeCompare(a.review_month)),
    [reviews, selectedEmployee.id]
  )

  const existingReviewForMonth = monthReviewsMap.get(selectedEmployee.id)
  const reviewsRef = useRef(reviews)
  useEffect(() => {
    reviewsRef.current = reviews
  }, [reviews])

  // Sync form only when switching employee or month (so submitting doesn't overwrite notice/reset)
  useEffect(() => {
    const existing = reviewsRef.current.find(
      (r) => r.employee_id === selectedEmployee.id && r.review_month === selectedMonth
    )
    if (existing) {
      setScores({
        output_quality: Number(existing.output_quality),
        attendance: Number(existing.attendance),
        teamwork: Number(existing.teamwork),
      })
      setComment(existing.comment || '')
    } else {
      setScores({ output_quality: 4, attendance: 4, teamwork: 4 })
      setComment('')
    }
    setCoachResult(null)
    setCoachError(null)
    setSaveNotice(null)
  }, [selectedEmployee.id, selectedMonth])

  // Clear team brief when switching month
  useEffect(() => {
    setTeamBrief(null)
    setBriefError(null)
  }, [selectedMonth])

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return EMPLOYEES.filter((emp) => {
      const hasReview = monthReviewsMap.has(emp.id)
      if (statusFilter === 'pending' && hasReview) return false
      if (statusFilter === 'reviewed' && !hasReview) return false
      if (!q) return true
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.title.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q)
      )
    })
  }, [searchQuery, statusFilter, monthReviewsMap])

  const monthStats = useMemo(() => {
    const list = Array.from(monthReviewsMap.values())
    if (list.length === 0) {
      return { reviewedCount: 0, avgOverall: null, weakestDim: null }
    }
    const avgOverall =
      list.reduce((acc, r) => acc + computeOverall(r), 0) / list.length
    const dimAverages = SCORE_DIMENSIONS.map((d) => ({
      label: d.label,
      avg: list.reduce((acc, r) => acc + Number(r[d.key]), 0) / list.length,
    }))
    dimAverages.sort((a, b) => a.avg - b.avg)
    return {
      reviewedCount: list.length,
      avgOverall,
      weakestDim: dimAverages[0],
    }
  }, [monthReviewsMap])

  const draftOverall = Number(
    ((scores.output_quality + scores.attendance + scores.teamwork) / 3).toFixed(2)
  )

  const handleSubmitReview = async (e) => {
    e.preventDefault()
    if (!comment.trim()) {
      setSaveNotice({ type: 'error', text: 'Please add a written comment before submitting.' })
      return
    }
    setSaving(true)
    setSaveNotice(null)
    try {
      const saved = await onSaveReview({
        employee_id: selectedEmployee.id,
        employee_name: selectedEmployee.name,
        employee_role: selectedEmployee.title,
        department: selectedEmployee.department,
        review_month: selectedMonth,
        output_quality: scores.output_quality,
        attendance: scores.attendance,
        teamwork: scores.teamwork,
        comment: comment.trim(),
        manager_id: currentUser.id,
        manager_name: currentUser.name,
        ai_insights: coachResult || null,
      })
      setScores({ output_quality: 4, attendance: 4, teamwork: 4 })
      setComment('')
      setCoachResult(null)
      setCoachError(null)
      setSaveNotice({
        type: 'success',
        text: `Saved ${formatMonthLabel(selectedMonth)} check-in for ${selectedEmployee.name} (${
          saved.source === 'supabase' ? 'persisted to Supabase' : 'saved in local demo mode'
        }).`,
      })
    } catch (err) {
      setSaveNotice({ type: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  const handleRunCoach = async () => {
    if (!aiProvider) {
      onOpenSettings()
      return
    }
    setCoachLoading(true)
    setCoachError(null)
    try {
      const result = await analyzeManagerDraft({
        employee: selectedEmployee,
        month: selectedMonth,
        scores,
        comment,
        history: selectedEmployeeHistory,
      })
      setCoachResult(result)
    } catch (err) {
      setCoachError(err.message)
    } finally {
      setCoachLoading(false)
    }
  }

  const handleGenerateTeamBrief = async () => {
    if (!aiProvider) {
      onOpenSettings()
      return
    }
    setBriefLoading(true)
    setBriefError(null)
    try {
      const monthList = Array.from(monthReviewsMap.values())
      const prevKey = getPreviousMonthKey(selectedMonth)
      const prevList = reviews.filter((r) => r.review_month === prevKey)
      const result = await generateTeamBrief({
        month: selectedMonth,
        monthReviews: monthList,
        previousMonthReviews: prevList,
        totalTeamSize: EMPLOYEES.length,
      })
      setTeamBrief(result)
    } catch (err) {
      setBriefError(err.message)
    } finally {
      setBriefLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Top KPI + Month Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Team Check-In Cycle</h2>
            <p className="text-xs text-slate-500">
              Score all {EMPLOYEES.length} team members monthly across 3 dimensions with AI-assisted feedback coaching.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-xs font-medium text-slate-600" htmlFor="cycle-month">
              Cycle Month:
            </label>
            <select
              id="cycle-month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500 focus:bg-white"
            >
              {recentMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleGenerateTeamBrief}
              disabled={briefLoading || monthStats.reviewedCount === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {briefLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {aiProvider ? 'AI Team Pulse Brief' : 'Configure AI for Team Brief'}
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Cycle Completion</span>
              <span className="font-semibold text-slate-800 tabular-nums">
                {monthStats.reviewedCount} / {EMPLOYEES.length}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${(monthStats.reviewedCount / EMPLOYEES.length) * 100}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <span className="text-xs text-slate-500">Team Average Score</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-bold text-slate-900 tabular-nums">
                {monthStats.avgOverall !== null ? monthStats.avgOverall.toFixed(2) : '—'}
              </span>
              <span className="text-xs text-slate-400">/ 5.00</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <span className="text-xs text-slate-500">Lowest Team Dimension</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-sm font-bold text-slate-900">
                {monthStats.weakestDim ? monthStats.weakestDim.label : 'No reviews yet'}
              </span>
              {monthStats.weakestDim && (
                <span className="text-xs font-semibold text-amber-700 tabular-nums">
                  {monthStats.weakestDim.avg.toFixed(2)} avg
                </span>
              )}
            </div>
          </div>
        </div>

        {/* AI Team Pulse Brief Output */}
        {briefError && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-800 ring-1 ring-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{briefError}</span>
          </div>
        )}

        {teamBrief && (
          <div className="mt-4 rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 to-white p-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">{teamBrief.headline}</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-700">{teamBrief.executiveSummary}</p>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/70">
                <p className="text-[11px] font-semibold tracking-wide text-emerald-700 uppercase">Bright Spots</p>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                  {teamBrief.brightSpots?.map((item, idx) => (
                    <li key={idx} className="flex gap-1.5">
                      <span className="text-emerald-600">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/70">
                <p className="text-[11px] font-semibold tracking-wide text-amber-700 uppercase">
                  Needs Follow-Up
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                  {teamBrief.attentionAreas?.map((item, idx) => (
                    <li key={idx} className="flex gap-1.5">
                      <span className="text-amber-600">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            {teamBrief.managerFocusNextMonth && (
              <p className="mt-3 text-xs text-indigo-900">
                <span className="font-semibold">Next Month Priority: </span>
                {teamBrief.managerFocusNextMonth}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: 20-Employee Roster */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Team Directory (20)</h3>
              <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-medium">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'pending', label: 'Pending' },
                  { id: 'reviewed', label: 'Done' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`rounded-md px-2.5 py-1 transition ${
                      statusFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative mb-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by name, role, or department..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <div className="max-h-[620px] space-y-1.5 overflow-y-auto pr-1">
              {filteredRoster.map((emp) => {
                const review = monthReviewsMap.get(emp.id)
                const isSelected = emp.id === selectedEmployee.id
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => setSelectedEmployeeId(emp.id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left transition ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500/30'
                        : 'border-slate-100 bg-white hover:border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${emp.avatarColor}`}
                      >
                        {emp.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">{emp.name}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {emp.title} · {emp.department}
                        </p>
                      </div>
                    </div>

                    <div className="ml-2 shrink-0">
                      {review ? (
                        <ScorePill score={computeOverall(review)} size="sm" />
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                          <Clock className="h-3 w-3" />
                          Pending
                        </span>
                      )}
                    </div>
                  </button>
                )
              })}
              {filteredRoster.length === 0 && (
                <p className="py-10 text-center text-xs text-slate-400">No matching team members.</p>
              )}
            </div>
          </div>
        </div>

        {/* Right: Review Form + AI Feedback Coach */}
        <div className="space-y-5 lg:col-span-7">
          {/* Selected Employee Header & Context */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold ${selectedEmployee.avatarColor}`}
                >
                  {selectedEmployee.initials}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">{selectedEmployee.name}</h3>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {selectedEmployee.department}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{selectedEmployee.title}</p>
                </div>
              </div>

              <div className="text-right">
                <p className="text-[11px] font-medium text-slate-400 uppercase">
                  {formatMonthLabel(selectedMonth)}
                </p>
                <div className="mt-1 flex items-center justify-end gap-2">
                  {existingReviewForMonth ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Submitted · Editing updates row
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      New Check-In
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Trend Sparkline */}
            <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <BarChart3 className="h-3.5 w-3.5 text-indigo-600" />
                  Historical Score Trajectory
                </span>
                <span className="text-[11px] text-slate-500">
                  {selectedEmployeeAllReviews.length} recorded month(s)
                </span>
              </div>
              <TrendSparkline reviews={selectedEmployeeAllReviews} />
            </div>

            {/* Score & Comment Form */}
            <form onSubmit={handleSubmitReview} className="mt-5 space-y-5">
              <div className="space-y-4">
                {SCORE_DIMENSIONS.map((dim) => {
                  const val = scores[dim.key]
                  return (
                    <div
                      key={dim.key}
                      className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-slate-900">{dim.label}</p>
                          <p className="text-[11px] text-slate-500">{dim.description}</p>
                        </div>
                        <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200">
                          {val}/5 · {SCORE_LABELS[val]}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-5 gap-2">
                        {[1, 2, 3, 4, 5].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setScores((prev) => ({ ...prev, [dim.key]: num }))}
                            className={`rounded-lg py-2 text-xs font-semibold transition ${
                              val === num
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40'
                            }`}
                          >
                            {num}
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Overall Draft Preview */}
              <div className="flex items-center justify-between rounded-xl bg-indigo-50/60 px-4 py-2.5 ring-1 ring-indigo-100">
                <span className="text-xs font-medium text-indigo-900">Computed Monthly Average</span>
                <ScorePill score={draftOverall} />
              </div>

              {/* Written Comment */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="manager-comment" className="text-xs font-semibold text-slate-800">
                    Written Feedback & Next Steps
                  </label>
                  <button
                    type="button"
                    onClick={handleRunCoach}
                    disabled={coachLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 transition hover:bg-indigo-100 disabled:opacity-50"
                  >
                    {coachLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {aiProvider ? 'Run AI Review Coach' : 'Setup AI Coach'}
                  </button>
                </div>
                <textarea
                  id="manager-comment"
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share specific observations on deliverables, reliability, and collaboration, plus one clear focus for next month..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              {/* AI Review Coach Results */}
              {coachError && (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 ring-1 ring-rose-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{coachError}</span>
                </div>
              )}

              {coachResult && (
                <div className="space-y-3 rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 to-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-indigo-600" />
                      <span className="text-xs font-bold text-slate-900">AI Feedback Coach</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          coachResult.alignmentStatus === 'aligned'
                            ? 'bg-emerald-100 text-emerald-800'
                            : coachResult.alignmentStatus === 'mismatch'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {coachResult.alignmentStatus === 'aligned'
                          ? 'Scores & Comment Aligned'
                          : coachResult.alignmentStatus === 'mismatch'
                            ? 'Score–Comment Mismatch'
                            : 'Needs More Context'}
                      </span>
                    </div>
                    <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200">
                      Actionability: {coachResult.actionabilityScore}/10
                    </span>
                  </div>

                  <p className="text-xs text-slate-700">{coachResult.alignmentReason}</p>
                  <p className="text-xs text-slate-600">{coachResult.coachingFeedback}</p>

                  {coachResult.improvedComment && (
                    <div className="rounded-lg border border-indigo-100 bg-white p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold tracking-wide text-indigo-700 uppercase">
                          Suggested Constructive Rewrite
                        </span>
                        <button
                          type="button"
                          onClick={() => setComment(coachResult.improvedComment)}
                          className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                        >
                          <Wand2 className="h-3 w-3" />
                          Apply Rewrite
                        </button>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-800">
                        {coachResult.improvedComment}
                      </p>
                    </div>
                  )}

                  {coachResult.oneOnOnePrompts?.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                        Suggested 1:1 Questions
                      </p>
                      <ul className="mt-1 space-y-1 text-xs text-slate-700">
                        {coachResult.oneOnOnePrompts.map((q, idx) => (
                          <li key={idx} className="flex gap-1.5">
                            <span className="text-indigo-600">•</span>
                            <span>{q}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {saveNotice && (
                <div
                  className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-xs ${
                    saveNotice.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                      : 'bg-rose-50 text-rose-800 ring-1 ring-rose-200'
                  }`}
                >
                  {saveNotice.type === 'success' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{saveNotice.text}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                  <span>
                    {existingReviewForMonth
                      ? `Last updated ${formatTimestamp(existingReviewForMonth.updated_at || existingReviewForMonth.created_at)}`
                      : 'One row per employee per month in Supabase.'}
                  </span>
                  {existingReviewForMonth && !comment.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setScores({
                          output_quality: Number(existingReviewForMonth.output_quality),
                          attendance: Number(existingReviewForMonth.attendance),
                          teamwork: Number(existingReviewForMonth.teamwork),
                        })
                        setComment(existingReviewForMonth.comment || '')
                      }}
                      className="font-medium text-indigo-600 hover:underline"
                    >
                      Load saved feedback
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {existingReviewForMonth ? 'Update Monthly Check-In' : 'Submit Monthly Check-In'}
                </button>
              </div>
            </form>
          </div>

          {/* Past Monthly Check-Ins Context */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="flex w-full items-center justify-between text-left"
            >
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-slate-500" />
                <span className="text-sm font-bold text-slate-900">
                  Prior Check-Ins for {selectedEmployee.name} ({selectedEmployeeHistory.length})
                </span>
              </div>
              {showHistory ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>

            {showHistory && (
              <div className="mt-4 space-y-3">
                {selectedEmployeeHistory.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No prior monthly reviews logged for {selectedEmployee.name} yet.
                  </p>
                ) : (
                  selectedEmployeeHistory.map((rev) => (
                    <div
                      key={rev.id || rev.review_month}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {formatMonthLabel(rev.review_month)}
                        </span>
                        <ScorePill score={computeOverall(rev)} size="sm" />
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-700">{rev.comment}</p>
                      <div className="mt-3 grid gap-2 sm:grid-cols-3">
                        <DimensionBar label="Quality" score={rev.output_quality} />
                        <DimensionBar label="Attendance" score={rev.attendance} />
                        <DimensionBar label="Teamwork" score={rev.teamwork} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

