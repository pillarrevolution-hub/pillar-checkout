import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  proximoRepartoColegio,
  fechaRepartoTexto,
  advertirSiCalendarioPorVencer,
  FECHAS_REPARTO_COLEGIO,
  VIAJES_CONFIRMADOS,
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

test('justo 5 días contra una fecha confirmada', () => {
  const r = proximoRepartoColegio(hoyCordoba('2026-12-23'));
  assert.equal(r?.toISOString().slice(0, 10), '2026-12-28');
});

test('calendario del 19-dic: después del 28/12 vienen los viajes reales de enero y febrero', () => {
  assert.equal(proximoRepartoColegio(hoyCordoba('2026-12-24'), VIAJES_CONFIRMADOS)?.toISOString().slice(0, 10), '2027-01-12');
  assert.equal(proximoRepartoColegio(hoyCordoba('2027-01-08'), VIAJES_CONFIRMADOS)?.toISOString().slice(0, 10), '2027-01-26');
  assert.equal(proximoRepartoColegio(hoyCordoba('2027-01-22'), VIAJES_CONFIRMADOS)?.toISOString().slice(0, 10), '2027-02-11');
  assert.equal(proximoRepartoColegio(hoyCordoba('2027-02-07'), VIAJES_CONFIRMADOS)?.toISOString().slice(0, 10), '2027-02-25');
});

test('4 días contra la última confirmada — solo con las confirmadas, null', () => {
  const r = proximoRepartoColegio(hoyCordoba('2027-02-21'), VIAJES_CONFIRMADOS);
  assert.equal(r, null);
});

test('después de la última confirmada — solo con las confirmadas, null', () => {
  const r = proximoRepartoColegio(hoyCordoba('2027-02-26'), VIAJES_CONFIRMADOS);
  assert.equal(r, null);
});

test('después de la última confirmada — con el calendario completo cae en la estimada del 12/3/2027', () => {
  assert.equal(proximoRepartoColegio(hoyCordoba('2027-02-21'))?.toISOString().slice(0, 10), '2027-03-12');
  assert.equal(proximoRepartoColegio(hoyCordoba('2027-03-08'))?.toISOString().slice(0, 10), '2027-03-29');
});

// C3 (14-nov): sin fecha disponible, la caja del Paso 1 muestra "Te
// confirmamos la fecha de llegada por WhatsApp" en vez de quedar vacía o
// bloquear — fecha usada para probarlo a mano con ?hoy=2026-12-27 (fuera
// de producción) contra el checkout real.
test('sin fecha disponible (después de la última estimada de 2027) — null, mismo caso usado para QA manual con ?hoy=2028-01-10', () => {
  const r = proximoRepartoColegio(hoyCordoba('2028-01-10'));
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

test('VIAJES_CONFIRMADOS y DIAS_MINIMOS_PRODUCCION quedan como se definieron', () => {
  assert.deepEqual(FECHAS_REPARTO_COLEGIO.slice(0, VIAJES_CONFIRMADOS.length), [...VIAJES_CONFIRMADOS]);
  assert.deepEqual(VIAJES_CONFIRMADOS, [
    '2026-09-28',
    '2026-10-13',
    '2026-10-27',
    '2026-11-11',
    '2026-11-25',
    '2026-12-10',
    '2026-12-17',
    '2026-12-28',
    '2027-01-12',
    '2027-01-26',
    '2027-02-11',
    '2027-02-25',
  ]);
  assert.equal(DIAS_MINIMOS_PRODUCCION, 5);
  assert.equal(DIAS_AVISO_VENCIMIENTO_CALENDARIO, 21);
});

// C3 (14-nov): aviso de mantenimiento en consola cuando falten ≤21 días
// para la última fecha cargada (hoy: 2027-02-25) — para que alguien
// cargue el tramo siguiente a tiempo, sin esperar a que el calendario se
// quede sin fechas.
test('advertirSiCalendarioPorVencer: a 22 días de la última fecha — todavía no avisa', (t) => {
  const warn = t.mock.method(console, 'warn');
  advertirSiCalendarioPorVencer(hoyCordoba('2027-02-03'));
  assert.equal(warn.mock.calls.length, 0);
});

test('advertirSiCalendarioPorVencer: justo a 21 días (el límite) — avisa con el texto exacto', (t) => {
  const warn = t.mock.method(console, 'warn');
  advertirSiCalendarioPorVencer(hoyCordoba('2027-02-04'));
  assert.equal(warn.mock.calls.length, 1);
  assert.equal(
    warn.mock.calls[0].arguments[0],
    'Calendario del Colegio vence el 25/02/2027: cargar el tramo siguiente en src/lib/colegioFechas.ts'
  );
});

test('advertirSiCalendarioPorVencer: después de vencido el calendario — sigue avisando', (t) => {
  const warn = t.mock.method(console, 'warn');
  advertirSiCalendarioPorVencer(hoyCordoba('2027-03-15'));
  assert.equal(warn.mock.calls.length, 1);
});

import { entregaPacienteColegio, FECHAS_VIAJE_COLEGIO, FERIADOS_COLEGIO } from '../colegioFechas.ts';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);

test('regla del Colegio: viaje jue 10/12 → entrega prometida mar 15/12', () => {
  assert.equal(entregaPacienteColegio(dia('2026-12-10')).toISOString().slice(0, 10), '2026-12-15');
  assert.equal(entregaPacienteColegio(dia('2026-12-28')).toISOString().slice(0, 10), '2026-12-31');
  assert.equal(entregaPacienteColegio(dia('2026-11-25')).toISOString().slice(0, 10), '2026-11-30');
});

// Las dos copias del calendario (Malvinas y checkout) tienen que ser iguales.
// Si el repo de Malvinas no está al lado (ej. build en Vercel) el test se saltea.
test('calendario y feriados iguales a los de Malvinas (src/lib/colegioEntregas.ts)', async (t) => {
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
  assert.deepEqual(lista('VIAJES_CONFIRMADOS'), [...VIAJES_CONFIRMADOS]);
  assert.deepEqual(lista('FERIADOS'), [...FERIADOS_COLEGIO]);
  // Las estimadas también tienen que coincidir (misma regla en los dos repos).
  const malvinas = await import(resolve(ruta));
  assert.deepEqual([...malvinas.FECHAS_VIAJE_COLEGIO], [...FECHAS_VIAJE_COLEGIO]);
});
