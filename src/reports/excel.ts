import writeExcel, {
  type CellObject,
  type FileContent,
  type Sheet,
} from 'write-excel-file/universal-single-thread'
import { type Report } from './data'

const purple = '#6442ce'
const ink = '#242744'
const pale = '#F3F1FC'
const clpFormat = '"$"#,##0;[Red]-"$"#,##0;"$"0'

// Even text starting with '=', '+' or '@' must stay a literal Excel string.
const text = (value: string): CellObject => ({ value, type: String, wrap: true })
const amount = (value: number): CellObject => ({
  value,
  type: Number,
  format: clpFormat,
  align: 'right',
})
const ratio = (value: number, total: number): CellObject =>
  total ? { value: value / total, type: Number, format: '0.0%', align: 'right' } : text('—')
// Excel calendar dates are serial days. UTC midnight avoids the host's time zone.
const date = (value: string): CellObject => ({
  value: new Date(value + 'T00:00:00Z'),
  type: Date,
  format: 'dd-mm-yyyy',
  align: 'center',
})
const header = (value: string): CellObject => ({
  value,
  type: String,
  fontWeight: 'bold',
  backgroundColor: purple,
  textColor: '#FFFFFF',
  height: 28,
  alignVertical: 'center',
})
type Worksheet = Sheet<FileContent>
function table(sheet: string, titles: string[], widths: number[], rows: CellObject[][]) {
  return {
    sheet,
    columns: widths.map((width) => ({ width })),
    showGridLines: false,
    stickyRowsCount: 1,
    autoFilter:
      rows.length && sheet !== 'Resumen'
        ? { from: { row: 1, column: 1 }, to: { row: rows.length + 1, column: titles.length } }
        : false,
    orientation: 'landscape',
    data: [
      titles.map(header),
      ...rows.map((cells, i) =>
        cells.map((cell) => ({
          height: sheet === 'Movimientos' ? 48 : 32,
          alignVertical: 'center' as const,
          backgroundColor: i % 2 ? pale : '#FFFFFF',
          textColor: ink,
          ...cell,
        })),
      ),
    ],
  } satisfies Worksheet
}

export function reportSheets(r: Report) {
  const line = (key: string, value: CellObject, note: string): CellObject[] => [
    text(key),
    value,
    text(note),
  ]
  const summary = table(
    'Resumen',
    ['Reporte mensual', r.period, 'Detalle · pesos chilenos'],
    [29, 25, 60],
    [
      line('Fecha de emisión', date(r.generated), 'Calendario de Santiago de Chile.'),
      line('Ingresos', amount(r.income), 'Ingresos personales y compartidos.'),
      line('Gastos', amount(r.expense), 'Consulta la distribución en Presupuesto.'),
      line('Pagos de deuda', amount(r.payment), 'Los pagos no descuentan capital automáticamente.'),
      line(
        'Saldo del mes',
        { ...amount(r.balance), fontWeight: 'bold' },
        'Ingresos menos gastos y pagos de deuda.',
      ),
      ...r.payments.map((p) =>
        line(
          'Pagó ' + p.name,
          amount(p.totalPaid),
          'Gastos y pagos de deuda del mes, sin reembolsos. Ver Pagos por persona.',
        ),
      ),
      line('Presupuesto', r.limit ? amount(r.limit) : text('Sin límite'), 'Suma de límites del mes.'),
      line('Presupuesto usado', ratio(r.expense, r.limit), 'Incluye gastos de categorías sin límite.'),
      line(
        'Entre nosotros',
        amount(r.owed),
        r.owed
          ? r.from + ' le debe a ' + r.to + '. Saldo acumulado hasta ' + r.period.toLowerCase() + '.'
          : 'Están al día al cierre del período.',
      ),
      line(
        'Movimientos',
        { value: r.movements.length, type: Number },
        'Los reembolsos internos ajustan solo el reparto. Se excluyen los archivados.',
      ),
    ],
  )
  const budgets = table(
    'Presupuesto',
    ['Categoría', 'Gasto real', 'Del gasto total', 'Límite', 'Límite usado', 'Disponible'],
    [36, 22, 20, 22, 20, 22],
    r.categories.map((c) => [
      text(c.label),
      amount(c.actual),
      ratio(c.actual, r.expense),
      c.limit ? amount(c.limit) : text('Sin límite'),
      {
        ...ratio(c.actual, c.limit),
        ...(c.limit && c.actual > c.limit ? { textColor: '#B12B50', fontWeight: 'bold' as const } : {}),
      },
      c.limit ? amount(c.limit - c.actual) : text('—'),
    ]),
  )
  const movements = table(
    'Movimientos',
    [
      'Fecha',
      'Tipo',
      'Categoría',
      'Descripción',
      'Monto',
      'Pagó',
      'Recibió',
      'Reparto',
      'Parte de ' + r.names[0] + ' (%)',
      'Parte de ' + r.names[0] + ' (CLP)',
      'Parte de ' + r.names[1] + ' (%)',
      'Parte de ' + r.names[1] + ' (CLP)',
      'Crédito vinculado',
    ],
    [17, 22, 27, 43, 22, 20, 20, 18, 26, 28, 26, 28, 33],
    r.movements.map((m) => [
      date(m.date),
      text(m.kind),
      text(m.category),
      text(m.description),
      amount(m.amount),
      text(m.paidBy),
      text(m.receivedBy),
      text(m.scope),
      m.share === null ? text('') : ratio(m.share, 100),
      m.parts ? amount(m.parts[0]) : text(''),
      m.share === null ? text('') : ratio(100 - m.share, 100),
      m.parts ? amount(m.parts[1]) : text(''),
      text(m.credit),
    ]),
  )
  const payments = table(
    'Pagos por persona',
    ['Persona', 'Pagó en compartidos', 'Su parte compartida', 'Pagó en personales', 'Total pagado'],
    [28, 29, 29, 29, 24],
    r.payments.map((p) => [
      text(p.name),
      amount(p.sharedPaid),
      amount(p.sharedPart),
      amount(p.personalPaid),
      { ...amount(p.totalPaid), fontWeight: 'bold' as const },
    ]),
  )
  const sheets = [summary, budgets, movements, payments]
  if (r.debts)
    sheets.push(
      table(
        'Deudas actuales',
        ['Crédito', 'Titular', 'Estado', 'Saldo pendiente', 'Cuota', 'Vencimiento', 'Fecha de consulta'],
        [35, 24, 18, 25, 22, 20, 28],
        r.debts.map((d) => [
          text(d.credit),
          text(d.owner),
          text(d.status),
          amount(d.balance),
          amount(d.installment),
          date(d.due),
          date(r.generated),
        ]),
      ),
    )
  return sheets
}

export async function excelReport(report: Report) {
  return writeExcel(reportSheets(report), { fontFamily: 'Calibri', fontSize: 11 }).toBlob()
}
