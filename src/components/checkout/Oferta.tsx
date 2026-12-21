import { formatoPeso } from '@/lib/firma';
import { linkWhatsApp } from '@/lib/datos';
import { ENVIO_DESPUES, envioOferta, type PreciosOferta, type Recibe } from '@/lib/oferta';
import type { Pago } from './Paso3Pago';
import { Radio } from './ui';

// Primera pantalla con la oferta de 24 h (21-dic-2026, Tomi): elegir cómo
// pagar y pagar ahí mismo. Los datos de entrega se piden DESPUÉS del pago.
// Pasadas las 24 h se pregunta además si lo retira o se lo mandan, porque
// de eso depende si paga el envío.
export default function Oferta({
  nombre,
  resumen,
  vigente,
  venceTexto,
  precios,
  pago,
  onElegirPago,
  recibe,
  onElegirRecibe,
  comprobanteRecibido,
  onCargarDatos,
  cargando,
  error,
  onPagar,
  whatsapp,
}: {
  nombre: string;
  resumen: string | null;
  vigente: boolean;
  venceTexto: string;
  precios: PreciosOferta;
  pago: Pago;
  onElegirPago: (p: Pago) => void;
  recibe: Recibe | null;
  onElegirRecibe: (r: Recibe) => void;
  comprobanteRecibido: boolean;
  // Avisó que transfirió pero cerró sin decir cómo lo recibe.
  onCargarDatos?: () => void;
  cargando: boolean;
  error: string;
  onPagar: () => void;
  whatsapp: string | null;
}) {
  const envio = envioOferta(vigente, recibe);
  const faltaRecibe = !vigente && !recibe;
  const cuotaConEnvio = Math.round((precios.cuotas + envio) / 3);
  const textoBoton =
    pago === 'cuotas'
      ? `Pagar 3 cuotas de ${formatoPeso(cuotaConEnvio)}`
      : `Pagar ${formatoPeso(precios.contado + envio)}`;

  const medios: { id: Pago; titulo: string; detalle: string; precio: string }[] = [
    { id: 'transferencia', titulo: 'Transferencia', detalle: 'Te mostramos el alias.', precio: formatoPeso(precios.contado) },
    { id: 'mp', titulo: 'Mercado Pago', detalle: 'Dinero en cuenta o débito.', precio: formatoPeso(precios.contado) },
    {
      id: 'cuotas',
      titulo: '3 cuotas sin interés',
      detalle:
        precios.pctCuotas > 0
          ? `Tarjeta de crédito. ${precios.pctCuotas}% de descuento, total ${formatoPeso(precios.cuotas)}.`
          : `Tarjeta de crédito. Total ${formatoPeso(precios.cuotas)}.`,
      precio: `3 × ${formatoPeso(precios.cuota)}`,
    },
  ];

  return (
    <>
      <h1 className="font-sans text-[30px] font-bold leading-tight text-tinta">Hola, {nombre}.</h1>
      <p className="mt-1.5 text-[16px] leading-relaxed text-[#475569]">
        Tu tratamiento ya está cotizado. {resumen}
      </p>

      {comprobanteRecibido && (
        <div className="mt-4 rounded-xl bg-[#eaf3fd] p-4 text-[15px] leading-relaxed text-[#2d5175]">
          <b>Ya nos avisaste que transferiste.</b> Lo estamos verificando y te confirmamos por WhatsApp.
          {onCargarDatos && (
            <button type="button" className="btn-siguiente mt-3" onClick={onCargarDatos}>
              Cargar los datos de entrega
            </button>
          )}
        </div>
      )}

      <div className="mt-5 rounded-2xl bg-gradient-to-b from-[#0f2036] to-navy p-5 text-white">
        <p className="text-[18px] font-bold text-[#eecb5f]">
          {precios.pctContado}% de descuento{vigente ? ' y envío gratis' : ''}
        </p>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-3 tabular-nums">
          <span className="text-[44px] font-extrabold leading-[1.05] tracking-[-0.02em]">{formatoPeso(precios.contado)}</span>
          <span className="text-[18px] font-semibold text-[#c3cddb] line-through">{formatoPeso(precios.lista)}</span>
        </p>
        <p className="mt-2.5 text-[16px] leading-snug text-[#dbe3ee]">
          {vigente ? (
            <>
              Pagando hasta <b className="text-white">{venceTexto}</b>. Después el descuento baja al 10% y el envío a
              domicilio cuesta {formatoPeso(ENVIO_DESPUES)}.
            </>
          ) : (
            <>El 20% con envío gratis fue hasta {venceTexto}.</>
          )}
        </p>
      </div>

      {!vigente && (
        <fieldset className="mt-6">
          <legend className="text-[20px] font-bold text-tinta">¿Cómo lo recibís?</legend>
          <div className="mt-3 grid grid-cols-2 gap-3" role="radiogroup" aria-label="¿Cómo lo recibís?">
            {(
              [
                ['retiro', 'Lo retiro', 'Sin cargo'],
                ['envio', 'Me lo mandan', `+ ${formatoPeso(ENVIO_DESPUES)}`],
              ] as const
            ).map(([id, titulo, detalle]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={recibe === id}
                className={`opcion ${recibe === id ? 'border-[#3d8ee7] bg-[#f2f8ff]' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                onClick={() => onElegirRecibe(id)}
              >
                <span>
                  <span className="block text-[17px] font-bold text-tinta">{titulo}</span>
                  <span className="block text-[15px] tabular-nums text-[#475569]">{detalle}</span>
                </span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <h2 className="mt-6 text-[20px] font-bold text-tinta">¿Cómo querés pagar?</h2>
      <div className="mt-3 space-y-2.5" role="radiogroup" aria-label="¿Cómo querés pagar?">
        {medios.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={pago === m.id}
            className={`opcion ${pago === m.id ? 'border-[#3d8ee7] bg-[#f2f8ff]' : 'border-slate-200 bg-white hover:border-slate-300'}`}
            onClick={() => onElegirPago(m.id)}
          >
            <span className="flex w-full items-start gap-3">
              <Radio activo={pago === m.id} />
              <span className="min-w-0 grow">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="text-[17px] font-bold text-tinta">{m.titulo}</span>
                  <span className="whitespace-nowrap text-[17px] font-bold tabular-nums text-tinta">{m.precio}</span>
                </span>
                <span className="block text-[15px] tabular-nums text-[#475569]">{m.detalle}</span>
              </span>
            </span>
          </button>
        ))}
      </div>

      <button className="btn-siguiente mt-6 tabular-nums" disabled={cargando || faltaRecibe} onClick={onPagar}>
        {cargando ? 'Preparando el pago…' : textoBoton}
      </button>
      {faltaRecibe && (
        <p className="mt-2 text-center text-[16px] font-medium text-amber-700">Elegí cómo lo recibís</p>
      )}
      {error && (
        <p className="mt-3 text-center text-[16px] font-medium text-red-600" role="alert">
          {error}
        </p>
      )}
      <p className="mt-3 text-center text-[15px] text-[#475569]">
        Los datos para la entrega te los pedimos después del pago.
      </p>
      <p className="mt-3 text-center text-[14px] text-[#475569]">
        Al pagar aceptás los{' '}
        <a
          href="https://pill.ar/es/terminos-y-condiciones"
          target="_blank"
          rel="noopener"
          aria-label="Términos y Condiciones (se abre en otra pestaña)"
          className="link-tap text-[#2f6fbd] underline"
        >
          Términos y Condiciones
        </a>
        .
      </p>
      {whatsapp && (
        <a
          href={linkWhatsApp(whatsapp, '¡Hola! Tengo una duda antes de pagar mi tratamiento 🙂')}
          className="wa-ayuda mt-4"
          target="_blank"
          rel="noopener noreferrer"
        >
          ¿Tenés dudas? Escribinos por WhatsApp
        </a>
      )}
    </>
  );
}
