import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  proximoRepartoColegio,
  fechaRepartoTexto,
  advertirSiCalendarioPorVencer,
  FECHAS_REPARTO_COLEGIO,
  DIAS_MINIMOS_PRODUCCION,
  DIAS_AVISO_VENCIMIENTO_CALENDARIO,
} from '../colegioFechas.ts';

// "hoy" siempre al mediodía en Córdoba (-03:00) para que la fecha civil
// del test sea inequívoca, sin importar en qué huso corra `node --test`.
function hoyCordoba(fechaIso: string): Date {
  return new Date(`${fechaIso}T12:00:00-03:00`);
}

test('18 días de margen — cae en la primera fecha del calendario', () => {
  const r = proximoRepartoColegio(hoyCordoba('2026-09-10'));
  assert.equal(r?.toISOString().slice(0, 10), '2026-09-28');
});

test('justo 5 días (el mínimo) — todavía cuenta', () => {
  const r = proximoRepartoColegio(hoyCordoba('2026-09-23'));
  assert.equal(r?.toISOString().slice(0, 10), '2026-09-28');
});

test('4 días — no alcanza, salta a la siguiente fecha', () => {
  const r = proximoRepartoColegio(hoyCordoba('2026-09-24'));
  assert.equal(r?.toISOString().slice(0, 10), '2026-10-13');
});

test('justo 5 días contra la segunda fecha', () => {
  const r = proximoRepartoColegio(hoyCordoba('2026-10-08'));
  assert.equal(r?.toISOString().slice(0, 10), '2026-10-13');
});

test('4 días contra la segunda fecha — salta a la tercera', () => {
  const r = proximoRepartoColegio(hoyCordoba('2026-10-09'));
  assert.equal(r?.toISOString().slice(0, 10), '2026-10-27');
});

test('justo 5 días contra la última fecha del calendario', () => {
  const r = proximoRepartoColegio(hoyCordoba('2026-12-23'));
  assert.equal(r?.toISOString().slice(0, 10), '2026-12-28');
});

test('4 días contra la última fecha — sin fecha siguiente, null', () => {
  const r = proximoRepartoColegio(hoyCordoba('2026-12-24'));
  assert.equal(r, null);
});

test('después de la última fecha del calendario — null', () => {
  const r = proximoRepartoColegio(hoyCordoba('2026-12-29'));
  assert.equal(r, null);
});

// C3 (14-nov): sin fecha disponible, la caja del Paso 1 muestra "Te
// confirmamos la fecha de llegada por WhatsApp" en vez de quedar vacía o
// bloquear — fecha usada para probarlo a mano con ?hoy=2026-12-27 (fuera
// de producción) contra el checkout real.
test('sin fecha disponible (2026-12-27, 1 día de margen contra la última) — null, mismo caso usado para QA manual con ?hoy=', () => {
  const r = proximoRepartoColegio(hoyCordoba('2026-12-27'));
  assert.equal(r, null);
});

test('el mismo día de una fecha del calendario, a las 23:59 en Córdoba — no cuenta ese día', () => {
  const hoy = new Date('2026-10-13T23:59:00-03:00');
  const r = proximoRepartoColegio(hoy);
  assert.equal(r?.toISOString().slice(0, 10), '2026-10-27');
});

test('fechaRepartoTexto: día de la semana + día + mes, en minúsculas, sin coma', () => {
  assert.equal(fechaRepartoTexto(new Date('2026-10-13T00:00:00Z')), 'martes 13 de octubre');
  assert.equal(fechaRepartoTexto(new Date('2026-09-28T00:00:00Z')), 'lunes 28 de septiembre');
});

test('FECHAS_REPARTO_COLEGIO y DIAS_MINIMOS_PRODUCCION quedan como se definieron', () => {
  assert.deepEqual(FECHAS_REPARTO_COLEGIO, [
    '2026-09-28',
    '2026-10-13',
    '2026-10-27',
    '2026-11-11',
    '2026-11-25',
    '2026-12-10',
    '2026-12-28',
  ]);
  assert.equal(DIAS_MINIMOS_PRODUCCION, 5);
  assert.equal(DIAS_AVISO_VENCIMIENTO_CALENDARIO, 21);
});

