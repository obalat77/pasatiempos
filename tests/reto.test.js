import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearBDMemoria } from '../js/core/db.js';
import { crearHucha, SALDO_INICIAL } from '../js/core/hucha.js';
import { crearAzar } from '../js/core/azar.js';
import {
  PROBABILIDAD, PREMIO, claveDia, cuentaComoTerminada, pesosJuegos, elegirJuego, retoDeHoy, sortear,
  cumpleReto, fraseReto, lineasConReto, crearReto,
} from '../js/core/reto.js';

const JUEGOS = ['sudoku', 'sumas', 'palabras', 'parejas', 'calculos', 'rummy'];
const HOY = new Date(2026, 11, 7, 18, 30);   // lunes, 7 de diciembre, por la tarde
const DIA = 24 * 3600 * 1000;
const resultado = (juego, hace, r = 'terminada') => ({ juego, fin: HOY.getTime() - hace * DIA, resultado: r });

test('el día va en hora local', () => {
  assert.equal(claveDia(HOY), '2026-12-07');
  assert.equal(claveDia(new Date(2026, 11, 7, 23, 59)), '2026-12-07');
  assert.equal(claveDia(new Date(2026, 11, 8, 0, 1)), '2026-12-08');
});

test('terminar cuenta aunque se pierda; abandonar no', () => {
  for (const r of ['terminada', 'ganada', 'perdida']) assert.equal(cuentaComoTerminada(r), true);
  assert.equal(cuentaComoTerminada('abandonada'), false);
});

test('pesan más los juegos menos jugados en las dos últimas semanas', () => {
  const resultados = [
    resultado('sudoku', 1), resultado('sudoku', 2), resultado('sudoku', 3),
    resultado('parejas', 1),
    resultado('rummy', 20), resultado('rummy', 30),       // hace más de 14 días: no cuentan
    resultado('calculos', 1, 'abandonada'),               // abandonada: no cuenta
  ];
  const pesos = Object.fromEntries(pesosJuegos(JUEGOS, resultados, { hoy: HOY.getTime() }));
  assert.equal(pesos.sudoku, 1 / 4);
  assert.equal(pesos.parejas, 1 / 2);
  assert.equal(pesos.rummy, 1);
  assert.equal(pesos.calculos, 1);
  assert.equal(pesos.palabras, 1);
});

test('nunca se elige el juego del reto anterior', () => {
  const pesos = pesosJuegos(JUEGOS, [], { hoy: HOY.getTime(), excluir: 'rummy' });
  assert.deepEqual(pesos.map(([j]) => j), ['sudoku', 'sumas', 'palabras', 'parejas', 'calculos']);
  const azar = crearAzar(7).real;
  for (let i = 0; i < 500; i++) assert.notEqual(elegirJuego(pesos, azar), 'rummy');
});

test('reparto: el menos jugado sale más, pero no siempre', () => {
  // Sudoku jugado 9 veces, los demás 1 (pesos 1/10 frente a 1/2)
  const resultados = [...Array(9)].map(() => resultado('sudoku', 1)).concat(JUEGOS.slice(1).map((j) => resultado(j, 1)));
  const pesos = pesosJuegos(JUEGOS, resultados, { hoy: HOY.getTime() });
  const azar = crearAzar(11).real;
  const veces = Object.fromEntries(JUEGOS.map((j) => [j, 0]));
  for (let i = 0; i < 20000; i++) veces[elegirJuego(pesos, azar)]++;
  // 1/10 entre (1/10 + 5 · 1/2) = 3,8 %; cada uno de los otros, 19,2 %
  assert.ok(veces.sudoku > 20000 * 0.025 && veces.sudoku < 20000 * 0.055, `sudoku: ${veces.sudoku}`);
  for (const j of JUEGOS.slice(1)) assert.ok(veces[j] > 20000 * 0.17 && veces[j] < 20000 * 0.215, `${j}: ${veces[j]}`);
});

test('cada vez que se ve Inicio, un 10 %, y como mucho un reto al día', () => {
  assert.equal(PROBABILIDAD, 0.1);
  const azar = crearAzar(3).real;
  let salen = 0;
  for (let i = 0; i < 20000; i++) if (sortear(null, { juegos: JUEGOS, resultados: [], hoy: HOY, azar })) salen++;
  assert.ok(salen > 20000 * 0.09 && salen < 20000 * 0.11, `salen ${salen}`);
  // Si hoy ya salió uno (cumplido o no), no sale otro
  const hoy = { fecha: '2026-12-07', juego: 'parejas', cumplido: false };
  for (let i = 0; i < 200; i++) assert.equal(sortear(hoy, { juegos: JUEGOS, resultados: [], hoy: HOY, azar: () => 0 }), null);
  assert.equal(sortear({ ...hoy, cumplido: true }, { juegos: JUEGOS, resultados: [], hoy: HOY, azar: () => 0 }), null);
  // El de ayer no cuenta: hoy puede salir otro, y no del mismo juego
  const ayer = { fecha: '2026-12-06', juego: 'parejas', cumplido: true };
  assert.equal(sortear(ayer, { juegos: JUEGOS, resultados: [], hoy: HOY, azar: () => 0.5 }), null);   // 50 %: no sale
  const seguro = sortear(ayer, { juegos: JUEGOS, resultados: [], hoy: HOY, azar: () => 0.05 });
  assert.deepEqual({ ...seguro, juego: undefined }, { fecha: '2026-12-07', juego: undefined, cumplido: false });
  assert.notEqual(seguro.juego, 'parejas');
});

