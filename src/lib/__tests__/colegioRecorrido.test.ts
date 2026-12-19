import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paradaRecorrido, llegadaColegio, oficialDesdeRecorrido, esComienzoDeNombreRecorrido, RECORRIDO_COLEGIO, ALIAS_RECORRIDO } from '../colegioRecorrido.ts';
import { existsSync, readFileSync } from 'node:fs';
import {
  viajesEstimados,
  esViajeEstimado,
  proximoRepartoColegio,
  sumarDiasHabilesColegio,
  FECHAS_VIAJE_COLEGIO,
  FERIADOS_COLEGIO,
  VIAJES_CONFIRMADOS,
} from '../colegioFechas.ts';
import { normalizarLocalidad } from '../envios.ts';

const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);

test('viaje jue 10/12 → día 1 vie 11/12, día 2 lun 14/12, día 3 mar 15/12', () => {
  assert.equal(sumarDiasHabilesColegio('2026-12-10', 1), '2026-12-11');
  assert.equal(sumarDiasHabilesColegio('2026-12-10', 2), '2026-12-14');
  assert.equal(sumarDiasHabilesColegio('2026-12-10', 3), '2026-12-15');
});

test('día por localidad (camioneta y día del recorrido)', () => {
  assert.deepEqual(paradaRecorrido('Villa Dolores'), { camioneta: 'Dante', dia: 1 });
  assert.deepEqual(paradaRecorrido('Jesús María'), { camioneta: 'Héctor', dia: 2 });
  assert.deepEqual(paradaRecorrido('Almafuerte'), { camioneta: 'Hugo', dia: 3 });
  assert.deepEqual(paradaRecorrido('Mattaldi'), { camioneta: 'Luciano', dia: 1 });
});

test('localidad repetida → día MÁS TARDÍO', () => {
  assert.equal(paradaRecorrido('Villa María')?.dia, 2);
  assert.equal(paradaRecorrido('Villa Carlos Paz')?.dia, 3);
  assert.equal(paradaRecorrido('Hernando')?.dia, 2);
  assert.equal(paradaRecorrido('Unquillo')?.dia, 3);
  assert.equal(paradaRecorrido('Salsipuedes')?.dia, 3);
  assert.deepEqual(paradaRecorrido('Río Segundo'), { camioneta: 'Cristian', dia: 3 });
});

test('match normalizado: sin tildes, mayúsculas ni puntuación', () => {
  assert.deepEqual(paradaRecorrido('VILLA DOLORES'), { camioneta: 'Dante', dia: 1 });
  assert.deepEqual(paradaRecorrido('  rio  cuarto '), { camioneta: 'Luciano', dia: 2 });
  assert.deepEqual(paradaRecorrido('Deán Funes.'), { camioneta: 'Héctor', dia: 2 });
});

test('alias: nombre oficial del autocompletar o forma común → recorrido', () => {
  assert.equal(paradaRecorrido('Carlos Paz')?.dia, 3);
  assert.deepEqual(paradaRecorrido('Hipólito Bouchard'), { camioneta: 'Hugo', dia: 1 });
  assert.deepEqual(paradaRecorrido('Costasacate'), { camioneta: 'Dante', dia: 2 });
  assert.deepEqual(paradaRecorrido('San Marcos Sierra'), { camioneta: 'Dante', dia: 1 });
  assert.deepEqual(paradaRecorrido('Villa Río Icho Cruz'), { camioneta: 'Dante', dia: 3 });
  assert.deepEqual(paradaRecorrido('Corral de Bustos-Ifflinger'), { camioneta: 'Cristian', dia: 1 });
  assert.deepEqual(paradaRecorrido('Anisacate'), { camioneta: 'Luciano', dia: 3 });
});

test('todo alias apunta a una localidad que está en el recorrido', () => {
  for (const [alias, destino] of Object.entries(ALIAS_RECORRIDO)) {
    assert.ok(paradaRecorrido(destino), `${alias} → ${destino} no está en el recorrido`);
  }
  const todos = Object.values(RECORRIDO_COLEGIO).flatMap((d) => [...d[1], ...d[2], ...d[3]]);
  assert.ok(todos.every((l) => normalizarLocalidad(l).length > 0));
});

