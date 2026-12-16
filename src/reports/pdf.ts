import { jsPDF } from 'jspdf'
import { autoTable, type UserOptions } from 'jspdf-autotable'
import { money } from '../finance'
import { percent } from '../spending'
import { dateCL, type Report } from './data'

const violet = '#6945DF',
  dark = '#21243B',
  muted = '#616A82',
  red = '#B73353'
const x = 34
// The built-in Helvetica font uses WinAnsi. Preserve Spanish accents and
// replace unsupported glyphs rather than corrupting the rest of a line.
function printable(s: string) {
  return s.normalize('NFC').replace(/[^\u0020-\u007e\u00a0-\u00ff€‘’“”–—…\n]/gu, '?')
}
export function pdfReport(r: Report) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true, putOnlyUsedFonts: true })
  const width = doc.internal.pageSize.getWidth(),
    height = doc.internal.pageSize.getHeight()
  const inner = width - 2 * x
  doc.setProperties({ title: 'Reporte mensual · ' + r.period })
  doc.setLanguage('es-CL')
  function label(
    s: string,
    left: number,
    top: number,
    size: number,
    color = dark,
    bold = false,
    right = false,
  ) {
    doc
      .setFont('helvetica', bold ? 'bold' : 'normal')
      .setFontSize(size)
      .setTextColor(color)
    doc.text(printable(s), left, top, { align: right ? 'right' : 'left' })
  }
  function section(title: string, y: number, hint: string) {
    label(title, x, y, 14, dark, true)
    label(hint, width - x, y, 9, muted, false, true)
  }
  let y = 0
  function table(
    title: string,
    hint: string,
    head: string[],
    body: string[][],
    widths: number[],
    right: number[],
    extra: UserOptions = {},
  ) {
    if (y + 100 > height - 52) {
      doc.addPage()
      y = 88
    }
    section(title, y, hint)
    if (!body.length) {
      label('Sin registros para mostrar.', x, y + 23, 10, muted)
      y += 62
      return
    }
    autoTable(doc, {
      startY: y + 13,
      margin: { left: x, right: x, top: 101, bottom: 55 },
      theme: 'plain',
      head: [head],
      body: body.map((row) => row.map(printable)),
      styles: {
        font: 'helvetica',
        fontSize: 9,
        cellPadding: { top: 7, bottom: 7, left: 5, right: 5 },
        textColor: dark,
        valign: 'middle',
        overflow: 'linebreak',
      },
      headStyles: { fillColor: '#ECE8FB', textColor: '#463482', fontStyle: 'bold', fontSize: 8.5 },
      alternateRowStyles: { fillColor: '#F7F8FC' },
      rowPageBreak: 'avoid',
      willDrawPage: ({ pageNumber }) => {
        if (pageNumber > 1) section(title, 88, 'Continuación')
      },
      didParseCell: ({ column, cell }) => {
        if (right.includes(column.index)) cell.styles.halign = 'right'
      },
      columnStyles: Object.fromEntries(widths.map((w, i) => [i, { cellWidth: (inner * w) / 100 }])),
      didDrawPage: ({ cursor }) => {
        if (cursor) y = cursor.y + 37
      },
      ...extra,
    })
  }
  label(r.period, x, 98, 25, dark, true)
  label('REPORTE MENSUAL', width - x, 96, 10, violet, true, true)
  const cards: [string, number][] = [
    ['Saldo del mes', r.balance],
    ['Ingresos', r.income],
    ['Gastos', r.expense],
    ['Pagos de deuda', r.payment],
  ]
  const cardWidth = (inner - 24) / 4
  cards.forEach(([key, value], i) => {
    const left = x + i * (cardWidth + 8)
    doc.setFillColor(i ? '#F3F2FA' : violet).roundedRect(left, 118, cardWidth, 62, 8, 8, 'F')
    label(key, left + 10, 139, 9, i ? muted : '#FFFFFF', true)
    const formatted = money(value)
    doc.setFont('helvetica', 'bold').setFontSize(15)
    const size = Math.min(15, (15 * (cardWidth - 21)) / doc.getTextWidth(formatted))
    label(formatted, left + 10, 162, size, i ? dark : '#FFFFFF', true)
  })
  section('Entre nosotros', 211, 'Saldo acumulado hasta ' + r.period.toLowerCase())
  const split = r.owed ? r.from + ' le debe ' + money(r.owed) + ' a ' + r.to + '.' : 'Están al día.'
  doc.setFont('helvetica', 'bold').setFontSize(11)
  const splitLines: string[] = doc.splitTextToSize(printable(split), inner)
  splitLines.forEach((line, i) => label(line, x, 231 + i * 14, 11, violet, true))
  y = 231 + 14 * splitLines.length
  label(
    'Los reembolsos internos ajustan el reparto y quedan fuera del saldo mensual.',
    x,
    y + 4,
    9,
    muted,
  )
  y += 40
  const budgetHint = r.limit
    ? money(r.expense) + ' de ' + money(r.limit) + '  ·  ' + percent(r.expense, r.limit)
    : 'Sin presupuesto definido'
  table(
    'Gastos por categoría',
    budgetHint,
    ['Categoría', 'Del gasto', 'Gasto real', 'Límite', 'Uso', 'Disponible'],
    r.categories.map((c) => [
      c.label,
      r.expense ? percent(c.actual, r.expense) : '—',
      money(c.actual),
      c.limit ? money(c.limit) : 'Sin límite',
      c.limit ? percent(c.actual, c.limit) : '—',
      c.limit ? money(c.limit - c.actual) : '—',
    ]),
    [24, 16, 17, 17, 9, 17],
    [1, 2, 3, 4, 5],
    {
      willDrawCell: ({ section, row, column }) => {
        const c = r.categories[row.index]
        if (section === 'body' && c.limit && c.actual > c.limit && column.index >= 4)
          doc.setTextColor(red)
      },
      didDrawCell: ({ section, row, column, cell }) => {
        if (section !== 'body' || column.index !== 1 || !r.expense) return
        const left = cell.x + 5,
          top = cell.y + cell.height / 2 - 2
        doc.setFillColor('#E6E2F8').rect(left, top, 35, 4, 'F')
        doc
          .setFillColor(violet)
          .rect(left, top, (35 * r.categories[row.index].actual) / r.expense, 4, 'F')
      },
    },
  )
  if (r.debts) {
    table(
      'Deudas actuales',
      'Saldos y cuotas al ' + dateCL(r.generated),
      ['Crédito', 'Titular', 'Estado', 'Saldo', 'Cuota', 'Vencimiento'],
      r.debts.map((d) => [
        d.credit,
        d.owner,
        d.status,
        money(d.balance),
        money(d.installment),
        dateCL(d.due),
      ]),
      [23, 16, 12, 18, 17, 14],
      [3, 4, 5],
    )
  }
  if (r.movements.length) {
    doc.addPage()
    y = 88
    table(
      'Pagos por persona',
      'Gastos y pagos de deuda del mes · Sin reembolsos',
      ['Persona', 'Pagó en compartidos', 'Su parte compartida', 'Pagó en personales', 'Total pagado'],
      r.payments.map((p) => [
        p.name,
        money(p.sharedPaid),
        money(p.sharedPart),
        money(p.personalPaid),
        money(p.totalPaid),
      ]),
      [20, 21, 21, 20, 18],
      [1, 2, 3, 4],
      {
        didParseCell: ({ column, cell, section }) => {
          if (column.index > 0) cell.styles.halign = 'right'
          if (section === 'body' && column.index === 4) {
            cell.styles.fontStyle = 'bold'
            cell.styles.textColor = violet
          }
        },
      },
    )
  }
  table(
    'Movimientos del mes',
    r.movements.length === 1 ? '1 registro activo' : r.movements.length + ' registros activos',
    ['Fecha', 'Tipo y categoría', 'Descripción', 'Persona', 'Reparto en pesos', 'Monto'],
    r.movements.map((m) => [
      dateCL(m.date),
      m.kind + (m.credit ? '\n' + m.credit : m.kind === 'Gasto' ? '\n' + m.category : ''),
      m.description,
      [m.paidBy ? 'Pagó ' + m.paidBy : '', m.receivedBy ? 'Recibió ' + m.receivedBy : '']
        .filter(Boolean)
        .join('\n'),
      m.share === null || !m.parts
        ? m.scope
        : [
            `${r.names[0]} ${m.share}% · ${money(m.parts[0])}`,
            `${r.names[1]} ${100 - m.share}% · ${money(m.parts[1])}`,
          ].join('\n'),
      money(m.amount),
    ]),
    [12, 16, 19, 14, 24, 15],
    [5],
  )
  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    doc.setFillColor(violet).roundedRect(x, 29, 8, 14, 3, 3, 'F')
    label('Dpto 313 Vistamar', x + 16, 40, 12, dark, true)
    label(r.period + '   /   CLP', width - x, 40, 10, muted, true, true)
    doc
      .setDrawColor('#E2E3EC')
      .line(x, 55, width - x, 55)
      .line(x, height - 44, width - x, height - 44)
    label('Uso privado   ·   Emitido el ' + dateCL(r.generated), x, height - 26, 9, muted)
    label(page + ' / ' + pages, width - x, height - 26, 9, muted, true, true)
  }
  return doc.output('blob')
}
