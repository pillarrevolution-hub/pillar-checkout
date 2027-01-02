import { obtenerPago, type PagoMP } from './mp.ts';
import { descripcionRecibo, reciboMostrado } from './mensajes.ts';
import { listaDesdeContado, cuotaDeLista } from './precios.ts';

// Aviso del pago aprobado a Malvinas (pagada-externa): lo usan el webhook
// de MP y TAMBIÉN la página /gracias al volver del pago — así la
// cotización queda PAGADA aunque el webhook de MP demore o no llegue
// (pasó en la primera prueba real: MP nunca llamó al notification_url).
// Idempotente: Malvinas responde 409 si ya estaba paga y se da por bueno.
export async function avisarPagoAMalvinas(
  pago: PagoMP
): Promise<'ok' | 'ya-estaba' | 'error' | 'ignorado'> {
  if (pago.status !== 'approved') return 'ignorado';
  const [cotizacionId] = String(pago.external_reference ?? '').split('|');
  if (!cotizacionId || !/^\d+$/.test(cotizacionId)) return 'ignorado';

  const malvinas = (process.env.MALVINAS_URL ?? '').replace(/\/$/, '');
  const secreto = process.env.CHECKOUT_SECRET ?? '';
  if (!malvinas || !secreto) return 'error';

  const res = await fetch(`${malvinas}/api/cotizaciones/${cotizacionId}/pagada-externa`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-checkout-secret': secreto },
    body: JSON.stringify(cuerpoAvisoPago(pago)),
  }).catch(() => null);

  if (!res) return 'error';
  if (res.ok) return 'ok';
  if (res.status === 409) return 'ya-estaba';
  return 'error';
}

// Lo que va a POST /api/cotizaciones/{id}/pagada-externa de Malvinas. Puro —
// lo testea aviso.test.ts.
// v3: envioLocalidad/retiroModo/retiroLugar/envioMonto salen de la
// metadata de la preferencia (MP la devuelve tal cual en el pago) —
// `envio` se mantiene además como nombre corto, por compatibilidad con
// el fallback de precios fijos que todavía entiende pagada-externa.
// 21-dic-2026: `fechaAprobada` = date_approved de MP, la hora REAL del
// pago. Sin esto Malvinas guardaba como pagadaEn la hora en que llegaba
// el aviso (webhook o vuelta a /gracias), que puede ser mucho más tarde.
export function cuerpoAvisoPago(pago: PagoMP) {
  const [, envio, tipo] = String(pago.external_reference ?? '').split('|');
  const m = (pago.metadata ?? {}) as Record<string, unknown>;
  return {
    pagoId: pago.id,
    monto: pago.transaction_amount,
    metodo: pago.payment_method_id ?? pago.payment_type_id ?? 'mercadopago',
    cuotas: pago.installments ?? 1,
    fechaAprobada: pago.date_approved ?? null,
    envio: envio ?? '',
    tipo: tipo ?? '',
    retiroModo: typeof m.retiro_modo === 'string' ? m.retiro_modo : '',
    retiroLugar: typeof m.retiro_lugar === 'string' ? m.retiro_lugar : '',
    envioLocalidad: typeof m.envio_localidad === 'string' ? m.envio_localidad : '',
    // B1 (16-nov): la provincia viaja aparte — ver contrato pendiente
    // del lado de Malvinas en DESIGN.md.
    envioProvincia: typeof m.envio_provincia === 'string' ? m.envio_provincia : '',
    envioMonto: Number.isFinite(Number(m.envio_monto)) ? Number(m.envio_monto) : null,
    // 21-dic-2026, oferta de 24 h: pagó sin decir todavía cómo lo recibe
    // (`recibe` = lo único que eligió, pasadas las 24 h). Los datos llegan
    // después por contacto-externa.
    ...(m.oferta ? { oferta: String(m.oferta), recibe: String(m.recibe ?? ''), entregaPendiente: true } : {}),
  };
}

// Transferencia al CVU/alias de la cuenta (10-dic-2026, caso Marcelo
// Sánchez #373 en Malvinas): un pago aprobado de tipo 'money_transfer' que
// NO viene de una preferencia del checkout (sin número de cotización en
// external_reference). Puro — lo testea aviso.test.ts.
export function esTransferenciaEntrante(pago: PagoMP): boolean {
  if (pago.status !== 'approved' || pago.operation_type !== 'money_transfer') return false;
  const cot = String(pago.external_reference ?? '').split('|')[0];
  return !/^\d+$/.test(cot);
}

// Lo que va a POST /api/transferencias-mp de Malvinas: número de operación,
// monto, fecha de aprobación y DNI/CUIT del que transfirió (si MP lo da).
export function cuerpoTransferencia(pago: PagoMP) {
  const numero = pago.payer?.identification?.number;
  return {
    pagoId: String(pago.id),
    monto: pago.transaction_amount,
    fechaAprobada: pago.date_approved ?? null,
    dniPagador: numero ? String(numero) : null,
  };
}

