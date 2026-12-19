// Fecha de nacimiento OPCIONAL del paciente (19-dic-2026, pedido de Tomi:
// saludar a los pacientes por su cumpleaños). Se escribe como «dd/mm/aaaa»
// en un solo campo numérico (más rápido en el celular que un calendario
// que arranca hoy) y viaja a Malvinas como AAAA-MM-DD. Funciones puras:
// las usan la pantalla y /api/contacto.

/** Lo tipeado → «dd/mm/aaaa» con las barras puestas solas (máx. 8 dígitos). */
export function formatearNacimientoTipeo(valor: string): string {
  const d = valor.replace(/\D/g, '').slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

export const NACIMIENTO_ERROR = 'Revisá la fecha: día/mes/año, ej. 10/03/1975';

export type ResultadoNacimiento =
  | { ok: true; iso: string } // iso = '' si el campo está vacío (es opcional)
  | { ok: false; error: string };

function fechaReal(anio: number, mes: number, dia: number): boolean {
  const f = new Date(Date.UTC(anio, mes - 1, dia));
  return f.getUTCFullYear() === anio && f.getUTCMonth() === mes - 1 && f.getUTCDate() === dia;
}

/**
 * «dd/mm/aaaa» → AAAA-MM-DD. Vacío es válido (el dato es opcional).
 * Tiene que ser una fecha real, no futura y de hace menos de 120 años.
 */
export function parsearNacimiento(texto: string, hoyISO: string): ResultadoNacimiento {
  const limpio = String(texto ?? '').trim();
  if (!limpio) return { ok: true, iso: '' };
  const m = limpio.match(/^(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{4})$/);
  if (!m) return { ok: false, error: NACIMIENTO_ERROR };
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  const anio = Number(m[3]);
  if (!fechaReal(anio, mes, dia)) return { ok: false, error: NACIMIENTO_ERROR };
  const iso = `${m[3]}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  if (iso > hoyISO) return { ok: false, error: NACIMIENTO_ERROR };
  if (Number(hoyISO.slice(0, 4)) - anio > 120) return { ok: false, error: NACIMIENTO_ERROR };
  return { ok: true, iso };
}

/** AAAA-MM-DD (lo que manda Malvinas) → «dd/mm/aaaa» para precargar el campo. */
export function isoANacimiento(iso: string | null | undefined): string {
  const m = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** Hoy en Córdoba, AAAA-MM-DD. */
export function hoyCordobaISO(ahora = new Date()): string {
  return ahora.toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Cordoba' });
}
