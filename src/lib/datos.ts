import type { PayloadCheckout } from './firma';
import type { ResumenTratamiento } from './resumen';
import type { Oferta } from './oferta';
import { datosDemo, esDemo } from './demo';

// Datos VIVOS de la cotización para el link corto /c/{id}/{t}: se piden a
// Malvinas (checkout-data) con la firma como credencial. Si el precio se
// editó después de mandar el link, acá llega el vigente; y si ya está
// paga, viene marcado y el checkout no deja pagar de nuevo.
export type DatosCheckout = PayloadCheckout & {
  pagada?: boolean;
  comprobanteRecibido?: boolean;
  // Si la ficha del paciente en Malvinas ya tiene el celular cargado
  // (hoy no viene — A3, 14-nov), el Paso 2 no lo vuelve a pedir: muestra
  // una línea de solo lectura con opción de cambiarlo.
  // 19-dic-2026: + fechaNacimiento (AAAA-MM-DD o null) para precargar el campo opcional.
  paciente?: { celular?: string; fechaNacimiento?: string | null };
  // 16-dic-2026: cápsulas, días y activos del pedido (ver resumen.ts).
  resumen?: ResumenTratamiento;
  // 21-dic-2026: solo en cotizaciones nuevas (ver oferta.ts). Sin esto, el
  // checkout de siempre.
  oferta?: Oferta | null;
  // Ya pagó pero todavía no dijo cómo lo recibe: el link vuelve a abrir la
  // carga de datos en vez de «ya está pago».
  faltaEntrega?: boolean;
};

export async function obtenerDatos(id: string | number, t: string): Promise<DatosCheckout | null> {
  if (esDemo(id, t)) return datosDemo(id);
  const base = (process.env.MALVINAS_URL ?? '').replace(/\/$/, '');
  // Firma corta de 12 hex (v2.3.1, "el link sigue largo") o la vieja de 32
  // — Malvinas valida las dos, los links ya mandados siguen andando.
  if (!base || !/^\d+$/.test(String(id)) || !/^([0-9a-f]{12}|[0-9a-f]{32})$/.test(t)) return null;
  try {
    const res = await fetch(`${base}/api/cotizaciones/${id}/checkout-data?t=${t}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const d = (await res.json()) as DatosCheckout;
    if (d?.v !== 1 || !Number.isFinite(d.tr) || !Number.isFinite(d.li)) return null;
    return d;
  } catch {
    return null;
  }
}

// Número de WhatsApp de la farmacia (solo dígitos con código de país, ej
// 549351…). Si no está cargado, los botones de WhatsApp no se muestran.
export function whatsappNumero(): string | null {
  const n = (process.env.WHATSAPP_NUMERO ?? '').replace(/[^\d]/g, '');
  return n.length >= 8 ? n : null;
}

export function linkWhatsApp(numero: string, texto: string): string {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
