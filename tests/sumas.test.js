import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearAzar } from '../js/core/azar.js';
import { UNIDADES, solucionAleatoria } from '../js/core/sudoku-base.js';
import { hacerGrupos, ADYACENTES } from '../js/juegos/sumas/grupos.js';
import { prepararReglas, resolverConTecnicas } from '../js/juegos/sumas/tecnicas.js';
import { contarSoluciones } from '../js/juegos/sumas/resolutor.js';
import { generarSumas, NIVELES } from '../js/juegos/sumas/generador.js';

const esSolucionValida = (t) => t.length === 81 && t.every((v) => v >= 1 && v <= 9)
  && UNIDADES.every((u) => new Set(u.map((i) => t[i])).size === 9);

function comprobarGrupos(grupos, grupoDe, solucion, max) {
  const vistas = new Set();
  grupos.forEach((g, k) => {
    assert.ok(g.celdas.length >= 1 && g.celdas.length <= max + 1, `tamaño ${g.celdas.length}`);
    assert.equal(g.celdas[0], Math.min(...g.celdas), 'la suma va en la primera casilla');
    assert.equal(g.suma, g.celdas.reduce((s, c) => s + solucion[c], 0));
    assert.equal(new Set(g.celdas.map((c) => solucion[c])).size, g.celdas.length, 'sin números repetidos');
    for (const c of g.celdas) { assert.ok(!vistas.has(c)); vistas.add(c); assert.equal(grupoDe[c], k); }
    // Casillas unidas: desde la primera se llega a todas por vecinas del mismo grupo
    const alcanzadas = new Set([g.celdas[0]]);
    const pendientes = [g.celdas[0]];
    while (pendientes.length) {
      for (const v of ADYACENTES[pendientes.pop()]) {
        if (grupoDe[v] === k && !alcanzadas.has(v)) { alcanzadas.add(v); pendientes.push(v); }
      }
    }
    assert.equal(alcanzadas.size, g.celdas.length, 'grupo de una pieza');
  });
  assert.equal(vistas.size, 81, 'todas las casillas tienen grupo');
}

test('grupos: cubren el tablero, de una pieza, sin repetir número y del tamaño pedido', () => {
  const azar = crearAzar(11);
  for (const { tam } of Object.values(NIVELES)) {
    for (let n = 0; n < 20; n++) {
      const solucion = solucionAleatoria(azar);
      const { grupos, grupoDe } = hacerGrupos(solucion, tam, azar);
      comprobarGrupos(grupos, grupoDe, solucion, tam.max);
    }
  }
});

test('grupos: apenas quedan casillas solas', () => {
  const azar = crearAzar(12);
  let solas = 0, total = 0;
  for (let n = 0; n < 50; n++) {
    const { grupos } = hacerGrupos(solucionAleatoria(azar), NIVELES.medio.tam, azar);
    solas += grupos.filter((g) => g.celdas.length === 1).length;
    total += grupos.length;
  }
  assert.ok(solas / total < 0.02, `${solas} de ${total}`);
});

test('resolutor por búsqueda: cuenta soluciones teniendo en cuenta los grupos', () => {
  const azar = crearAzar(13);
  const solucion = solucionAleatoria(azar);
  // Grupos de 1 casilla = el tablero entero dado: una solución
  const unos = solucion.map((v, i) => ({ celdas: [i], suma: v }));
  assert.equal(contarSoluciones(new Array(81).fill(0), unos), 1);
  // Cada fila es un grupo que suma 45: sin más datos, muchas soluciones
  const filas = UNIDADES.slice(0, 9).map((celdas) => ({ celdas, suma: 45 }));
  assert.equal(contarSoluciones(new Array(81).fill(0), filas), 2);
  // Un tablero contradictorio (un número que rompe la suma de su grupo): ninguna
  const { grupos } = hacerGrupos(solucion, { min: 2, max: 3 }, azar);
  const malo = new Array(81).fill(0);
  const c = grupos[0].celdas;
  malo[c[0]] = solucion[c[0]] === 9 ? 8 : 9;
  for (const k of c.slice(1)) malo[k] = solucion[k];
  assert.equal(contarSoluciones(malo, grupos), 0);
});

test('resolutor con técnicas: el tablero lleno ya está resuelto; con solo los grupos de 1 a 2 casillas, también', () => {
  const azar = crearAzar(14);
  const solucion = solucionAleatoria(azar);
  const { grupos, grupoDe } = hacerGrupos(solucion, { min: 2, max: 2 }, azar);
  const reglas = prepararReglas(grupos, grupoDe);
  assert.deepEqual(resolverConTecnicas(solucion, reglas), { resuelto: true, nivel: 0, tablero: solucion });
  const r = resolverConTecnicas(new Array(81).fill(0), reglas);
  if (r.resuelto) assert.deepEqual(r.tablero, solucion);
});