test('con 10 vistas al día, sale reto unos dos de cada tres días', () => {
  const azar = crearAzar(21).real;
  let estado = null, dias = 0;
  for (let d = 0; d < 3000; d++) {
    const hoy = new Date(2027, 0, 1 + d, 12);
    for (let v = 0; v < 10; v++) {
      const nuevo = sortear(estado, { juegos: JUEGOS, resultados: [], hoy, azar });
      if (nuevo) { estado = nuevo; dias++; }
    }
  }
  // 1 − 0,9^10 = 65 %
  assert.ok(dias / 3000 > 0.62 && dias / 3000 < 0.68, `${dias} de 3000`);
});

test('el reto vale solo ese día, para ese juego y una vez', () => {
  const reto = { fecha: '2026-12-07', juego: 'parejas', cumplido: false };
  assert.ok(retoDeHoy(reto, HOY));
  assert.equal(retoDeHoy(reto, new Date(2026, 11, 8, 0, 0, 1)), null);   // pasada la medianoche
  assert.equal(cumpleReto(reto, 'parejas', 'ganada', HOY), true);
  assert.equal(cumpleReto(reto, 'parejas', 'perdida', HOY), true);
  assert.equal(cumpleReto(reto, 'parejas', 'abandonada', HOY), false);
  assert.equal(cumpleReto(reto, 'sudoku', 'terminada', HOY), false);
  assert.equal(cumpleReto({ ...reto, cumplido: true }, 'parejas', 'ganada', HOY), false);
  assert.equal(cumpleReto(reto, 'parejas', 'ganada', new Date(2026, 11, 8, 9)), false);
});

test('frases', () => {
  assert.equal(fraseReto('parejas', 'Parejas de números'), 'Si hoy terminas una partida de Parejas de números, te llevas 25 pesetas.');
  assert.equal(fraseReto('palabras', 'Palabras'), 'Si hoy completas un nivel de Palabras, te llevas 25 pesetas.');
});

test('en la tarjeta del final, la pastilla del reto va antes de «En la hucha», que ya la cuenta', () => {
  const antes = [{ texto: 'Has ganado 40 pesetas', tipo: 'gana' }, { texto: 'En la hucha: 140 pesetas', saldo: 140 }];
  assert.deepEqual(lineasConReto(antes, 165), [
    { texto: 'Has ganado 40 pesetas', tipo: 'gana' },
    { texto: 'Reto de hoy: +25 pesetas', tipo: 'gana' },
    { texto: 'En la hucha: 165 pesetas', saldo: 165 },
  ]);
  // Sin líneas (partida sin pesetas): las dos
  assert.deepEqual(lineasConReto([], 125), [
    { texto: 'Reto de hoy: +25 pesetas', tipo: 'gana' },
    { texto: 'En la hucha: 125 pesetas', saldo: 125 },
  ]);
});

test('guardado: sale, se marca la fila, se cumple una sola vez y cobra 25', async () => {
  const db = crearBDMemoria();
  const hucha = crearHucha(db);
  let ahora = HOY;
  const reto = crearReto(db, { ahora: () => ahora, azar: () => 0.05 });
  assert.equal(await reto.vigente(), null);
  const nuevo = await reto.alVerInicio(JUEGOS, []);
  assert.ok(nuevo);
  assert.deepEqual(await reto.vigente(), nuevo);
  assert.equal(await reto.alVerInicio(JUEGOS, []), null);   // hoy ya hay uno
  // Otro juego o abandonar: nada
  const otro = JUEGOS.find((j) => j !== nuevo.juego);
  assert.deepEqual(await reto.alTerminar(hucha, otro, 'terminada', []), []);
  assert.deepEqual(await reto.alTerminar(hucha, nuevo.juego, 'abandonada', []), []);
  // Terminada (aunque perdida): cobra
  const lineas = await reto.alTerminar(hucha, nuevo.juego, 'perdida', []);
  assert.equal(lineas[0].texto, 'Reto de hoy: +25 pesetas');
  assert.equal(await hucha.saldo(), SALDO_INICIAL + PREMIO);
  const movs = await hucha.movimientos();
  assert.deepEqual(movs.map((m) => [m.juego, m.concepto, m.importe]), [[nuevo.juego, 'reto', 25]]);
  // Ya cumplido: ni se cobra otra vez ni sale en Inicio
  assert.deepEqual(await reto.alTerminar(hucha, nuevo.juego, 'terminada', []), []);
  assert.equal(await hucha.saldo(), SALDO_INICIAL + PREMIO);
  assert.equal(await reto.vigente(), null);
  // Al día siguiente puede salir otro, de otro juego
  ahora = new Date(2026, 11, 8, 10);
  const manana = await reto.alVerInicio(JUEGOS, []);
  assert.ok(manana);
  assert.notEqual(manana.juego, nuevo.juego);
});

test('sin hucha no se marca como cumplido', async () => {
  const db = crearBDMemoria();
  const reto = crearReto(db, { ahora: () => HOY, azar: () => 0.05 });
  const nuevo = await reto.alVerInicio(JUEGOS, []);
  assert.deepEqual(await reto.alTerminar(null, nuevo.juego, 'terminada', []), []);
  assert.ok(await reto.vigente());
});

test('forzado (solo en local): sale siempre, del juego pedido, una vez por carga', async () => {
  const db = crearBDMemoria();
  const reto = crearReto(db, { ahora: () => HOY, azar: () => 0.99, forzar: 'rummy' });
  assert.equal((await reto.alVerInicio(JUEGOS, [])).juego, 'rummy');
  assert.equal(await reto.alVerInicio(JUEGOS, []), null);
});
