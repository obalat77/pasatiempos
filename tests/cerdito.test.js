import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cerditoNormal, cerditoRoto, escenaCerdito, monedita } from '../js/core/cerdito.js';

test('los dibujos del cerdito son decorativos', () => {
  for (const s of [cerditoNormal(), cerditoNormal({ grueso: true }), cerditoRoto(), escenaCerdito('gana'), escenaCerdito('pierde'), escenaCerdito('normal'), monedita()]) {
    assert.match(s, /^<svg [^>]*aria-hidden="true"/);
  }
});

test('cada escena lleva sus piezas', () => {
  assert.match(escenaCerdito('gana'), /escena-gana/);
  assert.match(escenaCerdito('gana'), /cer-ojo-contento/);
  assert.match(escenaCerdito('gana'), /cer-destello/);
  assert.match(escenaCerdito('pierde'), /cer-ojo-triste/);
  assert.match(escenaCerdito('pierde'), /cer-lagrima/);
  assert.doesNotMatch(escenaCerdito('normal'), /cer-moneda|cer-lagrima/);
  assert.match(escenaCerdito('rota'), /cerdito-roto/);
});

test('dos huchas rotas en la misma página no comparten recortes', () => {
  const ids = (s) => [...s.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  const a = ids(cerditoRoto());
  const b = ids(cerditoRoto());
  assert.equal(a.length, 2);
  assert.ok(a.every((id) => !b.includes(id)));
});
