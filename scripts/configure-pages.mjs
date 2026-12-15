// Copies only the four public settings consumed by Vite. No credentials are read from .env.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const project = 'guaulet-del-mar'
const repo = 'knomoio/Dpto313vistamar'
const cli = fileURLToPath(new URL('../node_modules/firebase-tools/lib/bin/firebase.js', import.meta.url))

function run(program, args, failure, input) {
  const { status, stdout } = spawnSync(program, args, {
    encoding: 'utf8',
    input,
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  if (status !== 0) throw new Error(failure)
  return stdout
}

function configure() {
  const output = run(
    process.execPath,
    [cli, 'apps:sdkconfig', 'WEB', '--project', project, '--json', '--non-interactive'],
    'Verifica el inicio de sesión de Firebase y que el proyecto tenga una única app web.',
  )
  const { sdkConfig } = JSON.parse(output).result
  const { projectId, authDomain, appId, apiKey } = sdkConfig
  if (
    projectId !== project ||
    authDomain !== project + '.firebaseapp.com' ||
    !/^1:[0-9]+:web:[a-zA-Z0-9]+$/.test(appId) ||
    !/^AIza[\w-]{35}$/.test(apiKey)
  ) {
    throw new Error('Configuración web inesperada. No se modificó GitHub.')
  }
  const settings = { PROJECT_ID: projectId, AUTH_DOMAIN: authDomain, APP_ID: appId, API_KEY: apiKey }
  for (const [key, value] of Object.entries(settings)) {
    run(
      'gh',
      ['variable', 'set', 'VITE_FIREBASE_' + key, '--repo', repo],
      'Comprueba gh auth status y los permisos de escritura de variables en GitHub. Si hubo una actualización parcial, vuelve a ejecutar el comando.',
      value,
    )
  }
  console.log('Configuración pública actualizada en ' + repo + '. El sitio sigue sin cambios.')
}

try {
  configure()
} catch (error) {
  console.error(
    error instanceof SyntaxError || error instanceof TypeError
      ? 'La CLI de Firebase no devolvió una configuración web válida.'
      : error.message,
  )
  process.exitCode = 1
}
