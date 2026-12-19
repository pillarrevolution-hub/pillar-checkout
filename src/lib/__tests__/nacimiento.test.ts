import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatearNacimientoTipeo, parsearNacimiento, isoANacimiento, hoyCordobaISO } from '../nacimiento.ts';

const HOY = '2026-12-19';

test('formatearNacimientoTipeo pone las barras solas', () => {
  assert.equal(formatearNacimientoTipeo('1'), '1');
  assert.equal(formatearNacimientoTipeo('100'), '10/0');
  assert.equal(formatearNacimientoTipeo('1003'), '10/03');
  assert.equal(formatearNacimientoTipeo('10031975'), '10/03/1975');
  assert.equal(formatearNacimientoTipeo('10/03/1975999'), '10/03/1975');
  assert.equal(formatearNacimientoTipeo('ab10-03'), '10/03');
});

test('parsearNacimiento: vacío es válido (opcional)', () => {
  assert.deepEqual(parsearNacimiento('', HOY), { ok: true, iso: '' });
  assert.deepEqual(parsearNacimiento('   ', HOY), { ok: true, iso: '' });
});

test('parsearNacimiento: día/mes/año argentino', () => {
  assert.deepEqual(parsearNacimiento('10/03/1975', HOY), { ok: true, iso: '1975-03-10' });
  assert.deepEqual(parsearNacimiento('2/1/1980', HOY), { ok: true, iso: '1980-01-02' });
  assert.deepEqual(parsearNacimiento('29/02/2000', HOY), { ok: true, iso: '2000-02-29' });
});

test('parsearNacimiento: inválidas', () => {
  for (const v of ['10/03', '31/02/1980', '29/02/1975', '10/13/1980', '10/03/2030', '01/01/1890', '10/03/75']) {
    assert.equal(parsearNacimiento(v, HOY).ok, false, v);
  }
});

test('isoANacimiento', () => {
  assert.equal(isoANacimiento('1975-03-10'), '10/03/1975');
  assert.equal(isoANacimiento(null), '');
  assert.equal(isoANacimiento('basura'), '');
});

test('hoyCordobaISO: 01:00 UTC del 20 es todavía 19 en Córdoba', () => {
  assert.equal(hoyCordobaISO(new Date('2026-12-20T01:00:00Z')), '2026-12-19');
});
