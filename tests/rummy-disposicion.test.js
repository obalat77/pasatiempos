import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearDisposicion, emparejar, anchoCombo, cabenFilas, FICHA_MIN } from '../js/juegos/rummy/disposicion.js';

// Con fichas de 40 px: una combinación de 3 mide 128, una de 4, 172; entre combinaciones, 20;
// una fila, 55 de alto. En 580 px caben 4 combinaciones de 3 por fila (4 × 128 + 3 × 20 = 572).
const MEDIDAS = { W: 580, H: 1000, tope: 40 };
const TRES_FILAS = 3 * 55 + 2 * 20;
let sig = 0;
const combo = (n) => Array.from({ length: n }, () => sig++);
const ocho = () => Array.from({ length: 8 }, () => combo(3));

test('medidas: como en el CSS (mínimo lo de 3 fichas)', () => {
  assert.equal(anchoCombo(1, 10), 38);
  assert.equal(anchoCombo(3, 10), 38);
  assert.equal(anchoCombo(4, 10), 52);
  assert.ok(cabenFilas(2, 10, 32.5));
  assert.ok(!cabenFilas(2, 10, 32.4));
});

test('emparejar: cada combinación es la de antes con la que comparte más fichas', () => {
  const antes = [{ id: 'a', fichas: [1, 2, 3] }, { id: 'b', fichas: [4, 5, 6] }];
  const ahora = [[4, 5, 6, 7], [9, 10, 11], [1, 2]];
  const m = emparejar(antes, ahora);
  assert.equal(m.get(0), 'b');
  assert.equal(m.get(2), 'a');
  assert.equal(m.has(1), false, 'la nueva no es ninguna');
});

test('la primera vez, en orden y sin huecos', () => {
  const d = crearDisposicion();
  const r = d.colocar(ocho(), MEDIDAS);
  assert.equal(r.fm, 40);
  assert.deepEqual(r.filas, [[0, 1, 2, 3], [4, 5, 6, 7]]);
  assert.equal(r.zonaAparte, true, '«Nueva combinación» no cabe en la segunda fila');
});

test('la que crece y ya no cabe sale de su fila; las de detrás no se mueven', () => {
  const d = crearDisposicion();
  const mesa = ocho();
  d.colocar(mesa, MEDIDAS);
  mesa[3] = [...mesa[3], sig++];   // la 4 pasa a tener 4 fichas
  const r = d.colocar(mesa, MEDIDAS);
  assert.deepEqual(r.filas, [[0, 1, 2], [4, 5, 6, 7], [3]]);
});

test('la que no cabe va al primer hueco donde quepa', () => {
  const d = crearDisposicion();
  const mesa = ocho();
  d.colocar(mesa, MEDIDAS);
  mesa[3] = [...mesa[3], sig++];
  d.colocar(mesa, MEDIDAS);   // [[0,1,2],[4,5,6,7],[3]]
  mesa[7] = [...mesa[7], sig++];   // la 8 crece: en la fila 1 no cabe (172), en la 3 sí
  const r = d.colocar(mesa, MEDIDAS);
  assert.deepEqual(r.filas, [[0, 1, 2], [4, 5, 6], [3, 7]]);
});

test('las nuevas de un rival van al primer hueco; las tuyas, al final', () => {
  const d = crearDisposicion();
  const mesa = ocho();
  d.colocar(mesa, MEDIDAS);
  mesa[3] = [...mesa[3], sig++];
  d.colocar(mesa, MEDIDAS);   // [[0,1,2],[4,5,6,7],[3]]
  const conRival = [...mesa, combo(3)];
  assert.deepEqual(d.colocar(conRival, MEDIDAS).filas, [[0, 1, 2, 8], [4, 5, 6, 7], [3]]);
  const conTuya = [...conRival, combo(3)];
  assert.deepEqual(d.colocar(conTuya, { ...MEDIDAS, propias: true }).filas, [[0, 1, 2, 8], [4, 5, 6, 7], [3, 9]]);
});

test('tu combinación nueva, si crece y no cabe, sigue al final (no sube a un hueco)', () => {
  const d = crearDisposicion();
  const mesa = Array.from({ length: 7 }, () => combo(3));   // [[0,1,2,3],[4,5,6]]
  d.colocar(mesa, MEDIDAS);
  mesa.splice(1, 2);   // queda un hueco grande en la primera fila: [[0,1],[2,3,4]]
  d.colocar(mesa, MEDIDAS);
  const mia = combo(1);
  mesa.push(mia);
  assert.deepEqual(d.colocar(mesa, { ...MEDIDAS, propias: true }).filas, [[0, 1], [2, 3, 4, 5]]);
  mesa[5] = [...mia, ...combo(3)];   // 4 fichas: ya no cabe en su fila; en el hueco de arriba sí
  assert.deepEqual(d.colocar(mesa, { ...MEDIDAS, propias: true }).filas, [[0, 1], [2, 3, 4], [5]]);
});

