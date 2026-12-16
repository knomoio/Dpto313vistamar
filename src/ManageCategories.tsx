import { useRef, useState, type FormEvent } from 'react'
import { Pencil, Trash2, RotateCcw, Settings2, X } from 'lucide-react'
import {
  categoryError,
  categoryList,
  cleanName,
  type CategoryItem,
  type Data,
  type Save,
} from './finance'
import { CategoryBadge, IconPicker, iconKey } from './CategoryIcons'

type Choice = { item: CategoryItem; action: 'edit' | 'delete' | 'restore' }
export function ManageCategories({ categories, save }: { categories: Data['categories']; save: Save }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [choice, setChoice] = useState<Choice>()
  const [label, setLabel] = useState('')
  const [icon, setIcon] = useState('tag')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const entries = categoryList(categories)
  const deleted = entries.filter((c) => c.deleted)
  const editing = choice?.action === 'edit'
  const removing = choice?.action === 'delete'
  function start(item: CategoryItem, action: Choice['action']) {
    setLabel(item.label)
    setIcon(iconKey(item))
    setError('')
    setStatus('')
    setChoice({ item, action })
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!choice || pending) return
    const { item } = choice
    const next = cleanName(label)
    const invalid = categoryError(next, categories, item.name)
    if (invalid) {
      setError(invalid)
      return
    }
    setError('')
    setPending(true)
    try {
      await save('categories', item.name.toLowerCase(), item.version, {
        name: item.name,
        label: next,
        icon,
        deleted: removing,
      })
      setChoice(undefined)
      setStatus(
        editing ? 'Cambios guardados' : removing ? 'Categoría eliminada' : 'Categoría restaurada',
      )
    } catch (err) {
      setError(
        err instanceof Error && err.message.startsWith('Este registro')
          ? err.message
          : 'No se pudo guardar. Revisa el nombre y la conexión.',
      )
    } finally {
      setPending(false)
    }
  }
  function row(item: CategoryItem) {
    return (
      <div key={item.name} className="categoryLine">
        <CategoryBadge category={item} />
        <b className="flex1">{item.label}</b>
        {item.deleted ? (
          <button
            className="link"
            aria-label={'Restaurar ' + item.label}
            onClick={() => start(item, 'restore')}
          >
            <RotateCcw size={16} />
            Restaurar
          </button>
        ) : (
          <>
            <button
              className="icon"
              aria-label={'Editar ' + item.label}
              onClick={() => start(item, 'edit')}
            >
              <Pencil size={18} />
            </button>
            <button
              className="icon remove"
              aria-label={'Eliminar ' + item.label}
              onClick={() => start(item, 'delete')}
            >
              <Trash2 size={18} />
            </button>
          </>
        )}
      </div>
    )
  }
  return (
    <>
      <button
        className="link"
        aria-haspopup="dialog"
        onClick={() => {
          setStatus('')
          setChoice(undefined)
          setOpen(true)
          dialog.current?.showModal()
        }}
      >
        <Settings2 size={16} />
        Administrar
      </button>
      <dialog
        className="manage"
        ref={dialog}
        aria-labelledby="manage-title"
        onClose={() => setOpen(false)}
        onCancel={(e) => {
          if (pending || choice) e.preventDefault()
          if (!pending) setChoice(undefined)
        }}
      >
        <div className="panelHead">
          <h2 id="manage-title">
            {!choice
              ? 'Administrar categorías'
              : editing
                ? 'Editar categoría'
                : removing
                  ? 'Eliminar categoría'
                  : 'Restaurar categoría'}
          </h2>
          <button
            className="icon"
            aria-label="Cerrar categorías"
            disabled={pending}
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        {!open ? null : choice ? (
          <form onSubmit={submit} autoComplete="off">
            <fieldset disabled={pending}>
              {editing ? (
                <>
                  <label>
                    Nombre de la categoría
                    <span className="categoryLine">
                      <CategoryBadge category={{ name: choice.item.name, icon }} />
                      <input
                        required
                        maxLength={32}
                        value={label}
                        onChange={(e) => {
                          setLabel(e.target.value)
                          setError('')
                        }}
                      />
                    </span>
                  </label>
                  <IconPicker value={icon} change={setIcon} />
                  <small>
                    Ambos verán el cambio en todos los meses. Los montos y límites se conservan.
                  </small>
                </>
              ) : (
                <>
                  <div className="categoryLine">
                    <CategoryBadge category={choice.item} />
                    <b className="flex1">{choice.item.label}</b>
                  </div>
                  <p>
                    {removing
                      ? 'Dejará de aparecer para gastos y presupuestos nuevos de ambos. Los movimientos y límites guardados seguirán contando en sus meses. Puedes restaurarla en Eliminadas.'
                      : 'Ambos podrán volver a usar esta categoría para gastos y presupuestos.'}
                  </p>
                </>
              )}
            </fieldset>
            {error && <p role="alert">{error}</p>}
            <div className="actions">
              <button type="button" disabled={pending} onClick={() => setChoice(undefined)}>
                Cancelar
              </button>
              <button
                className={'primary' + (removing ? ' danger' : '')}
                disabled={pending}
                type="submit"
              >
                {pending
                  ? 'Guardando…'
                  : editing
                    ? 'Guardar cambios'
                    : removing
                      ? 'Eliminar'
                      : 'Restaurar'}
              </button>
            </div>
          </form>
        ) : (
          <div className="categoryList">
            {status && <p role="status">{status}</p>}
            {deleted.length > 0 && (
              <details>
                <summary>Eliminadas ({deleted.length})</summary>
                {deleted.map(row)}
              </details>
            )}
            {entries.filter((c) => !c.deleted).map(row)}
          </div>
        )}
      </dialog>
    </>
  )
}
