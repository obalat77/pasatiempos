import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearAzar } from '../js/core/azar.js';
import {
  fichaDe, analizar, esValida, puntosDe, puntosAtril, crearPartida, motivoTurnoNoValido, aplicarJugada, robar,
  ordenarPorNumero, ordenarPorColor, todasLasFichas, COMODINES, nombreFicha, moverFicha,
  agruparPorNumero, agruparPorColor, limpiarHuecos, HUECO,
  colocarEnCasillas, ajustarCasillas, moverEnCasillas, fichasEnCasillas,
  hayCambios, accionPrincipal, ordenReparto,
} from '../js/juegos/rummy/reglas.js';
import { buscar } from '../js/juegos/rummy/buscador.js';

// Ficha por texto: «r7» = 7 rojo (primera copia), «r7'» = segunda copia, «J» / «J'» = comodines.
const COL = { r: 0, b: 1, k: 2, o: 3 };
function f(texto) {
  if (texto === 'J') return 104;
  if (texto === "J'") return 105;
  const copia = texto.endsWith("'") ? 1 : 0;
  const t = texto.replace("'", '');
  return copia * 52 + COL[t[0]] * 13 + Number(t.slice(1)) - 1;
}
const F = (...xs) => xs.map(f);

test('106 fichas: 1–13 en 4 colores, dos de cada, y 2 comodines', () => {
  const todas = todasLasFichas();
  assert.equal(todas.length, 106);
  assert.deepEqual(fichaDe(f('r7')), { id: f('r7'), n: 7, c: 'r' });
  assert.deepEqual(fichaDe(f("o13'")), { id: f("o13'"), n: 13, c: 'o' });
  assert.equal(nombreFicha(f('k1')), '1 negra');
  assert.equal(nombreFicha(104), 'comodín');
  assert.deepEqual(COMODINES, [104, 105]);
});

test('series: 3 o 4 del mismo número y colores distintos', () => {
  assert.ok(esValida(F('r5', 'b5', 'k5')));
  assert.ok(esValida(F('r5', 'b5', 'k5', 'o5')));
  assert.ok(!esValida(F('r5', 'b5')), 'solo dos');
  assert.ok(!esValida(F('r5', "r5'", 'k5')), 'color repetido');
  assert.ok(!esValida(F('r5', 'b5', 'k6')), 'números distintos');
  assert.ok(esValida(F('r5', 'b5', 'J')), 'con comodín');
  assert.ok(!esValida(F('r5', 'b5', 'k5', 'o5', 'J')), 'cinco es demasiado');
  assert.equal(puntosDe(F('r9', 'b9', 'J')), 27);
});

test('escaleras: 3 o más seguidos del mismo color, sin pasar del 13 al 1', () => {
  assert.ok(esValida(F('r7', 'r8', 'r9')));
  assert.ok(esValida(F('k10', 'k11', 'k12', 'k13')));
  assert.ok(esValida(F('r9', 'r7', 'r8')), 'el orden no importa');
  assert.ok(!esValida(F('r12', 'r13', 'r1')), 'el 1 no va después del 13');
  assert.ok(!esValida(F('r7', 'r8', 'b9')), 'colores distintos');
  assert.ok(!esValida(F('r7', 'r9', 'r10')), 'falta el 8');
  assert.ok(esValida(F('r7', 'J', 'r9')), 'comodín en el hueco');
  assert.deepEqual(analizar(F('r9', 'J', 'r7')).orden, F('r7', 'J', 'r9'), 'se ordena para mostrarla');
  assert.ok(esValida(F('r12', 'r13', 'J')), 'comodín por debajo (11)');
  assert.deepEqual(analizar(F('r12', 'r13', 'J')).orden, F('J', 'r12', 'r13'));
  assert.equal(puntosDe(F('o1', 'o2', 'o3')), 6);
  assert.equal(puntosDe(F('r7', 'J', 'r9')), 24);
});

test('una ficha y dos comodines: se toma la lectura de más puntos', () => {
  const a = analizar(F('r10', 'J', "J'"));
  assert.equal(a.tipo, 'escalera', '10-11-12 (33) vale más que 10-10-10 (30)');
  assert.equal(a.puntos, 33);
  assert.equal(analizar(F('r13', 'J', "J'")).tipo, 'serie', 'con un 13 la escalera sería 11-12-13 (36) < 39');
});

