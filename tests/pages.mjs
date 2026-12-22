import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'

// Only inspect the public login screen in an empty temporary Chrome profile.
const home = 'https://knomoio.github.io/Dpto313vistamar/'
const context = await chromium.launchPersistentContext('', {
  executablePath: process.env.CHROMIUM_PATH || undefined,
  viewport: { width: 360, height: 760 },
})
try {
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled', {cacheDisabled: true})
  for (let i = 0; i < 10; i++) {
    await page.goto(home, {waitUntil:'domcontentloaded'})
    if (await page.locator('link[rel="manifest"]').count()) break
    await new Promise(resolve => setTimeout(resolve, 8000))
  }
  await page.getByRole('button', {name: 'Continuar con Google'}).waitFor()
  await page.getByRole('button', {name: 'Instalar aplicación'}).waitFor()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const manifest = await cdp.send('Page.getAppManifest')
  assert.equal(manifest.url, home + 'app.webmanifest')
  const data = JSON.parse(manifest.data)
  assert.equal(new URL(data.start_url, manifest.url).href, home)
  assert.equal(data.display, 'standalone')
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope), home)
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
  console.log('Chrome installability', installabilityErrors.map(e => e.errorId))
  assert.deepEqual(installabilityErrors, [])
  console.log('GitHub Pages PWA OK')
} finally {
  await context.close()
}
