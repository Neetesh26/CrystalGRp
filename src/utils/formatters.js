export function getCurrentMonthKey() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

export function getRecentMonths(count = 6) {
  const months = []
  const now = new Date()
  for (let i = 0; i < count; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    months.push(`${y}-${m}`)
  }
  return months
}

export function getPreviousMonthKey(monthKey) {
  const [y, m] = monthKey.split('-').map(Number)
  const d = new Date(y, m - 2, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function formatMonthLabel(monthKey) {
  if (!monthKey || !monthKey.includes('-')) return monthKey
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(year, month - 1, 1)
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

export function formatShortMonth(monthKey) {
  if (!monthKey || !monthKey.includes('-')) return monthKey
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(year, month - 1, 1)
  return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
}

export function formatTimestamp(isoString) {
  if (!isoString) return 'Just now'
  const date = new Date(isoString)
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function getScoreTone(score) {
  const num = Number(score)
  if (num >= 4.5) {
    return {
      pill: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20',
      bar: 'bg-emerald-500',
      text: 'text-emerald-700',
    }
  }
  if (num >= 3.7) {
    return {
      pill: 'bg-sky-50 text-sky-700 ring-1 ring-sky-600/20',
      bar: 'bg-sky-500',
      text: 'text-sky-700',
    }
  }
  if (num >= 3.0) {
    return {
      pill: 'bg-amber-50 text-amber-700 ring-1 ring-amber-600/20',
      bar: 'bg-amber-500',
      text: 'text-amber-700',
    }
  }
  return {
    pill: 'bg-rose-50 text-rose-700 ring-1 ring-rose-600/20',
    bar: 'bg-rose-500',
    text: 'text-rose-700',
  }
}

export function computeOverall(review) {
  if (!review) return 0
  if (review.overall_score !== undefined && review.overall_score !== null) {
    return Number(review.overall_score)
  }
  return Number(
    ((Number(review.output_quality) + Number(review.attendance) + Number(review.teamwork)) / 3).toFixed(2)
  )
}

