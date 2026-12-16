import { formatoPeso } from '@/lib/firma';
import { linkWhatsApp } from '@/lib/datos';

export default function Home({
  nombre,
  li,
  contado,
  cuotaSinEnvio,
  whatsapp,
  comprobanteRecibido,
  resumen,
  onEmpezar,
}: {
  nombre: string;
  li: number;
  contado: number;
  cuotaSinEnvio: number;
  whatsapp: string | null;
  comprobanteRecibido: boolean;
  resumen: string | null;
  onEmpezar: () => void;
}) {
  // El "15%" tiene que ser siempre cierto (Checkout.tsx deriva `li` de
  // `contado` con listaDerivada: li = round(contado / 0,85)) — el precio de
  // lista tachado del bloque de pago único es SIEMPRE `li`, nunca un número
  // aparte.

  return (
    <>
      <span className="chip">Cotización personalizada</span>
      <h1 className="mt-3 font-sans text-[32px] font-bold leading-tight text-tinta">Hola, {nombre}.</h1>
      <p className="mt-2 text-[15px] text-slate-500">
        Tu tratamiento personalizado ya está cotizado. Elaborado por Nueva Farmacia Badra con
        tecnología PILL.AR.
      </p>

      {comprobanteRecibido && (
        <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50 p-4 text-[14px] leading-relaxed text-violet-900">
          <b>Ya nos avisaste que transferiste</b> — lo estamos verificando y te confirmamos por
          WhatsApp. Si necesitás avisarnos de nuevo (por ejemplo, si transferiste otra vez),
          podés hacerlo por WhatsApp las veces que haga falta.
        </div>
      )}

      <div className="mt-5 rounded-2xl bg-gradient-to-b from-[#0f2036] to-navy p-5 text-white">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 text-[17px] text-[#dbe3ee]">Valor del tratamiento</p>
          <p className="whitespace-nowrap font-sans text-[22px] font-bold tabular-nums text-slate-200">{formatoPeso(li)}</p>
        </div>
        {/* 16-dic-2026 (Tomi): cuánto trae el pedido, para que el precio se
            entienda («Son 90 cápsulas, para 3 meses de tratamiento…»). Sin
            dato de Malvinas no se muestra nada. */}
        {resumen && <p className="mt-1.5 text-[15px] leading-snug text-[#c3cddb]">{resumen}</p>}

        {/* Dos bloques parejos (14-nov, pedido de Tomi): pago único con 15% de
            descuento y 3 cuotas sin interés dejan de leer como una sola
            narrativa con un dato suelto al final — cada camino de pago con su
            propio rótulo, mismo ancho/radio, separados por una línea fina
            (el relleno solo no alcanza a distinguirlos con brillo bajo). No
            son controles (sin borde/sombra/hover): acá no se elige nada, se
            elige en el paso de pago. Ver DESIGN.md. */}
        <div className="mt-4 rounded-xl bg-white/[0.035] p-4">
          <p className="text-[14px] font-extrabold uppercase tracking-wide text-[#eecb5f]">
            Pago único — 15% de descuento
          </p>
          <p className="mt-2.5 font-sans text-[18px] font-semibold tabular-nums text-[#c3cddb] line-through">
            {formatoPeso(li)}
          </p>
          <p className="mt-1 font-sans text-[44px] font-extrabold tabular-nums leading-[1.05] tracking-[-0.02em]">
            {formatoPeso(contado)}
          </p>
          <p className="mt-2.5 text-[14px] leading-relaxed text-[#c3cddb]">
            Por transferencia bancaria o Mercado Pago (saldo en cuenta o débito)
          </p>
        </div>

        <div className="mt-2.5 border-t" style={{ borderColor: 'rgba(255,255,255,0.12)' }} />

        <div className="mt-2.5 rounded-xl bg-white/[0.035] p-4">
          <p className="text-[14px] font-extrabold uppercase tracking-wide text-[#dbe3ee]">
            O pagá en 3 cuotas sin interés
          </p>
          <p className="mt-2.5 font-sans text-[28px] font-extrabold tabular-nums tracking-[-0.01em]">
            3 cuotas de {formatoPeso(cuotaSinEnvio)}
          </p>
          <p className="mt-2.5 text-[14px] tabular-nums text-[#c3cddb]">Precio total: {formatoPeso(li)}</p>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {['Elegís cómo recibirlo', 'Dejás tus datos', 'Elegís cómo pagarlo'].map((texto, i) => (
          <div key={texto} className="flex items-center gap-3">
            <span className="paso">{i + 1}</span>
            <span className="text-[15px] font-medium text-tinta">{texto}</span>
          </div>
        ))}
      </div>

      <button
        className="mt-6 block w-full rounded-[14px] bg-[#f2c94c] px-5 py-5 text-center text-[21px] font-extrabold text-[#1c2430] transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#3d8ee7]"
        onClick={onEmpezar}
      >
        Continuar con mi tratamiento
      </button>
      <p className="mt-2 text-center text-[13px] text-[#475569]">Te lleva 2 minutos.</p>
      <p className="mt-2 text-center text-[14px] text-[#475569]">
        Al continuar aceptás los{' '}
        <a
          href="https://pill.ar/es/terminos-y-condiciones"
          target="_blank"
          rel="noopener"
          aria-label="Términos y Condiciones (se abre en otra pestaña)"
          className="rounded text-[#2f6fbd] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3d8ee7]"
        >
          Términos y Condiciones
        </a>
        .
      </p>

      {whatsapp && (
        <a
          href={linkWhatsApp(whatsapp, '¡Hola! Tengo una duda antes de pagar mi tratamiento 🙂')}
          className="wa-ayuda mt-5"
          target="_blank"
          rel="noopener noreferrer"
        >
          ¿Tenés dudas antes de pagar? Escribinos por WhatsApp
        </a>
      )}
    </>
  );
}
