import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeftRight,
  BookOpen,
  ChartPie,
  ChartColumn,
  ChevronDown,
  CreditCard,
  Download,
  LockKeyhole,
  Pencil,
  PlusCircle,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react'

const topics = [
  {
    icon: PlusCircle,
    title: 'Anotar un movimiento',
    body: (
      <>
        <p>
          Toca <b>Agregar movimiento</b>. Elige el tipo, escribe el monto en pesos sin decimales y revisa
          la fecha. Agrega una descripción, la categoría si corresponde y quién pagó o recibió.
        </p>
        <p>
          En <b>Compartido</b>, revisa los porcentajes antes de guardar. Si eliges <b>Personal</b>, ambos
          verán el movimiento y se incluirá en el saldo del mes, pero quedará fuera del reparto.
        </p>
      </>
    ),
  },
  {
    icon: Smartphone,
    title: 'Instalar en el celular',
    body: (
      <>
        <p>
          En la pantalla de acceso o al tocar tu inicial, elige <b>Instalar aplicación</b>. En Android
          usa Chrome y confirma la instalación. En iPhone abre el enlace en Safari, toca <b>Compartir</b>
          , luego <b>Agregar a pantalla de inicio</b> y confirma con <b>Agregar</b>. Si aparece{' '}
          <b>Abrir como app web</b>, déjalo activado.
        </p>
        <p>
          Abre la huellita de <b>Dpto 313</b> y entra con Google. Necesitas internet y una cuenta
          autorizada. Deja marcada la opción <b>Mantener mi sesión iniciada</b> en tu celular personal.
        </p>
      </>
    ),
  },
  {
    icon: Wallet,
    title: 'Leer el resumen del mes',
    body: (
      <p>
        Usa las flechas o toca el mes para cambiarlo. El <b>Saldo del mes</b> es lo que queda de los
        ingresos al restar gastos y pagos de deuda. <b>Entre nosotros</b> muestra cuánto se deben en
        total hasta ese mes, incluidos los pendientes anteriores.
      </p>
    ),
  },
  {
    icon: ChartColumn,
    title: 'Comparar gastos y porcentajes',
    body: (
      <>
        <p>
          En <b>¿En qué gastamos?</b>, elige todos los gastos, los compartidos o los personales. El
          filtro cambia solo el gráfico. Los pagos de deuda y reembolsos quedan fuera.
        </p>
        <p>
          En <b>Por categoría</b>, toca el anillo o una fila para ver las compras de mayor a menor. El
          porcentaje indica la parte del gasto del mes que corresponde a esa categoría dentro del filtro.
        </p>
        <p>
          En <b>Por mes</b>, compara el mes seleccionado y los cinco anteriores. Elige una categoría o
          todas. Toca una barra para ver el monto exacto y usa <b>Ver desglose del mes</b> para abrir ese
          mes.
        </p>
        <p>
          El porcentaje en <b>Presupuesto</b> indica cuánto del límite se ha usado. Si gastaron $60.000
          de $80.000, verán 75%. Si superan el límite, verán el porcentaje real en rojo.
        </p>
      </>
    ),
  },
  {
    icon: Download,
    title: 'Descargar PDF y Excel',
    body: (
      <>
        <p>
          En <b>Resumen</b>, elige el mes y toca <b>Reportes</b>. Elige <b>Descargar PDF</b> para
          imprimir o <b>Descargar Excel</b> para filtrar y sumar en una planilla.
        </p>
        <p>
          En <b>Pagos por persona</b> verás cuánto pagó cada uno en gastos y pagos de deuda del mes. El
          detalle muestra quién pagó y, para cada movimiento compartido, el porcentaje y el monto en
          pesos que le corresponde a cada uno.
        </p>
        <p>
          Se incluyen todos los movimientos activos del mes, incluso los personales, sin los filtros del
          gráfico. El reparto incluye pendientes de meses anteriores. Desmarca la casilla de deudas si no
          quieres incluir los saldos y cuotas actuales.
        </p>
        <p>
          Busca el archivo en las descargas del dispositivo. La copia contiene datos privados y seguirá
          ahí después de cerrar sesión.
        </p>
      </>
    ),
  },
  {
    icon: ArrowLeftRight,
    title: 'Repartir y reembolsar',
    body: (
      <>
        <p>
          Si pagas $20.000 en el supermercado y reparten 50/50, la otra persona te debe $10.000. Cuando
          te transfiera, toca <b>Registrar reembolso</b> en <b>Entre nosotros</b>. Revisa quién reembolsó
          y cuánto transfirió. El reembolso ajusta solo el saldo entre ustedes.
        </p>
        <p>
          Para cambiar el 50/50, toca tu inicial y elige <b>Reparto estándar</b>. Los movimientos
          anteriores mantienen sus porcentajes. También puedes ajustar un solo movimiento al registrarlo.
        </p>
      </>
    ),
  },
  {
    icon: ChartPie,
    title: 'Categorías y presupuesto',
    body: (
      <>
        <p>
          Agua, Luz y Gas tienen límites separados. Para agregar otra, toca <b>Nueva categoría</b> en{' '}
          <b>Presupuesto</b> o al anotar un gasto. Escribe el nombre, elige un ícono y toca{' '}
          <b>Crear categoría</b>. Ambos podrán usarla en cualquier mes.
        </p>
        <p>
          Si la creas desde un gasto, queda seleccionada. Recuerda guardar el movimiento. Las compras
          anteriores en <b>Servicios</b> conservan su categoría hasta que las edites.
        </p>
        <p>
          En <b>Presupuesto → Administrar</b>, toca el lápiz para cambiar el nombre o el ícono y luego{' '}
          <b>Guardar cambios</b>. Verán el cambio en todos los meses.
        </p>
        <p>
          Para quitar una categoría, toca el basurero y confirma con <b>Eliminar</b>. Los gastos y
          límites existentes siguen contando. En <b>Eliminadas</b> puedes restaurarla para volver a
          usarla.
        </p>
        <p>
          En <b>Presupuesto</b>, elige el mes, toca una categoría y guarda tu límite. Verás cuánto queda
          o cuánto lo superaste. Se suman los gastos personales y compartidos de esa categoría. Guarda 0
          para quitar el límite solo ese mes.
        </p>
      </>
    ),
  },
  {
    icon: CreditCard,
    title: 'Pagar deudas y tarjetas',
    body: (
      <>
        <p>
          En <b>Deudas</b>, toca <b>Agregar deuda</b> para anotar el crédito y su próxima cuota. Usa{' '}
          <b>Registrar pago</b> cuando la pagues. Después, toca el crédito para actualizar la próxima
          fecha y el saldo según el estado de cuenta. La cuota puede incluir intereses.
        </p>
        <p>
          Si ya anotaste una compra con tarjeta como gasto, descuéntala del monto que registres como pago
          de deuda. Si anotaste todas las compras y no hay otros cargos, basta con actualizar el crédito.
        </p>
      </>
    ),
  },
  {
    icon: Pencil,
    title: 'Corregir o archivar',
    body: (
      <p>
        En <b>Movimientos</b>, toca el registro para corregirlo y guardar. Usa <b>Archivar</b> para
        excluirlo de los cálculos. Para recuperarlo, elige el mes, filtra por <b>Archivados</b>, abre el
        movimiento y toca <b>Restaurar</b>.
      </p>
    ),
  },
  {
    icon: LockKeyhole,
    title: 'Acceso y sincronización',
    body: (
      <>
        <p>
          Entra con tu cuenta de Google autorizada. Si ves «Sin acceso al hogar», revisa la cuenta
          elegida y pide al administrador que verifique tu acceso en Firebase.
        </p>
        <p>
          Espera el aviso <b>Guardado confirmado</b>. La otra persona verá el cambio sin recargar. Si
          ambos editaron el mismo registro, ciérralo y vuelve a abrirlo para revisar la última versión
          antes de corregirla.
        </p>
        <p>
          Si usas un dispositivo compartido, desmarca <b>Mantener mi sesión iniciada</b> antes de entrar.
          Para salir y borrar la sesión de este navegador, toca tu inicial y elige
          <b> Cerrar sesión</b>. La app instalada y el navegador pueden pedirte el primer ingreso por
          separado.
        </p>
      </>
    ),
  },
]

function Guide({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog className="guide" ref={dialog} aria-labelledby="guide-title" onClose={close}>
      <div className="panelHead">
        <h2 id="guide-title">Guía de uso</h2>
        <button className="icon" aria-label="Cerrar guía" onClick={() => dialog.current?.close()}>
          <X size={21} />
        </button>
      </div>
      <div className="topics">
        {topics.map(({ title, icon: Icon, body }, index) => (
          <details key={title} open={index === 0}>
            <summary>
              <Icon size={19} />
              {title}
              <ChevronDown size={17} />
            </summary>
            {body}
          </details>
        ))}
      </div>
    </dialog>
  )
}

export function GuideButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        className="help"
        aria-label="Guía de uso"
        title="Guía de uso"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <BookOpen size={18} />
        <span>Guía</span>
      </button>
      {open && createPortal(<Guide close={() => setOpen(false)} />, document.body)}
    </>
  )
}
