import { useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Plus, X } from 'lucide-react'
import { IconPicker, CategoryBadge } from './CategoryIcons'
import { cleanName, categoryError, type CustomCategory } from './finance'
import type { Session } from './session'

type Props = {
  session: Session
  categories: CustomCategory[]
  created: (name: string) => void
}

export function NewCategory({ session, categories, created }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [icon, setIcon] = useState('tag')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Portal events bubble to the movement editor even though the dialogs are siblings.
    event.stopPropagation()
    if (pending) return
    const name = cleanName(String(new FormData(event.currentTarget).get('name') ?? ''))
    const invalid = categoryError(name, categories)
    if (invalid) {
      setError(invalid)
      return
    }
    setError('')
    setPending(true)
    try {
      await session.save('categories', name.toLowerCase(), 0, { name, icon })
      dialog.current?.close()
      created(name)
    } catch (err) {
      setError(
        err instanceof Error && err.message.startsWith('Este registro')
          ? 'La categoría ya existe. Cierra esta ventana para seleccionarla.'
          : 'No se pudo crear la categoría. Revisa la conexión e inténtalo de nuevo.',
      )
    } finally {
      setPending(false)
    }
  }
  return (
    <>
      <button
        type="button"
        className="link"
        aria-haspopup="dialog"
        onClick={() => {
          setError('')
          setIcon('tag')
          dialog.current?.querySelector('form')?.reset()
          dialog.current?.showModal()
        }}
      >
        <Plus size={16} /> Nueva categoría
      </button>
      {createPortal(
        <dialog
          ref={dialog}
          aria-label="Nueva categoría"
          onCancel={(e) => {
            e.stopPropagation()
            if (pending) e.preventDefault()
          }}
        >
          <form onSubmit={submit} autoComplete="off">
            <div className="panelHead">
              <h2>Nueva categoría</h2>
              <button
                type="button"
                className="icon"
                aria-label="Cerrar categoría"
                disabled={pending}
                onClick={() => dialog.current?.close()}
              >
                <X size={20} />
              </button>
            </div>
            <label>
              Nombre de la categoría
              <span className="categoryLine">
                <CategoryBadge category={{ name: '', icon }} />
                <input
                  name="name"
                  required
                  maxLength={32}
                  disabled={pending}
                  placeholder="Ej. Internet"
                  onChange={() => setError('')}
                />
              </span>
            </label>
            <fieldset disabled={pending}>
              <IconPicker value={icon} change={setIcon} />
            </fieldset>
            <small>
              Ambos podrán usarla en gastos y presupuestos de cualquier mes. Cada mes tiene su propio
              límite.
            </small>
            {error && <p role="alert">{error}</p>}
            <button type="submit" className="primary" disabled={pending}>
              {pending ? 'Creando…' : 'Crear categoría'}
            </button>
          </form>
        </dialog>,
        document.body,
      )}
    </>
  )
}
