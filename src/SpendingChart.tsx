import { useEffect, useState } from 'react'
import { ArrowRight, ChartColumn, ChartPie, ChevronDown, SlidersHorizontal } from 'lucide-react'
import { money, monthName, shortDate, type CategoryItem, type Data } from './finance'
import { chartMonths, percent, spendingByMonth, type ChartFilter, type Scope } from './spending'
import type { Session } from './session'
import './spending.css'

type Props = {
  session: Session
  month: string
  movements: Data['movements']
  catalog: Map<string, CategoryItem>
  filter: ChartFilter
  change: (filter: ChartFilter) => void
  showMonth: (month: string) => void
}
const colors = ['#7150e7', '#18ad96', '#f5ab38', '#5288ef', '#ee7293', '#28a9ce', '#ad70dc', '#839638']
const swatch = (i: number) => colors[i] ?? 'hsl(' + ((i * 137.508) % 360) + ' 60% 48%)'
const scopes: Scope[] = ['Todos los gastos', 'Compartidos', 'Personales']
const compact = new Intl.NumberFormat('es-CL', { notation: 'compact', maximumFractionDigits: 1 })

export function SpendingChart(props: Props) {
  const { filter, change } = props
  return (
    <section className="panel spending" aria-label="Análisis de gastos">
      <div className="chartHead">
        <h2>¿En qué gastamos?</h2>
        <label className="chartScope">
          <SlidersHorizontal size={15} aria-hidden="true" />
          <select
            aria-label="Gastos del gráfico"
            value={filter.scope}
            onChange={(e) => change({ ...filter, scope: e.target.value as Scope })}
          >
            {scopes.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <div role="group" aria-label="Vista del gráfico" className="chartModes">
          <button
            aria-pressed={!filter.monthly}
            onClick={() => change({ ...filter, monthly: false, category: '' })}
          >
            <ChartPie size={16} />
            Por categoría
          </button>
          <button aria-pressed={filter.monthly} onClick={() => change({ ...filter, monthly: true })}>
            <ChartColumn size={16} />
            Por mes
          </button>
        </div>
      </div>
      {filter.monthly ? (
        <Monthly key={props.month} {...props} />
      ) : (
        <Distribution key={props.month + filter.scope} {...props} />
      )}
    </section>
  )
}

function Distribution({ movements, month, catalog, filter, change }: Props) {
  const [selected, select] = useState('')
  const [expanded, expand] = useState(false)
  const [{ ranked, total }] = spendingByMonth(movements, [month], filter.scope)
  const current = ranked.find((r) => r.name === selected)
  const label = (name: string) => catalog.get(name)?.label ?? name
  if (!total)
    return <p className="emptyChart">Sin gastos para este filtro en {monthName(month).toLowerCase()}.</p>
  const showAll = expanded || ranked.findIndex((r) => r.name === selected) >= 5
  const toggle = (name: string) => select(name === selected ? '' : name)
  let position = 0
  return (
    <div className="chartBody distribution">
      <div className="ringBlock">
        <div className="ring">
          <svg viewBox="0 0 200 200" aria-hidden="true">
            {ranked.map(({ name, amount }, index) => {
              const fraction = (100 * amount) / total
              const gap = ranked.length === 1 ? 0 : Math.min(0.55, fraction * 0.1)
              const start = position + gap / 2
              position += fraction
              return (
                <circle
                  key={name}
                  cx="100"
                  cy="100"
                  r="83"
                  pathLength="100"
                  fill="none"
                  stroke={swatch(index)}
                  strokeWidth={current?.name === name ? 30 : 24}
                  opacity={current && name !== selected ? 0.36 : 1}
                  strokeDasharray={String(fraction - gap) + ' ' + String(100 - fraction + gap)}
                  strokeDashoffset={-start}
                  transform="rotate(-90 100 100)"
                  onClick={() => toggle(name)}
                >
                  <title>
                    {label(name)} · {money(amount)} · {percent(amount, total)}
                  </title>
                </circle>
              )
            })}
          </svg>
          <div className="ringCenter" aria-live="polite">
            <small>{current ? label(current.name) : 'Gasto total'}</small>
            <strong className={total >= 100000000 ? 'largeAmount' : ''}>
              {current ? percent(current.amount, total) : money(total)}
            </strong>
            <small>{current ? money(current.amount) : monthName(month)}</small>
          </div>
        </div>
      </div>
      <div className="ranking">
        <div className="rankHeader">
          <span>Categoría</span>
          <span>Monto</span>
          <span>Del total</span>
        </div>
        {ranked.slice(0, showAll ? undefined : 5).map(({ name, amount, entries }, index) => {
          const active = selected === name
          return (
            <div key={name} className={'rankItem' + (active ? ' active' : '')}>
              <button className="rankRow" aria-expanded={active} onClick={() => toggle(name)}>
                <span>
                  <i style={{ background: swatch(index) }} />
                  {label(name)}
                </span>
                <b>{money(amount)}</b>
                <span>{percent(amount, total)}</span>
                <ChevronDown size={15} />
              </button>
              {active && (
                <div className="rankDetails">
                  <div className="chartEntries">
                    {entries.map((m) => (
                      <div key={m.id}>
                        <span>
                          {shortDate(m.date)} · {m.description}
                        </span>
                        <b>{money(m.amount)}</b>
                      </div>
                    ))}
                  </div>
                  <button
                    className="link"
                    onClick={() => change({ ...filter, monthly: true, category: name })}
                  >
                    Comparar por mes <ArrowRight size={15} />
                  </button>
                </div>
              )}
            </div>
          )
        })}
        {ranked.length > 5 && (
          <button
            className="link allRanks"
            aria-expanded={showAll}
            onClick={() => {
              if (showAll) select('')
              expand(!showAll)
            }}
          >
            {showAll ? 'Ver menos' : 'Ver todas las categorías (' + ranked.length + ')'}
          </button>
        )}
      </div>
    </div>
  )
}

function Monthly({ session, month, catalog, movements, filter, change, showMonth }: Props) {
  const months = chartMonths(month)
  const start = months[0]
  const needsPersonal = filter.scope !== 'Compartidos' && start !== month
  const [personal, setPersonal] = useState<Data['movements']>()
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  const [focus, setFocus] = useState(month)
  useEffect(() => {
    if (!needsPersonal) return
    setFailed(false)
    return session.watchPastPersonal(start, month, setPersonal, () => setFailed(true))
  }, [needsPersonal, session, start, month, retry])
  const records = needsPersonal ? [...movements, ...(personal ?? [])] : movements
  const series = spendingByMonth(records, months, filter.scope, filter.category)
  const index = months.indexOf(focus)
  const current = series[index]
  const previous = series[index - 1]
  const delta = current.total - (previous?.total ?? 0)
  const max = Math.max(...series.map((b) => b.total))
  const categoryKeys = new Set(
    records.filter((m) => m.kind === 'expense' && !m.archived && m.date >= start).map((m) => m.category),
  )
  const top = current.ranked[0]
  const openMonth = () => {
    change({ ...filter, monthly: false, category: '' })
    showMonth(focus)
  }
  if (needsPersonal && failed)
    return (
      <p role="alert">
        No se pudo cargar el historial.{' '}
        <button className="link" onClick={() => setRetry(retry + 1)}>
          Reintentar
        </button>
      </p>
    )
  if (needsPersonal && !personal) return <p role="status">Cargando los gastos por mes…</p>
  return (
    <>
      <div className="monthChartTools">
        <span>
          {monthName(start)} – {monthName(month)}
        </span>
        <select
          aria-label="Categoría del gráfico"
          value={filter.category}
          onChange={(e) => change({ ...filter, category: e.target.value })}
        >
          <option value="">Todas las categorías</option>
          {[...catalog.values()]
            .filter((c) => !c.deleted || categoryKeys.has(c.name) || c.name === filter.category)
            .map((c) => (
              <option value={c.name} key={c.name}>
                {c.label}
                {c.deleted ? ' · Eliminada' : ''}
              </option>
            ))}
        </select>
      </div>
      <div className="chartBody trend">
        <div className="monthReadout" aria-live="polite">
          <small>{monthName(focus)}</small>
          <strong>{money(current.total)}</strong>
          {previous && previous.total > 0 ? (
            <span className={'delta ' + (delta > 0 ? 'late' : delta < 0 ? 'positive' : '')}>
              {delta === 0
                ? 'Igual que en'
                : percent(Math.abs(delta), previous.total) +
                  (delta > 0 ? ' más que en' : ' menos que en')}{' '}
              {monthName(previous.month).split(' ')[0].toLowerCase()}
            </span>
          ) : (
            <span>
              {current.total
                ? previous
                  ? 'Sin gastos el mes anterior'
                  : 'Primer mes del período'
                : 'Sin gastos para este filtro'}
            </span>
          )}
          {top && !filter.category && (
            <small>
              Mayor gasto · <b>{catalog.get(top.name)?.label ?? top.name}</b> (
              {percent(top.amount, current.total)})
            </small>
          )}
          <button className="link" onClick={openMonth}>
            Ver desglose del mes <ArrowRight size={15} />
          </button>
        </div>
        <div className="monthBars" role="group" aria-label="Gastos por mes">
          {series.map(({ month: key, total }) => (
            <button
              key={key}
              aria-label={monthName(key) + ' · ' + money(total)}
              aria-pressed={focus === key}
              onClick={() => setFocus(key)}
            >
              <span className="barPlot">
                <span
                  className={total >= 1000000000 ? 'barFill largeBar' : 'barFill'}
                  style={{ height: total ? Math.max(2, (total * 100) / max) + '%' : '0%' }}
                >
                  <span>{total ? '$' + compact.format(total).replace(/\s/g, '') : '$0'}</span>
                </span>
              </span>
              <span>{monthName(key).slice(0, 3)}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
