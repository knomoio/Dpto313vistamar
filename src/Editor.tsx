import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Archive, ArchiveRestore, X } from 'lucide-react'
import {
  budgetId,
  categoryList,
  kinds,
  maxAmount,
  monthName,
  today,
  zone,
  type Budget,
  type Category,
  type Data,
  type Debt,
  type Kind,
  type Movement,
  type Person,
  type RecordOf,
  type Save,
  type Settings,
} from './finance'
import { NewCategory } from './NewCategory'
import type { Session } from './session'

export type Edit =
  | {
      table: 'movements'
      record?: RecordOf<Movement>
      refund?: { person: Person; amount: number }
      debt?: RecordOf<Debt>
    }
  | { table: 'debts'; record?: RecordOf<Debt> }
  | { table: 'budgets'; record?: RecordOf<Budget>; category: Category }
  | { table: 'settings'; record?: RecordOf<Settings> }

type Props = { edit: Edit; data: Data; session: Session; month: string; save: Save; close: () => void }

function Amount({
  label,
  value,
  min = 1,
  name = 'amount',
}: {
  label: string
  value?: number
  min?: number
  name?: string
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        required
        min={min}
        max={maxAmount}
        step="1"
        inputMode="numeric"
        name={name}
        defaultValue={value}
        placeholder="0"
      />
    </label>
  )
}
function DateField({ label, value }: { label: string; value: string }) {
  return (
    <label>
      {label}
      <input type="date" name="date" defaultValue={value} min="2000-01-01" max="2099-12-31" required />
    </label>
  )
}