test('puntos del atril: comodín vale 30', () => {
  assert.equal(puntosAtril(F('r1', 'b13', 'J')), 44);
});

test('ordenar el atril por número y por color (comodines al final)', () => {
  const atril = F('k2', 'J', 'r9', 'b2', 'r1');
  assert.deepEqual(ordenarPorNumero(atril), F('r1', 'b2', 'k2', 'r9', 'J'));
  assert.deepEqual(ordenarPorColor(atril), F('r1', 'r9', 'b2', 'k2', 'J'));
});

// ---------- Turnos ----------

test('primera bajada: 30 puntos o más, solo con fichas propias y sin tocar la mesa', () => {
  const mesaAntes = [F('o1', 'o2', 'o3')];
  const atrilAntes = F('r10', 'b10', 'k10', 'r2', 'o4');
  const base = { mesaAntes, atrilAntes, bajado: false };
  assert.equal(motivoTurnoNoValido({ ...base, mesa: [...mesaAntes, F('r10', 'b10', 'k10')], atril: F('r2', 'o4') }), null);
  // 2+... no llega: serie de 10 sin la k10 no es válida; probamos algo de pocos puntos
  const poco = { mesaAntes, atrilAntes: F('r2', 'b2', 'k2', 'o9'), bajado: false };
  assert.equal(motivoTurnoNoValido({ ...poco, mesa: [...mesaAntes, F('r2', 'b2', 'k2')], atril: F('o9') }), 'primera');
  // usar la mesa en la primera bajada no vale
  assert.equal(motivoTurnoNoValido({ ...base, mesa: [F('o1', 'o2', 'o3', 'o4'), F('r10', 'b10', 'k10')], atril: F('r2') }), 'primera-mesa');
  // aunque llegue a 30 con sus fichas (el aviso no debe hablar de puntos)
  const mucho = { mesaAntes, atrilAntes: F('r10', 'b10', 'k10', 'r11', 'b11', 'k11', 'o4'), bajado: false };
  assert.equal(motivoTurnoNoValido({ ...mucho, mesa: [F('o1', 'o2', 'o3', 'o4'), F('r10', 'b10', 'k10'), F('r11', 'b11', 'k11')], atril: [] }), 'primera-mesa');
});

test('después de bajar se puede reorganizar la mesa, pero todo debe quedar válido', () => {
  const mesaAntes = [F('r7', 'r8', 'r9', 'r10')];
  const atrilAntes = F('r6', 'b10', 'k10', 'o2');
  const base = { mesaAntes, atrilAntes, bajado: true };
  // r10 pasa a una serie nueva con b10 y k10, y r6 alarga la escalera
  assert.equal(motivoTurnoNoValido({ ...base, mesa: [F('r6', 'r7', 'r8', 'r9'), F('r10', 'b10', 'k10')], atril: F('o2') }), null);
  assert.equal(motivoTurnoNoValido({ ...base, mesa: [F('r7', 'r8'), F('r9', 'r10', 'b10', 'k10')], atril: F('r6', 'o2') }), 'invalida');
  assert.equal(motivoTurnoNoValido({ ...base, mesa: mesaAntes, atril: atrilAntes }), 'sin-fichas');
  // una ficha de la mesa no puede volver al atril
  assert.equal(motivoTurnoNoValido({ ...base, mesa: [F('r7', 'r8', 'r9')], atril: [...atrilAntes, f('r10')] }), 'fichas');
});

test('comodín recuperado: se sustituye por su ficha y se usa en el mismo turno', () => {
  const mesaAntes = [F('r7', 'J', 'r9')];
  const atrilAntes = F('r8', 'b5', 'k5');
  const mesa = [F('r7', 'r8', 'r9'), F('b5', 'k5', 'J')];
  assert.equal(motivoTurnoNoValido({ mesaAntes, atrilAntes, mesa, atril: [], bajado: true }), null);
  // quedarse el comodín en el atril no vale
  assert.equal(motivoTurnoNoValido({ mesaAntes, atrilAntes, mesa: [F('r7', 'r8', 'r9')], atril: F('b5', 'k5', 'J'), bajado: true }), 'fichas');
});

