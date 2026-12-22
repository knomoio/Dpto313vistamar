import { initializeApp, deleteApp, type FirebaseOptions } from 'firebase/app'
import {
  initializeAuth,
  indexedDBLocalPersistence,
  inMemoryPersistence,
  setPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  connectAuthEmulator,
  onAuthStateChanged,
} from 'firebase/auth'
import {
  initializeFirestore,
  memoryLocalCache,
  connectFirestoreEmulator,
  collection,
  doc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  runTransaction,
  setLogLevel,
  type DocumentSnapshot,
} from 'firebase/firestore'
import { empty, shift, type Data, type Tables, type RecordOf } from './finance'
import { conflict, type Session } from './session'

function row<K extends keyof Tables>(snap: DocumentSnapshot) {
  const value = snap.data()!
  return { ...value, id: snap.id, editedAt: value.editedAt.toDate() } as RecordOf<Tables[K]>
}

export function connect(
  config: FirebaseOptions,
  emulator: boolean,
  show: (session: Session | null | undefined, error?: string) => void,
) {
  setLogLevel('silent')
  const app = initializeApp(config)
  const auth = initializeAuth(app, {
    // Persist only Firebase Auth. Financial records stay in the memory-only Firestore cache.
    persistence: [indexedDBLocalPersistence, inMemoryPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  })
  const db = initializeFirestore(app, { localCache: memoryLocalCache() })
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8180)
  }
  let stopAccess = () => {}
  let stopHistory = () => {}
  let stopData = () => {}
  let closed = false
  let denial: string | undefined
  async function logout() {
    if (closed) return
    closed = true
    stopHistory()
    stopData()
    stopAccess()
    show(undefined)
    try {
      await signOut(auth)
    } catch {
      closed = false
      show(null, 'No se pudo cerrar la sesión. Vuelve a intentar antes de dejar este dispositivo.')
      return
    }
    stopAuth()
    await deleteApp(app).finally(() => location.reload())
  }
  const stopAuth = onAuthStateChanged(auth, (user) => {
    stopAccess()
    stopHistory()
    stopData()
    if (closed) return
    if (!user) {
      show(null, denial)
      denial = undefined
      return
    }
    // A restored or changed identity must receive fresh authorization from Firestore.
    show(undefined)
    const current = () => !closed && auth.currentUser?.uid === user.uid
    function deny() {
      if (!current()) return
      stopAccess()
      stopHistory()
      stopData()
      show(undefined)
      denial = 'Sin acceso al hogar. Verifica las dos cuentas autorizadas en Firebase.'
      void signOut(auth).catch(() => show(null, denial))
    }
    stopAccess = onSnapshot(
      doc(db, 'config/access'),
      { includeMetadataChanges: true },
      (snap) => {
        if (!current() || snap.metadata.fromCache || snap.metadata.hasPendingWrites) return
        const access = snap.data()
        if (
          !access?.uids?.includes(user.uid) ||
          !Array.isArray(access.names) ||
          access.names.length !== 2 ||
          !access.names.every((s: unknown) => typeof s === 'string' && s.trim())
        ) {
          deny()
          return
        }
        show({
          homeName: typeof access.homeName === 'string' ? access.homeName.trim() : undefined,
          names: [access.names[0], access.names[1]],
          uids: access.uids,
          uid: user.uid,
          demo: false,
          logout,
          watch(month, receive, fail) {
            const data: Data = { ...empty }
            const ready = new Set<string>()
            const end = shift(month, 1) + '-01'
            const moves = collection(db, 'movements')
            let current: Data['movements'] = [],
              past: Data['movements'] = []
            let stopped = false
            function changed(source: string) {
              ready.add(source)
              if (!stopped && ready.size === subscriptions.length)
                receive({ ...data, movements: [...past, ...current] })
            }
            function error() {
              if (stopped) return
              stop()
              fail()
            }
            const options = { includeMetadataChanges: true }
            const subscriptions = [
              onSnapshot(
                collection(db, 'categories'),
                options,
                (s) => {
                  if (s.metadata.fromCache || s.metadata.hasPendingWrites) return
                  data.categories = s.docs.map(row<'categories'>)
                  changed('categories')
                },
                error,
              ),
              onSnapshot(
                query(moves, where('date', '>=', month + '-01'), where('date', '<', end)),
                options,
                (s) => {
                  if (s.metadata.fromCache || s.metadata.hasPendingWrites) return
                  current = s.docs.map(row<'movements'>)
                  changed('current')
                },
                error,
              ),
              onSnapshot(
                query(
                  moves,
                  where('shared', '==', true),
                  where('archived', '==', false),
                  where('date', '<', month + '-01'),
                ),
                options,
                (s) => {
                  if (s.metadata.fromCache || s.metadata.hasPendingWrites) return
                  past = s.docs.map(row<'movements'>)
                  changed('past')
                },
                error,
              ),
              onSnapshot(
                query(collection(db, 'budgets'), where('month', '==', month)),
                options,
                (s) => {
                  if (s.metadata.fromCache || s.metadata.hasPendingWrites) return
                  data.budgets = s.docs.map(row<'budgets'>)
                  changed('budgets')
                },
                error,
              ),
              onSnapshot(
                collection(db, 'debts'),
                options,
                (s) => {
                  if (s.metadata.fromCache || s.metadata.hasPendingWrites) return
                  data.debts = s.docs.map(row<'debts'>)
                  changed('debts')
                },
                error,
              ),
              onSnapshot(
                doc(db, 'settings/share'),
                options,
                (s) => {
                  if (s.metadata.fromCache || s.metadata.hasPendingWrites) return
                  data.settings = s.exists() ? [row<'settings'>(s)] : []
                  changed('settings')
                },
                error,
              ),
            ]
            function stop() {
              stopped = true
              subscriptions.forEach((unsubscribe) => unsubscribe())
            }
            stopData = stop
            return stop
          },
          watchPastPersonal(start, end, receive, fail) {
            stopHistory()
            stopHistory = onSnapshot(
              query(
                collection(db, 'movements'),
                where('shared', '==', false),
                where('archived', '==', false),
                where('date', '>=', start + '-01'),
                where('date', '<', end + '-01'),
              ),
              { includeMetadataChanges: true },
              (snapshot) => {
                if (closed || snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return
                receive(snapshot.docs.map(row<'movements'>).filter((item) => item.kind === 'expense'))
              },
              fail,
            )
            return stopHistory
          },
          async save(table, id, version, fields) {
            const ref = doc(db, table, id)
            await runTransaction(db, async (tx) => {
              const snap = await tx.get(ref)
              if ((snap.data()?.version ?? 0) !== version) throw conflict()
              if (table === 'categories') {
                const before = snap.data()?.label?.toLowerCase() ?? id
                const after = 'label' in fields ? (fields.label?.toLowerCase() ?? id) : id
                if (before !== after) {
                  if (before !== id) tx.delete(doc(db, 'categoryLabels', before))
                  if (after !== id) tx.set(doc(db, 'categoryLabels', after), { owner: id })
                }
              }
              tx.set(ref, {
                ...fields,
                version: version + 1,
                editedAt: serverTimestamp(),
                editedBy: user.uid,
              })
            })
          },
        })
      },
      deny,
    )
  })
  return {
    remember(enabled: boolean) {
      return setPersistence(auth, enabled ? indexedDBLocalPersistence : inMemoryPersistence)
    },
    async login() {
      try {
        const google = new GoogleAuthProvider()
        google.setCustomParameters({ prompt: 'select_account' })
        await signInWithPopup(auth, google)
      } catch {
        show(null, 'No se pudo iniciar sesión. Revisa las ventanas emergentes y el dominio autorizado.')
      }
    },
    logout,
  }
}
