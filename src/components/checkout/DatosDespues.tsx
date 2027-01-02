import { validarCelular, CELULAR_ERROR } from '@/lib/celular';
import { linkWhatsApp } from '@/lib/datos';
import { IconCheck } from '../icons';
import { AyudaWhatsApp, CelularCampo, NacimientoCampo, PasoFooter, PasoHeader, placeholderComentarios } from './ui';

// Con la oferta de 24 h los datos se piden después del pago: esta es la
// segunda y última pantalla (la primera es «¿Cómo querés recibirlo?»).
export function DatosContacto({
  cotizacion,
  recibe,
  celular,
  setCelular,
  celularDeMalvinas,
  nacimiento,
  setNacimiento,
  referencias,
  setReferencias,
  onBlurGuardar,
  whatsapp,
  guardando,
  errorContacto,
  onConfirmar,
  onVolver,
}: {
  cotizacion: number;
  recibe: 'retiro' | 'envio' | null;
  celular: string;
  setCelular: (v: string) => void;
  celularDeMalvinas?: string;
  nacimiento: string;
  setNacimiento: (v: string) => void;
  referencias: string;
  setReferencias: (v: string) => void;
  onBlurGuardar: () => void;
  whatsapp: string | null;
  guardando: boolean;
  errorContacto: boolean;
  onConfirmar: () => void;
  onVolver: () => void;
}) {
  const ok = validarCelular(celular).ok;
  const error = !ok && celular.replace(/\D/g, '').length >= 6 ? CELULAR_ERROR : undefined;
  return (
    <>
      <PasoHeader paso={2} de={2} />
      <h2 className="mt-5 font-sans text-[26px] font-bold text-tinta">¿A qué número te avisamos?</h2>
      <div className="mt-5 space-y-4">
        <CelularCampo celular={celular} setCelular={setCelular} onBlur={onBlurGuardar} celularDeMalvinas={celularDeMalvinas} error={error} />
        <NacimientoCampo nacimiento={nacimiento} setNacimiento={setNacimiento} onBlur={onBlurGuardar} />
        <div>
          <label className="label-paso" htmlFor="comentarios">
            Comentarios <span className="font-normal text-[#475569]">(opcional)</span>
          </label>
          <textarea
            id="comentarios"
            className="input-paso"
            rows={2}
            placeholder={placeholderComentarios(recibe)}
            value={referencias}
            onChange={(e) => setReferencias(e.target.value)}
            onBlur={onBlurGuardar}
          />
        </div>
      </div>
      <PasoFooter
        onSiguiente={onConfirmar}
        siguienteLabel={guardando ? 'Guardando…' : 'Confirmar mis datos'}
        siguienteDeshabilitado={!ok || guardando}
        falta={ok ? undefined : 'Falta tu celular'}
        onVolver={onVolver}
        whatsapp={whatsapp}
        cotizacion={cotizacion}
        errorContacto={errorContacto}
        onReintentarContacto={onConfirmar}
      />
    </>
  );
}

export function DatosListos({
  cotizacion,
  nombre,
  recibo,
  celular,
  whatsapp,
  mensajeComprobante,
  pagoEnProceso = false,
}: {
  cotizacion: number;
  nombre: string;
  recibo: string;
  celular: string;
  whatsapp: string | null;
  // Solo en transferencia: falta que mande el comprobante.
  mensajeComprobante: string | null;
  pagoEnProceso?: boolean;
}) {
  const falta = mensajeComprobante && whatsapp;
  return (
    <div className="flex grow flex-col">
      {!falta && <IconCheck className="mb-3 h-12 w-12" />}
      <h2 className="font-sans text-[28px] font-bold leading-tight text-tinta" tabIndex={-1}>
        {falta ? `Último paso, ${nombre}: mandanos el comprobante` : `¡Listo, ${nombre}! Ya tenemos todo`}
      </h2>
      <p className="mt-2 text-[16px] leading-relaxed text-[#475569]">
        {falta
          ? 'Cuando lo recibamos te confirmamos el pago por WhatsApp.'
          : pagoEnProceso
            ? 'Cuando Mercado Pago confirme el pago, tu pedido entra en producción. Te avisamos por WhatsApp.'
            : 'Tu pedido entra en producción. Te avisamos por WhatsApp cuando esté listo.'}
      </p>
      {falta && (
        <a href={linkWhatsApp(whatsapp, mensajeComprobante)} target="_blank" rel="noopener noreferrer" className="btn-siguiente mt-5">
          Enviar comprobante por WhatsApp
        </a>
      )}
      <dl className="mt-6 space-y-3 border-t border-slate-200 pt-5 text-[16px] text-tinta">
        <div>
          <dt className="text-[14px] text-[#475569]">Lo recibís</dt>
          <dd className="font-semibold">{recibo}</dd>
        </div>
        <div>
          <dt className="text-[14px] text-[#475569]">Te avisamos al</dt>
          <dd className="font-semibold tabular-nums">{celular}</dd>
        </div>
      </dl>
      <div className="mt-auto pt-8">
        <AyudaWhatsApp whatsapp={whatsapp} cotizacion={cotizacion} />
      </div>
    </div>
  );
}
