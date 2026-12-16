import {
  budgetId,
  categories,
  shift,
  today,
  type Data,
  type Movement,
  type RecordOf,
  type Debt,
} from './finance'
import { conflict, type Session } from './session'

export function demoSession(): Session {
  const day = today(),
    month = day.slice(0, 7)
  const audit = (id: string) => ({ id, version: 1, editedBy: 'a', editedAt: new Date() })
  const movement = (
    description: string,
    amount: number,
    category: Movement['category'],
    person: 0 | 1,
    date: string,
    kind: Movement['kind'] = 'expense',
    shared = true,
  ): RecordOf<Movement> => ({
    ...audit(description),
    amount,
    description,
    category,
    kind,
    person,
    date: month + '-' + date,
    shared,
    share: 50,
    debtId: kind === 'payment' ? 'auto' : '',
    archived: false,
  })
  const due = (offset: number) =>
    new Date(Date.parse(day + 'T12:00Z') + offset * 86400000).toISOString().slice(0, 10)
  const debt = (
    id: string,
    alias: string,
    balance: number,
    installment: number,
    offset: number,
    owner: 0 | 1,
  ): RecordOf<Debt> => ({
    ...audit(id),
    alias,
    balance,
    installment,
    due: due(offset),
    owner,
    status: 'Activa',
    notes: '',
  })
  const data: Data = {
    movements: [
      ...[893000, 1036000, 945000, 1263000, 1040000].flatMap((total, i) => {
        const period = shift(month, i - 5)
        const shopping = [130000, 205000, 175000, 315000, 225000][i]
        const transport = [43000, 81000, 50000, 98000, 65000][i]
        return [
          {
            ...movement('Arriendo ' + period, total - shopping - transport - 70000, 'Arriendo', 0, '02'),
            date: period + '-02',
          },
          { ...movement('Compras ' + period, shopping, 'Supermercado', 1, '04'), date: period + '-04' },
          {
            ...movement('Traslados ' + period, transport, 'Transporte', 0, '08', 'expense', false),
            date: period + '-08',
          },
          { ...movement('Cuentas ' + period, 70000, 'Servicios', 1, '05'), date: period + '-05' },
        ]
      }),
      movement('Sueldo de Camila', 1450000, 'Ingresos', 0, '01', 'income', false),
      movement('Sueldo de Martín', 1200000, 'Ingresos', 1, '01', 'income', false),
      movement('Arriendo del mes', 650000, 'Arriendo', 0, '02'),
      movement('Gastos del edificio', 85000, 'Gastos comunes', 1, '04'),
      movement('Luz y agua', 62400, 'Servicios', 0, '05'),
      movement('Compra del mes', 162000, 'Supermercado', 1, '06'),
      movement('Cuota del auto', 185000, 'Deudas', 1, '07', 'payment'),
      movement('Alimento para Luna', 32500, 'Mascotas', 0, '08'),
      movement('Recarga Bip!', 28000, 'Transporte', 1, '09', 'expense', false),
      movement('Supermercado', 48500, 'Supermercado', 1, '10'),
      movement('Bencina', 48200, 'Transporte', 1, '11'),
    ],
    budgets: categories.slice(0, 6).map((category, i) => ({
      ...audit(budgetId(month, category)),
      month,
      category,
      amount: [650000, 110000, 95000, 320000, 140000, 80000][i],
    })),
    debts: [
      debt('tarjeta', 'Tarjeta de crédito', 475000, 92500, -2, 0),
      debt('auto', 'Crédito automotriz', 4700000, 185000, 4, 1),
      debt('estudios', 'Crédito de estudios', 2320000, 68000, 12, 0),
    ],
    categories: [],
    settings: [],
  }
  let notify = () => {}
  let notifyHistory = () => {}
  return {
    names: ['Camila', 'Martín'],
    uids: ['a', 'b'],
    uid: 'a',
    demo: true,
    watch(month, receive) {
      notify = () =>
        receive({
          ...data,
          movements: data.movements.filter(
            (m) => m.date.startsWith(month) || (m.date < month && m.shared && !m.archived),
          ),
          budgets: data.budgets.filter((b) => b.month === month),
        })
      notify()
      return () => {
        notify = () => {}
      }
    },
    watchPastPersonal(start, end, receive) {
      notifyHistory = () =>
        receive(
          data.movements.filter(
            (m) => !m.archived && !m.shared && m.kind === 'expense' && m.date >= start && m.date < end,
          ),
        )
      notifyHistory()
      return () => {
        notifyHistory = () => {}
      }
    },
    async save(table, id, version, fields) {
      const rows: RecordOf<unknown>[] = data[table]
      const pos = rows.findIndex((r) => r.id === id)
      if ((rows[pos]?.version ?? 0) !== version) throw conflict()
      const row = { ...fields, ...audit(id), version: version + 1 }
      rows.splice(pos === -1 ? rows.length : pos, 1, row)
      notify()
      notifyHistory()
    },
    logout: () => location.reload(),
  }
}
