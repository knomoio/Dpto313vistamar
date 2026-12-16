import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Download, FileSpreadsheet, FileText, X } from 'lucide-react'
import { monthName, type Data, type Names } from '../finance'
import { monthlyReport } from './data'
import './reports.css'

type Format = 'pdf' | 'xlsx'
type Props = { data: Data; month: string; names: Names }

export function Reports({ data, month, names }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [includeDebts, setIncludeDebts] = useState(true)
  const [busy, setBusy] = useState<Format>()
  const [file, setFile] = useState<{ url: string; name: string }>()
  const [error, setError] = useState(false)
  const generation = useRef(0)
  useEffect(
    () => () => {
      generation.current++
    },
    [],
  )
  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file.url)
    },
    [file],
  )

  function reset() {
    generation.current++
    setFile(undefined)
    setError(false)
    setBusy(undefined)
  }
  async function download(format: Format) {
    if (busy) return
    reset()
    const current = generation.current
    setBusy(format)
    try {
      const report = monthlyReport(data, month, names, includeDebts)
      const render =
        format === 'pdf' ? (await import('./pdf')).pdfReport : (await import('./excel')).excelReport
      if (current !== generation.current) return
      const blob = await render(report)
      if (current !== generation.current || !dialog.current?.open) return
      const url = URL.createObjectURL(blob)
      const name = 'reporte-' + month + '.' + format
      setFile({ url, name })
      const link = document.createElement('a')
      link.href = url
      link.download = name
      document.body.append(link)
      link.click()
      link.remove()
    } catch {
      if (current === generation.current) setError(true)
    } finally {
      if (current === generation.current) setBusy(undefined)
    }
  }
  return (
    <>
      <button
        className="reportTrigger"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Download size={17} />
        Reportes
      </button>
      <dialog ref={dialog} className="reportDialog" aria-labelledby="reportTitle" onClose={reset}>
        <div className="panelHead">
          <h2 id="reportTitle">Descargar reporte</h2>
          <button className="icon" aria-label="Cerrar reportes" onClick={() => dialog.current?.close()}>
            <X size={20} />
          </button>
        </div>
        <div className="reportMonth">
          <CalendarDays size={18} />
          {monthName(month)}
        </div>
        <p>
          Incluye el resumen, el reparto acumulado, los presupuestos y los movimientos activos del mes
          completo, sin los filtros del gráfico.
        </p>
        <label className="debtToggle">
          <input
            type="checkbox"
            checked={includeDebts}
            disabled={!!busy}
            onChange={(e) => {
              reset()
              setIncludeDebts(e.target.checked)
            }}
          />
          Incluir saldos y cuotas actuales de las deudas
        </label>
        {(['pdf', 'xlsx'] as const).map((format) => {
          const pdf = format === 'pdf'
          const Icon = pdf ? FileText : FileSpreadsheet
          const label = pdf ? 'PDF' : 'Excel'
          return (
            <button
              className="formatOption"
              key={format}
              disabled={!!busy}
              aria-label={'Descargar ' + label}
              onClick={() => download(format)}
            >
              <span className={'badge ' + (pdf ? 'rose' : 'green')}>
                <Icon size={21} />
              </span>
              <span className="flex1">
                {busy === format ? 'Preparando…' : 'Descargar ' + label}
                <small>{pdf ? 'Resumen y detalle para imprimir' : 'Planilla .xlsx con filtros'}</small>
              </span>
              <Download size={18} />
            </button>
          )
        })}
        <div role="status">
          {file && (
            <>
              Archivo listo.{' '}
              <a href={file.url} download={file.name}>
                Volver a descargar {file.name}
              </a>
            </>
          )}
        </div>
        {error && (
          <p role="alert">No se pudo preparar el archivo. Revisa tu conexión y vuelve a intentarlo.</p>
        )}
        <small>
          El archivo se genera en este dispositivo y contiene información privada. Guárdalo en un lugar
          seguro.
        </small>
      </dialog>
    </>
  )
}
