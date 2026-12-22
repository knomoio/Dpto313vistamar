# Dpto 313 Vistamar

El panel **Resumen** reúne las cuentas del mes. Abre **Guía** en la esquina superior derecha para consultar los pasos de uso y ejemplos de reparto. El código se mantiene en [knomoio/Dpto313vistamar](https://github.com/knomoio/Dpto313vistamar).

Aplicación móvil y de escritorio en React, TypeScript y Vite para un hogar de dos personas. Usa Google en Firebase Authentication, el SDK web de Cloud Firestore y GitHub Pages. No conecta bancos ni importa planillas.

## Instalar Dpto 313 en el celular

Abre [Dpto 313 Vistamar](https://knomoio.github.io/Dpto313vistamar/) directamente en el navegador. Pulsa **Instalar aplicación** debajo del acceso con Google o en el menú de tu inicial.

- **Android**. En Chrome confirma el aviso de instalación. Si no aparece, abre el menú de tres puntos y elige **Instalar aplicación** o **Agregar a la pantalla principal → Instalar**.
- **iPhone**. En Safari toca **Compartir → Agregar a pantalla de inicio**. Si aparece **Abrir como app web**, actívalo. Confirma con **Agregar**.

Al abrir la huellita **Dpto 313** verás la pantalla de inicio sin las barras del navegador. El botón de instalación se oculta en modo independiente. La aplicación necesita internet y la misma cuenta de Google autorizada. Permite la ventana emergente de Google. Si iOS la bloquea, puedes entrar desde Safari. En tu celular personal deja marcada **Mantener mi sesión iniciada** al entrar con Google. La próxima vez que abras la app en ese mismo perfil se verificará tu acceso automáticamente. En iPhone la app instalada y Safari pueden necesitar un primer ingreso por separado.

Si compartes el dispositivo, desmarca la opción antes de iniciar sesión. Para quitar una sesión guardada toca tu inicial y elige **Cerrar sesión**. No basta con cerrar la ventana. Si borras los datos del sitio, usas navegación privada, el navegador restringe el almacenamiento o Firebase invalida la sesión, tendrás que entrar otra vez.

El manifiesto y el service worker están acotados a la carpeta de Pages. El worker solo interviene en la navegación al inicio y ofrece una página de reintento sin conexión. No guarda datos financieros ni intercepta las peticiones de Google o Firebase. La app comprueba si hay nuevas versiones cuando vuelve a primer plano y cada 30 minutos mientras está visible. Guarda tus cambios antes de elegir **Actualizar**. Las copias de PDF y Excel que descargues siguen en el dispositivo.

## Abrir la demo

Usa Node.js 24 y npm. Para empezar desde una copia nueva, clona el repositorio y arranca Vite sin crear un archivo `.env.local`.

```sh
git clone https://github.com/knomoio/Dpto313vistamar.git
cd Dpto313vistamar
npm ci
npm run dev
```

Abre la dirección local que imprime Vite. Sin configuración, aparece **Demo** con un hogar ficticio. Puedes probar todos los formularios. Recargar reinicia la demo y cada pestaña tiene sus propios datos. Con configuración parcial la aplicación muestra un error.

## Probar con Firebase Emulator Suite

Necesitas también Java 21 o 25. La CLI de Firebase ya es una dependencia local. El proyecto `demo-hogar` es simulado. El primer arranque descarga los emuladores. No necesitas iniciar sesión en Firebase ni activar facturación.

1. En una terminal ejecuta `npm run emulators`. Usa Authentication en 9099, Firestore en 8180 y la consola en <http://127.0.0.1:4000>.
2. En otra terminal crea `.env.local` a partir de `.env.example`. Pon `VITE_USE_EMULATORS=true`, deja las otras variables vacías y ejecuta `npm run dev`. Esta opción solo funciona en desarrollo y fuerza el proyecto simulado.
3. Abre la URL de Vite en dos perfiles de navegador. En cada uno selecciona **Continuar con Google → Add new account**. Crea cuentas ficticias diferentes en la ventana del emulador. Al principio las dos verán «Sin acceso al hogar».
4. En la pestaña **Authentication** de la consola local copia los dos UID. En **Firestore** crea el documento indicado a continuación. Cierra sesión y vuelve a entrar seleccionando las cuentas ya creadas.
5. Crea y edita un gasto. Comprueba que aparece en la otra ventana sin recargar. Abre el mismo registro en ambas, guarda en una y luego intenta guardar en la otra. Debe avisar del conflicto. Una tercera cuenta emulada debe quedar fuera.

El emulador arranca sin datos. Al detenerlo se pierden las cuentas de prueba. Cierra la sesión antes de reiniciar los emuladores. No uses datos reales.

### Documento de acceso administrado fuera de la app

En la base `(default)` crea la colección **config**, documento **access**. Añade estos dos campos de tipo **array**. Cada elemento tiene tipo **string**.

| Campo | Índice 0 | Índice 1 |
| --- | --- | --- |
| `uids` | UID de la primera cuenta | UID de la segunda cuenta |
| `names` | Alias de la primera persona | Alias de la segunda persona |

Puedes agregar un campo de texto opcional `homeName` en el mismo documento para que el encabezado muestre un nombre privado al entrar. Si falta o está vacío, se usa el nombre público de la app.

Usa dos UID diferentes y alias cortos. Respeta el orden para siempre. Los movimientos guardan la posición 0 o 1 para identificar a la persona y el reparto. La auditoría guarda el UID de quien hizo la última edición. Nadie puede crear ni modificar este documento desde el SDK cliente. Adminístralo únicamente en la consola con una cuenta de administración de confianza. Los usuarios de Google ajenos al hogar podrían aparecer en Authentication después de intentar entrar. Las reglas les deniegan los datos.

**Revocar acceso**. En Firestore reemplaza el UID correspondiente por una cadena vacía y conserva el otro elemento en su posición. Guarda el documento. La cuenta retirada pierde el permiso y las sesiones conectadas dejan de mostrar el hogar. Deshabilita también esa cuenta en Authentication si corresponde. Para restablecer esa posición usa el UID verificado de la misma persona. Eliminar el documento cierra el acceso de ambos. Una revocación no borra datos ya vistos o copiados y un dispositivo desconectado puede conservar su vista en memoria hasta reconectarse o cerrar la sesión.

## Explorar los gastos

En **Resumen → ¿En qué gastamos?**, elige todos los gastos, solo compartidos o solo personales. El filtro se aplica al gráfico. Los totales del hogar y el presupuesto siguen mostrando el mes completo.

- **Por categoría** ordena el gasto de mayor a menor. Toca una sección del anillo o una fila para revisar los movimientos de esa categoría y comparar por mes. La columna **Del total** divide cada monto por la suma de gastos del mes con el filtro seleccionado.
- **Por mes** compara el mes elegido y los cinco anteriores, incluso al cambiar de año. Puedes elegir una categoría, tocar una barra para ver el monto exacto y abrir **Ver desglose del mes**. Si el mes anterior no tiene gasto, se omite la variación porcentual.
- En **Presupuesto**, cada porcentaje indica cuánto del límite se usó. Los excesos superan el 100 % y se destacan en rojo. Si falta el límite, se indica **Sin límite**. El porcentaje global compara todos los gastos con la suma de los límites del mes, incluidos los gastos de categorías sin límite.
- Se excluyen movimientos archivados, ingresos, pagos de deuda y reembolsos internos.

## Descargar reportes mensuales

En **Resumen**, selecciona el mes y toca **Reportes**. El PDF está organizado para imprimir en A4. Excel genera un archivo `.xlsx` con las hojas Resumen, Presupuesto, Movimientos y Pagos por persona. Puedes filtrar los detalles, ordenar por fecha y sumar montos en CLP. Los porcentajes de gasto total y de uso del presupuesto se muestran por separado.

En **Movimientos**, cada porcentaje de reparto va acompañado de su monto en pesos. **Pagos por persona** suma los gastos y pagos de deuda que pagó cada uno en el mes. Distingue los pagos personales de los compartidos y muestra cuánto le corresponde a cada uno de los compartidos. Los ingresos y reembolsos quedan fuera de estos totales.

Ambos formatos incluyen los movimientos activos personales y compartidos de todo el mes, sin aplicar los filtros del gráfico. El saldo entre ustedes acumula los meses anteriores. Los reembolsos figuran en el detalle y ajustan solo el reparto. Puedes desmarcar **Incluir saldos y cuotas actuales de las deudas** para omitir esa sección. Los saldos corresponden a la fecha de descarga, incluso al consultar un mes anterior. Los pagos registrados en el mes siguen incluidos.

La app genera los archivos en el dispositivo, sin enviarlos a otro servicio. La copia descargada queda fuera de la protección de Firebase y no se borra al cerrar sesión. Guárdala en un lugar seguro.

## Administrar categorías de gastos

En **Presupuesto** o al registrar un **Gasto**, toca **Nueva categoría**, escribe el nombre, elige un ícono y pulsa **Crear categoría**. Queda disponible para ambos en todos los meses. Si la creas al registrar un gasto queda seleccionada automáticamente. Guarda también el movimiento. Puedes fijar un límite independiente por mes al tocar la categoría en **Presupuesto**.

Agua, Luz y Gas vienen incluidas. Servicios sigue disponible para gastos generales y para conservar los registros anteriores. Si decides reclasificar un gasto, edita el movimiento original. Ajusta el límite de Servicios si decides repartir ese presupuesto entre varias categorías.

Los nombres admiten hasta 32 caracteres, con letras del español, números y separadores simples. Se evitan duplicados por mayúsculas y espacios. En **Presupuesto → Administrar**, toca el lápiz junto a cualquier categoría, incluidas las iniciales. Puedes cambiar el nombre, el ícono o ambos. Toca **Guardar cambios** para actualizar todos los meses en ambos celulares.

Para eliminar, pulsa el basurero y confirma. La categoría desaparece de las opciones nuevas. En los meses con gastos o límites sigue visible como **Eliminada** y mantiene los totales. Se pueden corregir gastos anteriores. Para volver a usarla o editar su límite, abre **Administrar → Eliminadas** y toca **Restaurar**. El nombre original queda reservado como referencia histórica, al igual que el nombre visible actual.

## Cómo se calculan los saldos

- El **saldo del mes** suma ingresos y resta gastos y pagos de deuda. Los movimientos personales cuentan en ese flujo y son visibles para ambos. Se excluyen del reparto. Los archivados se excluyen de todos los cálculos. Puedes restaurarlos desde **Movimientos → Archivados**.
- **Entre nosotros** acumula los movimientos compartidos hasta el último día del mes elegido, incluso los de meses anteriores. En gastos y pagos la persona que adelantó el dinero recupera la parte de la otra. En ingresos compartidos quien recibió el dinero debe a la otra persona su parte. Marca un sueldo como personal si no quieres repartirlo.
- El estándar inicial es 50/50. Se cambia en el icono de ajustes de **Entre nosotros**. Cada registro guarda su porcentaje entero de 0 a 100 para la primera persona. Se redondea al peso más cercano y la segunda recibe el resto. Los cambios de estándar se aplican a registros nuevos.
- Un **reembolso** va de quien transfiere a quien recibe. Reduce lo que debe quien transfiere y puede invertir el saldo si supera la deuda. Nunca aumenta ni disminuye el flujo del hogar. Si alguien paga un gasto compartido de $20.000 al 50/50, un reembolso de $10.000 de la otra persona deja a ambos al día.
- **Tarjetas**. Registra cada compra una sola vez. Si anotaste $30.000 de supermercado como gasto, al pagar la tarjeta no registres nuevamente esos $30.000 como pago de deuda. Actualiza el saldo y la fecha de la tarjeta manualmente. Si la cuota incluye además $5.000 de una deuda anterior que nunca contabilizaste, registra solo esos $5.000 como pago. Vincular un pago no modifica el capital, la fecha ni el estado. No se calculan intereses.
- Cada presupuesto compara el límite con los **gastos** personales y compartidos del mismo mes y categoría. Un límite de 0 significa sin definir. Los pagos de deuda están separados. Las cuotas activas muestran su vencimiento actual, independientemente del mes consultado.
- Los montos son pesos chilenos enteros. Los formularios admiten fechas entre 2000 y 2099. Se guardan como fechas de calendario ISO. El día actual y los horarios de edición usan `America/Santiago`.

## Pruebas repetibles

Detén los emuladores y Vite antes de usar las pruebas automatizadas. Ejecuta los comandos en orden. Cada prueba de integración crea emuladores temporales en la máquina local.

```sh
npm test
npm run test:rules
npx playwright install chromium
npm run test:e2e
npm run build
npm run test:pwa
```

Para probar la instalación usa un build de demostración sin variables de Firebase. Usa el mismo valor de `GITHUB_REPOSITORY` o `VITE_REPO` al compilar y al ejecutar `npm run test:pwa`. La prueba verifica el manifiesto, los íconos, las instrucciones para iOS, el botón de Android y el modo sin conexión en Chromium. En GitHub Actions también se prueba la interfaz para iPhone con WebKit. Confirma la instalación final en tu teléfono.

Con un Chromium ya instalado en Linux puedes omitir la descarga y ejecutar `CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e`. Las pruebas de reglas simulan sesiones del SDK y comprueban consultas, escrituras, autorización, denegación por defecto, tipos, fechas, versiones y edición simultánea. Playwright usa el proveedor Google del emulador y dos contextos independientes de Chromium. Verifica que la sesión se restaure al recargar o abrir una pestaña, que se cierre también en la otra pestaña, que se pueda desactivar y que un acceso revocado no se restaure. El acceso administrativo simulado de las pruebas solo se utiliza en loopback para crear el hogar ficticio.

## Preparar Firebase y publicar, solo cuando decidan hacerlo

El proyecto local no publica nada al guardar cambios ni al hacer push. El workflow requiere una ejecución manual en la rama predeterminada. La URL de Pages es `https://knomoio.github.io/Dpto313vistamar/`.

### 1. Crear el proyecto y restringir el acceso antes de cargar datos

1. Usa un proyecto Firebase dedicado, sin activar servicios de pago. Registra una aplicación web y conserva los valores públicos del SDK. Crea la base Cloud Firestore **Standard**, modo nativo, `(default)`, en modo producción. Elige la ubicación antes de crearla. No uses reglas de prueba abiertas.
2. En **Authentication → Sign-in method** habilita Google y define el correo de asistencia en la consola. En **Authentication → Settings → Authorized domains → Add domain** añade `knomoio.github.io` sin protocolo, ruta ni barra final. Para el alta local agrega `localhost` si falta. Conserva `authDomain` tal como figura en el SDK de Firebase.
3. Cuando autoricen el despliegue de reglas, desde el equipo administrador ejecuta los comandos siguientes. Comprueba que el ID de la consola coincida con `guaulet-del-mar`. La autenticación de la CLI ocurre en el navegador.

```sh
npx firebase login
npx firebase projects:list
npx firebase deploy --project guaulet-del-mar --only firestore:rules,firestore:indexes
```

4. Confirma las reglas en **Firestore → Rules** y espera que el índice de **Indexes** esté habilitado. Mientras falte `config/access` la app no puede leer ni escribir datos. El emulador no comprueba la creación de índices en la nube.

### 2. Dar de alta exclusivamente las dos cuentas

Copia `.env.example` a `.env.local`, pon `VITE_USE_EMULATORS=false` y completa estos valores de **Configuración del proyecto → Tus apps → SDK web**.

| Variable | Propiedad del SDK |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_APP_ID` | `appId` |

Ejecuta `npm run dev` y usa `http://localhost:5173/` o el puerto que indique Vite. Cada persona inicia sesión con su Google en su propio perfil de navegador. Es normal ver «Sin acceso al hogar». El administrador verifica la identidad de cada cuenta en **Authentication → Users**, copia sus UID y crea manualmente **config/access** siguiendo la tabla anterior. Vuelvan a iniciar sesión y prueben ambos accesos. Retira `localhost` de los dominios autorizados cuando ya no se necesite.

Estas cuatro propiedades se distribuyen públicamente en el JavaScript. Las reglas protegen los datos. Nunca pongas credenciales administrativas, claves privadas, contraseñas, correos personales, tokens ni el documento de acceso en variables de Vite, Git, registros o artefactos. El workflow de Pages no usa cuentas de servicio ni permisos sobre Firebase.

### 3. Publicar el frontend después de comprobar el acceso

1. Comprueba que la rama `main` de `knomoio/Dpto313vistamar` contenga la versión probada. El repositorio es público. Mantén fuera de Git los archivos `.env.local`, logs, dependencias y datos del hogar.
2. En GitHub, abre [Settings → Secrets and variables → Actions → Variables](https://github.com/knomoio/Dpto313vistamar/settings/variables/actions). Crea cuatro **Repository variables** con los nombres de la tabla y los valores públicos del SDK. Si falta alguno, el workflow falla antes de publicar.

   Como alternativa, si hay una sola app web registrada, puedes ejecutar `npm run setup:pages` desde una copia local con `npm ci`, `npx firebase login` y [GitHub CLI](https://cli.github.com/) autenticada con `gh auth login`. El comando obtiene solo la configuración pública de la app web de `guaulet-del-mar` y crea o actualiza esas cuatro variables en `knomoio/Dpto313vistamar`. No lee archivos de entorno, no despliega reglas y no inicia la publicación.

3. En [Settings → Pages](https://github.com/knomoio/Dpto313vistamar/settings/pages) → **Build and deployment** elige **GitHub Actions**. En **Actions → Publicar en GitHub Pages → Run workflow** elige la rama predeterminada, marca la confirmación y ejecuta solo cuando estén listos. Se ejecutan las pruebas de cálculo, se compila y se publica únicamente `dist/`.
4. Vite deriva `/Dpto313vistamar/` de `GITHUB_REPOSITORY`. Para ensayar localmente el mismo prefijo define `VITE_REPO=Dpto313vistamar` en `.env.local`, ejecuta `npm run build` y `npm run preview`. Abre la URL con ese prefijo.
5. Desde dos celulares abre `https://knomoio.github.io/Dpto313vistamar/`, permite la ventana de Google y comprueba la sincronización con datos ficticios antes de registrar datos financieros. En futuras versiones despliega primero los índices y reglas compatibles y después la aplicación.

## Datos, privacidad y límites

- Firebase Authentication recuerda la sesión por defecto en IndexedDB del perfil del navegador. Si desmarcas la opción al entrar o el almacenamiento está bloqueado, la sesión queda en memoria. Quien tenga acceso al dispositivo desbloqueado puede abrir la sesión guardada. Usa bloqueo de pantalla y evita alojar aplicaciones de terceros en el mismo origen de GitHub Pages.
- Firestore usa solo memoria. En cada inicio se exige una respuesta del servidor para `config/access` antes de mostrar el hogar. Si se deniega el acceso se borra la sesión. Al cerrar sesión se cancelan los listeners, se desmonta el panel y se elimina la sesión de Firebase del perfil. El cierre no afecta a la cuenta de Google en otros servicios.
- Se escuchan `config/access`, `settings/share`, las categorías del hogar, los movimientos y presupuestos del mes, las deudas del hogar y solo los movimientos compartidos activos anteriores necesarios para calcular el saldo acumulado. Esta última consulta crece con el historial. La vista por mes reutiliza esos datos y, si el filtro incluye gastos personales, escucha también los movimientos personales activos de los cinco meses previos. Usa el índice existente de `shared`, `archived` y `date`, filtra los gastos y cancela esa escucha al salir de la vista. Revisa las lecturas y cuotas de Firestore al aumentar el uso.
- `movements`, `debts`, `budgets` y `settings/share` guardan `version`, `editedBy` y `editedAt`. Una transacción comprueba la versión original y las reglas exigen el siguiente número, el UID autenticado y la hora del servidor. Si alguien editó primero, cierra y vuelve a abrir el formulario para revisar los cambios. Se conserva la última edición, sin historial completo.
- Las categorías propias y los cambios a las iniciales viven en `categories/{nombre original en minúsculas}` con `name` fijo y los campos de auditoría. Los campos opcionales `label`, `icon` y `deleted` son compatibles con los documentos anteriores. El cambio de nombre reserva el nuevo nombre visible en `categoryLabels/{nombre visible en minúsculas}` y libera la reserva anterior en la misma transacción. Los gastos y presupuestos conservan las referencias originales. Las reglas verifican la referencia exacta al guardar un gasto o un presupuesto. Se mantienen las categorías iniciales en el código y en las reglas. Para actualizar una instalación anterior, despliega primero las reglas, después Pages y recarga ambos celulares antes de usar las nuevas categorías.