test('una combinación que desaparece deja su hueco; las demás no se mueven', () => {
  const d = crearDisposicion();
  const mesa = ocho();
  d.colocar(mesa, MEDIDAS);
  mesa.splice(1, 1);
  const r = d.colocar(mesa, MEDIDAS);
  assert.deepEqual(r.filas, [[0, 1, 2], [3, 4, 5, 6]]);
});

test('una combinación reorganizada (otro orden en la lista) sigue en su sitio', () => {
  const d = crearDisposicion();
  const mesa = ocho();
  d.colocar(mesa, MEDIDAS);
  const r = d.colocar([...mesa].reverse(), MEDIDAS);
  assert.deepEqual(r.filas, [[7, 6, 5, 4], [3, 2, 1, 0]]);
});

test('reservar: la que va a crecer en la jugada de un rival sale ya de su fila', () => {
  const d = crearDisposicion();
  const mesa = ocho();
  d.colocar(mesa, MEDIDAS);
  const final = mesa.map((c) => [...c]);
  final[3] = [...final[3], sig++];
  // Aún sin la ficha nueva, pero contando con ella
  const r = d.colocar(mesa, { ...MEDIDAS, reservar: final });
  assert.deepEqual(r.filas, [[0, 1, 2], [4, 5, 6, 7], [3]]);
  // Al llegar la ficha no se mueve nada más
  assert.deepEqual(d.colocar(final, MEDIDAS).filas, [[0, 1, 2], [4, 5, 6, 7], [3]]);
});

test('si no cabe: primero se cierran los huecos, con el mismo tamaño', () => {
  const d = crearDisposicion();
  const H = TRES_FILAS;
  const mesa = ocho();
  d.colocar(mesa, { ...MEDIDAS, H });   // [[0,1,2,3],[4,5,6,7]] + «Nueva» en la tercera
  // Desaparecen la 2 y la 6 (un hueco en cada fila) y un rival pone tres de 4 fichas: no caben
  // en los huecos, van a la tercera fila y «Nueva combinación» tendría que ir a una cuarta
  const ahora = [mesa[0], mesa[2], mesa[3], mesa[4], mesa[6], mesa[7], combo(4), combo(4), combo(4)];
  const r = d.colocar(ahora, { ...MEDIDAS, H });
  assert.equal(r.fm, 40, 'mismo tamaño');
  assert.equal(r.desborda, false);
  assert.deepEqual(r.filas, [[0, 1, 2, 3], [4, 5, 6], [7, 8]], 'recolocadas sin huecos en el orden en que se leían');
});

// Cuatro filas con fichas de 36 (49,5 de alto y 18 entre filas); con 37 ya no caben
const CUATRO_FILAS_36 = 4 * 49.5 + 3 * 18;

test('si aun así no cabe, fichas más pequeñas (el tamaño más grande que quepa)', () => {
  const d = crearDisposicion();
  const mesa = ocho();
  d.colocar(mesa, { ...MEDIDAS, H: CUATRO_FILAS_36 });
  mesa.push(combo(3), combo(3), combo(3), combo(3));   // 12: tres filas llenas y «Nueva» en la cuarta
  const r = d.colocar(mesa, { ...MEDIDAS, H: CUATRO_FILAS_36 });
  assert.equal(r.fm, 36);
  assert.equal(r.desborda, false);
});

test('combosDeMas: al encoger, deja sitio detrás de «Nueva combinación» para más combinaciones', () => {
  // Con fichas de 34 a 40 caben 4 combinaciones por fila. 6 filas no caben con 40 en este alto
  // (430), con 39 sí; 7 filas caben con 34 (429,25)
  const H = 429.5;
  // 21 combinaciones: la sexta fila tiene 1, «Nueva» y sitio para 2 más: no hace falta otra fila
  const sobra = crearDisposicion().colocar(Array.from({ length: 21 }, () => combo(3)), { ...MEDIDAS, H, combosDeMas: 2 });
  assert.equal(sobra.fm, 39);
  // 22: en la sexta fila, 2 y «Nueva»; las 2 de más irían a una séptima fila
  const mesa = Array.from({ length: 22 }, () => combo(3));
  const justo = crearDisposicion().colocar(mesa, { ...MEDIDAS, H });
  const holgado = crearDisposicion().colocar(mesa, { ...MEDIDAS, H, combosDeMas: 2 });
  assert.equal(justo.fm, 39);
  assert.equal(holgado.fm, 34);
  assert.equal(holgado.filas.length, 6);
  assert.equal(holgado.zonaAparte, false, '«Nueva combinación» sigue en la sexta fila');
  // Sin necesidad de encoger, combosDeMas no cambia nada
  assert.equal(crearDisposicion().colocar(ocho(), { ...MEDIDAS, combosDeMas: 2 }).fm, 40);
});

