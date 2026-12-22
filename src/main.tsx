import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import '@fontsource-variable/manrope/index.css'
import './style.css'
import { HomeApp, Brand } from './App'
import { demoSession } from './demo'
import { InstallButton, UpdateNotice } from './Install'
import { GuideButton } from './Guide'
import type { Session } from './session'

const emulator = import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true'
const config = emulator
  ? {
      apiKey: 'demo-hogar',
      authDomain: 'demo-hogar.firebaseapp.com',
      projectId: 'demo-hogar',
      appId: 'demo-hogar',
    }
  : {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    }
const keys = Object.values(config).filter(Boolean).length
function Root() {
  const [session, setSession] = useState<Session | null>(() => (keys === 0 ? demoSession() : null))
  const [message, setMessage] = useState('')
  const [checking, setChecking] = useState(keys === 4)
  const [connecting, setConnecting] = useState(false)
  const [remember, setRemember] = useState(true)
  const [changing, setChanging] = useState(false)
  const [auth, setAuth] = useState<ReturnType<typeof import('./cloud').connect>>()
  useEffect(() => {
    if (keys === 4) {
      import('./cloud')
        .then(({ connect }) => {
          setAuth(
            connect(config, emulator, (next, error) => {
              setChecking(next === undefined)
              setConnecting(false)
              setMessage(error ?? '')
              setSession(next ?? null)
            }),
          )
        })
        .catch(() => {
          setChecking(false)
          setMessage('No se pudo conectar a Firebase. Revisa la configuración.')
        })
    } else if (keys) setMessage('Faltan datos de configuración pública de Firebase.')
  }, [])
  async function changeRemember(enabled: boolean) {
    if (!auth) return
    setRemember(enabled)
    setChanging(true)
    try {
      // Finish switching storage before the click that opens the Google popup on mobile.
      await auth.remember(enabled)
    } catch {
      setRemember(!enabled)
      setMessage('No se pudo cambiar la opción de sesión. Revisa el almacenamiento del navegador.')
    } finally {
      setChanging(false)
    }
  }
  if (session) return <HomeApp key={session.uid} session={session} />
  return (
    <main className="gate">
      <GuideButton />
      <section className="panel">
        <Brand />
        {checking ? (
          <>
            <h1 role="status">Verificando tu sesión…</h1>
            <p>Necesitas internet para confirmar tu acceso al hogar.</p>
          </>
        ) : (
          <>
            <h1>Accede a tu hogar</h1>
            <p>Solo las dos cuentas autorizadas pueden consultar y editar las finanzas.</p>
            {emulator && <p>Emulador local · usa cuentas ficticias</p>}
            {message && <p role="alert">{message}</p>}
            <label className="remember">
              <input
                type="checkbox"
                checked={remember}
                disabled={!auth || connecting || changing}
                onChange={(e) => changeRemember(e.target.checked)}
              />
              Mantener mi sesión iniciada
            </label>
            <small>Desmarca esta opción si compartes el dispositivo.</small>
            <button
              className="primary"
              disabled={!auth || connecting || changing}
              onClick={() => {
                setConnecting(true)
                auth?.login()
              }}
            >
              {connecting ? 'Conectando…' : 'Continuar con Google'}
            </button>
          </>
        )}
        <InstallButton />
        {auth && (checking || message) && <button onClick={auth.logout}>Cerrar sesión</button>}
      </section>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(
  <>
    <Root />
    <UpdateNotice />
  </>,
)
