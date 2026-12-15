import { test } from 'node:test'
import assert from 'node:assert/strict'
import { budgetRows, summary, today, shift, type Movement } from '../src/finance'

const month = '2026-03'
const item: Movement = {
  date: month + '-02',
  amount: 101,
  person: 0,
  share: 50,
  kind: 'expense',
  category: 'Mascotas',
  shared: true,
  archived: false,
  description: 'Comida',
  debtId: '',
}
test('Reparto, redondeo, personales, archivados y porcentajes históricos', () => {
  assert.equal(summary([item], month).owedToFirst, 50)
  assert.equal(summary([{ ...item, person: 1 }], month).owedToFirst, -51)
  const result = summary(
    [item, { ...item, shared: false }, { ...item, archived: true }, { ...item, amount: 100, share: 30 }],
    month,
  )
  assert.equal(result.owedToFirst, 120)
  assert.equal(result.expense, 302)
})
test('El reembolso compensa la deuda acumulada sin alterar el flujo', () => {
  const refund: Movement = {
    ...item,
    kind: 'refund',
    category: 'Reembolso',
    amount: 50,
    person: 1,
    share: 0,
  }
  const result = summary(
    [{ ...item, date: '2026-02-12' }, refund, { ...item, date: '2026-04-01' }],
    month,
  )
  assert.equal(result.owedToFirst, 0)
  assert.equal(result.income + result.payment + result.expense, 0)
  assert.equal(summary([{ ...refund, person: 0 }], month).owedToFirst, 50)
})
test('Presupuesto, pagos e ingresos compartidos', () => {
  const s = summary(
    [item, { ...item, kind: 'income', amount: 400 }, { ...item, kind: 'payment', amount: 100 }],
    month,
  )
  assert.equal(s.balance, 199)
  assert.equal(s.owedToFirst, -100)
  const rows = budgetRows(
    [
      {
        id: 'test',
        category: 'Mascotas',
        month,
        amount: 90,
        version: 1,
        editedBy: 'a',
        editedAt: new Date(),
      },
    ],
    s.spent,
    month,
  )
  assert.equal(rows.find((r) => r.category === 'Mascotas')?.remaining, -11)
  assert.equal(rows[0].actual, 0)
})
test('Calendario en Chile y transición de año', () => {
  assert.equal(today(new Date('2026-03-01T02:30:00Z')), '2026-02-28')
  assert.equal(shift('2025-12', 1), '2026-01')
})
