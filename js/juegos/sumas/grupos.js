// Reparto del tablero en grupos («jaulas») para el Sudoku de sumas (ESPECIFICACION.md §5.7).
// Como el generador de KSudoku (KDE): cada grupo crece desde una casilla, empezando por las que
// se han quedado encerradas, con casillas vecinas y sin repetir número.
import { fila, columna } from '../../core/sudoku-base.js';

/** Casillas vecinas (arriba, abajo, izquierda, derecha). */
export const ADYACENTES = Array.from({ length: 81 }, (_, i) => {
  const f = fila(i), c = columna(i), r = [];
  if (f > 0) r.push(i - 9);
  if (f < 8) r.push(i + 9);
  if (c > 0) r.push(i - 1);
  if (c < 8) r.push(i + 1);
  return r;
});

/**
 * @param {number[]} solucion  tablero completo
 * @param {{ min: number, max: number }} tam  tamaño de los grupos
 * @returns {{ grupos: { celdas: number[], suma: number }[], grupoDe: number[] }}
 *   Los grupos van ordenados por su primera casilla, y cada uno con sus casillas en orden:
 *   `celdas[0]` es la casilla donde se escribe la suma (la de más arriba y más a la izquierda).
 */
export function hacerGrupos(solucion, { min, max }, azar) {
  const grupoDe = new Array(81).fill(-1);
  const grupos = [];
  const libresAlrededor = (i) => ADYACENTES[i].reduce((n, k) => n + (grupoDe[k] < 0 ? 1 : 0), 0);
  let quedan = 81;

  while (quedan) {
    // Primero una casilla encerrada (sin salida o con una sola); si no hay, una al azar.
    let inicio = -1, menos = 2;
    for (let i = 0; i < 81; i++) {
      if (grupoDe[i] >= 0) continue;
      const n = libresAlrededor(i);
      if (n < menos) { menos = n; inicio = i; if (n === 0) break; }
    }
    if (inicio < 0) {
      const libres = [];
      for (let i = 0; i < 81; i++) if (grupoDe[i] < 0) libres.push(i);
      inicio = azar.elegir(libres);
    }

    const tamaño = azar.entero(min, max);
    const id = grupos.length;
    const celdas = [inicio];
    let usados = 1 << solucion[inicio];
    grupoDe[inicio] = id;
    while (celdas.length < tamaño) {
      const opciones = [];
      for (const c of celdas) {
        for (const k of ADYACENTES[c]) {
          if (grupoDe[k] < 0 && !(usados & (1 << solucion[k])) && !opciones.includes(k)) opciones.push(k);
        }
      }
      if (!opciones.length) break;
      // Si una vecina se quedaría encerrada, se la lleva este grupo.
      const k = opciones.find((o) => libresAlrededor(o) === 0) ?? azar.elegir(opciones);
      celdas.push(k);
      usados |= 1 << solucion[k];
      grupoDe[k] = id;
    }
    grupos.push({ celdas, suma: 0 });
    quedan -= celdas.length;
  }

  // Casillas solas: se unen a un grupo vecino que no tenga su número (puede pasar de max en 1).
  for (const g of grupos) {
    if (g.celdas.length !== 1) continue;
    const i = g.celdas[0];
    let destino = null;
    for (const k of ADYACENTES[i]) {
      const o = grupos[grupoDe[k]];
      if (o === g || o.celdas.length < 2 || o.celdas.length > max) continue;
      if (o.celdas.some((c) => solucion[c] === solucion[i])) continue;
      if (!destino || o.celdas.length < destino.celdas.length) destino = o;
    }
    if (destino) { destino.celdas.push(i); g.celdas = []; }
  }

  const finales = grupos.filter((g) => g.celdas.length)
    .map((g) => {
      const celdas = g.celdas.slice().sort((a, b) => a - b);
      return { celdas, suma: celdas.reduce((s, c) => s + solucion[c], 0) };
    })
    .sort((a, b) => a.celdas[0] - b.celdas[0]);
  grupoDe.fill(-1);
  finales.forEach((g, k) => g.celdas.forEach((c) => { grupoDe[c] = k; }));
  return { grupos: finales, grupoDe };
}

