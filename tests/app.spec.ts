import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, test, expect, type Page } from '@playwright/test'
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'

async function signIn(page: Page, email: string, create = false, remember = true) {
  await page.goto('/')
  const option = page.getByLabel('Mantener mi sesión iniciada')
  await expect(option).toBeChecked()
  if (!remember) await option.uncheck()
  const popup = page.waitForEvent('popup')
  await page.getByText('Continuar con Google').click()
  const google = await popup
  if (create) {
    await google.locator('#add-account-button').click()
    await google.locator('#email-input').fill(email)
    await google.locator('#sign-in').click()
  } else await google.getByText(email, { exact: false }).first().click()
}

async function fits(page: Page) {
  expect(
    await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('dialog,form')].every(
        (el) => el.scrollWidth <= el.clientWidth + 1,
      ),
    ),
  ).toBeTruthy()
}

test('Google emulado, dos celulares, conflicto, archivo, deuda, presupuesto y cierre de sesión', async ({
  browser,
}) => {
  const device = await browser.newContext({ viewport: { width: 360, height: 740 } })
  const one = await device.newPage()
  const two = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await one.goto('/')
  await expect(one).toHaveTitle('Dpto 313 Vistamar')
  await expect(one.locator('.brand')).toHaveText('Dpto 313 Vistamar')
  await expect(one.getByRole('button', { name: 'Instalar aplicación' })).toBeVisible()
  const guide = one.getByRole('button', { name: 'Guía de uso' })
  await guide.click()
  await expect(one.getByRole('dialog', { name: 'Guía de uso' })).toBeVisible()
  await one.keyboard.press('Escape')
  await expect(guide).toBeFocused()
  const emails = ['uno@example.invalid', 'dos@example.invalid']
  const uids: string[] = []
  for (const [i, page] of [one, two].entries()) {
    const signInResponse = page.waitForResponse(
      (response) =>
        response.url().startsWith('http://127.0.0.1:9099/') &&
        response.url().includes('accounts:signInWithIdp') &&
        response.request().method() === 'POST',
    )
    await signIn(page, emails[i], true)
    const account = await (await signInResponse).json()
    uids.push(account.localId)
    await expect(page.getByText(/Sin acceso al hogar/)).toBeVisible()
  }
  const env = await initializeTestEnvironment({
    projectId: 'demo-hogar',
    firestore: { host: '127.0.0.1', port: 8180 },
  })
  await env.withSecurityRulesDisabled(async (ctx) =>
    ctx
      .firestore()
      .doc('config/access')
      .set({ uids, names: ['Sol', 'Luz'], homeName: 'Casa de prueba' }),
  )
  for (const [i, page] of [one, two].entries()) {
    await signIn(page, emails[i])
    await expect(page.getByText('Casa de prueba')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Resumen', exact: true })).toBeVisible()
    await expect(page.getByText('Casa de prueba')).toBeVisible()
    await page.getByRole('button', { name: 'Guía de uso' }).click()
    await page.getByText('Repartir y reembolsar').click()
    await expect(page.getByText(/Si pagas .* en el supermercado/)).toBeVisible()
    await fits(page)
    await page.getByRole('button', { name: 'Cerrar guía' }).click()
    await fits(page)
  }
  await one.getByText('Agregar movimiento').click()
  await one.getByLabel('Monto (CLP)').fill('25000')
  await one.getByLabel('Descripción').fill('Compra de prueba')
  await two.getByRole('navigation').getByText('Presupuesto').click()
  for (const name of ['Agua', 'Luz', 'Gas', 'Servicios']) {
    await expect(two.locator('.budgetRow').getByText(name, { exact: true })).toBeVisible()
  }
  const addCategory = (page: Page) => page.getByRole('button', { name: 'Nueva categoría' }).click()
  const createCategory = async (page: Page, name: string) => {
    const dialog = page.getByRole('dialog', { name: 'Nueva categoría' })
    await dialog.getByLabel('Nombre de la categoría').fill(name)
    await dialog.getByRole('button', { name: 'Crear categoría' }).click()
  }
  await addCategory(one)
  await one.keyboard.press('Escape')
  await expect(one.getByLabel('Descripción')).toHaveValue('Compra de prueba')
  await addCategory(one)
  await fits(one)
  await createCategory(one, '  aGuA ')
  await expect(one.getByRole('alert')).toContainText('ya está en uso')
  await createCategory(one, 'Internet  hogar')
  await expect(one.getByLabel('Categoría', { exact: true })).toHaveValue('Internet hogar')
  await expect(one.getByLabel('Monto (CLP)')).toHaveValue('25000')
  await expect(one.getByLabel('Descripción')).toHaveValue('Compra de prueba')
  await expect(two.getByText('Internet hogar', { exact: true })).toBeVisible()
  await two.getByText('Internet hogar', { exact: true }).click()
  await two.getByLabel(/Presupuesto de/).fill('35000')
  await two.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(two.getByText('Disponible · $35.000')).toBeVisible()
  await addCategory(two)
  await createCategory(two, 'Telefonía móvil')
  await expect(
    one.locator('select[name=category] option').filter({ hasText: 'Telefonía móvil' }),
  ).toHaveCount(1)
  await expect(one.getByLabel('Categoría', { exact: true })).toHaveValue('Internet hogar')
  await fits(one)
  await one.getByText('Guardar', { exact: true }).click()
  await expect(two.getByText('Disponible · $10.000')).toBeVisible()
  await one.getByRole('button', { name: 'Reportes' }).click()
  await fits(one)
  for (const [format, ext, signature] of [
    ['PDF', 'pdf', '%PDF-'],
    ['Excel', 'xlsx', 'PK'],
  ]) {
    if (ext === 'xlsx') await one.getByLabel('Incluir saldos y cuotas actuales de las deudas').uncheck()
    const [file] = await Promise.all([
      one.waitForEvent('download'),
      one.getByRole('button', { name: 'Descargar ' + format, exact: true }).click(),
    ])
    expect(file.suggestedFilename()).toMatch(/^reporte-\d{4}-\d{2}\.(pdf|xlsx)$/)
    expect(file.suggestedFilename().endsWith('.' + ext)).toBe(true)
    const bytes = await readFile(await file.path())
    expect(bytes.subarray(0, signature.length).toString()).toBe(signature)
    await fits(one)
  }
  await one.getByRole('button', { name: 'Cerrar reportes' }).click()
  const chart = one.getByRole('region', { name: 'Análisis de gastos' })
  await expect(chart.locator('.rankRow')).toContainText('100%')
  await expect(one.locator('.budgetRow .usage')).toHaveText('71,4%')
  await chart.locator('.rankRow').click()
  await expect(chart.locator('.chartEntries')).toContainText('Compra de prueba')
  await chart.getByRole('button', { name: 'Comparar por mes' }).click()
  await expect(chart.getByLabel('Categoría del gráfico')).toHaveValue('Internet hogar')
  await expect(chart.locator('.monthReadout strong')).toHaveText('$25.000')
  await chart.getByLabel('Gastos del gráfico').selectOption('Personales')
  await expect(chart.locator('.monthReadout strong')).toHaveText('$0')
  await chart.getByLabel('Gastos del gráfico').selectOption('Todos los gastos')
  await chart.getByRole('button', { name: 'Por categoría' }).click()
  await fits(one)
  const manage = two.getByRole('dialog')
  const action = (name: string) => manage.getByRole('button', { name, exact: true }).click()
  await two.getByRole('button', { name: 'Administrar' }).click()
  await action('Editar Internet hogar')
  await manage.getByLabel('Nombre de la categoría').fill('Agua')
  await action('Guardar cambios')
  await expect(manage.getByRole('alert')).toContainText('ya está en uso')
  await manage.getByLabel('Nombre de la categoría').fill('Fibra óptica')
  await action('Internet')
  await fits(two)
  await action('Guardar cambios')
  await expect(manage.getByText('Cambios guardados')).toBeVisible()
  const fiber = one.locator('.budgetRow').filter({ hasText: 'Fibra óptica' })
  await expect(fiber).toContainText('$25.000')
  await expect(fiber).toContainText('$35.000')
  await expect(fiber.locator('.lucide-wifi')).toHaveCount(1)
  await expect(
    one.locator('.line').filter({ hasText: 'Fibra óptica' }).locator('.lucide-wifi'),
  ).toHaveCount(1)
  await action('Editar Agua')
  await action('Planta')
  await action('Guardar cambios')
  await expect(
    two.locator('.budgetRow').filter({ hasText: 'Agua' }).locator('.lucide-leaf'),
  ).toHaveCount(1)
  await action('Eliminar Fibra óptica')
  await action('Cancelar')
  await action('Eliminar Fibra óptica')
  await action('Eliminar')
  await expect(fiber).toContainText('Eliminada')
  await expect(chart.locator('.rankRow')).toContainText('Fibra óptica')
  await expect(one.locator('.lead strong')).toHaveText(/25\.000/)
  await one.getByText('Agregar movimiento').click()
  await expect(one.locator('#expense-category option[value="Internet hogar"]')).toHaveCount(0)
  await one.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await manage.getByText(/Eliminadas \(/).click()
  await action('Restaurar Fibra óptica')
  await action('Restaurar')
  await expect(fiber).toBeEnabled()
  await action('Cerrar categorías')
  await two.getByRole('navigation').getByText('Resumen').click()
  await expect(two.getByText('Compra de prueba')).toBeVisible()
  await one.getByText('Compra de prueba').click()
  await two.getByText('Compra de prueba').click()
  await two.getByLabel('Monto (CLP)').fill('30000')
  await two.getByText('Guardar', { exact: true }).click()
  await expect(two.getByText('Guardado confirmado')).toBeVisible()
  await one.getByText('Guardar', { exact: true }).click()
  await expect(one.getByText(/Este registro cambió/)).toBeVisible()
  await one.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await one.getByText('Compra de prueba').click()
  await one.getByText('Archivar', { exact: true }).click()
  await expect(two.getByText('Compra de prueba')).toHaveCount(0)
  await expect(chart.locator('.emptyChart')).toBeVisible()
  await two.getByRole('button', { name: 'Por mes' }).click()
  await expect(two.locator('.monthBars button')).toHaveCount(6)
  await one.getByLabel('Mes anterior').click()
  await one.getByText('Agregar movimiento').click()
  await one.getByLabel('Monto (CLP)').fill('22000')
  await one.getByLabel('Descripción').fill('Compra personal anterior')
  await one.getByRole('combobox', { name: 'Reparto', exact: true }).selectOption('personal')
  await one.getByText('Guardar', { exact: true }).click()
  await expect(one.locator('.rankRow')).toContainText('$22.000')
  const prior = two.locator('.monthBars button').nth(4)
  await expect(prior).toHaveAccessibleName(/22\.000/)
  await prior.click()
  await expect(two.locator('.monthReadout strong')).toHaveText('$22.000')
  await two.getByLabel('Gastos del gráfico').selectOption('Compartidos')
  await expect(two.locator('.monthReadout strong')).toHaveText('$0')
  await two.getByLabel('Gastos del gráfico').selectOption('Todos los gastos')
  await two.getByRole('button', { name: 'Ver desglose del mes' }).click()
  await expect(two.locator('.rankRow')).toContainText('Supermercado')
  for (const page of [one, two]) {
    await page.getByLabel('Mes siguiente').click()
    await expect(page.locator('.emptyChart')).toBeVisible()
  }
  await one.getByRole('navigation').getByText('Presupuesto').click()
  await one.getByText('Arriendo', { exact: true }).click()
  await one.getByLabel(/Presupuesto de/).fill('450000')
  await one.getByText('Guardar', { exact: true }).click()
  await expect(two.getByText('Arriendo', { exact: true })).toBeVisible()
  await one.getByRole('navigation').getByText('Deudas').click()
  await one.getByText('Agregar deuda').click()
  await fits(one)
  await one.getByLabel('Alias del crédito').fill('Crédito de prueba')
  await one.getByLabel('Saldo pendiente (CLP)').fill('120000')
  await one.getByLabel('Cuota (CLP)').fill('5000')
  await one.getByText('Guardar', { exact: true }).click()
  await expect(two.getByText('Crédito de prueba')).toBeVisible()
  await one.getByText('Registrar pago').click()
  await fits(one)
  await one.getByText('Guardar', { exact: true }).click()
  await expect(two.getByText('$5.000', { exact: true })).toHaveCount(2)
  await expect(one.getByText('Sol · Saldo $120.000')).toBeVisible()
  await one.getByRole('navigation').getByText('Resumen').click()
  await one.getByLabel('Configurar reparto').click()
  await one.getByLabel('Parte de Sol (%)').fill('35')
  await one.getByText('Guardar', { exact: true }).click()
  await expect(one.getByText('Guardado confirmado')).toBeVisible()
  await one.getByText('Agregar movimiento').click()
  await expect(one.getByLabel('Parte de Sol (%)')).toHaveValue('35')
  await one.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await two.getByText('Registrar reembolso').click()
  await expect(two.getByLabel('Monto (CLP)')).toHaveValue('2500')
  await two.getByText('Guardar', { exact: true }).click()
  await expect(two.getByText('Están al día')).toBeVisible()
  await expect(two.locator('.lead strong')).toHaveText(/^(?:-\$|\$-)5\.000$/)
  // A new window in the same browser profile restores the account without a Google popup.
  const reopened = await device.newPage()
  await reopened.goto('/')
  await expect(reopened.getByText('Crédito de prueba')).toHaveCount(2)
  expect(
    await reopened.evaluate(async () =>
      (await indexedDB.databases()).some((db) => db.name?.includes('firestore')),
    ),
  ).toBe(false)
  await env.withSecurityRulesDisabled(async (ctx) =>
    ctx
      .firestore()
      .doc('config/access')
      .update({ uids: [uids[0], ''] }),
  )
  await expect(two.getByText(/Sin acceso al hogar/)).toBeVisible()
  await expect(two.getByText('Crédito de prueba')).toHaveCount(0)
  await expect(two.getByText('Casa de prueba')).toHaveCount(0)
  await two.reload()
  await expect(two.getByText('Continuar con Google')).toBeVisible()
  await expect(two.getByText('Casa de prueba')).toHaveCount(0)
  await env.cleanup()
  await one.getByLabel('Cuenta del hogar').click()
  await one.getByText('Cerrar sesión').click()
  await expect(one.getByText('Continuar con Google')).toBeVisible()
  await expect(one.getByText('Crédito de prueba')).toHaveCount(0)
  await expect(reopened.getByText('Continuar con Google')).toBeVisible()
  await expect(reopened.getByText('Crédito de prueba')).toHaveCount(0)
  await reopened.close()
  await one.reload()
  await expect(one.getByText('Continuar con Google')).toBeVisible()
  // A shared device can opt out and lose the session on refresh.
  await signIn(one, emails[0], false, false)
  await expect(one.getByText('Casa de prueba')).toBeVisible()
  await one.reload()
  await expect(one.getByText('Continuar con Google')).toBeVisible()
  await expect(one.getByText('Casa de prueba')).toHaveCount(0)
  await device.close()
})

test('El perfil recuerda la cuenta al reiniciar el navegador y vuelve a verificar el acceso', async ({
  baseURL,
}) => {
  const profile = await mkdtemp(join(tmpdir(), 'hogar-emulado-'))
  const open = () =>
    chromium.launchPersistentContext(profile, {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      baseURL,
      viewport: { width: 360, height: 740 },
    })
  const env = await initializeTestEnvironment({
    projectId: 'demo-hogar',
    firestore: { host: '127.0.0.1', port: 8180 },
  })
  let context = await open()
  try {
    const page = await context.newPage()
    const email = 'reinicio@example.invalid'
    const response = page.waitForResponse(
      (r) => r.url().includes('accounts:signInWithIdp') && r.request().method() === 'POST',
    )
    await signIn(page, email, true)
    const uid = (await (await response).json()).localId
    await expect(page.getByText(/Sin acceso al hogar/)).toBeVisible()
    const access = (first: string) =>
      env.withSecurityRulesDisabled(async (ctx) => {
        await ctx
          .firestore()
          .doc('config/access')
          .set({ uids: [first, 'otro'], names: ['Sol', 'Luz'], homeName: 'Casa de reinicio' })
      })
    await access(uid)
    await signIn(page, email)
    await expect(page.getByText('Casa de reinicio')).toBeVisible()
    await context.close()
    context = await open()
    const second = await context.newPage()
    await second.goto('/')
    await expect(second.getByText('Casa de reinicio')).toBeVisible()
    await second.goto('about:blank')
    await context.close()
    await access('')
    context = await open()
    const revoked = await context.newPage()
    await revoked.goto('/')
    // A signed-out login screen is also correct if the browser already cleared the session.
    await expect(revoked.getByText('Continuar con Google')).toBeVisible()
    await expect(revoked.getByText('Casa de reinicio')).toHaveCount(0)
    await revoked.reload()
    await expect(revoked.getByText('Continuar con Google')).toBeVisible()
    await expect(revoked.getByRole('alert')).toHaveCount(0)
  } finally {
    await context.close()
    await env.cleanup()
    await rm(profile, { recursive: true, force: true })
  }
})