export function Editor({ edit, data, session, month, save, close }: Props) {
  const { names, uids, uid } = session
  const r = edit.record,
    version = r?.version ?? 0
  const m = edit.table === 'movements' ? edit.record : undefined
  const refund = edit.table === 'movements' ? edit.refund : undefined
  const debt = edit.table === 'movements' ? edit.debt : undefined
  const d = edit.table === 'debts' ? edit.record : undefined
  const [kind, setKind] = useState<Kind>(m?.kind ?? (refund ? 'refund' : debt ? 'payment' : 'expense'))
  const catalog = categoryList(data.categories)
  const active = catalog.filter((c) => !c.deleted)
  const original = m?.kind === 'expense' ? m.category : undefined
  const [category, setCategory] = useState(
    original ?? active.find((c) => c.name === 'Supermercado')?.name ?? active[0]?.name ?? '',
  )
  const [created, setCreated] = useState(false)
  const selected = catalog.find((c) => c.name === category)
  const deletedSelection = selected?.deleted && original !== category
  const budgetCategory =
    edit.table === 'budgets' ? catalog.find((c) => c.name === edit.category) : undefined
  const blocked =
    budgetCategory?.deleted ||
    (edit.table === 'movements' && kind === 'expense' && (!category || deletedSelection))
  const [shared, setShared] = useState(m?.shared ?? true)
  const [share, setShare] = useState(String(m?.share ?? data.settings[0]?.share ?? 50))
  const [person, setPerson] = useState<Person>(
    m?.person ?? d?.owner ?? debt?.owner ?? refund?.person ?? (uids.indexOf(uid) as Person),
  )
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  const title =
    edit.table === 'settings'
      ? 'Reparto estándar'
      : edit.table === 'budgets'
        ? (budgetCategory?.label ?? edit.category)
        : edit.table === 'debts'
          ? d
            ? 'Editar deuda'
            : 'Agregar deuda'
          : m
            ? 'Editar movimiento'
            : refund
              ? 'Registrar reembolso'
              : debt
                ? 'Registrar pago'
                : 'Agregar movimiento'
  const who = (label: string) => (
    <label>
      {label}
      <select value={person} onChange={(e) => setPerson(Number(e.target.value) as Person)}>
        {names.map((n, i) => (
          <option key={i} value={i}>
            {n}
          </option>
        ))}
      </select>
    </label>
  )
  const percent = (
    <div className="two">
      <label>
        Parte de {names[0]} (%)
        <input
          required
          value={share}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          step="1"
          onChange={(e) => setShare(e.target.value)}
        />
      </label>
      <label>
        Parte de {names[1]} (%)
        <input readOnly value={100 - Number(share)} />
      </label>
    </div>
  )
  async function run(job: () => Promise<void>) {
    setPending(true)
    setError('')
    try {
      await job()
    } catch (err) {
      setError(
        err instanceof Error && err.message.startsWith('Este registro')
          ? err.message
          : 'No se guardó. Revisa los valores, tu conexión y el acceso al hogar.',
      )
      setPending(false)
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (blocked) return
    const f = new FormData(event.currentTarget)
    const value = (key: string) => String(f.get(key) ?? '').trim()
    const amount = Number(value('amount'))
    const date = value('date')
    run(() => {
      switch (edit.table) {
        case 'settings':
          return save('settings', 'share', version, { share: Number(share) })
        case 'budgets':
          return save('budgets', budgetId(month, edit.category), version, {
            category: edit.category,
            month,
            amount,
          })
        case 'debts':
          return save('debts', d?.id ?? crypto.randomUUID(), version, {
            alias: value('alias'),
            owner: person,
            balance: Number(value('balance')),
            installment: amount,
            due: date,
            status: value('status') as Debt['status'],
            notes: value('notes'),
          })
        case 'movements':
          return save('movements', m?.id ?? crypto.randomUUID(), version, {
            date,
            amount,
            kind,
            person,
            description: value('description'),
            archived: m?.archived ?? false,
            category:
              kind === 'expense'
                ? category
                : kind === 'income'
                  ? 'Ingresos'
                  : kind === 'payment'
                    ? 'Deudas'
                    : 'Reembolso',
            shared: kind === 'refund' || shared,
            share: kind === 'refund' ? 0 : Number(share),
            debtId: kind === 'payment' ? value('debtId') : '',
          })
      }
    })
  }
  function archive() {
    if (!m) return
    const { id, version, editedAt, editedBy, ...fields } = m
    run(() => save('movements', id, version, { ...fields, archived: !m.archived }))
  }
  const isRefund = kind === 'refund'
  const date = today().startsWith(month) ? today() : month + '-01'
  return (
    <dialog
      ref={dialog}
      aria-labelledby="dialogTitle"
      onCancel={(e) => {
        e.preventDefault()
        if (!pending) close()
      }}
    >
      <form onSubmit={submit} autoComplete="off">
        <div className="panelHead">
          <h2 id="dialogTitle">{title}</h2>
          <button type="button" className="icon" disabled={pending} onClick={close} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>
        <fieldset disabled={pending}>
          {edit.table === 'movements' && (
            <>
              <label>
                Tipo de movimiento
                <select
                  value={kind}
                  onChange={(e) => {
                    const k = e.target.value as Kind
                    setKind(k)
                    setShared(k !== 'income')
                  }}
                >
                  {Object.entries(kinds).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="two">
                <Amount label="Monto (CLP)" value={m?.amount ?? (refund?.amount || debt?.installment)} />
                <DateField label="Fecha" value={m?.date ?? date} />
              </div>
              <label>
                Descripción
                <input
                  name="description"
                  required
                  maxLength={100}
                  pattern=".*\S.*"
                  defaultValue={m?.description ?? debt?.alias ?? (refund ? 'Reembolso' : '')}
                  placeholder="Ej. Compra semanal"
                />
              </label>
              {kind === 'expense' && (
                <div className="categoryField">
                  <div>
                    <label htmlFor="expense-category">Categoría</label>
                    <NewCategory
                      session={session}
                      categories={data.categories}
                      created={(name) => {
                        setCategory(name)
                        setCreated(true)
                      }}
                    />
                  </div>
                  <select
                    id="expense-category"
                    name="category"
                    value={deletedSelection ? '' : category}
                    onChange={(e) => {
                      setCategory(e.target.value)
                      setCreated(false)
                    }}
                  >
                    {(!category || deletedSelection) && (
                      <option value="" disabled>
                        Elige una categoría
                      </option>
                    )}
                    {created && !selected && <option value={category}>{category}</option>}
                    {catalog
                      .filter((c) => !c.deleted || c.name === original)
                      .map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.label}
                          {c.deleted ? ' · Eliminada' : ''}
                        </option>
                      ))}
                  </select>
                  {deletedSelection && (
                    <small role="alert">Esta categoría se eliminó. Elige otra.</small>
                  )}
                  {created && !deletedSelection && (
                    <small role="status">
                      Categoría creada. Guarda el movimiento para registrar el gasto.
                    </small>
                  )}
                </div>
              )}
              {kind === 'payment' && (
                <>
                  <label>
                    Deuda vinculada
                    <select name="debtId" defaultValue={m?.debtId ?? debt?.id}>
                      <option value="">Sin vincular</option>
                      {data.debts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.alias} · {names[d.owner]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <small>
                    El saldo y la próxima cuota se actualizan manualmente. Si ya registraste una compra
                    como gasto, exclúyela de este pago.
                  </small>
                </>
              )}
              <div className="two">
                {who(kind === 'income' ? 'Recibió' : isRefund ? 'Reembolsó' : 'Pagó')}
                {isRefund ? (
                  <label>
                    Recibió
                    <input readOnly value={names[1 - person]} />
                  </label>
                ) : (
                  <label>
                    Reparto
                    <select
                      value={shared ? 'shared' : 'personal'}
                      onChange={(e) => setShared(e.target.value === 'shared')}
                    >
                      <option value="shared">Compartido</option>
                      <option value="personal">Personal</option>
                    </select>
                  </label>
                )}
              </div>
              {isRefund ? (
                <small>
                  Ajusta el saldo entre ustedes. No afecta los ingresos, gastos ni el saldo del mes.
                </small>
              ) : shared ? (
                percent
              ) : (
                <small>Personal sigue visible para ambos y se excluye del reparto.</small>
              )}
            </>
          )}
          {edit.table === 'debts' && (
            <>
              <label>
                Alias del crédito
                <input name="alias" required maxLength={60} pattern=".*\S.*" defaultValue={d?.alias} />
              </label>
              <div className="two">
                {who('Titular')}
                <label>
                  Estado
                  <select name="status" defaultValue={d?.status}>
                    {['Activa', 'Pausada', 'Pagada'].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>
              <Amount label="Saldo pendiente (CLP)" name="balance" min={0} value={d?.balance} />
              <div className="two">
                <Amount label="Cuota (CLP)" value={d?.installment} />
                <DateField label="Próxima fecha" value={d?.due ?? today()} />
              </div>
              <label>
                Notas
                <textarea rows={3} name="notes" maxLength={500} defaultValue={d?.notes} />
              </label>
              <small>El pago no descuenta capital automáticamente.</small>
            </>
          )}
          {edit.table === 'budgets' && (
            <>
              <Amount
                label={'Presupuesto de ' + monthName(month) + ' (CLP)'}
                min={0}
                value={edit.record?.amount}
              />
              {budgetCategory?.deleted && (
                <small role="alert">Esta categoría se eliminó. Restáurala para cambiar el límite.</small>
              )}
              <small>Escribe 0 para quitar el límite de esta categoría solo en este mes.</small>
            </>
          )}
          {edit.table === 'settings' && (
            <>
              {percent}
              <small>
                Se usará en los nuevos movimientos compartidos. Los anteriores conservan su porcentaje.
              </small>
            </>
          )}
        </fieldset>
        {r && (
          <small>
            Última edición · {names[uids.indexOf(r.editedBy)] ?? 'Miembro anterior'} ·{' '}
            {r.editedAt.toLocaleString('es-CL', {
              timeZone: zone,
              dateStyle: 'short',
              timeStyle: 'short',
            })}
          </small>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          {m && (
            <button type="button" disabled={pending} onClick={archive}>
              {m.archived ? (
                <>
                  <ArchiveRestore size={16} />
                  Restaurar
                </>
              ) : (
                <>
                  <Archive size={16} />
                  Archivar
                </>
              )}
            </button>
          )}
          <button disabled={pending || blocked} className="primary" type="submit">
            {pending ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
