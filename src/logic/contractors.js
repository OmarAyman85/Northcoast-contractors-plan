const byName = (a, b) => a.name.localeCompare(b.name)

export function mainContractor(rows, contractors) {
  const count = {}
  rows.flatMap((r) => r.steps).forEach((s) => s.contractorIds.forEach((id) => (count[id] = (count[id] ?? 0) + 1)))
  const found = contractors.filter((c) => count[c.id]).sort((a, b) => count[b.id] - count[a.id] || byName(a, b))
  return found[0]?.id ?? null
}

export function groupByContractor(works, trades, units, contractors) {
  return contractors
    .map((contractor) => {
      const mine = works.filter((w) => w.contractorIds.includes(contractor.id))
      const jobs = trades
        .map((trade) => ({
          trade,
          units: units
            .map((unit) => ({ unit, steps: mine.filter((w) => w.tradeId === trade.id && w.unitId === unit.id) }))
            .filter((u) => u.steps.length)
            .map(({ unit, steps }) => ({ unit, done: steps.every((s) => s.done) })),
        }))
        .filter((j) => j.units.length)
      return { contractor, pending: mine.filter((w) => !w.done).length, total: mine.length, jobs }
    })
    .filter((g) => g.total)
    .sort((a, b) => byName(a.contractor, b.contractor))
}
