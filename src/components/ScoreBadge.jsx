import { getScoreTone } from '../utils/formatters'

export function ScorePill({ score, suffix = '/5', size = 'md' }) {
  const tone = getScoreTone(score)
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm'
  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-semibold tabular-nums ${sizeClass} ${tone.pill}`}>
      {Number(score).toFixed(Number.isInteger(Number(score)) ? 0 : 1)}
      <span className="opacity-70 font-normal">{suffix}</span>
    </span>
  )
}

export function DimensionBar({ label, score }) {
  const tone = getScoreTone(score)
  const pct = Math.max(0, Math.min(100, (Number(score) / 5) * 100))

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-600">{label}</span>
        <span className={`font-semibold tabular-nums ${tone.text}`}>{score}/5</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export function TrendSparkline({ reviews }) {
  if (!reviews || reviews.length < 2) {
    return (
      <div className="flex h-16 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400">
        Needs at least 2 monthly reviews to chart trend
      </div>
    )
  }

  const chronological = [...reviews].sort((a, b) => a.review_month.localeCompare(b.review_month))
  const width = 260
  const height = 64
  const padX = 16
  const padY = 10

  const points = chronological.map((r, i) => {
    const x =
      chronological.length === 1
        ? width / 2
        : padX + (i / (chronological.length - 1)) * (width - padX * 2)
    const val = Number(r.overall_score || (r.output_quality + r.attendance + r.teamwork) / 3)
    const y = height - padY - ((val - 1) / 4) * (height - padY * 2)
    return { x, y, val, month: r.review_month }
  })

  const pathD = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-16 w-full overflow-visible">
        <line x1={padX} y1={padY} x2={width - padX} y2={padY} stroke="#e2e8f0" strokeDasharray="3 3" />
        <line x1={padX} y1={height / 2} x2={width - padX} y2={height / 2} stroke="#e2e8f0" strokeDasharray="3 3" />
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="#e2e8f0" strokeDasharray="3 3" />
        <path d={pathD} fill="none" stroke="#4f46e5" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p) => (
          <g key={p.month}>
            <circle cx={p.x} cy={p.y} r="4" fill="#ffffff" stroke="#4f46e5" strokeWidth="2" />
            <title>{`${p.month}: ${p.val.toFixed(2)}/5`}</title>
          </g>
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
        <span>{chronological[0].review_month}</span>
        <span>{chronological[chronological.length - 1].review_month}</span>
      </div>
    </div>
  )
}