// C3 (14-nov): aviso de mantenimiento en consola cuando falten ≤21 días
// para la última fecha cargada (hoy: 2026-12-28) — para que alguien
// cargue el tramo siguiente a tiempo, sin esperar a que el calendario se
// quede sin fechas.
test('advertirSiCalendarioPorVencer: a 22 días de la última fecha — todavía no avisa', (t) => {
  const warn = t.mock.method(console, 'warn');
  advertirSiCalendarioPorVencer(hoyCordoba('2026-12-06'));
  assert.equal(warn.mock.calls.length, 0);
});

test('advertirSiCalendarioPorVencer: justo a 21 días (el límite) — avisa con el texto exacto', (t) => {
  const warn = t.mock.method(console, 'warn');
  advertirSiCalendarioPorVencer(hoyCordoba('2026-12-07'));
  assert.equal(warn.mock.calls.length, 1);
  assert.equal(
    warn.mock.calls[0].arguments[0],
    'Calendario del Colegio vence el 28/12/2026: cargar el tramo siguiente en src/lib/colegioFechas.ts'
  );
});

test('advertirSiCalendarioPorVencer: después de vencido el calendario — sigue avisando', (t) => {
  const warn = t.mock.method(console, 'warn');
  advertirSiCalendarioPorVencer(hoyCordoba('2027-01-15'));
  assert.equal(warn.mock.calls.length, 1);
});

import { entregaPacienteColegio, textoLlegadaColegio, FECHAS_VIAJE_COLEGIO, FERIADOS_COLEGIO } from '../colegioFechas.ts';
import { existsSync, readFileSync } from 'node:fs';

const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);

test('regla del Colegio: viaje jue 10/12 → entrega prometida mar 15/12', () => {
  assert.equal(entregaPacienteColegio(dia('2026-12-10')).toISOString().slice(0, 10), '2026-12-15');
  assert.equal(entregaPacienteColegio(dia('2026-12-28')).toISOString().slice(0, 10), '2026-12-31');
  assert.equal(entregaPacienteColegio(dia('2026-11-25')).toISOString().slice(0, 10), '2026-11-30');
});

test('texto del paso Colegio: sale con el reparto … y llega a más tardar …', () => {
  assert.equal(
    textoLlegadaColegio(dia('2026-12-10')).frase,
    'Sale con el reparto del Colegio el jueves 10 de diciembre y llega a la farmacia de tu localidad a más tardar el martes 15 de diciembre.',
  );
});

// Las dos copias del calendario (Malvinas y checkout) tienen que ser iguales.
// Si el repo de Malvinas no está al lado (ej. build en Vercel) el test se saltea.
test('calendario y feriados iguales a los de Malvinas (src/lib/colegioEntregas.ts)', (t) => {
  const candidatos = [
    process.env.MALVINAS_COLEGIO_ENTREGAS,
    '../src/lib/colegioEntregas.ts',
    '../Malvinasv4/src/lib/colegioEntregas.ts',
    '../../Malvinasv4/src/lib/colegioEntregas.ts',
  ].filter((p): p is string => !!p);
  const ruta = candidatos.find((p) => existsSync(p));
  if (!ruta) { t.skip('no se encontró colegioEntregas.ts de Malvinas'); return; }
  const src = readFileSync(ruta, 'utf8');
  const lista = (...nombres: string[]) => {
    const m = nombres.map((n) => src.match(new RegExp(`${n}[^=]*=\\s*\\[([^\\]]*)\\]`))).find(Boolean);
    assert.ok(m, `no se encontró ${nombres.join('/')} en Malvinas`);
    return Array.from(m[1].matchAll(/'(\d{4}-\d{2}-\d{2})'/g)).map((x) => x[1]);
  };
  assert.deepEqual(lista('FECHAS_VIAJE_COLEGIO', 'FECHAS_ENTREGA_COLEGIO'), [...FECHAS_VIAJE_COLEGIO]);
  assert.deepEqual(lista('FERIADOS'), [...FERIADOS_COLEGIO]);
});
