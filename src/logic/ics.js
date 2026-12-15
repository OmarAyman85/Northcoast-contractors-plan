const escape = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
const compact = (iso) => iso.replaceAll('-', '')
const bytes = (text) => new TextEncoder().encode(text).length

function nextDay(iso) {
  const date = new Date(iso + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

/** Calendar files allow 75 bytes in a line; a longer one continues on the next, after a space. */
function fold(line) {
  const parts = ['']
  for (const char of line) {
    if (bytes(parts.at(-1) + char) > 75) parts.push(' ')
    parts[parts.length - 1] += char
  }
  return parts.join('\r\n')
}

export const inCalendar = (work) => !work.done && !!work.deadline

/** One all-day event for each unfinished work with a deadline. */
export function toIcs(project, works, trades, units, contractors) {
  const now = new Date().toISOString().replace(/[-:]|\.\d+/g, '')
  const events = works.filter(inCalendar).flatMap((work) => {
    const trade = trades.find((t) => t.id === work.tradeId)?.name ?? 'Unnamed work'
    const unit = units.find((u) => u.id === work.unitId)
    if (!unit) return []
    const people = work.contractorIds.map((id) => contractors.find((c) => c.id === id)?.name).filter(Boolean).join(' & ')
    return [
      'BEGIN:VEVENT',
      `UID:${project.id}-${work.id}@scas-residential`,
      'DTSTAMP:' + now,
      'DTSTART;VALUE=DATE:' + compact(work.deadline),
      'DTEND;VALUE=DATE:' + compact(nextDay(work.deadline)),
      'SUMMARY:' + escape(`${trade}${work.step && ' – ' + work.step} · ${unit.title}`),
      'DESCRIPTION:' + escape(project.name + (people && '\nContractor: ' + people)),
      'END:VEVENT',
    ]
  })
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SCAS Residential//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...events, 'END:VCALENDAR']
  return lines.map(fold).join('\r\n') + '\r\n'
}
