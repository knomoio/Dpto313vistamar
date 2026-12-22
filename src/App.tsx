import { useEffect, useState, type ReactNode } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  CalendarDays,
  ChartPie,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Pencil,
  Plus,
  Settings2,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import {
  budgetRows,
  categoryList,
  kinds,
  money,
  monthName,
  shift,
  shortDate,
  summary,
  today,
  type Data,
  type Movement,
  type Names,
  type RecordOf,
  type Save,
} from './finance'
import { Reports } from './reports/Reports'
import { SpendingChart } from './SpendingChart'
import { defaultFilter, percent } from './spending'
import { ManageCategories } from './ManageCategories'
import { categoryIcon } from './CategoryIcons'
import { NewCategory } from './NewCategory'
import { InstallButton } from './Install'
import { GuideButton } from './Guide'
import type { Session } from './session'
import { Editor, type Edit } from './Editor'

const pages = ['Resumen', 'Movimientos', 'Deudas', 'Presupuesto'] as const
type Page = (typeof pages)[number]
const icons = [LayoutDashboard, ArrowLeftRight, CreditCard, ChartPie]
function Badge({ pair: [Icon, color] }: { pair: [LucideIcon, string] }) {
  return (
    <span className={'badge ' + color}>
      <Icon size={19} />
    </span>
  )
}
export function Brand({ name }: { name?: string }) {
  return (
    <div className="brand">
      <img src={import.meta.env.BASE_URL + 'paw.svg'} alt="" width="39" height="39" />
      <span>{name || document.title}</span>
    </div>
  )
}
function Avatar({ names, i }: { names: Names; i: number }) {
  return (
    <span aria-hidden className={'avatar a' + i}>
      {Array.from(names[i])[0]}
    </span>
  )
}
function Panel({
  title,
  action,
  children,
  extra = '',
}: {
  title: string
  action?: ReactNode
  children: ReactNode
  extra?: string
}) {
  return (
    <section className={'panel ' + extra}>
      <div className="panelHead">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function HomeApp({ session }: { session: Session }) {
  const { names, uids, uid, demo } = session
  const [page, setPage] = useState<Page>('Resumen')
  const [chart, setChart] = useState(defaultFilter)
  const [month, setMonth] = useState(() => today().slice(0, 7))
  const [account, setAccount] = useState(false)
  const [edit, setEdit] = useState<Edit>()
  const [data, setData] = useState<Data>()
  const [failed, setFailed] = useState(false)
  const [status, setStatus] = useState('')
  const [retry, setRetry] = useState(0)
  const [filter, setFilter] = useState('Todos')
  const [day, setDay] = useState(today)
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  useEffect(() => {
    const timer = setInterval(() => setDay(today()), 60000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    setData(undefined)
    setFailed(false)
    return session.watch(month, setData, () => {
      setEdit(undefined)
      setData(undefined)
      setFailed(true)
    })
  }, [month, session, retry])
  useEffect(() => {
    if (!status.startsWith('Guardado')) return
    const timer = setTimeout(() => setStatus(''), 3500)
    return () => clearTimeout(timer)
  }, [status])
  const save: Save = async (...args) => {
    setStatus('Guardando…')
    try {
      await session.save(...args)
      setStatus(demo ? 'Guardado en la demo' : 'Guardado confirmado')
      setEdit(undefined)
    } catch (error) {
      setStatus('Error al guardar')
      throw error
    }
  }
  function go(target: Page) {
    setPage(target)
    setFilter('Todos')
    setAccount(false)
    window.scrollTo(0, 0)
  }
  const me = uids.indexOf(uid)
  const newMove = () => setEdit({ table: 'movements' })
  const summaryPage = page === 'Resumen'
  const monthControl = (
    <div className="month">
      <button
        aria-label="Mes anterior"
        disabled={month === '2000-01'}
        onClick={() => setMonth(shift(month, -1))}
      >
        <ChevronLeft size={17} />
      </button>
      <label>
        <CalendarDays size={17} />
        {monthName(month)}
        <input
          aria-label="Ir al mes"
          type="month"
          value={month}
          min="2000-01"
          max="2099-12"
          onClick={(e) => e.currentTarget.showPicker?.()}
          onChange={(e) => {
            if (e.target.validity.valid && e.target.value) setMonth(e.target.value)
          }}
        />
      </label>
      <button
        aria-label="Mes siguiente"
        disabled={month === '2099-12'}
        onClick={() => setMonth(shift(month, 1))}
      >
        <ChevronRight size={17} />
      </button>
    </div>
  )
  function content(data: Data) {
    const totals = summary(data.movements, month)
    const movements = data.movements
      .filter((m) => m.date.startsWith(month))
      .sort((a, b) => b.date.localeCompare(a.date) || +b.editedAt - +a.editedAt)
    const catalog = new Map(categoryList(data.categories).map((c) => [c.name, c]))
    const icon = (name: string) => categoryIcon(catalog.get(name) ?? { name })
    const budgets = budgetRows(data.budgets, totals.spent, month, data.categories)
    const active = data.debts
      .filter((d) => d.status === 'Activa')
      .sort((a, b) => a.due.localeCompare(b.due))
    const debts = [...active, ...data.debts.filter((d) => d.status !== 'Activa')]
    const totalBudget = budgets.reduce((s, b) => s + b.limit, 0)
    const payer = totals.owedToFirst > 0 ? 1 : 0
    const amount = Math.abs(totals.owedToFirst)
    function metric(label: string, value: number, icon: [LucideIcon, string], lead = false) {
      return (
        <div className={'metric ' + (lead ? 'lead' : '')}>
          <div>
            <Badge pair={icon} />
            {label}
          </div>
          <strong className={Math.abs(value) > 99999999 ? 'long' : ''}>{money(value)}</strong>
          {lead && (
            <svg aria-hidden="true" viewBox="0 0 260 130" preserveAspectRatio="none">
              {Array.from({ length: 17 }, (_, i) => (
                <path
                  key={i}
                  d={`M -10 ${125 + i * 3} C 130 ${70 + i * 4}, 128 ${180 + i * 2}, 209 ${66 + i * 5} S 290 ${10 + i * 6}, 315 22`}
                />
              ))}
            </svg>
          )}
        </div>
      )
    }
    const cards = (
      <div className="metrics">
        {metric('Saldo del mes', totals.balance, [Wallet, 'light'], true)}
        {metric('Ingresos', totals.income, [ArrowDownLeft, 'green'])}
        {metric('Gastos', totals.expense, [ArrowUpRight, 'rose'])}
        {metric('Pagos de deuda', totals.payment, [CreditCard, 'blue'])}
      </div>
    )
    const budget = (
      <Panel
        title={summaryPage ? 'Presupuesto por categoría' : 'Presupuesto mensual'}
        extra="budget"
        action={
          summaryPage ? (
            <button className="link" onClick={() => go('Presupuesto')}>
              Editar <Pencil size={14} />
            </button>
          ) : (
            <div className="categoryActions">
              <NewCategory
                session={session}
                categories={data.categories}
                created={() => setStatus('Guardado · Categoría creada')}
              />
              <ManageCategories categories={data.categories} save={session.save} />
            </div>
          )
        }
      >
        <div className="budgetTotal">
          <span>Gasto total</span>
          <span>
            <b>{money(totals.expense)}</b>{' '}
            {totalBudget ? (
              <>
                de {money(totalBudget)}{' '}
                <span className={'usage' + (totals.expense > totalBudget ? ' late' : '')}>
                  {percent(totals.expense, totalBudget)}
                </span>
              </>
            ) : (
              '· Sin presupuesto'
            )}
          </span>
        </div>
        {budgets
          .filter((b) => !summaryPage || b.limit || b.actual)
          .map(({ category, label, deleted, actual, limit, remaining, budget }) => (
            <button
              key={category}
              className="budgetRow"
              disabled={deleted}
              onClick={() => setEdit({ table: 'budgets', record: budget, category })}
            >
              <Badge pair={icon(category)} />
              <span className="flex1">
                <span className="budgetLabel">
                  <b>
                    {label}
                    {deleted ? ' · Eliminada' : ''}
                  </b>
                  <span>
                    <b className={remaining < 0 ? 'late' : ''}>{money(actual)}</b> /{' '}
                    {limit ? (
                      <>
                        {money(limit)}{' '}
                        <span className={'usage' + (remaining < 0 ? ' late' : '')}>
                          {percent(actual, limit)}
                        </span>
                      </>
                    ) : (
                      'Sin límite'
                    )}
                  </span>
                </span>
                {limit > 0 && (
                  <span className="track">
                    <i
                      className={remaining < 0 ? 'over' : icon(category)[1]}
                      style={{
                        width: Math.min(100, (actual * 100) / limit) + '%',
                      }}
                    />
                  </span>
                )}
                {!summaryPage && limit > 0 && (
                  <small>
                    {remaining < 0 ? 'Exceso' : 'Disponible'} · {money(Math.abs(remaining))}
                  </small>
                )}
              </span>
              {!summaryPage && !deleted && <Pencil size={16} />}
            </button>
          ))}
        {!totalBudget && summaryPage && (
          <button className="link" onClick={() => go('Presupuesto')}>
            Configurar presupuesto
          </button>
        )}
      </Panel>
    )
    const split = (
      <Panel
        title="Entre nosotros"
        extra="split"
        action={
          <button
            aria-label="Configurar reparto"
            className="icon"
            onClick={() => setEdit({ table: 'settings', record: data.settings[0] })}
          >
            <Settings2 size={19} />
          </button>
        }
      >
        <div className="splitLine">
          <div className="faces">
            <Avatar names={names} i={payer} />
            <Avatar names={names} i={1 - payer} />
          </div>
          <div className="flex1">
            {amount ? (
              <>
                <b>{names[payer]}</b> le debe a <b>{names[1 - payer]}</b>
              </>
            ) : (
              <b>Están al día</b>
            )}
          </div>
          <strong>{money(amount)}</strong>
        </div>
        <small>Saldo acumulado hasta {monthName(month).toLowerCase()}</small>
        <button
          className="secondary"
          onClick={() => setEdit({ table: 'movements', refund: { person: payer, amount } })}
        >
          <ArrowLeftRight size={16} />
          Registrar reembolso
        </button>
      </Panel>
    )
    const dues = (
      <Panel
        title={summaryPage ? 'Próximas cuotas' : 'Todas las deudas'}
        extra="dues"
        action={
          summaryPage ? (
            <button className="link" onClick={() => go('Deudas')}>
              Ver todas <ChevronRight size={16} />
            </button>
          ) : (
            <button className="link" onClick={() => setEdit({ table: 'debts' })}>
              <Plus size={17} />
              Agregar deuda
            </button>
          )
        }
      >
        {!summaryPage && (
          <p>
            Saldo activo pendiente <b>{money(active.reduce((sum, d) => sum + d.balance, 0))}</b>.
            Actualiza el saldo y la próxima fecha manualmente después de pagar.
          </p>
        )}
        {(summaryPage ? active : debts).map((d) => {
          const late = d.due < day && d.status === 'Activa'
          return (
            <div className="debt" key={d.id}>
              <button className="line" onClick={() => setEdit({ table: 'debts', record: d })}>
                <Badge pair={[CreditCard, late ? 'rose' : 'violet']} />
                <span className="flex1">
                  <b>{d.alias}</b>
                  <small className={late ? 'late' : ''}>
                    {late
                      ? 'Vencida · '
                      : d.status === 'Activa'
                        ? d.due === day
                          ? 'Hoy · '
                          : 'Vence '
                        : d.status + ' · '}
                    {shortDate(d.due)}
                    {d.due.slice(0, 4) !== day.slice(0, 4) ? ' ' + d.due.slice(0, 4) : ''}
                  </small>
                </span>
                <b>{money(d.installment)}</b>
                <ChevronRight size={16} />
              </button>
              {!summaryPage && (
                <div className="debtInfo">
                  <span>
                    {names[d.owner]} · Saldo {money(d.balance)}
                  </span>
                  {d.status === 'Activa' && (
                    <button className="link" onClick={() => setEdit({ table: 'movements', debt: d })}>
                      Registrar pago
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {!debts.length || (summaryPage && !active.length) ? <p>No hay cuotas pendientes.</p> : null}
      </Panel>
    )
    const shown = movements.filter((m) =>
      filter === 'Archivados'
        ? m.archived
        : !m.archived && (filter === 'Todos' || kinds[m.kind] === filter),
    )
    function movement(m: RecordOf<Movement>) {
      const income = m.kind === 'income'
      return (
        <button className="line" key={m.id} onClick={() => setEdit({ table: 'movements', record: m })}>
          <Badge
            pair={
              income
                ? [CircleDollarSign, 'green']
                : m.kind === 'payment'
                  ? [CreditCard, 'blue']
                  : m.kind === 'refund'
                    ? [ArrowLeftRight, 'violet']
                    : icon(m.category)
            }
          />
          <span className="flex1">
            <b>{m.description}</b>
            <small>
              {shortDate(m.date)} · {catalog.get(m.category)?.label ?? m.category} · {names[m.person]}
              {m.kind === 'refund'
                ? ' → ' + names[1 - m.person]
                : m.shared
                  ? ' · Compartido'
                  : ' · Personal'}
            </small>
          </span>
          <b className={income ? 'positive' : ''}>
            {income ? '+' : m.kind === 'refund' ? '' : '−'}
            {money(m.amount)}
          </b>
          <ChevronRight size={16} />
        </button>
      )
    }
    const list = (
      <Panel
        title={summaryPage ? 'Últimos movimientos' : 'Movimientos del mes'}
        action={
          summaryPage ? (
            <button className="link" onClick={() => go('Movimientos')}>
              Ver todos <ChevronRight size={16} />
            </button>
          ) : (
            <select
              aria-label="Filtrar movimientos"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {['Todos', ...Object.values(kinds), 'Archivados'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          )
        }
      >
        {!summaryPage && <p>Ambos ven los movimientos personales. Quedan fuera del reparto.</p>}
        {(summaryPage ? shown.slice(0, 5) : shown).map(movement)}
        {!shown.length && <p>Sin movimientos para mostrar.</p>}
      </Panel>
    )
    if (page === 'Deudas') return dues
    if (page === 'Movimientos') return list
    if (page === 'Presupuesto') return budget
    return (
      <>
        {cards}
        <SpendingChart
          session={session}
          movements={data.movements}
          month={month}
          catalog={catalog}
          filter={chart}
          change={setChart}
          showMonth={setMonth}
        />
        <div className="columns">
          {budget}
          <div className="stack">
            {split}
            {dues}
          </div>
        </div>
        {list}
      </>
    )
  }
  return (
    <>
      <header>
        <div className="wrap top">
          <Brand name={session.homeName} />
          <nav>
            {pages.map((label, i) => {
              const Icon = icons[i]
              return (
                <button
                  key={label}
                  aria-current={page === label ? 'page' : undefined}
                  onClick={() => go(label)}
                >
                  <Icon size={18} />
                  {label}
                </button>
              )
            })}
          </nav>
          <div className="profile">
            <span className={'sync' + (!demo && (failed || !online) ? ' offline' : '')}>
              {!demo && online && !failed && <Check size={14} />}
              {demo ? 'Demo' : failed || !online ? 'Sin conexión' : data ? 'En línea' : 'Cargando'}
            </span>
            <GuideButton />
            <button
              aria-label="Cuenta del hogar"
              aria-expanded={account}
              onClick={() => setAccount(!account)}
            >
              <Avatar names={names} i={me} />
              <ChevronDown size={16} />
            </button>
            {account && (
              <>
                <div className="back" onClick={() => setAccount(false)} />
                <div className="menu panel">
                  <b>{names[me]}</b>
                  <small>
                    {demo
                      ? 'Datos ficticios. Los cambios se pierden al recargar.'
                      : 'Hogar de ' + names.join(' y ')}
                  </small>
                  <button
                    onClick={() => {
                      setAccount(false)
                      setEdit({ table: 'settings', record: data?.settings[0] })
                    }}
                    disabled={!data}
                  >
                    <Settings2 size={16} />
                    Reparto estándar
                  </button>
                  <InstallButton />
                  <button onClick={session.logout}>
                    <LogOut size={16} />
                    {demo ? 'Reiniciar demo' : 'Cerrar sesión'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>
      <main className={'wrap ' + (summaryPage ? '' : 'narrow')}>
        <div className="toolbar">
          <h1>{page}</h1>
          {page !== 'Deudas' && monthControl}
          <div className="toolbarActions">
            {summaryPage && data && <Reports key={month} month={month} data={data} names={names} />}
            <button className="primary add" disabled={!data} onClick={newMove}>
              <Plus size={20} />
              Agregar movimiento
            </button>
          </div>
        </div>
        {failed ? (
          <section className="panel">
            <p role="alert">
              No se pudieron leer los datos. Verifica la conexión, las reglas y los índices.
            </p>
            <button className="link" onClick={() => setRetry(retry + 1)}>
              Reintentar
            </button>
          </section>
        ) : data ? (
          content(data)
        ) : (
          <p role="status">Cargando el hogar…</p>
        )}
      </main>
      {status && !edit && (
        <div className="toast" role="status">
          {status}
        </div>
      )}
      {edit && data && (
        <Editor
          {...{ edit, data, session, month, save }}
          close={() => {
            setEdit(undefined)
            setStatus('')
          }}
        />
      )}
    </>
  )
}