// Reenvía la transferencia a Malvinas, que busca la cotización pendiente con
// ese monto y la marca pagada (o la deja como «posible pago»). Idempotente
// del lado de Malvinas (por número de operación).
export async function avisarTransferenciaAMalvinas(pago: PagoMP): Promise<'ok' | 'error' | 'ignorado'> {
  if (!esTransferenciaEntrante(pago)) return 'ignorado';
  const malvinas = (process.env.MALVINAS_URL ?? '').replace(/\/$/, '');
  const secreto = process.env.CHECKOUT_SECRET ?? '';
  if (!malvinas || !secreto) return 'error';
  const res = await fetch(`${malvinas}/api/transferencias-mp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-checkout-secret': secreto },
    body: JSON.stringify(cuerpoTransferencia(pago)),
  }).catch(() => null);
  return res?.ok ? 'ok' : 'error';
}

// Resumen del pago para armar el mensaje de WhatsApp de /gracias (mismo
// formato que la confirmación en el checkout): sale de la metadata que
// mandó /api/preferencia al crear la preferencia, sin volver a pedirle
// nada a Malvinas. Si un pago viejo no tiene metadata, se degrada
// amablemente (nombre y recibo genéricos).
export type ResumenPago = {
  nombre: string;
  o: number;
  // Lo que REALMENTE cobró MP (tratamiento + envío) — la fuente para
  // reconciliar cualquier "Total" que se muestre (C5).
  monto: number;
  tipo: 'contado' | 'cuotas' | '';
  installments: number;
  // C5 (16-nov): desglose para /gracias. `lista`/`descuento`/`cuota` son
  // SIN envío (mismo significado que en la Home y en A2 — el precio del
  // tratamiento solo); `envioMonto` va aparte. `lista - descuento`
  // (contado) o `lista` (cuotas), más `envioMonto`, da `monto`.
  lista: number;
  descuento: number;
  cuota: number;
  envioLocalidad: string;
  envioProvincia: string;
  envioMonto: number;
  celular: string;
  recibo: string;
  reciboMostrado: string;
  retiroModo: string;
  retiroLugar: string;
};

export function resumenDesdePago(pago: PagoMP, cotizacionId: string): ResumenPago {
  const m = (pago.metadata ?? {}) as Record<string, unknown>;
  const retiroModo = typeof m.retiro_modo === 'string' ? m.retiro_modo : '';
  const retiroLugar = typeof m.retiro_lugar === 'string' ? m.retiro_lugar : '';
  const retiroFechaColegio = typeof m.retiro_fecha_colegio === 'string' ? m.retiro_fecha_colegio : '';
  const envioLocalidad = typeof m.envio_localidad === 'string' ? m.envio_localidad : '';
  const envioProvincia = typeof m.envio_provincia === 'string' ? m.envio_provincia : '';
  const envioMonto = Number.isFinite(Number(m.envio_monto)) ? Number(m.envio_monto) : 0;
  const direccionTexto = typeof m.direccion_texto === 'string' ? m.direccion_texto : '';

  const reciboElegido =
    retiroModo === 'red'
      ? ({ modo: 'red', sucursal: retiroLugar } as const)
      : retiroModo === 'colegio'
        ? ({ modo: 'colegio', localidad: retiroLugar, fecha: retiroFechaColegio || undefined } as const)
        : retiroModo === 'badra'
          ? ({ modo: 'badra' } as const)
          : envioLocalidad
            ? ({ modo: 'envio', direccion: direccionTexto || envioLocalidad } as const)
            : null;

  const recibo = reciboElegido ? descripcionRecibo(reciboElegido) : 'retiro en farmacia';
  const reciboMostradoTexto = reciboElegido ? reciboMostrado(reciboElegido) : 'retiro en farmacia';

  const installments = pago.installments ?? 1;
  const esCuotas = installments > 1;
  // transaction_amount ya incluye el envío (ver total() en firma.ts, la
  // misma fuente que usó /api/preferencia para armar el monto) — las dos
  // partes ya eran enteras al sumarse, así que restar no arrastra ningún
  // redondeo extra.
  const tratamientoCobrado = pago.transaction_amount - envioMonto;
  const lista = esCuotas ? tratamientoCobrado : listaDesdeContado(tratamientoCobrado);
  const descuento = esCuotas ? 0 : lista - tratamientoCobrado;
  const cuota = esCuotas ? cuotaDeLista(lista) : 0;

  return {
    nombre: typeof m.nombre === 'string' ? m.nombre : '',
    o: Number(cotizacionId),
    monto: pago.transaction_amount,
    tipo: m.tipo === 'cuotas' ? 'cuotas' : m.tipo === 'contado' ? 'contado' : '',
    installments,
    lista,
    descuento,
    cuota,
    envioLocalidad,
    envioProvincia,
    envioMonto,
    celular: typeof m.celular === 'string' ? m.celular : '',
    recibo,
    reciboMostrado: reciboMostradoTexto,
    retiroModo,
    retiroLugar,
  };
}

// Confirmación al volver del pago (/gracias?payment_id=…): consulta el
// pago real en MP y avisa a Malvinas. Nunca confía en los query params
// para el estado — el estado sale de la API de MP.
export async function confirmarPagoDeRetorno(paymentId: string | undefined): Promise<{
  aprobado: boolean;
  // Mercado Pago todavía lo está procesando, o no pudimos consultarlo.
  enProceso?: boolean;
  cotizacionId: string | null;
  resumen: ResumenPago | null;
  monto?: number;
  recibe?: 'retiro' | 'envio' | null;
}> {
  if (!paymentId || !/^\d+$/.test(paymentId)) return { aprobado: false, cotizacionId: null, resumen: null };
  const pago = await obtenerPago(paymentId).catch(() => null);
  if (!pago) return { aprobado: false, enProceso: true, cotizacionId: null, resumen: null };
  const resultado = await avisarPagoAMalvinas(pago);
  console.log(`gracias: pago ${paymentId} status=${pago.status} aviso=${resultado}`);
  const cotizacionId = String(pago.external_reference ?? '').split('|')[0] || null;
  const resumen = cotizacionId && pago.metadata?.nombre ? resumenDesdePago(pago, cotizacionId) : null;
  const r = pago.metadata?.recibe;
  return {
    aprobado: pago.status === 'approved',
    enProceso: ['pending', 'in_process', 'authorized'].includes(pago.status),
    cotizacionId,
    resumen,
    monto: pago.transaction_amount,
    recibe: r === 'envio' || r === 'retiro' ? r : null,
  };
}
