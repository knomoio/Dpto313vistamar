import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { RefreshCw, Share, Smartphone, X } from 'lucide-react'
import './install.css'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// Capture it even if the account menu isn't open yet. Each event is single-use.
let pending: InstallPrompt | undefined
let installed = false
const standalone = window.matchMedia('(display-mode: standalone)')
const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const base = import.meta.env.BASE_URL

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  pending = event as InstallPrompt
})
window.addEventListener('appinstalled', () => {
  installed = true
  pending = undefined
})

function isInstalled() {
  return installed || standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function Instructions({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={dialog} className="installDialog" aria-labelledby="install-title" onClose={close}>
      <div className="panelHead">
        <img src={base + 'paw.svg'} alt="" width="46" height="46" />
        <button className="icon" aria-label="Cerrar instalación" onClick={() => dialog.current?.close()}>
          <X size={21} />
        </button>
      </div>
      <h2 id="install-title">Instalar Dpto 313</h2>
      {apple ? (
        <ol>
          <li>Abre esta página en <b>Safari</b>.</li>
          <li>Toca <Share size={16} /> <b>Compartir</b> y elige <b>Agregar a pantalla de inicio</b>.</li>
          <li>Si aparece <b>Abrir como app web</b>, actívalo. Toca <b>Agregar</b>.</li>
        </ol>
      ) : (
        <ol>
          <li>Abre esta página en <b>Chrome</b> y toca el menú de tres puntos.</li>
          <li>Elige <b>Instalar aplicación</b> o <b>Agregar a la pantalla principal</b> y luego <b>Instalar</b>.</li>
          <li>Confirma y busca la huellita de <b>Dpto 313</b> entre tus aplicaciones.</li>
        </ol>
      )}
      <p>Para consultar tus datos necesitas internet e iniciar sesión con Google.</p>
      <button className="primary" onClick={() => dialog.current?.close()}>Entendido</button>
    </dialog>
  )
}

export function InstallButton() {
  const [hidden, setHidden] = useState(isInstalled)
  const [help, setHelp] = useState(false)
  useEffect(() => {
    const sync = () => setHidden(isInstalled())
    window.addEventListener('appinstalled', sync)
    standalone.addEventListener('change', sync)
    return () => {
      window.removeEventListener('appinstalled', sync)
      standalone.removeEventListener('change', sync)
    }
  }, [])

  async function install() {
    const event = pending
    if (!event) return setHelp(true)
    pending = undefined
    try {
      await event.prompt()
      if ((await event.userChoice).outcome === 'accepted') {
        installed = true
        setHidden(true)
      }
    } catch {
      setHelp(true)
    }
  }
  if (hidden) return null
  return (
    <>
      <button className="installButton" onClick={install}>
        <Smartphone size={17} /> Instalar aplicación
      </button>
      {help && createPortal(<Instructions close={() => setHelp(false)} />, document.body)}
    </>
  )
}

// Look only at the public Vite entry point. Never reload over an open form.
export function UpdateNotice() {
  const [available, setAvailable] = useState(false)
  useEffect(() => {
    if (!import.meta.env.PROD) return
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register(base + 'sw.js', { scope: base, updateViaCache: 'none' })
        .catch(() => { /* Browsers with service workers disabled can still use the website. */ })
    }
    const selector = 'script[type="module"][src]'
    const current = document.querySelector(selector)?.getAttribute('src')
    let lastCheck = Date.now()
    const check = async () => {
      if (document.hidden || !navigator.onLine || Date.now() - lastCheck < 60000) return
      lastCheck = Date.now()
      try {
        const response = await fetch(base, { cache: 'no-store', credentials: 'omit' })
        if (!response.ok) return
        const html = new DOMParser().parseFromString(await response.text(), 'text/html')
        const next = html.querySelector(selector)?.getAttribute('src')
        if (current && next?.startsWith(base + 'assets/') && next !== current) setAvailable(true)
      } catch {
        // Try again when the user returns.
      }
    }
    const timer = window.setInterval(check, 30 * 60 * 1000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  if (!available) return null
  return (
    <aside role="status" className="appUpdate">
      <div className="flex1">
        <b>Nueva versión disponible</b>
        <small>Guarda tus cambios. Al actualizar tendrás que volver a ingresar.</small>
      </div>
      <button className="link" onClick={() => location.reload()}>
        <RefreshCw size={15} /> Actualizar
      </button>
      <button className="icon" aria-label="Más tarde" onClick={() => setAvailable(false)}><X size={18} /></button>
    </aside>
  )
}