test('reparto, turnos, robar y fin por quedarse sin fichas con puntuación', () => {
  const p = crearPartida({ azar: crearAzar(3) });
  assert.equal(p.jugadores.length, 4);
  assert.ok(p.jugadores.every((j) => j.atril.length === 14));
  assert.equal(p.pozo.length, 106 - 56);
  const t = p.turno;
  robar(p, t);
  assert.equal(p.jugadores[t].atril.length, 15);
  assert.equal(p.turno, (t + 1) % 4);
  // Forzar un final: el jugador en turno baja sus 3 últimas fichas
  const j = p.turno;
  p.jugadores[j].atril = F('r10', 'b10', 'k10');
  p.jugadores[j].bajado = false;
  aplicarJugada(p, j, [F('r10', 'b10', 'k10')], []);
  assert.ok(p.terminada);
  assert.equal(p.ganador, j);
  const total = p.jugadores.reduce((s, x, i) => s + (i === j ? 0 : puntosAtril(x.atril)), 0);
  assert.equal(p.puntos[j], total);
  assert.equal(p.puntos.reduce((s, x) => s + x, 0), 0, 'lo que suma el ganador lo restan los demás');
});

test('pozo vacío y una vuelta sin jugar: gana quien tenga menos puntos', () => {
  const p = crearPartida({ azar: crearAzar(4) });
  p.pozo = [];
  p.jugadores[2].atril = F('r1');
  for (let k = 0; k < 4; k++) robar(p, p.turno);
  assert.ok(p.terminada);
  assert.equal(p.ganador, 2);
});

// ---------- Buscador ----------

function comprobarSolucion(r, obligatorias, opcionales) {
  const puestas = r.combinaciones.flat();
  assert.equal(puestas.length, new Set(puestas).size, 'cada ficha una vez');
  for (const id of obligatorias) assert.ok(puestas.includes(id), 'todas las de la mesa siguen en la mesa');
  for (const id of puestas) assert.ok(obligatorias.includes(id) || opcionales.includes(id), 'solo fichas disponibles');
  for (const c of r.combinaciones) assert.ok(esValida(c), `combinación válida: ${c.map(nombreFicha)}`);
  assert.deepEqual([...r.usadas].sort(), puestas.filter((id) => opcionales.includes(id)).sort());
}

test('buscador: reorganiza la mesa para colocar más fichas', () => {
  const obligatorias = F('r7', 'r8', 'r9', 'r10');
  const opcionales = F('b10', 'k10', 'r6', 'o2');
  const r = buscar({ obligatorias, opcionales, limiteMs: 2000 });
  comprobarSolucion(r, obligatorias, opcionales);
  assert.equal(r.usadas.length, 3, 'r6 en la escalera y la r10 a una serie con b10 y k10');
  assert.ok(r.completa);
});

test('buscador: primera bajada solo si llega a 30 puntos', () => {
  const poco = buscar({ obligatorias: [], opcionales: F('r2', 'b2', 'k2', 'o9'), minPuntos: 30 });
  assert.equal(poco.usadas.length, 0);
  const bastante = buscar({ obligatorias: [], opcionales: F('r10', 'b10', 'k10', 'o1', 'o2', 'o3', 'b4'), minPuntos: 30 });
  assert.equal(bastante.usadas.length, 6);
  assert.ok(bastante.puntos >= 30);
});

test('buscador: usa comodines de la mesa y del atril', () => {
  const obligatorias = F('r7', 'J', 'r9');
  const opcionales = F('r8', 'b5', 'k5');
  const r = buscar({ obligatorias, opcionales, limiteMs: 2000 });
  comprobarSolucion(r, obligatorias, opcionales);
  assert.equal(r.usadas.length, 3, 'recupera el comodín con la r8 y forma b5 k5 J');
});

test('buscador: soluciones siempre válidas en mesas al azar', () => {
  const azar = crearAzar(77);
  for (let k = 0; k < 40; k++) {
    // mesa: varias combinaciones válidas formadas al azar desde una partida
    const p = crearPartida({ azar });
    const mano = p.jugadores[0].atril;
    const previa = buscar({ obligatorias: [], opcionales: [...p.jugadores[1].atril, ...p.jugadores[2].atril], limiteMs: 150 });
    const mesa = previa.combinaciones || [];
    const obligatorias = mesa.flat();
    const r = buscar({ obligatorias, opcionales: mano, limiteMs: 150 });
    assert.ok(r.combinaciones, 'encuentra al menos la mesa tal cual');
    comprobarSolucion(r, obligatorias, mano);
  }
});

