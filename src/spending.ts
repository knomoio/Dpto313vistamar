import { shift, type Movement } from './finance'

export type Scope = 'Todos los gastos' | 'Compartidos' | 'Personales'
export type ChartFilter = { monthly: boolean; scope: Scope; category: string }
export const defaultFilter: ChartFilter = { monthly: false, scope: 'Todos los gastos', category: '' }

const decimals = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 })
export function percent(amount: number, base: number) {
  if (base <= 0) return 'Sin límite'
  const value = (amount / base) * 100
  if (value > 0 && value < 0.1) return '<0,1%'
  if (value > 100 && value < 100.05) return '>100%'
  if (value < 100 && value >= 99.95) return '<100%'
  return decimals.format(value) + '%'
}

export function chartMonths(end: string) {
  return Array.from({ length: 6 }, (_, i) => shift(end, i - 5)).filter((month) => month >= '2000-01')
}

// Use the stable category key across renames and all months. Reimbursements,
// debt payments and archived expenses never contribute to spending.
export function spendingByMonth<T extends Movement>(
  records: T[],
  months: string[],
  scope: Scope,
  category = '',
) {
  const groups = new Map(months.map((month) => [month, new Map<string, T[]>()]))
  for (const item of records) {
    if (
      item.kind !== 'expense' ||
      item.archived ||
      (scope === 'Compartidos' && !item.shared) ||
      (scope === 'Personales' && item.shared) ||
      (category && item.category !== category)
    )
      continue
    const month = groups.get(item.date.slice(0, 7))
    if (!month) continue
    const list = month.get(item.category)
    if (list) list.push(item)
    else month.set(item.category, [item])
  }
  return Array.from(groups, ([month, items]) => {
    const ranked = Array.from(items, ([name, entries]) => ({
      name,
      entries: entries.sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date)),
      amount: entries.reduce((sum, item) => sum + item.amount, 0),
    })).sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'es-CL'))
    const total = ranked.reduce((sum, item) => sum + item.amount, 0)
    return { month, total, ranked }
  })
}
