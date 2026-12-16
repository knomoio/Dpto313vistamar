import { test } from 'node:test'
import assert from 'node:assert/strict'
import { categoryError, budgetRows, summary, today, shift, type Movement } from '../src/finance'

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

test('Servicios históricos y categorías nuevas tienen límites independientes', () => {
  const custom = [{ name: 'Internet hogar' }]
  assert.ok(categoryError('INTERNET HOGAR', custom))
  assert.ok(categoryError('aGuA', custom))
  assert.ok(categoryError('a/b', custom))
  assert.equal(categoryError('Telefonía móvil', custom), '')
  const { spent } = summary(
    ['Servicios', 'Agua', 'Luz', 'Gas', 'Internet hogar'].map((category, i) => ({
      ...item,
      category,
      amount: 100 * (i + 1),
    })),
    month,
  )
  const limits = [
    {
      category: 'Internet hogar',
      month,
      id: 'custom',
      amount: 700,
      version: 1,
      editedBy: 'a',
      editedAt: new Date(),
    },
  ]
  const rows = budgetRows(limits, spent, month, custom)
  assert.equal(rows.find((r) => r.category === 'Servicios')?.actual, 100)
  assert.equal(rows.find((r) => r.category === 'Agua')?.actual, 200)
  assert.equal(rows.find((r) => r.category === 'Internet hogar')?.remaining, 200)
  assert.equal(
    budgetRows(limits, new Map(), shift(month, 1), custom).find((r) => r.category === 'Internet hogar')
      ?.limit,
    0,
  )
})

test('Renombrar o eliminar mantiene el gasto y el límite sin duplicar categorías', () => {
  const changes = [
    { name: 'Agua', label: 'Agua potable', icon: 'water', deleted: true },
    { name: 'Wifi', label: 'Fibra', deleted: true },
  ]
  const rows = budgetRows(
    [
      {
        id: 'b',
        amount: 1000,
        month,
        category: 'Agua',
        editedAt: new Date(),
        version: 1,
        editedBy: 'a',
      },
    ],
    new Map([['Agua', 400]]),
    month,
    changes,
  )
  assert.equal(rows.filter((r) => r.category === 'Agua').length, 1)
  const water = rows.find((r) => r.category === 'Agua')
  assert.equal(water?.label, 'Agua potable')
  assert.equal(water?.remaining, 600)
  assert.equal(water?.deleted, true)
  assert.ok(!rows.some((r) => r.category === 'Wifi'))
  assert.ok(categoryError('Fibra', changes))
  assert.ok(categoryError('WiFi', changes))
  assert.equal(categoryError('Fibra', changes, 'Wifi'), '')
})
