// Sonidos (v1.8): sin navegador no suenan, pero nunca fallan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SONIDOS, sonar } from '../js/core/sonido.js';
import { AJUSTES_POR_DEFECTO } from '../js/core/ajustes.js';

test('el sonido viene activado y se puede quitar en Ajustes', () => {
  assert.equal(AJUSTES_POR_DEFECTO.sonido, true);
});

test('están los sonidos de todos los juegos', () => {
  for (const nombre of ['ficha', 'fichaSuave', 'robar', 'turno', 'error', 'ganar', 'perder',
    'clic', 'logro', 'pista', 'letra', 'campanita', 'campanitaSuave', 'soplido', 'pop', 'barrido', 'cascada']) {
    assert.equal(typeof SONIDOS[nombre], 'function', nombre);
  }
});

test('sin sintetizador (o sin iniciar), sonar no hace nada y no falla', () => {
  assert.doesNotThrow(() => sonar('ficha'));
  assert.doesNotThrow(() => sonar('no-existe'));
});