test('buscador: respeta el límite de tiempo y devuelve lo mejor encontrado', () => {
  const azar = crearAzar(9);
  const p = crearPartida({ azar });
  const grande = buscar({ obligatorias: [], opcionales: [...p.jugadores[0].atril, ...p.jugadores[1].atril, ...p.jugadores[2].atril], limiteMs: 100 });
  const mesa = grande.combinaciones.flat();
  const t0 = Date.now();
  const r = buscar({ obligatorias: mesa, opcionales: p.pozo.slice(0, 20), limiteMs: 200 });
  assert.ok(Date.now() - t0 < 1000, `tardó ${Date.now() - t0} ms`);
  comprobarSolucion(r, mesa, p.pozo.slice(0, 20));
});

// ---------- Partidas completas con la inteligencia ----------
import { decidir } from '../js/juegos/rummy/ia.js';

function jugarPartida(nivel, semilla, escala) {
  const azar = crearAzar(semilla);
  const p = crearPartida({ azar, nivel });
  let turnos = 0;
  const contar = () => p.mesa.flat().length + p.pozo.length + p.jugadores.reduce((s, j) => s + j.atril.length, 0);
  while (!p.terminada && turnos++ < 600) {
    const j = p.turno;
    const yo = p.jugadores[j];
    const d = decidir({
      mesa: p.mesa, atril: yo.atril, bajado: yo.bajado, nivel,
      otros: p.jugadores.filter((_, i) => i !== j).map((x) => x.atril.length),
      pozo: p.pozo.length, azar: azar.real, escala,
    });
    if (d.tipo === 'jugar') {
      assert.equal(motivoTurnoNoValido({ mesaAntes: p.mesa, atrilAntes: yo.atril, mesa: d.mesa, atril: d.atril, bajado: yo.bajado }), null);
      aplicarJugada(p, j, d.mesa, d.atril);
    } else robar(p, j);
    assert.equal(contar(), 106, 'no se pierde ni se duplica ninguna ficha');
    assert.ok(p.mesa.every(esValida), 'la mesa siempre es válida');
  }
  return { p, turnos };
}

for (const nivel of ['principiante', 'intermedio', 'experto']) {
  test(`partidas completas entre rivales: ${nivel}`, () => {
    for (const semilla of [1, 2, 3]) {
      const { p, turnos } = jugarPartida(nivel, semilla * 31 + nivel.length, 0.03);
      assert.ok(p.terminada, `la partida termina (${turnos} turnos)`);
      assert.ok(p.ganador >= 0 && p.ganador < 4);
      assert.equal(p.puntos.reduce((s, x) => s + x, 0), 0);
      assert.ok(p.puntos[p.ganador] >= 0);
    }
  });
}

test('mover fichas en tu turno: nunca se pierde ni se duplica ninguna', () => {
  const inicial = { mesa: [[1, 2, 3], [10, 11, 12]], atril: [40, 41] };
  const contar = ({ mesa, atril }) => [...mesa.flat(), ...atril].sort((a, b) => a - b).join(',');

  // Llevarla a su misma combinación no cambia nada (antes desaparecía)
  assert.deepEqual(moverFicha(inicial, 2, 'combo:0'), inicial);
  // De una combinación a otra, a una nueva y vuelta al atril
  const a = moverFicha(inicial, 2, 'combo:1');
  assert.deepEqual(a.mesa, [[1, 3], [10, 11, 12, 2]]);
  const b = moverFicha(a, 40, 'nueva');
  assert.deepEqual(b.mesa, [[1, 3], [10, 11, 12, 2], [40]]);
  const c = moverFicha(b, 40, 'atril');
  assert.deepEqual(c.atril, [41, 40]);
  // Si su combinación se queda vacía desaparece, y el destino se cuenta antes de quitarla
  const d = moverFicha({ mesa: [[5], [6, 7]], atril: [] }, 5, 'combo:1');
  assert.deepEqual(d.mesa, [[6, 7, 5]]);
  // Destino que no existe: no se mueve nada
  assert.deepEqual(moverFicha(inicial, 40, 'combo:9'), inicial);
  // No cambia los datos de entrada
  assert.deepEqual(inicial, { mesa: [[1, 2, 3], [10, 11, 12]], atril: [40, 41] });
  for (const r of [a, b, c, d]) assert.equal(contar(r), contar(r === d ? { mesa: [[5], [6, 7]], atril: [] } : inicial));
});

