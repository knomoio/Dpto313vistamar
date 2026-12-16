export const categories = [
  'Arriendo',
  'Gastos comunes',
  'Servicios',
  'Supermercado',
  'Transporte',
  'Mascotas',
  'Salud',
  'Ocio',
  'Agua',
  'Luz',
  'Gas',
  'Otros',
] as const
export type Category = string
// The original name is the stable key in legacy movements and budget IDs.
export type CustomCategory = { name: string; label?: string; icon?: string; deleted?: boolean }
export function categoryList(custom: (CustomCategory & { version?: number })[]) {
  const byName = new Map(custom.map((c) => [c.name, c]))
  const names = new Set<string>(categories)
  for (const c of [...custom].sort((a, b) =>
    (a.label ?? a.name).localeCompare(b.label ?? b.name, 'es-CL'),
  ))
    names.add(c.name)
  return [...names].map((name) => {
    const c = byName.get(name)
    return {
      name,
      label: c?.label ?? name,
      icon: c?.icon,
      deleted: c?.deleted ?? false,
      version: c?.version ?? 0,
    }
  })
}
export type CategoryItem = ReturnType<typeof categoryList>[number]
export const cleanName = (value: string) => value.normalize('NFC').trim().replace(/\s+/g, ' ')
export function categoryError(name: string, custom: CustomCategory[], editing?: string) {
  if (name.length > 32 || !/^[a-zA-Z0-9áéíóúüñÁÉÍÓÚÜÑ]+([ &.-][a-zA-Z0-9áéíóúüñÁÉÍÓÚÜÑ]+)*$/.test(name))
    return 'Usa hasta 32 letras o números. Puedes separar palabras con un espacio, punto, guion o &.'
  const key = name.toLowerCase()
  const taken = categoryList(custom).find(
    (c) => c.name !== editing && [c.name, c.label].some((n) => n.toLowerCase() === key),
  )
  if (taken?.deleted) return 'Esa categoría está en Eliminadas. Puedes restaurarla desde Administrar.'
  if (taken || ['ingresos', 'deudas', 'reembolso'].includes(key))
    return 'Ese nombre ya está en uso. Elige otro.'
  return ''
}
export const kinds = {
  income: 'Ingreso',
  expense: 'Gasto',
  payment: 'Pago de deuda',
  refund: 'Reembolso',
}
export type Kind = keyof typeof kinds
export type Person = 0 | 1
export type Names = [string, string]
export type Movement = {
  date: string
  category: Category
  description: string
  amount: number
  person: Person
  shared: boolean
  share: number
  kind: Kind
  debtId: string
  archived: boolean
}
export type Debt = {
  owner: Person
  alias: string
  balance: number
  installment: number
  due: string
  status: 'Activa' | 'Pausada' | 'Pagada'
  notes: string
}
export type Budget = { month: string; category: Category; amount: number }
export type Settings = { share: number }
export interface Tables {
  movements: Movement
  debts: Debt
  budgets: Budget
  settings: Settings
  categories: CustomCategory
}
export type RecordOf<T> = T & { id: string; version: number; editedBy: string; editedAt: Date }
export type Data = { [K in keyof Tables]: RecordOf<Tables[K]>[] }
export type Save = <K extends keyof Tables>(
  table: K,
  id: string,
  version: number,
  fields: Tables[K],
) => Promise<void>
export const empty: Data = { categories: [], movements: [], debts: [], budgets: [], settings: [] }
export const maxAmount = 999_999_999_999
export const money = (n: number) =>
  new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(n)
export const zone = 'America/Santiago'
export const today = (now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: zone }).format(now)
export const monthName = (m: string) => {
  const [year, month] = m.split('-')
  const label = new Date(+year, +month - 1, 1).toLocaleString('es-CL', { month: 'long' })
  return label[0].toUpperCase() + label.slice(1) + ' ' + year
}
export function shift(month: string, offset: number) {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + offset, 1)).toISOString().slice(0, 7)
}
export const shortDate = (date: string) =>
  new Date(date + 'T12:00:00Z').toLocaleDateString('es-CL', {
    day: 'numeric',
    month: 'short',
    timeZone: zone,
  })
export const budgetId = (month: string, category: Category) => month + '_' + category
// Round once in CLP. The second share gets the exact remainder, including odd pesos.
export function splitAmounts(amount: number, share: number): [number, number] {
  const first = Math.round((amount * share) / 100)
  return [first, amount - first]
}
export function summary(records: Movement[], month: string) {
  let income = 0,
    expense = 0,
    payment = 0,
    owedToFirst = 0
  const spent = new Map<Category, number>()
  for (const m of records) {
    if (m.archived || m.date.slice(0, 7) > month) continue
    if (m.shared) {
      const [first, second] = splitAmounts(m.amount, m.share)
      const advance = m.person === 0 ? second : -first
      owedToFirst +=
        m.kind === 'refund'
          ? m.person === 0
            ? m.amount
            : -m.amount
          : m.kind === 'income'
            ? -advance
            : advance
    }
    if (!m.date.startsWith(month)) continue
    if (m.kind === 'expense') {
      expense += m.amount
      const category = m.category
      spent.set(category, (spent.get(category) ?? 0) + m.amount)
    }
    if (m.kind === 'income') income += m.amount
    if (m.kind === 'payment') payment += m.amount
  }
  return { income, expense, payment, balance: income - expense - payment, owedToFirst, spent }
}
export function budgetRows(
  budgets: RecordOf<Budget>[],
  spent: Map<Category, number>,
  month: string,
  custom: CustomCategory[] = [],
) {
  return categoryList(custom)
    .map(({ name: category, label, deleted }) => {
      const budget = budgets.find((b) => b.category === category && b.month === month)
      const actual = spent.get(category) ?? 0
      const limit = budget?.amount ?? 0
      return { category, label, deleted, budget, actual, limit, remaining: limit - actual }
    })
    .filter((b) => !b.deleted || b.actual || b.limit)
}
