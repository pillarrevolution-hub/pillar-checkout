import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duracionTexto, textoResumen } from '../resumen.ts';

test('resumen: una fórmula de 90 cápsulas, 90 días, 14 activos', () => {
  assert.equal(textoResumen({ capsulas: 90, dias: 90, activos: 14, formulas: 1 }), 'Son 90 cápsulas, para 3 meses de tratamiento, con 14 activos.');
});

test('resumen: dos fórmulas', () => {
  assert.equal(textoResumen({ capsulas: 180, dias: 90, activos: 9, formulas: 2 }), 'Son 180 cápsulas en 2 fórmulas, para 3 meses de tratamiento, con 9 activos.');
});

test('resumen: sin días no inventa duración, 1 activo en singular', () => {
  assert.equal(textoResumen({ capsulas: 60, dias: null, activos: 1, formulas: 1 }), 'Son 60 cápsulas, con 1 activo.');
});

test('duración: 30 / 60 / 45', () => {
  assert.equal(duracionTexto(30), '1 mes');
  assert.equal(duracionTexto(60), '2 meses');
  assert.equal(duracionTexto(45), '45 días');
});

test('resumen: sin dato o sin cápsulas → null', () => {
  assert.equal(textoResumen(undefined), null);
  assert.equal(textoResumen({ capsulas: 0, dias: 30, activos: 3, formulas: 1 }), null);
});
