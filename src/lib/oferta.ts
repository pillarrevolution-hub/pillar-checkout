// Oferta por pagar en 24 h (21-dic-2026, pedido de Tomi). Malvinas manda
// `oferta: { vence }` en checkout-data solo para las cotizaciones nuevas:
// sin ese dato el checkout sigue EXACTAMENTE igual que antes (15% de
// descuento y envío por provincia), así los links ya mandados no cambian.
//
//                        dentro de las 24 h     después
//   transferencia / MP   20% + envío gratis     10% + envío
//   3 cuotas             5%  + envío gratis     precio original + envío
//
// Todo sale de la LISTA (el precio original, el de las 3 cuotas). El reloj
// que vale es siempre el del servidor: el navegador solo muestra.
import { listaDesdeContado, cuotaDeLista } from './precios.ts';

export type Oferta = {
  vence: string; // ISO: 24 h después de mandarle la cotización al paciente
  // Con el pago ya hecho: qué pagó de envío (si pagó pasadas las 24 h).
  recibe?: Recibe | null;
};
export type Recibe = 'retiro' | 'envio';
export type MedioPago = 'contado' | 'cuotas';

export const DESCUENTO_24H = { contado: 20, cuotas: 5 } as const;
export const DESCUENTO_DESPUES = { contado: 10, cuotas: 0 } as const;
export const ENVIO_DESPUES = 8000;

export function ofertaVigente(oferta: Oferta | null | undefined, ahora: Date): boolean {
  const vence = Date.parse(oferta?.vence ?? '');
  return Number.isFinite(vence) && ahora.getTime() < vence;
}

export type PreciosOferta = {
  lista: number;
  contado: number;
  cuotas: number;
  cuota: number;
  pctContado: number;
  pctCuotas: number;
};

// Precios SIN envío.
export function preciosOferta(contadoBase: number, vigente: boolean): PreciosOferta {
  const lista = listaDesdeContado(contadoBase);
  const pct = vigente ? DESCUENTO_24H : DESCUENTO_DESPUES;
  const con = (p: number) => Math.round((lista * (100 - p)) / 100);
  const cuotas = con(pct.cuotas);
  return {
    lista,
    contado: con(pct.contado),
    cuotas,
    cuota: cuotaDeLista(cuotas),
    pctContado: pct.contado,
    pctCuotas: pct.cuotas,
  };
}

// Pasadas las 24 h paga envío solo quien lo pide a domicilio.
export function envioOferta(vigente: boolean, recibe: Recibe | null): number {
  return !vigente && recibe === 'envio' ? ENVIO_DESPUES : 0;
}

export function totalOferta(contadoBase: number, vigente: boolean, medio: MedioPago, recibe: Recibe | null): number {
  const p = preciosOferta(contadoBase, vigente);
  return (medio === 'cuotas' ? p.cuotas : p.contado) + envioOferta(vigente, recibe);
}

const TZ = 'America/Argentina/Cordoba';
const diaISO = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);

// «hoy a las 17:30» · «mañana a las 17:30» · «el martes 22 a las 17:30»
export function textoMomento(iso: string, ahora: Date): string {
  const d = new Date(iso);
  const hora = new Intl.DateTimeFormat('es-AR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
  if (diaISO(d) === diaISO(ahora)) return `hoy a las ${hora}`;
  if (diaISO(d) === diaISO(new Date(ahora.getTime() + 86400000))) return `mañana a las ${hora}`;
  const partes = new Intl.DateTimeFormat('es-AR', { timeZone: TZ, weekday: 'long', day: 'numeric' }).formatToParts(d);
  const v = (t: string) => partes.find((p) => p.type === t)?.value ?? '';
  return `el ${v('weekday')} ${v('day')} a las ${hora}`;
}

// Hasta cuándo deja pagar Mercado Pago una preferencia con el precio de
// 24 h: una hora de gracia para quien ya estaba pagando. Con offset -03:00
// (el formato que documenta MP para expiration_date_to).
export function vencimientoPreferencia(vence: string): string {
  const conGracia = Date.parse(vence) + 60 * 60 * 1000;
  return new Date(conGracia - 3 * 60 * 60 * 1000).toISOString().replace('Z', '-03:00');
}