test('localidad desconocida o vacía → null', () => {
  assert.equal(paradaRecorrido('Córdoba'), null);
  assert.equal(paradaRecorrido('Rosario'), null);
  assert.equal(paradaRecorrido(''), null);
});

test('llegada: en el recorrido → fecha de su día, sin "a más tardar"', () => {
  const l = llegadaColegio(dia('2026-12-10'), 'Jesús María');
  assert.equal(l.entregaIso, '2026-12-14');
  assert.equal(l.estimada, false);
  assert.equal(l.titulo, 'Llega a la farmacia de tu localidad el lunes 14 de diciembre.');
  assert.equal(
    l.nota,
    'Llega por Colegio: sale con el reparto del jueves 10 de diciembre · camioneta Héctor, día 2 · llega a la farmacia el lunes 14 de diciembre',
  );
});

test('llegada: fuera del recorrido → día 3, "a más tardar" (como antes)', () => {
  const l = llegadaColegio(dia('2026-12-10'), 'Córdoba');
  assert.equal(l.entregaIso, '2026-12-15');
  assert.equal(l.parada, null);
  assert.equal(l.titulo, 'Llega a la farmacia de tu localidad a más tardar el martes 15 de diciembre.');
  assert.ok(l.nota.includes('localidad fuera del recorrido'));
});

test('estimadas: 12/3/2027 y 29/3/2027 después del último confirmado (25/2)', () => {
  const est = viajesEstimados();
  assert.deepEqual(est.slice(0, 2), ['2027-03-12', '2027-03-29']);
  assert.equal(esViajeEstimado('2026-12-28'), false);
  assert.equal(esViajeEstimado(dia('2027-01-12')), false);
  assert.equal(esViajeEstimado(dia('2027-02-25')), false);
  assert.equal(esViajeEstimado(dia('2027-03-12')), true);
  assert.deepEqual(FECHAS_VIAJE_COLEGIO.slice(0, VIAJES_CONFIRMADOS.length), [...VIAJES_CONFIRMADOS]);
  assert.ok(est[est.length - 1] <= '2028-01-03');
});

test('estimadas: fin de semana o feriado se corre al siguiente hábil, sin arrastrar', () => {
  const est = viajesEstimados();
  // 12/3 + 15 = sáb 27/3 → lun 29/3; la siguiente se cuenta desde el 27/3: dom 11/4 → lun 12/4.
  assert.ok(est.includes('2027-03-29'));
  assert.ok(est.includes('2027-04-12'));
  assert.ok(!est.includes('2027-03-27'));
  for (const v of est) {
    const dow = dia(v).getUTCDay();
    assert.ok(dow !== 0 && dow !== 6 && !FERIADOS_COLEGIO.includes(v), v);
  }
  assert.deepEqual(viajesEstimados(['2027-01-12'], '2027-01-31', ['2027-01-27']), ['2027-01-28']);
});

test('llegada con viaje confirmado de enero: sin "(fecha estimada)"', () => {
  // Hoy 2026-12-24: el 28/12 ya no da 5 días → viaje real mar 12/1/2027 (calendario del 19-dic).
  const viaje = proximoRepartoColegio(new Date('2026-12-24T12:00:00-03:00'));
  assert.equal(viaje?.toISOString().slice(0, 10), '2027-01-12');
  const l = llegadaColegio(viaje!, 'Villa Dolores');
  assert.equal(l.estimada, false);
  assert.equal(l.entregaIso, '2027-01-13');
  assert.ok(!l.titulo.includes('estimada'));
});

test('llegada con viaje estimado: "(fecha estimada)" en el título y en la nota', () => {
  // Hoy 2027-02-21: el 25/2 ya no da 5 días → viaje estimado vie 12/3/2027.
  const viaje = proximoRepartoColegio(new Date('2027-02-21T12:00:00-03:00'));
  assert.equal(viaje?.toISOString().slice(0, 10), '2027-03-12');
  const l = llegadaColegio(viaje!, 'Villa Dolores');
  assert.equal(l.estimada, true);
  assert.equal(l.entregaIso, '2027-03-15');
  assert.equal(l.titulo, 'Llega a la farmacia de tu localidad el lunes 15 de marzo (fecha estimada).');
  assert.equal(l.entrega, 'lunes 15 de marzo (fecha estimada)');
  assert.ok(l.nota.includes('(fecha estimada)'));
  assert.ok(l.nota.includes('camioneta Dante, día 1'));
});

