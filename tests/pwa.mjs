import assert from 'node:assert/strict'
import { chromium, webkit } from '@playwright/test'
import { preview } from 'vite'

// Production demo build under the actual Pages base path.
const server = await preview({ preview: { host: '127.0.0.1', port: 5195, strictPort: true } })
const url = server.resolvedUrls.local[0]
let browser, safari
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } })
  page.setDefaultTimeout(12000)
  const button = name => page.getByRole('button', { name, exact: true })
  await page.goto(url)
  await button('Cuenta del hogar').waitFor()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const cdp = await page.context().newCDPSession(page)
  const manifest = await cdp.send('Page.getAppManifest')
  assert.deepEqual(manifest.errors.filter(e => e.critical), [])
  const app = JSON.parse(manifest.data)
  assert.equal(app.display, 'standalone')
  assert.equal(app.name, 'Dpto 313 Vistamar')
  for (const field of ['scope', 'start_url', 'id']) assert.equal(new URL(app[field], manifest.url).href, url)
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope), url)
  const icons = await page.evaluate(async () => {
    const link = document.querySelector('link[rel=manifest]').href
    const { icons } = await (await fetch(link)).json()
    const apple = document.querySelector('link[rel=apple-touch-icon]').href
    return Promise.all([...icons.map(i => new URL(i.src, link).href), apple].map(async src => {
      const icon = new Image()
      icon.src = src
      await icon.decode()
      return [icon.naturalWidth, icon.naturalHeight]
    }))
  })
  assert.deepEqual(icons, [[192,192],[512,512],[512,512],[180,180]])
  const {installabilityErrors} = await cdp.send('Page.getInstallabilityErrors')
  console.log('Chrome installability', installabilityErrors.map(e => e.errorId))
  assert.deepEqual(installabilityErrors.filter(e=>!['incognito','in-incognito'].includes(e.errorId)), [])
  await button('Cuenta del hogar').click()
  await page.evaluate(() => {
    const prompt = Object.assign(new Event('beforeinstallprompt', {cancelable:true}), {
      prompt: async () => { document.body.dataset.prompted = 'yes' },
      userChoice: Promise.resolve({outcome:'accepted'}),
    })
    window.dispatchEvent(prompt)
  })
  await button('Instalar aplicación').click()
  await button('Instalar aplicación').waitFor({state:'hidden'})
  assert.equal(await page.locator('body').getAttribute('data-prompted'), 'yes')
  await page.context().setOffline(true)
  await page.reload()
  await page.getByRole('heading',{name:'Sin conexión'}).waitFor()
  assert.equal(await page.getByText('Agregar movimiento').count(), 0)
  assert.deepEqual(await page.evaluate(() => caches.keys()), [])
  await page.context().setOffline(false)
  await page.getByText('Volver a intentar').click()
  await button('Cuenta del hogar').waitFor()
  // A new version should never reload a form or automatically end a session.
  await page.route(url, route => route.fulfill({
    contentType: 'text/html',
    body: '<script type="module" src="' + new URL(url).pathname + 'assets/index-updated.js"></script>',
  }))
  await page.evaluate(() => {
    const timestamp = Date.now() + 120000
    Date.now = () => timestamp
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await button('Más tarde').click()
  await button('Cuenta del hogar').waitFor()

  // The native iOS share sheet requires a physical iPhone.
  if (process.env.TEST_WEBKIT) safari = await webkit.launch()
  const phone = await (safari ?? browser).newPage({
    isMobile: true,
    hasTouch: true,
    viewport: {width:320,height:640},
    userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
  })
  phone.setDefaultTimeout(10000)
  await phone.addInitScript(() => window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault()
    e.stopImmediatePropagation()
  }))
  await phone.goto(url)
  await phone.getByRole('button',{name:'Cuenta del hogar'}).click()
  await phone.getByText('Instalar aplicación',{exact:true}).click()
  await phone.getByRole('dialog').getByText('Agregar a pantalla de inicio',{exact:true}).waitFor()
  assert.ok(await phone.evaluate(() => [document.documentElement,document.querySelector('dialog[open]')].every(e=>e.scrollWidth<=e.clientWidth+1)))
  await phone.addInitScript(() => Object.defineProperty(navigator,'standalone',{value:true}))
  await phone.reload()
  await phone.getByRole('button',{name:'Cuenta del hogar'}).click()
  await phone.getByText('Reparto estándar',{exact:true}).waitFor()
  assert.equal(await phone.getByText('Instalar aplicación',{exact:true}).count(),0)
  console.log('Manifest, icons, install UI, standalone mode and offline fallback OK')
} finally {
  await safari?.close()
  await browser?.close()
  server.httpServer.close()
}
