export const todayIso = (now = new Date()) =>
  [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')

// Date.parse reads YYYY-MM-DD as UTC, so clock changes cannot shift the count
export const daysLeft = (deadline, today) => Math.round((Date.parse(deadline) - Date.parse(today)) / 864e5)

export function dueStatus(work, today) {
  if (work.done || !work.deadline) return null
  const left = daysLeft(work.deadline, today)
  return left < 0 ? 'late' : left <= 3 ? 'soon' : null
}