test('combosDeMas: si ni con el mínimo cabe el sitio de más, el tamaño más grande sin él', () => {
  // 14 combinaciones: 4 filas, que caben con 36; con 2 de más serían 5, que no caben ni con 34
  const mesa = Array.from({ length: 14 }, () => combo(3));
  const r = crearDisposicion().colocar(mesa, { ...MEDIDAS, H: CUATRO_FILAS_36, combosDeMas: 2 });
  assert.equal(r.fm, 36, 'no baja al mínimo sin necesidad');
  assert.equal(r.desborda, false);
});

test('nunca por debajo del mínimo; si no cabe ni así, avisa (la mesa se desplaza)', () => {
  const mesa = Array.from({ length: 40 }, () => combo(3));
  const r = crearDisposicion().colocar(mesa, { W: 700, H: 200, tope: 64 });
  assert.equal(r.fm, FICHA_MIN);
  assert.equal(r.desborda, true);
});

test('una escalera larga nunca es más ancha que la mesa, ni cambia de fila en cada turno', () => {
  // En vertical (700 de ancho, fichas de 64): 11 fichas medirían 744; con 59, 689 (más el relleno
  // de la combinación, 8: cabe; con 60 serían 708 y se partiría)
  const W = 700;
  const d = crearDisposicion();
  const larga = combo(11);
  const mesa = [larga, combo(3), combo(3), combo(3)];
  let r = d.colocar(mesa, { W, H: 1000, tope: 64 });
  assert.equal(r.fm, 59);
  assert.ok(anchoCombo(11, r.fm) + 8 <= W);
  assert.deepEqual(r.filas, [[0], [1, 2, 3]]);
  // Los rivales ponen más combinaciones: la escalera se queda en su fila
  mesa.push(combo(3));
  r = d.colocar(mesa, { W, H: 1000, tope: 64 });
  mesa.push(combo(3));
  r = d.colocar(mesa, { W, H: 1000, tope: 64 });
  assert.deepEqual(r.filas[0], [0]);
  // Si crece una combinación hasta no caber, todo encoge lo justo
  mesa[0] = [...larga, sig++, sig++];   // 13 fichas: (700 − 8 − 48) / 13 = 49,5
  r = d.colocar(mesa, { W, H: 1000, tope: 64 });
  assert.equal(r.fm, 49);
  assert.deepEqual(r.filas[0], [0]);
});

test('al cambiar el ancho de la mesa (girar el iPad), se recoloca todo en orden', () => {
  const d = crearDisposicion();
  const mesa = ocho();
  d.colocar(mesa, MEDIDAS);
  mesa[3] = [...mesa[3], sig++];
  d.colocar(mesa, MEDIDAS);   // [[0,1,2],[4,5,6,7],[3]]
  const r = d.colocar(mesa, { ...MEDIDAS, W: 1100 });
  assert.deepEqual(r.filas, [[0, 1, 2, 4, 5, 6, 7], [3]], 'en el orden en que se leían');
});

test('deshacer: instantánea y restaurar', () => {
  const d = crearDisposicion();
  const mesa = ocho();
  d.colocar(mesa, MEDIDAS);
  const copia = d.instantanea();
  const cambiada = mesa.map((c) => [...c]);
  cambiada[3] = [...cambiada[3], sig++];
  d.colocar(cambiada, { ...MEDIDAS, propias: true });
  d.restaurar(copia);
  assert.deepEqual(d.colocar(mesa, MEDIDAS).filas, [[0, 1, 2, 3], [4, 5, 6, 7]]);
});

test('si la mesa gana unos píxeles de alto (el atril encoge), no se recoloca nada', () => {
  const d = crearDisposicion();
  const mesa = Array.from({ length: 12 }, () => combo(3));
  const antes = d.colocar(mesa, { ...MEDIDAS, H: CUATRO_FILAS_36 });
  assert.equal(antes.fm, 36);
  const despues = d.colocar(mesa, { ...MEDIDAS, H: CUATRO_FILAS_36 + 30 });
  assert.equal(despues.fm, 36, 'mismo tamaño');
  assert.deepEqual(despues.filas, antes.filas);
  // Con una fila entera más de alto, sí: fichas otra vez del tamaño normal
  assert.equal(d.colocar(mesa, { ...MEDIDAS, H: 1000 }).fm, 40);
});
