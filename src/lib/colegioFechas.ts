// Calendario del Colegio de Farmacéuticos de Córdoba.
// Actualizar cada trimestre. TODO: pasar a ⚙️ Cotizador de Malvinas (checkout-data).
//
// REGLA (Tomi, 28-nov): estas fechas son el DÍA QUE EL COLEGIO SALE DE VIAJE,
// no el día que el pedido llega al paciente. El Colegio entrega en las
// farmacias del interior en los 3 días hábiles siguientes; la entrega
// prometida al paciente es el último de esos 3 días hábiles.
// Copia idéntica en Malvinas (src/lib/colegioEntregas.ts): hay un test en cada
// repo que falla si las fechas o los feriados difieren.
export const FECHAS_VIAJE_COLEGIO: readonly string[] = [
  '2026-09-28',
  '2026-10-13',
  '2026-10-27',
  '2026-11-11',
  '2026-11-25',
  '2026-12-10',
  '2026-12-28',
];

// Alias de compatibilidad (nombre viejo).
export const FECHAS_REPARTO_COLEGIO = FECHAS_VIAJE_COLEGIO;

// Feriados de 2026 que quedan (mismos que Malvinas).
export const FERIADOS_COLEGIO: readonly string[] = ['2026-11-23', '2026-12-08', '2026-12-25'];

export const DIAS_HABILES_ENTREGA_COLEGIO = 3;

export const DIAS_MINIMOS_PRODUCCION = 5;

// C3 (14-nov): aviso de mantenimiento — cuántos días antes de que se
// agote el calendario cargado hay que empezar a avisar en consola.
export const DIAS_AVISO_VENCIMIENTO_CALENDARIO = 21;

const ZONA_CORDOBA = 'America/Argentina/Cordoba';
const MS_POR_DIA = 24 * 60 * 60 * 1000;

// Convierte un instante a su fecha CIVIL en Córdoba, representada como
// medianoche UTC de ese mismo día — así se puede restar contra las fechas
// de FECHAS_REPARTO_COLEGIO (también medianoche UTC) sin que un huso
// horario corra el día.
function fechaCivilUTC(instante: Date): Date {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_CORDOBA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(instante)
    .split('-')
    .map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

// Primera fecha del calendario CFC tal que fecha − hoy ≥ minDias días
// calendario (comparando fechas civiles en Córdoba, sin hora). `hoy` debe
// venir del server (nunca del reloj del navegador). null si ninguna
// fecha del calendario deja suficiente margen de producción.
export function proximoRepartoColegio(
  hoy: Date,
  fechas: readonly string[] = FECHAS_VIAJE_COLEGIO,
  minDias: number = DIAS_MINIMOS_PRODUCCION
): Date | null {
  const hoyCivil = fechaCivilUTC(hoy);
  for (const f of fechas) {
    const fecha = new Date(`${f}T00:00:00Z`);
    const diffDias = Math.round((fecha.getTime() - hoyCivil.getTime()) / MS_POR_DIA);
    if (diffDias >= minDias) return fecha;
  }
  return null;
}

// C3 (14-nov): avisa en la consola del SERVER cuando falten ≤21 días
// para la ÚLTIMA fecha cargada en `fechas` — para que alguien cargue el
// tramo siguiente a tiempo. No inventa fechas nuevas: eso lo decide el
// desarrollador con el calendario real del Colegio. Pensado para llamarse
// una vez por request desde la página del checkout (server component),
// nunca desde el cliente.
export function advertirSiCalendarioPorVencer(
  hoy: Date,
  fechas: readonly string[] = FECHAS_VIAJE_COLEGIO
): void {
  const ultima = fechas[fechas.length - 1];
  if (!ultima) return;
  const hoyCivil = fechaCivilUTC(hoy);
  const fechaUltima = new Date(`${ultima}T00:00:00Z`);
  const diasRestantes = Math.round((fechaUltima.getTime() - hoyCivil.getTime()) / MS_POR_DIA);
  if (diasRestantes <= DIAS_AVISO_VENCIMIENTO_CALENDARIO) {
    const [anio, mes, dia] = ultima.split('-');
    console.warn(
      `Calendario del Colegio vence el ${dia}/${mes}/${anio}: cargar el tramo siguiente en src/lib/colegioFechas.ts`
    );
  }
}

// "martes 13 de octubre" — día de la semana + día + mes, en minúsculas.
export function fechaRepartoTexto(d: Date): string {
  const diaSemana = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', weekday: 'long' }).format(d);
  const diaMes = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(d);
  return `${diaSemana} ${diaMes}`.toLowerCase();
}

// "Hoy" para el calendario del Colegio: siempre el reloj del server,
// salvo el override `?hoy=2026-09-23` para probar — y ese override SOLO
// funciona fuera de producción, nunca en el sitio real.
export function resolverHoy(hoyQueryParam: string | undefined): Date {
  const esProduccion = process.env.VERCEL_ENV === 'production';
  if (!esProduccion && hoyQueryParam && /^\d{4}-\d{2}-\d{2}$/.test(hoyQueryParam)) {
    const d = new Date(`${hoyQueryParam}T12:00:00-03:00`);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

// Suma `n` días hábiles (sin sábados, domingos ni feriados) a una fecha ISO.
export function sumarDiasHabilesColegio(
  fechaIso: string,
  n: number,
  feriados: readonly string[] = FERIADOS_COLEGIO,
): string {
  let d = new Date(`${fechaIso}T00:00:00Z`);
  let restantes = n;
  while (restantes > 0) {
    d = new Date(d.getTime() + MS_POR_DIA);
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6 && !feriados.includes(d.toISOString().slice(0, 10))) restantes--;
  }
  return d.toISOString().slice(0, 10);
}

// Entrega prometida al paciente de un pedido por Colegio que va en el viaje
// `viaje` (medianoche UTC): el 3.er día hábil después del viaje.
export function entregaPacienteColegio(viaje: Date, feriados: readonly string[] = FERIADOS_COLEGIO): Date {
  const iso = sumarDiasHabilesColegio(viaje.toISOString().slice(0, 10), DIAS_HABILES_ENTREGA_COLEGIO, feriados);
  return new Date(`${iso}T00:00:00Z`);
}

// "Sale con el reparto del Colegio el jueves 10 de diciembre y llega a la
// farmacia de tu localidad a más tardar el martes 15 de diciembre."
export function textoLlegadaColegio(viaje: Date): { viaje: string; entrega: string; frase: string } {
  const v = fechaRepartoTexto(viaje);
  const e = fechaRepartoTexto(entregaPacienteColegio(viaje));
  return {
    viaje: v,
    entrega: e,
    frase: `Sale con el reparto del Colegio el ${v} y llega a la farmacia de tu localidad a más tardar el ${e}.`,
  };
}
