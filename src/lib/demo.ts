// Modo de prueba (30-dic-2026): Tomi recorre el checkout entero desde el
// preview de Vercel sin tocar Malvinas ni Mercado Pago. Los links salen de
// /prueba. En PRODUCCIÓN no existe: `esDemo` da siempre false.
import type { DatosCheckout } from './datos';

export const TOKEN_DEMO = 'de0000000000';
export const DEMO_VIGENTE = 900001;
export const DEMO_VENCIDA = 900002;

export function hayDemo(): boolean {
  return process.env.VERCEL_ENV !== 'production' && (process.env.VERCEL_ENV === 'preview' || process.env.CHECKOUT_DEMO === '1');
}

export function esDemo(id: string | number, t: string): boolean {
  return hayDemo() && t === TOKEN_DEMO && [DEMO_VIGENTE, DEMO_VENCIDA].includes(Number(id));
}

export function datosDemo(id: string | number): DatosCheckout {
  const vigente = Number(id) === DEMO_VIGENTE;
  return {
    v: 1,
    o: Number(id),
    n: 'Ana',
    tr: 85000,
    li: 100000,
    localidades: ['Alta Gracia', 'Jovita', 'Río Cuarto', 'Villa Carlos Paz', 'Villa Dolores', 'Villa María'],
    resumen: { capsulas: 90, dias: 90, activos: 14, formulas: 1 },
    oferta: { vence: new Date(Date.now() + (vigente ? 24 : -2) * 3600e3).toISOString() },
  };
}