test('tiempo por turno: el ajuste se traduce a segundos y por defecto no hay límite', async () => {
  const { AJUSTES_POR_DEFECTO } = await import('../js/core/ajustes.js');
  const R = await import('../js/juegos/rummy/reglas.js');
  assert.equal(AJUSTES_POR_DEFECTO['rummy.tiempoTurno'], 'no');
  assert.equal(R.segundosPorTurno('no'), 0);
  assert.equal(R.segundosPorTurno('2min'), 120);
  assert.equal(R.segundosPorTurno('1min'), 60);
  assert.equal(R.segundosPorTurno('30s'), 30);
  assert.equal(R.segundosPorTurno('otra cosa'), 0);
});

test('agrupar el atril: series con «1 2 3» y escaleras «por color», separadas por un hueco', () => {
  const H = HUECO;
  // 5 rojo, azul y negro (serie) y un 5 rojo repetido; 7 y 8 sueltos; comodín al final
  const atril = F('k7', 'r5', 'b5', 'J', "r5'", 'k5', 'b8');
  const porNumero = agruparPorNumero(atril);
  assert.deepEqual(porNumero.slice(0, 4), [...F('r5', 'b5', 'k5'), H]);
  assert.deepEqual(porNumero.slice(4), F("r5'", 'k7', 'b8', 'J'));
  // Escalera roja 3-4-5 y azul 9-10-11; sueltos detrás
  const atril2 = F('r4', 'b10', 'r3', 'k1', 'b9', 'r5', 'b11', 'r9');
  assert.deepEqual(agruparPorColor(atril2), [...F('r3', 'r4', 'r5'), H, ...F('b9', 'b10', 'b11'), H, ...F('r9', 'k1')]);
  // Sin combinaciones: igual que ordenar sin huecos
  assert.deepEqual(agruparPorNumero(F('r1', 'b2')), F('r1', 'b2'));
});

test('limpiar huecos y colocar el atril en casillas sin partir combinaciones', () => {
  const H = HUECO;
  const _ = null;
  assert.deepEqual(limpiarHuecos([H, 1, H, H, 2, H]), [1, H, 2]);
  // 3 + hueco + 3 + hueco + 3 + hueco + 5 (12 casillas por balda): las combinaciones arriba, las sueltas abajo
  const orden = [1, 2, 3, H, 4, 5, 6, H, 7, 8, 9, H, 10, 11, 12, 13, 14];
  assert.deepEqual(colocarEnCasillas(orden, 24), [
    1, 2, 3, _, 4, 5, 6, _, 7, 8, 9, _,
    10, 11, 12, 13, 14, _, _, _, _, _, _, _,
  ]);
  // Lo mismo con 10 por balda (lo normal desde que las fichas son más grandes): la tercera combinación no cabe arriba y baja entera
  assert.deepEqual(colocarEnCasillas(orden), [
    1, 2, 3, _, 4, 5, 6, _, _, _,
    7, 8, 9, _, 10, 11, 12, 13, 14, _,
  ]);
  // Con 10 por balda, tres tríos y 8 sueltas (17 fichas): el tercer trío no cabe entero arriba
  // (antes se partía entre las dos baldas). Bajarlo dejaría solo 2 casillas libres arriba para
  // las sueltas que sobran, y 2 sueltas junto a un trío parecerían otra combinación (v1.8):
  // las baldas crecen a 11 y caben los tres tríos arriba y las sueltas abajo.
  const sueltas = F('b2', 'o2', 'b7', 'o9', 'o12', 'r13', 'b13', 'J');
  assert.deepEqual(colocarEnCasillas([...F('r1', 'k1', 'o1'), H, ...F('r10', 'k10', 'o10'), H, ...F('b11', 'k11', 'o11'), H, ...sueltas], 20), [
    ...F('r1', 'k1', 'o1'), _, ...F('r10', 'k10', 'o10'), _, ...F('b11', 'k11', 'o11'),
    ...sueltas, _, _, _,
  ]);
  // El atril del usuario (v1.8): un trío y 16 sueltas. Antes subían solo las 4 que no cabían
  // abajo (3 4 4 5 junto al trío, y parecían otra combinación); ahora llenan el final de arriba
  const trio = F('r4', 'k4', 'o4');
  const resto = F('o3', 'r4', 'k4', 'k5', 'o5', 'r6', 'o6', 'b8', 'k9', 'o9', 'o10', 'b11', 'b12', 'r13', 'r13', 'J');
  assert.deepEqual(colocarEnCasillas([...trio, H, ...resto], 24), [
    ...trio, _, ...resto.slice(0, 8),
    ...resto.slice(8), _, _, _, _,
  ]);
  // El mismo atril con 10 por balda: 6 sueltas arriba y 10 abajo
  assert.deepEqual(colocarEnCasillas([...trio, H, ...resto]), [
    ...trio, _, ...resto.slice(0, 6),
    ...resto.slice(6),
  ]);
  // Sin huecos: se llena arriba primero
  assert.deepEqual(colocarEnCasillas([1, 2, 3]), [1, 2, 3, ...Array(17).fill(_)]);
  // 28 fichas: 14 casillas por balda
  const muchas = Array.from({ length: 28 }, (_x, k) => k);
  const c = colocarEnCasillas(muchas);
  assert.equal(c.length, 28);
  assert.deepEqual(fichasEnCasillas(c), muchas);
});

