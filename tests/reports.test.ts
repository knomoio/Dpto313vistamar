import { test } from 'node:test'
import assert from 'node:assert/strict'
import { empty, type Data, type Names } from '../src/finance'
import { monthlyReport } from '../src/reports/data'
import { excelReport, reportSheets } from '../src/reports/excel'
import { pdfReport } from '../src/reports/pdf'

const month = '2026-03'
const names: Names = ['Sol', 'Luz']
const meta = { id: 'id-privado', editedBy: 'editor-privado', editedAt: new Date(), version: 1 }
const expense: Data['movements'][number] = {
  ...meta,
  date: month + '-01',
  amount: 1000,
  kind: 'expense',
  person: 0,
  category: 'Mascotas',
  description: '=1+1',
  share: 30,
  shared: true,
  debtId: '',
  archived: false,
}
const data: Data = {
  ...empty,
  movements: [
    { ...expense, date: '2026-02-28', share: 50 },
    { ...expense, date: '2026-04-01' },
    { ...expense, archived: true },
    {
      ...expense,
      date: month + '-04',
      kind: 'refund',
      category: 'Reembolso',
      person: 1,
      amount: 200,
      share: 0,
    },
    expense,
    { ...expense, kind: 'payment', category: 'Deudas', amount: 100, shared: false, debtId: meta.id },
    { ...expense, kind: 'income', category: 'Ingresos', amount: 3000, shared: false },
  ],
  categories: [{ ...meta, name: 'Mascotas', label: 'Veterinaria', deleted: true }],
  debts: [
    {
      ...meta,
      alias: 'Crédito',
      owner: 0,
      status: 'Activa',
      due: '2026-04-10',
      balance: 900,
      installment: 100,
      notes: 'nota-privada',
    },
  ],
  budgets: [{ ...meta, category: 'Mascotas', month, amount: 750 }],
}
const report = monthlyReport(data, month, names, true)

test('Reporte mensual separa el flujo del reparto acumulado, sin archivados ni metadatos privados', () => {
  assert.equal(report.movements.length, 4)
  assert.equal(report.balance, 1900)
  assert.deepEqual([report.from, report.owed, report.to], ['Luz', 1000, 'Sol'])
  assert.deepEqual(report.categories, [{ actual: 1000, limit: 750, label: 'Veterinaria' }])
  assert.equal(report.movements[0].share, 30)
  assert.equal(report.movements[1].credit, 'Crédito')
  assert.equal(report.movements[3].receivedBy, 'Sol')
  assert.equal(report.debts?.[0].balance, 900)
  assert.doesNotMatch(JSON.stringify(report), /id-privado|editor-privado|nota-privada/)
  const without = monthlyReport(data, month, names, false)
  assert.equal(without.debts, null)
  assert.equal(without.payment, 100)
  assert.equal(reportSheets(without).length, 4)
})

test('Pagos mensuales distinguen al pagador del reparto y conservan los pesos impares', () => {
  const r = monthlyReport(
    {
      ...empty,
      movements: [
        { ...expense, amount: 12500, person: 1, share: 56 },
        { ...expense, amount: 101, share: 50, kind: 'payment', category: 'Deudas' },
        { ...expense, amount: 99, kind: 'income', category: 'Ingresos', share: 50 },
        { ...expense, amount: 900, shared: false, person: 1 },
      ],
    },
    month,
    names,
    false,
  )
  assert.deepEqual(
    r.movements.map((m) => m.parts),
    [[7000, 5500], [51, 50], [50, 49], null],
  )
  assert.deepEqual(r.payments, [
    { name: 'Sol', sharedPaid: 101, sharedPart: 7051, personalPaid: 0, totalPaid: 101 },
    { name: 'Luz', sharedPaid: 12500, sharedPart: 5550, personalPaid: 900, totalPaid: 13400 },
  ])
  assert.equal(r.payments[0].totalPaid + r.payments[1].totalPaid, r.expense + r.payment)
  assert.equal(r.payments[0].sharedPart + r.payments[1].sharedPart, 12601)
})

test('Excel mantiene fechas, moneda y porcentajes numéricos, y las descripciones como texto', () => {
  const sheets = reportSheets(report)
  assert.deepEqual(
    sheets.map((s) => s.sheet),
    ['Resumen', 'Presupuesto', 'Movimientos', 'Pagos por persona', 'Deudas actuales'],
  )
  const rows = sheets[2].data
  const row = rows[1]
  assert.equal(row[0]?.value instanceof Date, true)
  assert.equal(row[3]?.value, '=1+1')
  assert.equal(row[3]?.type, String)
  assert.equal(row[4]?.value, 1000)
  assert.equal(row[8]?.value, 0.3)
  assert.equal(row[9]?.value, 300)
  assert.equal(row[9]?.type, Number)
  assert.equal(row[10]?.value, 0.7)
  assert.equal(row[11]?.value, 700)
  assert.equal(rows[2][9]?.value, '')
  assert.equal(rows[4][11]?.value, '')
  assert.deepEqual(
    sheets[3].data[1].map((c) => c.value),
    ['Sol', 1000, 300, 100, 1100],
  )
  assert.deepEqual(
    sheets[3].data[2].map((c) => c.value),
    ['Luz', 0, 700, 0, 0],
  )
  assert.equal(sheets[1].data[1][5]?.value, -250)
})

test('Genera archivos PDF y XLSX válidos con datos o con un mes vacío', async () => {
  for (const r of [report, monthlyReport(empty, month, names, false)]) {
    const pdf = pdfReport(r)
    const xlsx = await excelReport(r)
    assert.equal(await pdf.slice(0, 5).text(), '%PDF-')
    assert.equal(await xlsx.slice(0, 2).text(), 'PK')
  }
})
