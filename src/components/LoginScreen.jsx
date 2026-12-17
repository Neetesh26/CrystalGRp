import { useMemo, useState } from 'react'
import { ShieldCheck, Users, Search, ArrowRight, Settings, Sparkles, Database } from 'lucide-react'
import { EMPLOYEES, MANAGER_USER } from '../data/team'

export default function LoginScreen({ onLogin, dataSource, aiProvider, onOpenSettings }) {
  const [query, setQuery] = useState('')
  const [selectedDept, setSelectedDept] = useState('All')

  const departments = useMemo(
    () => ['All', ...Array.from(new Set(EMPLOYEES.map((e) => e.department)))],
    []
  )

  const filteredEmployees = useMemo(() => {
    const q = query.trim().toLowerCase()
    return EMPLOYEES.filter((emp) => {
      const matchesDept = selectedDept === 'All' || emp.department === selectedDept
      const matchesQuery =
        !q ||
        emp.name.toLowerCase().includes(q) ||
        emp.title.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q)
      return matchesDept && matchesQuery
    })
  }, [query, selectedDept])

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        {/* Top bar */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <span className="text-sm font-bold tracking-tight">CP</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900">Crystal People</h1>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200">
                  Lite
                </span>
              </div>
              <p className="text-xs text-slate-500">Monthly Check-Ins & Growth Tracking · 20-Person Team</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                dataSource === 'supabase'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              {dataSource === 'supabase' ? 'Supabase Live' : 'Local Demo Mode'}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                aiProvider
                  ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                  : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {aiProvider ? 'AI Coach Ready' : 'AI Key Not Set'}
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50"
            >
              <Settings className="h-3.5 w-3.5" />
              Configure APIs
            </button>
          </div>
        </div>

        {/* Main Role Selection Grid */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Manager Role Card */}
          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Manager Role
                </div>
                <h2 className="text-xl font-bold text-slate-900">Run Monthly Check-Ins</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Score all 20 Crystal Group team members across Output Quality, Attendance, and Teamwork, get AI-powered feedback coaching, and persist reviews to Supabase.
                </p>

                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${MANAGER_USER.avatarColor}`}
                    >
                      {MANAGER_USER.initials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{MANAGER_USER.name}</p>
                      <p className="truncate text-xs text-slate-500">{MANAGER_USER.title}</p>
                      <p className="truncate text-[11px] text-slate-400">{MANAGER_USER.email}</p>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onLogin(MANAGER_USER)}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                Enter Manager Dashboard
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Employee Role Card */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                    <Users className="h-3.5 w-3.5" />
                    Employee Role (20 Team Members)
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">View Personal Timeline</h2>
                </div>
              </div>

              {/* Search and Department filter */}
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search employee by name or role..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500 focus:bg-white"
                >
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d === 'All' ? 'All Departments' : d}
                    </option>
                  ))}
                </select>
              </div>

              {/* Scrollable 20-employee picker */}
              <div className="mt-4 grid max-h-[340px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {filteredEmployees.map((emp) => (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => onLogin(emp)}
                    className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${emp.avatarColor}`}
                      >
                        {emp.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900 group-hover:text-indigo-700">
                          {emp.name}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {emp.title} · {emp.department}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                  </button>
                ))}
                {filteredEmployees.length === 0 && (
                  <div className="col-span-2 py-8 text-center text-xs text-slate-500">
                    No employees matched “{query}”.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