test('ordenar de una forma o de otra no cambia el tamaño del atril (v1.8)', async () => {
  const R = await import('../js/juegos/rummy/reglas.js');
  // El atril del usuario: 20 fichas; con «7 7 7» no necesita crecer, con «7 8 9» (dos escaleras
  // y 14 sueltas) sí: los dos órdenes usan el tamaño del que más ocupa, y no se pierden las separaciones
  const atril = F('r11', 'r12', 'r13', 'o7', 'o8', 'o9', 'r2', 'r3', 'b1', 'b4', 'b5', 'b10', 'b11', 'k2', 'k9', 'k10', 'o5', 'J', 'k5', 'b13');
  const n = R.casillasNecesarias(atril);
  assert.ok(n > 20);
  for (const agrupar of [R.agruparPorNumero, R.agruparPorColor]) {
    const orden = agrupar(atril);
    const c = R.colocarEnCasillas(orden, n);
    assert.equal(c.length, n);
    assert.deepEqual(R.fichasEnCasillas(c).sort((a, b) => a - b), [...atril].sort((a, b) => a - b));
  }
  // Con pocas fichas, 10 por balda
  assert.equal(R.casillasNecesarias(F('r1', 'k1', 'o1', 'b5')), 20);
  // Atriles al azar: el tamaño nunca depende del orden elegido
  const { crearAzar } = await import('../js/core/azar.js');
  const az = crearAzar(7);
  const ids = [...Array(106).keys()];
  for (let k = 0; k < 500; k++) {
    const a = az.barajar(ids).slice(0, az.entero(1, 28));
    const m = R.casillasNecesarias(a);
    for (const agrupar of [R.agruparPorNumero, R.agruparPorColor]) {
      const c = R.colocarEnCasillas(agrupar(a), m);
      assert.equal(c.length, m);
      // Al pintar, ajustarCasillas no quita casillas de las que dio «Ordenar» (antes sí, a veces)
      assert.equal(R.ajustarCasillas(c, a, m).length, m);
    }
  }
});

test('casillas: mover, intercambiar, robar y crecer', () => {
  const _ = null;
  const fila = (xs) => [...xs, ...Array(10 - xs.length).fill(null)];   // 10 por balda (v1.8; antes 12)
  let c = [...fila([1, 2, 3]), ...fila([4])];
  // A una casilla vacía: se mueve
  assert.deepEqual(moverEnCasillas(c, 1, 6), [_, 2, 3, _, _, _, 1, _, _, _, ...fila([4])]);
  // Encima de otra: se intercambian
  assert.deepEqual(moverEnCasillas(c, 1, 10), [4, 2, 3, ...Array(7).fill(_), ...fila([1])]);
  // La que sale del atril deja su casilla vacía; la robada va detrás de la última de arriba
  c = ajustarCasillas(c, [1, 3, 4, 9]);
  assert.deepEqual(c, [...fila([1, _, 3, 9]), ...fila([4])]);
  // Atril lleno (20): la 21.ª hace crecer las dos baldas una casilla
  const llena = Array.from({ length: 20 }, (_x, k) => k);
  const c21 = ajustarCasillas(llena, [...llena, 50]);
  assert.equal(c21.length, 22);
  assert.equal(c21[10], 50);
  // Y al volver a 20 o menos, se quita la casilla sobrante
  assert.equal(ajustarCasillas(c21, llena.slice(0, 18)).length, 20);
  // Una partida guardada con 12 por balda pasa a 10 sin mover las fichas de balda
  const vieja = [1, 2, ...Array(10).fill(_), 3, ...Array(11).fill(_)];
  assert.deepEqual(ajustarCasillas(vieja, [1, 2, 3]), [...fila([1, 2]), ...fila([3])]);
});

