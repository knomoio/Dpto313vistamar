import {
  budgetRows,
  categoryList,
  kinds,
  monthName,
  splitAmounts,
  summary,
  today,
  type Data,
  type Names,
} from '../finance'

export const dateCL = (iso: string) => iso.split('-').reverse().join('-')

// Export only display fields. IDs, access configuration and audit metadata stay in the app.
export function monthlyReport(data: Data, month: string, names: Names, includeDebts: boolean) {
  const { income, expense, payment, balance, owedToFirst, spent } = summary(data.movements, month)
  const catalog = new Map(categoryList(data.categories).map((c) => [c.name, c.label]))
  const credits = new Map(data.debts.map((d) => [d.id, d.alias]))
  const payments = names.map((name) => ({
    name,
    sharedPaid: 0,
    sharedPart: 0,
    personalPaid: 0,
    totalPaid: 0,
  }))
  const movements = data.movements
    .filter((m) => !m.archived && m.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date) || +a.editedAt - +b.editedAt)
    .map((m) => {
      const share = m.shared && m.kind !== 'refund' ? m.share : null
      const parts = share === null ? null : splitAmounts(m.amount, share)
      if (m.kind === 'expense' || m.kind === 'payment') {
        const payer = payments[m.person]
        payer.totalPaid += m.amount
        if (parts) {
          payer.sharedPaid += m.amount
          payments[0].sharedPart += parts[0]
          payments[1].sharedPart += parts[1]
        } else payer.personalPaid += m.amount
      }
      return {
        date: m.date,
        kind: kinds[m.kind],
        amount: m.amount,
        category: catalog.get(m.category) ?? m.category,
        description: m.description,
        credit: credits.get(m.debtId) ?? '',
        paidBy: m.kind === 'income' ? '' : names[m.person],
        receivedBy:
          m.kind === 'income' ? names[m.person] : m.kind === 'refund' ? names[1 - m.person] : '',
        scope: m.kind === 'refund' ? 'Interno' : m.shared ? 'Compartido' : 'Personal',
        share,
        parts,
      }
    })
  const categories = budgetRows(data.budgets, spent, month, data.categories)
    .filter((row) => row.actual || row.limit)
    .sort((a, b) => b.actual - a.actual || a.label.localeCompare(b.label, 'es-CL'))
    .map(({ label, actual, limit }) => ({ label, actual, limit }))
  const limit = categories.reduce((sum, c) => sum + c.limit, 0)
  const debts = includeDebts
    ? data.debts
        .map((d) => ({
          credit: d.alias,
          owner: names[d.owner],
          balance: d.balance,
          installment: d.installment,
          due: d.due,
          status: d.status,
        }))
        .sort((a, b) => a.due.localeCompare(b.due))
    : null
  const debtor = owedToFirst > 0 ? 1 : 0
  return {
    month,
    period: monthName(month),
    generated: today(),
    names,
    income,
    expense,
    payment,
    balance,
    limit,
    owed: Math.abs(owedToFirst),
    from: owedToFirst ? names[debtor] : '',
    to: owedToFirst ? names[1 - debtor] : '',
    categories,
    movements,
    payments,
    debts,
  }
}
export type Report = ReturnType<typeof monthlyReport>
