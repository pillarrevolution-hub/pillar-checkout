import test from 'node:test';
import assert from 'node:assert/strict';
import { envioOferta, ofertaVigente, preciosOferta, textoMomento, totalOferta, vencimientoPreferencia } from '../oferta.ts';

const VENCE = '2026-12-22T20:30:00.000Z'; // martes 22, 17:30 en Córdoba

test('vigente hasta el instante del vencimiento, nunca con un dato roto', () => {
  assert.equal(ofertaVigente({ vence: VENCE }, new Date('2026-12-22T20:29:59Z')), true);
  assert.equal(ofertaVigente({ vence: VENCE }, new Date(VENCE)), false);
  assert.equal(ofertaVigente({ vence: 'x' }, new Date()), false);
  assert.equal(ofertaVigente(undefined, new Date()), false);
});

test('dentro de las 24 h: 20% y 5% sobre la lista', () => {
  const p = preciosOferta(85000, true);
  assert.deepEqual([p.lista, p.contado, p.cuotas, p.cuota], [100000, 80000, 95000, 31667]);
});

test('después: 10% y cuotas al precio original', () => {
  const p = preciosOferta(85000, false);
  assert.deepEqual([p.contado, p.cuotas], [90000, 100000]);
});

test('el envío se cobra solo pasadas las 24 h y a domicilio', () => {
  assert.equal(envioOferta(true, 'envio'), 0);
  assert.equal(envioOferta(false, 'retiro'), 0);
  assert.equal(envioOferta(false, 'envio'), 8000);
  assert.equal(totalOferta(85000, false, 'contado', 'envio'), 98000);
  assert.equal(totalOferta(85000, false, 'cuotas', 'envio'), 108000);
  assert.equal(totalOferta(85000, true, 'contado', null), 80000);
});

test('el momento se dice en hora de Córdoba', () => {
  assert.equal(textoMomento(VENCE, new Date('2026-12-22T12:00:00Z')), 'hoy a las 17:30');
  assert.equal(textoMomento(VENCE, new Date('2026-12-21T20:30:00Z')), 'mañana a las 17:30');
  assert.equal(textoMomento(VENCE, new Date('2026-12-20T20:30:00Z')), 'el martes 22 a las 17:30');
  // 23:30 de Córdoba ya es el día siguiente en UTC
  assert.equal(textoMomento('2026-12-23T02:30:00Z', new Date('2026-12-22T12:00:00Z')), 'hoy a las 23:30');
});

test('Mercado Pago deja una hora de gracia', () => {
  assert.equal(vencimientoPreferencia(VENCE), '2026-12-22T18:30:00.000-03:00');
});