test('mismoSitio: para «Deshacer jugada», si el atril sigue como al empezar el turno', async () => {
  const { mismoSitio } = await import('../js/juegos/rummy/reglas.js');
  const _ = null;
  const fila = (xs, n = 10) => [...xs, ...Array(n - xs.length).fill(null)];
  const antes = [...fila([1, 2, 3, _, 5, 6]), ...fila([7, 8])];
  // Has puesto el 5 y el 6 en la mesa: lo demás sigue en su sitio
  assert.ok(mismoSitio([...fila([1, 2, 3]), ...fila([7, 8])], antes));
  // También si las baldas han cambiado de tamaño (la de abajo sigue siendo la de abajo)
  assert.ok(mismoSitio([...fila([1, 2, 3], 11), ...fila([7, 8], 11)], antes));
  // Has cambiado el 2 de sitio (o has ordenado): no
  assert.ok(!mismoSitio([...fila([1, _, 3, 2]), ...fila([7, 8])], antes));
  assert.ok(!mismoSitio([...fila([7, 8]), ...fila([1, 2, 3])], antes));
});

test('velocidad de los rivales: por defecto despacio (1,2 s por paso)', async () => {
  const { AJUSTES_POR_DEFECTO } = await import('../js/core/ajustes.js');
  const R = await import('../js/juegos/rummy/reglas.js');
  assert.equal(AJUSTES_POR_DEFECTO['rummy.velocidad'], 'despacio');
  assert.equal(R.pasoRivales('normal'), 600);
  assert.equal(R.pasoRivales('despacio'), 1200);
  assert.equal(R.pasoRivales('muyDespacio'), 2000);
  assert.equal(R.pasoRivales('otra cosa'), 1200);
});

test('combinaciones que cambia una jugada (para resaltarlas)', async () => {
  const { combinacionesCambiadas } = await import('../js/juegos/rummy/reglas.js');
  // Se queda igual [1,2,3] (aunque en otro orden); [10,11,12] se parte y aparece una nueva
  const antes = [[1, 2, 3], [10, 11, 12]];
  const despues = [[3, 1, 2], [10, 11, 12, 13], [20, 21, 22]];
  const r = combinacionesCambiadas(antes, despues);
  assert.deepEqual(r.quitadas, [10, 11, 12]);
  assert.deepEqual(r.puestas, [10, 11, 12, 13, 20, 21, 22]);
  assert.deepEqual(combinacionesCambiadas(antes, antes), { quitadas: [], puestas: [] });
});

test('botón único de tu turno (v1.8): robar, pasar o terminar según lo que hayas cambiado', () => {
  const mesaAntes = [F('r1', 'r2', 'r3'), F('b5', 'k5', 'o5')];
  const atrilAntes = F('r4', 'b9');
  // Sin cambios (aunque las combinaciones salgan en otro orden): robar, o pasar sin montón
  const igual = { mesaAntes, atrilAntes, mesa: [F('o5', 'k5', 'b5'), F('r1', 'r2', 'r3')], atril: atrilAntes };
  assert.equal(hayCambios(igual), false);
  assert.equal(accionPrincipal({ cambios: false, pozo: 12 }), 'robar');
  assert.equal(accionPrincipal({ cambios: false, pozo: 0 }), 'pasar');
  // Con una ficha puesta o la mesa reorganizada: terminar
  assert.equal(hayCambios({ mesaAntes, atrilAntes, mesa: [F('r1', 'r2', 'r3', 'r4'), F('b5', 'k5', 'o5')], atril: F('b9') }), true);
  assert.equal(hayCambios({ mesaAntes, atrilAntes, mesa: [F('r1', 'r2'), F('r3'), F('b5', 'k5', 'o5')], atril: atrilAntes }), true);
  assert.equal(accionPrincipal({ cambios: true, pozo: 12 }), 'terminar');
  assert.equal(accionPrincipal({ cambios: true, pozo: 0 }), 'terminar');
});

test('reparto animado (v1.8): 14 fichas a cada uno, de una en una y empezando por ti', () => {
  const orden = ordenReparto();
  assert.equal(orden.length, 56);
  assert.deepEqual(orden.slice(0, 5), [0, 1, 2, 3, 0]);
  for (const j of [0, 1, 2, 3]) assert.equal(orden.filter((x) => x === j).length, 14);
});