test('feriados 2027 en los días de reparto: viaje vie 5/2 → día 1 y 2 saltan carnaval (8 y 9/2)', () => {
  assert.equal(sumarDiasHabilesColegio('2027-02-05', 1), '2027-02-10');
  assert.equal(sumarDiasHabilesColegio('2027-02-05', 3), '2027-02-12');
});

// Tomi (02-dic): San Marcos Sud = "San Marcos" de la lista oficial, y NUNCA se
// confunde con San Marcos Sierras ("San Marcos Sierra" en la lista).
test('San Marcos Sud ≠ San Marcos Sierras en el recorrido', () => {
  assert.deepEqual(paradaRecorrido('San Marcos Sud'), { camioneta: 'Cristian', dia: 2 });
  assert.deepEqual(paradaRecorrido('San Marcos'), { camioneta: 'Cristian', dia: 2 });
  assert.deepEqual(paradaRecorrido('San Marcos Sierras'), { camioneta: 'Dante', dia: 1 });
  assert.deepEqual(paradaRecorrido('San Marcos Sierra'), { camioneta: 'Dante', dia: 1 });
});

test('San Marcos Sud ≠ San Marcos Sierras en el autocompletar del Colegio', () => {
  const lista = ['San Marcos', 'San Marcos Sierra', 'Hipólito Bouchard', 'Villa Dolores'];
  assert.equal(oficialDesdeRecorrido('San Marcos Sud', lista), 'San Marcos');
  assert.equal(oficialDesdeRecorrido('san marcos sud', lista), 'San Marcos');
  assert.equal(oficialDesdeRecorrido('San Marcos Sierras', lista), 'San Marcos Sierra');
  assert.equal(oficialDesdeRecorrido('Buchardo', lista), 'Hipólito Bouchard');
  assert.equal(oficialDesdeRecorrido('Villa Dolores', lista), null); // ya es oficial: lo resuelve el match exacto
  assert.equal(oficialDesdeRecorrido('San Marcos Sud', ['San Marcos Sierra']), null); // sin "San Marcos" en la lista, no inventa
});

test('Villa Caeiro y Jovita (sumadas a la lista de Malvinas) y San Nicolás → Olivares de San Nicolás', () => {
  assert.deepEqual(paradaRecorrido('Villa Caeiro'), { camioneta: 'Dante', dia: 1 });
  assert.deepEqual(paradaRecorrido('Jovita'), { camioneta: 'Luciano', dia: 1 });
  assert.deepEqual(paradaRecorrido('Olivares de San Nicolás'), { camioneta: 'Dante', dia: 3 });
});

// Si el repo de Malvinas está al lado, todas las localidades del recorrido
// tienen que poder elegirse en el autocompletar (lista LOCALIDADES_CORDOBA),
// directo o por alias.
test('todas las localidades del recorrido están en la lista de Malvinas (directo o por alias)', (t) => {
  const ruta = ['../src/lib/localidadesCordoba.ts', '../Malvinasv4/src/lib/localidadesCordoba.ts'].find((p) => existsSync(p));
  if (!ruta) { t.skip('no se encontró localidadesCordoba.ts de Malvinas'); return; }
  const lista = Array.from(readFileSync(ruta, 'utf8').matchAll(/^\s+"([^"]+)",$/gm)).map((m) => m[1]);
  const norm = new Set(lista.map(normalizarLocalidad));
  const faltan = Object.values(RECORRIDO_COLEGIO)
    .flatMap((d) => [...d[1], ...d[2], ...d[3]])
    .filter((l) => !norm.has(normalizarLocalidad(l)) && !oficialDesdeRecorrido(l, lista));
  assert.deepEqual(Array.from(new Set(faltan)), []);
});

test('mientras escribe "San Marcos S…" no se adivina (puede ser Sud o Sierras)', () => {
  assert.equal(esComienzoDeNombreRecorrido('San Marcos S'), true);
  assert.equal(esComienzoDeNombreRecorrido('San Marcos Si'), true);
  assert.equal(esComienzoDeNombreRecorrido('San Marcos Sud'), false);
  assert.equal(esComienzoDeNombreRecorrido('Villa Dol'), false);
});
