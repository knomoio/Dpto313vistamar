// Network-only navigation. Leave auth, Firestore, exports and all other requests alone.
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.mode !== 'navigate' || request.method !== 'GET') return
  const url = new URL(request.url)
  url.search = ''
  url.hash = ''
  const scope = self.registration.scope
  if (url.href !== scope && url.href !== scope + 'index.html') return

  event.respondWith(
    fetch(request, { cache: 'no-cache' }).catch(() => new Response(
      `<!doctype html><html lang="es-CL"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <title>Dpto 313 Vistamar</title>
      <style>
        body{margin:0;background:#f6f7fb;font:16px system-ui;color:#202238;display:grid;min-height:100svh;place-items:center}
        main{max-width:340px;padding:24px;text-align:center}
        p{line-height:1.6;color:#596079}
        a{display:inline-block;background:#6945df;color:white;text-decoration:none;padding:14px 22px;border-radius:14px;font-weight:bold}
      </style></head><body><main>
      <strong>Dpto 313 Vistamar</strong><h1>Sin conexión</h1>
      <p>Conéctate a internet para abrir el panel. El panel no guarda una copia local de tus movimientos.</p>
      <a href="./">Volver a intentar</a></main></body></html>`,
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
    )),
  )
})
