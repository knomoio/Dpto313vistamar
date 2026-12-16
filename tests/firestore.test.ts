import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  setLogLevel,
} from 'firebase/firestore'

let env: RulesTestEnvironment
const google = { firebase: { sign_in_provider: 'google.com' as const, identities: {} } }
const client = (id: string) => env.authenticatedContext(id, google).firestore()
const entry = {
  date: '2024-02-29',
  amount: 101,
  person: 0,
  share: 50,
  kind: 'expense',
  category: 'Mascotas',
  shared: true,
  archived: false,
  description: 'Comida',
  debtId: '',
}
const audit = { version: 1, editedBy: 'uno', editedAt: serverTimestamp() }
before(async () => {
  setLogLevel('silent')
  env = await initializeTestEnvironment({
    projectId: 'demo-hogar',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'config/access'), { uids: ['uno', 'dos'], names: ['Sol', 'Luz'] })
  })
})
after(async () => env.cleanup())
test('Dos sesiones reciben las ediciones en vivo y se rechaza una versión antigua', async () => {
  const a = doc(client('uno'), 'movements/m')
  const b = doc(client('dos'), 'movements/m')
  function observe(ref: typeof a, version: number) {
    return new Promise<number>((resolve, reject) => {
      const timer = setTimeout(() => {
        stop()
        reject(new Error('Sin actualización'))
      }, 10000)
      const stop = onSnapshot(
        ref,
        (snap) => {
          if (!snap.metadata.fromCache && snap.data()?.version === version) {
            clearTimeout(timer)
            stop()
            resolve(snap.data()!.amount)
          }
        },
        reject,
      )
    })
  }
  const first = observe(b, 1)
  await assertSucceeds(setDoc(a, { ...entry, ...audit }))
  assert.equal(await first, 101)
  const second = observe(a, 2)
  await assertSucceeds(updateDoc(b, { ...audit, version: 2, editedBy: 'dos', amount: 200 }))
  assert.equal(await second, 200)
  await assertFails(updateDoc(a, { ...audit, version: 2, amount: 300 }))
  await assertFails(deleteDoc(a))
})
test('Visitante, tercero y proveedor incorrecto sin acceso de lectura ni escritura', async () => {
  for (const db of [
    env.unauthenticatedContext().firestore(),
    client('tres'),
    env.authenticatedContext('uno').firestore(),
  ]) {
    for (const path of [
      'config/access',
      'settings/share',
      'movements/m',
      'debts/m',
      'budgets/2024-02_Mascotas',
    ]) {
      await assertFails(getDoc(doc(db, path)))
      await assertFails(setDoc(doc(db, path), { ...entry, ...audit }))
    }
    await assertFails(getDocs(collection(db, 'movements')))
  }
  await assertFails(setDoc(doc(client('tres'), 'movements/n'), { ...entry, ...audit, editedBy: 'tres' }))
})
test('Ni miembros ni terceros pueden agregarse ni crear otras colecciones', async () => {
  for (const db of [
    client('uno'),
    client('dos'),
    client('tres'),
    env.unauthenticatedContext().firestore(),
  ]) {
    await assertFails(setDoc(doc(db, 'config/access'), { uids: ['uno', 'tres'] }))
    await assertFails(setDoc(doc(db, 'members/tres'), { allowed: true }))
    await assertFails(deleteDoc(doc(db, 'config/access')))
  }
})
test('Tipos, fechas, rangos, referencia de deuda y auditoría obligatorios', async () => {
  const db = client('uno')
  for (const bad of [
    { amount: 0 },
    { amount: 1.2 },
    { share: 101 },
    { shared: 1 },
    { person: 2 },
    { date: '2025-02-29' },
    { date: '2026-04-31' },
    { description: ' ' },
    { editedBy: 'dos' },
    { editedAt: new Date(0) },
    { extra: true },
    { kind: 'refund' },
    { kind: 'payment', category: 'Deudas', debtId: 'ausente' },
  ]) {
    await assertFails(setDoc(doc(db, 'movements/invalid'), { ...entry, ...audit, ...bad }))
  }
  const debt = {
    owner: 0,
    alias: 'Crédito',
    balance: 55000,
    installment: 12000,
    due: '2026-01-31',
    status: 'Activa',
    notes: '',
    ...audit,
  }
  await assertFails(setDoc(doc(db, 'debts/d'), { ...debt, balance: -1 }))
  await assertSucceeds(setDoc(doc(db, 'debts/d'), debt))
  await assertSucceeds(
    setDoc(doc(db, 'movements/p'), {
      ...entry,
      ...audit,
      kind: 'payment',
      category: 'Deudas',
      debtId: 'd',
    }),
  )
  const budget = { category: 'Mascotas', month: '2026-01', amount: 8000, ...audit }
  await assertFails(setDoc(doc(db, 'budgets/otro'), budget))
  await assertSucceeds(setDoc(doc(db, 'budgets/2026-01_Mascotas'), budget))
  await assertFails(setDoc(doc(db, 'settings/share'), { share: -1, ...audit }))
  await assertSucceeds(setDoc(doc(db, 'settings/share'), { share: 45, ...audit }))
})