test('regla del 45: si en una fila todos los grupos caben enteros menos uno, sabe cuánto suma lo que falta', () => {
  const azar = crearAzar(15);
  const solucion = solucionAleatoria(azar);
  const { grupos, grupoDe } = hacerGrupos(solucion, { min: 2, max: 4 }, azar);
  const { r45 } = prepararReglas(grupos, grupoDe);
  // Toda suma deducida tiene que cuadrar con la solución
  for (const r of r45) {
    assert.equal(r.suma, r.celdas.reduce((s, c) => s + solucion[c], 0));
    assert.ok(r.celdas.length >= 1 && r.celdas.length <= 4);
  }
  assert.ok(r45.length > 0);
});

for (const [dificultad, config] of Object.entries(NIVELES)) {
  test(`generador: ${dificultad} (solución única, cifras de partida y técnica)`, () => {
    for (const semilla of [1, 2, 3]) {
      const s = generarSumas(dificultad, { semilla });
      assert.ok(esSolucionValida(s.solucion));
      s.tablero.forEach((v, i) => { if (v) assert.equal(v, s.solucion[i]); });
      comprobarGrupos(s.grupos, (() => {
        const g = new Array(81); s.grupos.forEach((x, k) => x.celdas.forEach((c) => { g[c] = k; })); return g;
      })(), s.solucion, config.tam.max);
      assert.ok(s.dados <= config.dados, `${s.dados} cifras de partida`);
      assert.ok(s.nivel >= config.nivelMin && s.nivel <= config.nivelMax, `nivel ${s.nivel}`);
      assert.equal(contarSoluciones(s.tablero, s.grupos), 1, 'solución única (resolutor por búsqueda)');
    }
  });
}

test('generador: misma semilla, mismo tablero; dificultad desconocida da error', () => {
  assert.deepEqual(generarSumas('medio', { semilla: 7 }), generarSumas('medio', { semilla: 7 }));
  assert.throws(() => generarSumas('imposible'));
});

test('generador: si se acaba el tiempo, devuelve el mejor que ha encontrado', () => {
  let t = 0;
  const s = generarSumas('experto', { semilla: 5, tiempoMax: 0, ahora: () => t++ });
  assert.equal(s.intentos, 1);
  assert.ok(esSolucionValida(s.solucion));
  assert.equal(contarSoluciones(s.tablero, s.grupos), 1);
});

test('partida: guarda los grupos, sabe el grupo de cada casilla y cuándo está completo', async () => {
  const R = await import('../js/juegos/sumas/reglas.js');
  const s = generarSumas('facil', { semilla: 21 });
  const p = R.crearPartida(s);
  assert.deepEqual(p.grupos, s.grupos);
  assert.notEqual(p.grupos, s.grupos, 'copia, no el mismo objeto');
  // La partida se puede guardar como JSON
  assert.deepEqual(JSON.parse(JSON.stringify(p)), p);
  const g = s.grupos.find((x) => x.celdas.some((c) => !s.tablero[c]));
  const i = g.celdas.find((c) => !s.tablero[c]);
  assert.equal(R.grupoDe(p, i), p.grupos[s.grupos.indexOf(g)]);
  for (const c of g.celdas) if (!p.valores[c]) R.ponerNumero(p, c, s.solucion[c]);
  assert.ok(R.grupoCompleto(p, i));
  R.deshacer(p);
  assert.ok(R.grupoCompleto(p, i), 'lo correcto no se deshace (v2.0)');
  assert.equal(R.borrar(p, i), false, 'ni se borra');
  // A base de pistas se termina
  while (R.darPista(p) >= 0);
  assert.ok(R.resuelto(p));
  assert.equal(p.errores, 0);
});

test('partida: límite de errores (v1.9)', async () => {
  const R = await import('../js/juegos/sumas/reglas.js');
  const s = generarSumas('facil', { semilla: 22 });
  const sin = R.crearPartida(s);
  assert.equal(sin.limiteErrores, 0);
  const p = R.crearPartida({ ...s, limiteErrores: 3 });
  const vacias = p.valores.map((v, i) => i).filter((i) => !p.valores[i]);
  const mal = (i) => (s.solucion[i] % 9) + 1;
  R.ponerNumero(p, vacias[0], mal(vacias[0]));
  R.ponerNumero(p, vacias[1], mal(vacias[1]));
  assert.ok(!R.perdida(p));
  R.deshacer(p);                       // deshacer no descuenta
  assert.equal(p.errores, 2);
  R.ponerNumero(p, vacias[2], mal(vacias[2]));
  assert.ok(R.perdida(p));
  assert.ok(!R.perdida(sin));
  // Una partida guardada antes de la v1.9 (sin el campo) no tiene límite
  const vieja = { ...p }; delete vieja.limiteErrores;
  assert.ok(!R.perdida(vieja));
});
