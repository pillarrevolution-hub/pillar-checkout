const MS_POR_DIA = 24 * 60 * 60 * 1000;

// Calendario del Colegio de Farmacéuticos de Córdoba.
// TODO: pasar a ⚙️ Cotizador de Malvinas (checkout-data).
//
// REGLA (Tomi, 28-nov): estas fechas son el DÍA QUE EL COLEGIO SALE DE VIAJE,
// no el día que el pedido llega al paciente. Las camionetas del Colegio
// reparten en las farmacias del interior en los 3 días hábiles siguientes
// ("día 1/2/3" del recorrido, ver colegioRecorrido.ts).
//
// CÓMO SE ACTUALIZA (02-dic): VIAJES_CONFIRMADOS tiene SOLO las fechas reales
// que pasó el Colegio. Después de la última confirmada, viajesEstimados()
// inventa un viaje cada 15 días (corrido al siguiente día hábil si cae
// sábado, domingo o feriado) hasta ESTIMAR_HASTA. Cuando lleguen las fechas
// reales de 2027, se agregan acá abajo y las estimadas se corren solas: no
// hay que tocar nada más. Si el viaje que le toca al paciente es estimado,
// el checkout lo muestra como "(fecha estimada)".
//
// Copia idéntica en Malvinas (src/lib/colegioEntregas.ts): hay un test en cada
// repo que falla si los viajes (confirmados y estimados) o los feriados difieren.
export const VIAJES_CONFIRMADOS: readonly string[] = [
  '2026-09-28',
  '2026-10-13',
  '2026-10-27',
  '2026-11-11',
  '2026-11-25',
  '2026-12-10',
  '2026-12-17', // viaje extra, avisado por el Colegio el 15-dic (jue o vie, se cargó jueves)
  '2026-12-28',
  // Calendario dic-2026 → feb-2027 pasado por el Colegio (19-dic).
  '2027-01-12',
  '2027-01-26',
  '2027-02-11',
  '2027-02-25',
];

// Feriados nacionales (mismos que Malvinas). 2027: Ley 27.399; los
// trasladables (Güemes 21/6, San Martín 16/8, Diversidad 11/10) están
// calculados con la regla de la ley — revisar cuando salga el decreto
// oficial del año. No incluye días no laborables (Jueves Santo, puentes).
export const FERIADOS_COLEGIO: readonly string[] = [
  '2026-11-23', '2026-12-08', '2026-12-25',
  '2027-01-01', '2027-02-08', '2027-02-09', '2027-03-24', '2027-03-26',
  '2027-04-02', '2027-05-01', '2027-05-25', '2027-06-20', '2027-06-21',
  '2027-07-09', '2027-08-16', '2027-10-11', '2027-11-20', '2027-12-08',
  '2027-12-25',
];

export const DIAS_ENTRE_VIAJES_ESTIMADOS = 15;
export const ESTIMAR_HASTA = '2027-12-31';

// Primer día hábil a partir de `fechaIso` (inclusive).
export function proximoDiaHabilColegio(fechaIso: string, feriados: readonly string[] = FERIADOS_COLEGIO): string {
  let d = new Date(`${fechaIso}T00:00:00Z`);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6 || feriados.includes(d.toISOString().slice(0, 10))) {
    d = new Date(d.getTime() + MS_POR_DIA);
  }
  return d.toISOString().slice(0, 10);
}

// Viajes estimados después del último confirmado: cada uno se cuenta 15 días
// desde la estimación ANTERIOR sin correr (28/12 → 12/1 → 27/1 → …) y
// después se corre al siguiente día hábil si hace falta.
export function viajesEstimados(
  confirmados: readonly string[] = VIAJES_CONFIRMADOS,
  hasta: string = ESTIMAR_HASTA,
  feriados: readonly string[] = FERIADOS_COLEGIO,
): string[] {
  const ultima = confirmados[confirmados.length - 1];
  if (!ultima) return [];
  const out: string[] = [];
  let base = new Date(`${ultima}T00:00:00Z`);
  for (;;) {
    base = new Date(base.getTime() + DIAS_ENTRE_VIAJES_ESTIMADOS * MS_POR_DIA);
    const iso = base.toISOString().slice(0, 10);
    if (iso > hasta) break;
    out.push(proximoDiaHabilColegio(iso, feriados));
  }
  return out;
}

// Todos los viajes: confirmados + estimados.
export const FECHAS_VIAJE_COLEGIO: readonly string[] = [...VIAJES_CONFIRMADOS, ...viajesEstimados()];

// Alias de compatibilidad (nombre viejo).
export const FECHAS_REPARTO_COLEGIO = FECHAS_VIAJE_COLEGIO;

export function esViajeEstimado(viaje: Date | string, confirmados: readonly string[] = VIAJES_CONFIRMADOS): boolean {
  const iso = typeof viaje === 'string' ? viaje.slice(0, 10) : viaje.toISOString().slice(0, 10);
  return !confirmados.includes(iso);
}

export const DIAS_HABILES_ENTREGA_COLEGIO = 3;

export const DIAS_MINIMOS_PRODUCCION = 5;

// C3 (14-nov): aviso de mantenimiento — cuántos días antes de que se
// agote el calendario cargado hay que empezar a avisar en consola.
export const DIAS_AVISO_VENCIMIENTO_CALENDARIO = 21;

const ZONA_CORDOBA = 'America/Argentina/Cordoba';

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
  fechas: readonly string[] = VIAJES_CONFIRMADOS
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