test('vuelo de fichas (v1.8): transformación de origen a destino y recta centrada', async () => {
  const { transformacion, centrada, seMueve } = await import('../js/juegos/rummy/vuelo.js');
  const hasta = { left: 100, top: 200, width: 50, height: 70 };
  assert.equal(transformacion({ left: 300, top: 50, width: 25, height: 35 }, hasta),
    'translate(200.0px, -150.0px) scale(0.500, 0.500)');
  assert.equal(transformacion(hasta, hasta), 'translate(0.0px, 0.0px) scale(1.000, 1.000)');
  assert.deepEqual(centrada({ left: 0, top: 0, width: 200, height: 100 }, { width: 50, height: 70 }),
    { left: 75, top: 15, width: 50, height: 70 });
  assert.equal(seMueve(hasta, { ...hasta, left: 101 }), false);
  assert.equal(seMueve(hasta, { ...hasta, top: 260 }), true);
});

test('anillo del tiempo por turno (v1.8): de entero a agotado, y nada sin límite', async () => {
  const { fraccionRestante } = await import('../js/juegos/rummy/reglas.js');
  assert.equal(fraccionRestante(30, 0), 1);
  assert.equal(fraccionRestante(30, 15), 0.5);
  assert.equal(fraccionRestante(30, 45), 0);
  assert.equal(fraccionRestante(0, 10), null);
});

test('jugada de un rival (v1.8): las combinaciones se quedan en su sitio', async () => {
  const { mantenerOrden } = await import('../js/juegos/rummy/reglas.js');
  const A = [1, 2, 3], B = [10, 11, 12], C = [20, 21, 22];
  // El buscador las devuelve en otro orden y con una ficha añadida a B: el orden de antes se mantiene
  assert.deepEqual(mantenerOrden([A, B, C], [C, [10, 11, 12, 13], A]), [A, [10, 11, 12, 13], C]);
  // Una combinación nueva del todo va al final
  assert.deepEqual(mantenerOrden([A, B], [[30, 31, 32], B, A]), [A, B, [30, 31, 32]]);
  // B se parte en dos: la parte mayor se queda en su sitio y la otra va al final
  assert.deepEqual(mantenerOrden([A, B, C], [[12, 40, 41], A, C, [10, 11, 50]]), [A, [10, 11, 50], C, [12, 40, 41]]);
  // Si una desaparece (sus fichas pasan a otras), su sitio lo ocupa una nueva
  assert.deepEqual(mantenerOrden([A, B, C], [A, C, [60, 61, 62]]), [A, [60, 61, 62], C]);
  // Si desaparece una y no hay nueva, su hueco lo ocupa la última (las demás no se mueven)
  const D = [30, 31, 32], E = [40, 41, 42];
  assert.deepEqual(mantenerOrden([A, B, C, D, E], [A, C, D, E]), [A, E, C, D]);
  // Mesa vacía
  assert.deepEqual(mantenerOrden([], [A, B]), [A, B]);
});

test('los rivales no reorganizan la mesa si no hace falta (v1.8)', async () => {
  const { sinReorganizar, decidir } = await import('../js/juegos/rummy/ia.js');
  const mesa = [F('r1', 'r2', 'r3'), F('b5', 'k5', 'o5')];
  const sub = (a, b) => a.every((x) => b.includes(x));
  // Alargar una escalera, completar una serie y formar una combinación nueva: sin tocar nada más
  const r = sinReorganizar(mesa, F('r4', 'r5', 'b9', 'b10', 'b11'));
  assert.ok(r, 'cabe sin reorganizar');
  for (const c of mesa) assert.ok(r.some((x) => sub(c, x)), 'cada combinación de antes sigue entera');
  assert.equal(r.flat().length, 6 + 5);
  // Si para colocarla hay que partir una escalera, no se puede sin reorganizar
  assert.equal(sinReorganizar([F('k4', 'k5', 'k6', 'k7', 'k8')], F('b6', 'o6')), null);
  // Y en una jugada real del rival, las combinaciones de la mesa siguen enteras
  const j = decidir({ mesa, atril: F('r4', 'b9', 'b10', 'b11', 'k13'), bajado: true, nivel: 'intermedio', escala: 0.2 });
  assert.equal(j.tipo, 'jugar');
  for (const c of mesa) assert.ok(j.mesa.some((x) => sub(c, x)), 'no ha deshecho ninguna combinación');
});
