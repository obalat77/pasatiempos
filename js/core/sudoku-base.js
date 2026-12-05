// Base común del Sudoku y del Sudoku de sumas (ESPECIFICACION.md §2.4, v1.9):
// geometría del tablero 9×9, máscaras de bits y resolutor por búsqueda.
// Un tablero es un array de 81 enteros: 0 = vacía, 1–9 = número.
// Las máscaras de candidatos usan los bits 1–9 (bit n = el número n es posible).

export const TODOS = 0b1111111110; // bits 1–9

export const fila = (i) => (i / 9) | 0;
export const columna = (i) => i % 9;
export const bloque = (i) => ((fila(i) / 3) | 0) * 3 + ((columna(i) / 3) | 0);

/** Las 27 unidades: 9 filas, 9 columnas, 9 bloques (cada una, 9 índices). */
export const UNIDADES = (() => {
  const u = [];
  for (let f = 0; f < 9; f++) u.push(Array.from({ length: 9 }, (_, c) => f * 9 + c));
  for (let c = 0; c < 9; c++) u.push(Array.from({ length: 9 }, (_, f) => f * 9 + c));
  for (let b = 0; b < 9; b++) {
    const f0 = ((b / 3) | 0) * 3, c0 = (b % 3) * 3;
    u.push(Array.from({ length: 9 }, (_, k) => (f0 + ((k / 3) | 0)) * 9 + c0 + (k % 3)));
  }
  return u;
})();

/** Para cada casilla, las 20 casillas que comparten fila, columna o bloque. */
export const VECINAS = Array.from({ length: 81 }, (_, i) => {
  const s = new Set();
  for (let k = 0; k < 81; k++) {
    if (k !== i && (fila(k) === fila(i) || columna(k) === columna(i) || bloque(k) === bloque(i))) s.add(k);
  }
  return [...s];
});

export function contarBits(m) {
  let n = 0;
  while (m) { m &= m - 1; n++; }
  return n;
}

/** Números presentes en una máscara: 0b10010 → [1, 4] */
export function bitsANumeros(m) {
  const r = [];
  for (let n = 1; n <= 9; n++) if (m & (1 << n)) r.push(n);
  return r;
}

/** Único número de una máscara con un solo bit. */
export function unicoNumero(m) {
  return 31 - Math.clz32(m);
}

/** Candidatos de una casilla según los números puestos en el tablero. */
export function candidatosDe(tablero, i) {
  if (tablero[i]) return 0;
  let usados = 0;
  for (const k of VECINAS[i]) if (tablero[k]) usados |= 1 << tablero[k];
  return TODOS & ~usados;
}

/** ¿Hay dos números iguales en alguna unidad? (ignora vacías) */
export function tieneConflictos(tablero) {
  for (const u of UNIDADES) {
    let vistos = 0;
    for (const i of u) {
      const v = tablero[i];
      if (!v) continue;
      if (vistos & (1 << v)) return true;
      vistos |= 1 << v;
    }
  }
  return false;
}

// ---------- Resolutor por búsqueda (vuelta atrás, con la casilla más restringida primero) ----------
// Sirve para comprobar que un tablero tiene solución única y para crear soluciones al azar.

const F = Array.from({ length: 81 }, (_, i) => fila(i));
const C = Array.from({ length: 81 }, (_, i) => columna(i));
const B = Array.from({ length: 81 }, (_, i) => bloque(i));

/**
 * Recorre soluciones. `alEncontrar(tablero)` devuelve true para parar.
 * `orden(mascara)` da el orden en que probar los números (por defecto, de menor a mayor).
 */
function buscar(inicial, alEncontrar, orden) {
  const t = inicial.slice();
  const fs = new Array(9).fill(0), cs = new Array(9).fill(0), bs = new Array(9).fill(0);
  for (let i = 0; i < 81; i++) {
    const v = t[i];
    if (!v) continue;
    const bit = 1 << v;
    if ((fs[F[i]] | cs[C[i]] | bs[B[i]]) & bit) return; // tablero contradictorio
    fs[F[i]] |= bit; cs[C[i]] |= bit; bs[B[i]] |= bit;
  }

  const paso = () => {
    let mejor = -1, mejorMascara = 0, mejorCuenta = 10;
    for (let i = 0; i < 81; i++) {
      if (t[i]) continue;
      const m = TODOS & ~(fs[F[i]] | cs[C[i]] | bs[B[i]]);
      const n = contarBits(m);
      if (n === 0) return false;
      if (n < mejorCuenta) {
        mejor = i; mejorMascara = m; mejorCuenta = n;
        if (n === 1) break;
      }
    }
    if (mejor === -1) return alEncontrar(t);

    const f = F[mejor], c = C[mejor], b = B[mejor];
    for (const v of orden(mejorMascara)) {
      const bit = 1 << v;
      t[mejor] = v; fs[f] |= bit; cs[c] |= bit; bs[b] |= bit;
      if (paso()) return true;
      t[mejor] = 0; fs[f] &= ~bit; cs[c] &= ~bit; bs[b] &= ~bit;
    }
    return false;
  };
  paso();
}

const ordenNatural = (m) => {
  const r = [];
  for (let n = 1; n <= 9; n++) if (m & (1 << n)) r.push(n);
  return r;
};

/** Cuántas soluciones tiene (deja de contar al llegar a `limite`). */
export function contarSoluciones(tablero, limite = 2) {
  let n = 0;
  buscar(tablero, () => ++n >= limite, ordenNatural);
  return n;
}

export const tieneSolucionUnica = (tablero) => contarSoluciones(tablero, 2) === 1;

/** Primera solución encontrada, o null. */
export function resolver(tablero) {
  let sol = null;
  buscar(tablero, (t) => { sol = t.slice(); return true; }, ordenNatural);
  return sol;
}

/** Un tablero completo y válido al azar. */
export function solucionAleatoria(azar) {
  let sol = null;
  buscar(new Array(81).fill(0), (t) => { sol = t.slice(); return true; },
    (m) => azar.barajar(ordenNatural(m)));
  return sol;
}