test('Categorías del hogar, nombres únicos, permisos y referencias válidas', async () => {
  const a = client('uno'),
    b = client('dos')
  const name = 'Telefonía móvil'
  const category = { name, ...audit }
  const path = 'categories/telefonía móvil'
  for (const db of [env.unauthenticatedContext().firestore(), client('tres')]) {
    await assertFails(getDocs(collection(db, 'categories')))
    await assertFails(setDoc(doc(db, path), { ...category, editedBy: 'tres' }))
  }
  const expense = (label: string) =>
    setDoc(doc(a, 'movements', 'test-' + label), { ...entry, ...audit, category: label })
  const budget = (label: string) =>
    setDoc(doc(b, 'budgets', '2026-02_' + label), {
      ...audit,
      editedBy: 'dos',
      month: '2026-02',
      category: label,
      amount: 20000,
    })
  await assertFails(expense(name))
  await assertFails(budget(name))
  for (const bad of [
    'Agua',
    'lUz',
    'SERVICIOS',
    'Ingresos',
    ' GAS',
    'Gas ',
    'Gas  natural',
    '-',
    '?',
    'a'.repeat(33),
  ]) {
    await assertFails(setDoc(doc(a, 'categories', bad.toLowerCase()), { ...audit, name: bad }))
  }
  await assertFails(setDoc(doc(a, 'categories/otro'), category))
  await assertFails(setDoc(doc(a, path), { ...category, extra: 1 }))
  await assertFails(setDoc(doc(a, path), { ...category, editedBy: 'dos' }))
  await assertSucceeds(setDoc(doc(a, path), category))
  await assertSucceeds(getDoc(doc(b, path)))
  await assertFails(
    updateDoc(doc(b, path), { ...audit, editedBy: 'dos', name: 'TELEFONÍA MÓVIL', version: 2 }),
  )
  await assertFails(deleteDoc(doc(a, path)))
  await assertFails(expense('telefonía móvil'))
  for (const label of [name, 'Servicios', 'Agua', 'Luz', 'Gas']) {
    await assertSucceeds(expense(label))
    await assertSucceeds(budget(label))
  }
})

test('Renombrar, reservar nombres, cambiar ícono, eliminar y restaurar sin perder registros', async () => {
  const db = client('uno')
  const cat = doc(db, 'categories/agua')
  const alias = doc(db, 'categoryLabels/agua potable')
  const row = { ...audit, name: 'Agua', label: 'Agua potable', icon: 'water', deleted: false }
  await assertFails(setDoc(cat, row))
  await assertFails(setDoc(alias, { owner: 'agua' }))
  const batch = writeBatch(db)
  batch.set(cat, row)
  batch.set(alias, { owner: 'agua' })
  await assertSucceeds(batch.commit())
  await assertFails(deleteDoc(alias))
  await assertFails(setDoc(doc(db, 'categories/agua potable'), { ...audit, name: 'Agua potable' }))
  const edit = { ...row, version: 2 }
  for (const change of [
    { label: 'Gas' },
    { icon: 'bad' },
    { name: 'AGUA' },
    { label: '   ' },
    { deleted: 1 },
    { version: 1 },
    { editedBy: 'dos' },
  ]) {
    await assertFails(setDoc(cat, { ...edit, ...change }))
  }
  await assertFails(setDoc(doc(client('tres'), 'categories/agua'), { ...edit, editedBy: 'tres' }))
  await assertSucceeds(setDoc(cat, { ...edit, icon: 'leaf', deleted: true }))
  await assertFails(setDoc(doc(db, 'movements/newWater'), { ...entry, ...audit, category: 'Agua' }))
  await assertFails(
    setDoc(doc(db, 'budgets/2026-03_Agua'), {
      ...audit,
      category: 'Agua',
      month: '2026-03',
      amount: 3000,
    }),
  )
  await assertSucceeds(updateDoc(doc(db, 'movements/test-Agua'), { ...audit, amount: 200, version: 2 }))
  await assertFails(deleteDoc(cat))
  const back = writeBatch(db)
  back.set(cat, { ...row, label: 'Agua', version: 3 })
  back.delete(alias)
  await assertSucceeds(back.commit())
  await assertSucceeds(setDoc(doc(db, 'movements/newWater'), { ...entry, ...audit, category: 'Agua' }))
  await assertSucceeds(setDoc(doc(db, 'categories/agua potable'), { ...audit, name: 'Agua potable' }))
  await assertSucceeds(
    updateDoc(doc(db, 'categories/telefonía móvil'), {
      ...audit,
      version: 2,
      icon: 'phone',
      deleted: true,
    }),
  )
  await assertFails(
    setDoc(doc(db, 'movements/phone'), { ...entry, ...audit, category: 'Telefonía móvil' }),
  )
})
