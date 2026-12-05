import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularEstadisticas, rachaActual, historicoMeses, mesesAtras } from '../js/core/estadisticas.js';
import { historicoHucha } from '../js/core/hucha.js';

const dia = (d, h = 10) => new Date(2026, 10, d, h).getTime();
const r = (juego, d, resultado, duracionSeg, dificultad = 'medio') =>
  ({ juego, dificultad, inicio: dia(d) - duracionSeg * 1000, fin: dia(d), duracionSeg, resultado, detalles: {} });

const HOY = new Date(2026, 10, 9, 18);

test('racha: días seguidos con alguna partida terminada', () => {
  assert.equal(rachaActual([], HOY), 0);
  assert.equal(rachaActual([r('sudoku', 9, 'terminada', 60)], HOY), 1);
  assert.equal(rachaActual([r('sudoku', 9, 'terminada', 60), r('sudoku', 8, 'terminada', 60), r('sudoku', 7, 'terminada', 60)], HOY), 3);
  // Hoy aún no ha jugado: la racha de ayer sigue viva
  assert.equal(rachaActual([r('sudoku', 8, 'terminada', 60), r('sudoku', 7, 'terminada', 60)], HOY), 2);
  // Hueco de un día: se rompe
  assert.equal(rachaActual([r('sudoku', 9, 'terminada', 60), r('sudoku', 7, 'terminada', 60)], HOY), 1);
  // Las abandonadas no cuentan
  assert.equal(rachaActual([r('sudoku', 9, 'abandonada', 60), r('sudoku', 8, 'terminada', 60)], HOY), 1);
  // Ni las de anteayer solas
  assert.equal(rachaActual([r('sudoku', 7, 'terminada', 60)], HOY), 0);
});

test('racha que cruza un cambio de mes', () => {
  const hoy = new Date(2026, 11, 1, 9);
  const filas = [
    { juego: 'sudoku', resultado: 'ganada', fin: new Date(2026, 11, 1, 8).getTime() },
    { juego: 'sudoku', resultado: 'ganada', fin: new Date(2026, 10, 30, 22).getTime() },
  ];
  assert.equal(rachaActual(filas, hoy), 2);
});

test('estadísticas de un juego', () => {
  const resultados = [
    r('sudoku', 9, 'terminada', 300, 'facil'),
    r('sudoku', 9, 'terminada', 250, 'facil'),
    r('sudoku', 8, 'abandonada', 100, 'facil'),
    r('sudoku', 8, 'terminada', 900, 'dificil'),
    r('sudoku', 3, 'terminada', 50, 'medio'),
    r('sudoku', 2, 'terminada', 40, 'medio'),
    r('rummy', 9, 'ganada', 1000, null),
  ];
  const e = calcularEstadisticas(resultados, 'sudoku', HOY);
  assert.equal(e.jugadas, 6);
  assert.equal(e.exitos, 5);
  assert.equal(e.racha, 2);
  assert.equal(e.tiempoTotal, 300 + 250 + 100 + 900 + 50 + 40);
  assert.deepEqual(e.mejorTiempo, { facil: 250, dificil: 900, medio: 40 });
  assert.equal(e.ultimas.length, 5);
  assert.ok(e.ultimas.every((u, i, a) => i === 0 || a[i - 1].fin >= u.fin), 'de más reciente a más antigua');

  const rummy = calcularEstadisticas(resultados, 'rummy', HOY);
  assert.deepEqual(rummy.mejorTiempo, { unica: 1000 });

  const vacio = calcularEstadisticas([], 'parejas', HOY);
  assert.deepEqual(vacio, { jugadas: 0, exitos: 0, racha: 0, tiempoTotal: 0, mejorTiempo: {}, ultimas: [] });
});

test('histórico por meses de calendario, también al cambiar de año', () => {
  const hoy = new Date(2027, 0, 15);
  assert.equal(mesesAtras(new Date(2027, 0, 1).getTime(), hoy), 0);
  assert.equal(mesesAtras(new Date(2026, 11, 31, 23).getTime(), hoy), 1);
  assert.equal(mesesAtras(new Date(2026, 9, 2).getTime(), hoy), 3);
  const fin = (a, m, d) => new Date(a, m, d, 10).getTime();
  const res = [
    { juego: 'sudoku', fin: fin(2027, 0, 3), duracionSeg: 600, resultado: 'terminada' },
    { juego: 'sudoku', fin: fin(2027, 0, 4), duracionSeg: 300, resultado: 'perdida' },
    { juego: 'sudoku', fin: fin(2026, 11, 20), duracionSeg: 60, resultado: 'terminada' },
    { juego: 'sudoku', fin: fin(2026, 8, 30), duracionSeg: 60, resultado: 'terminada' },   // hace 4 meses: fuera
    { juego: 'rummy', fin: fin(2026, 10, 5), duracionSeg: 900, resultado: 'ganada', detalles: { puntos: [42, -14, -14, -14] } },
  ];
  const h = historicoMeses(res, 'sudoku', hoy);
  assert.deepEqual(h.map((f) => f.etiqueta), ['Este mes', 'El mes pasado', 'Hace 2 meses', 'Hace 3 meses']);
  assert.deepEqual(h.map((f) => [f.jugadas, f.exitos, f.segundos]), [[2, 1, 900], [1, 1, 60], [0, 0, 0], [0, 0, 0]]);
  assert.equal(historicoMeses(res, 'rummy', hoy)[2].puntos, 42);
});

test('histórico de la hucha por meses', () => {
  const hoy = new Date(2026, 11, 6);
  const movs = [
    { fecha: new Date(2026, 11, 1).getTime(), importe: 80 },
    { fecha: new Date(2026, 11, 2).getTime(), importe: -35 },
    { fecha: new Date(2026, 10, 30).getTime(), importe: -20 },
  ];
  const h = historicoHucha(movs, hoy);
  assert.deepEqual(h[0], { etiqueta: 'Este mes', ganado: 80, perdido: 35, total: 45 });
  assert.deepEqual(h[1], { etiqueta: 'El mes pasado', ganado: 0, perdido: 20, total: -20 });
});
