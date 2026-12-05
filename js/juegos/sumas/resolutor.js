// Resolutor por búsqueda (vuelta atrás) del Sudoku de sumas, que conoce los grupos.
// Es independiente del resolutor por técnicas: las pruebas lo usan para comprobar
// que los tableros generados tienen solución única (ESPECIFICACION.md §5.7 y §7).
import { VECINAS } from '../../core/sudoku-base.js';

/**
 * Cuántas soluciones tiene (deja de contar al llegar a `limite`).
 * @param {number[]} tablero  0 = vacía
 * @param {{ celdas: number[], suma: number }[]} grupos
 */
export function contarSoluciones(tablero, grupos, limite = 2) {
  const t = tablero.slice();
  const grupoDe = new Array(81);
  grupos.forEach((g, k) => g.celdas.forEach((c) => { grupoDe[c] = k; }));

  const cabe = (i, v) => {
    for (const k of VECINAS[i]) if (t[k] === v) return false;
    const g = grupos[grupoDe[i]];
    let suma = v, vacias = 0, usados = 1 << v;
    for (const c of g.celdas) {
      if (c === i) continue;
      const x = t[c];
      if (!x) { vacias++; continue; }
      if (usados & (1 << x)) return false;
      usados |= 1 << x;
      suma += x;
    }
    if (!vacias) return suma === g.suma;
    // Las vacías llevarán números distintos que aún no estén en el grupo: cotas mínima y máxima.
    let menor = 0, mayor = 0;
    for (let d = 1, n = 0; d <= 9 && n < vacias; d++) if (!(usados & (1 << d))) { menor += d; n++; }
    for (let d = 9, n = 0; d >= 1 && n < vacias; d--) if (!(usados & (1 << d))) { mayor += d; n++; }
    return suma + menor <= g.suma && suma + mayor >= g.suma;
  };

  let n = 0;
  const paso = () => {
    let mejor = -1, opciones = null;
    for (let i = 0; i < 81; i++) {
      if (t[i]) continue;
      const o = [];
      for (let v = 1; v <= 9; v++) if (cabe(i, v)) o.push(v);
      if (!o.length) return false;
      if (!opciones || o.length < opciones.length) {
        mejor = i; opciones = o;
        if (o.length === 1) break;
      }
    }
    if (mejor < 0) return ++n >= limite;
    for (const v of opciones) {
      t[mejor] = v;
      if (paso()) return true;
    }
    t[mejor] = 0;
    return false;
  };

  // Un tablero de partida contradictorio no tiene solución.
  for (let i = 0; i < 81; i++) {
    if (!t[i]) continue;
    const v = t[i];
    t[i] = 0;
    const ok = cabe(i, v);
    t[i] = v;
    if (!ok) return 0;
  }
  paso();
  return n;
}
