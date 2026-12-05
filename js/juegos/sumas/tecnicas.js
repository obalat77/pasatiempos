// Resolutor «humano» del Sudoku de sumas (ESPECIFICACION.md §5.7): aplica técnicas de deducción
// de menor a mayor dificultad y anota la más difícil que ha necesitado. Sirve para generar
// (cada hueco se mantiene solo si el tablero se sigue resolviendo así) y para clasificar.
//
// Niveles:
//   1  Casilla con un solo candidato, número que solo cabe en un sitio, y combinaciones de cada
//      grupo (qué números pueden ir en cada casilla según la suma y el tamaño)
//   2  Intersecciones de bloque y línea, y número obligado de un grupo que está entero en una
//      fila, columna o bloque
//   3  Regla del 45 en una fila, columna o bloque
//   4  Regla del 45 con 2 o 3 filas o columnas seguidas, y parejas desnudas
// Todas las deducciones son correctas, así que si se llega al final la solución es única.
import { UNIDADES, VECINAS, TODOS, contarBits, unicoNumero, bloque } from '../../core/sudoku-base.js';

export const NIVEL_MAXIMO = 4;

const ES_VECINA = VECINAS.map((v) => {
  const s = new Uint8Array(81);
  for (const k of v) s[k] = 1;
  return s;
});
const UNIDADES_DE = Array.from({ length: 81 }, (_, i) => UNIDADES.filter((u) => u.includes(i)));

// Regiones para la regla del 45: cada unidad (nivel 3) y 2 o 3 filas o columnas seguidas (nivel 4).
const REGIONES = (() => {
  const r = UNIDADES.map((celdas) => ({ celdas, veces: 1, nivel: 3 }));
  for (const g of [0, 9]) {
    for (let a = 0; a < 8; a++) r.push({ celdas: [...UNIDADES[g + a], ...UNIDADES[g + a + 1]], veces: 2, nivel: 4 });
    for (let a = 0; a < 7; a++) {
      r.push({ celdas: [...UNIDADES[g + a], ...UNIDADES[g + a + 1], ...UNIDADES[g + a + 2]], veces: 3, nivel: 4 });
    }
  }
  return r;
})();
const MAX_CASILLAS_45 = 4;

/**
 * Restricciones de suma que se deducen de los grupos (solo dependen de ellos, no de los números):
 * los propios grupos y las sumas de la regla del 45 («lo que falta» dentro de una región y
 * «lo que sobresale» fuera de ella).
 * Cada restricción: { celdas, suma, distintas } — `distintas`: todos sus números son distintos
 * (grupos y casillas de una misma unidad); si no, solo se exige entre casillas vecinas.
 */
export function prepararReglas(grupos, grupoDe) {
  const deGrupos = grupos.map((g) => ({ celdas: g.celdas, suma: g.suma, distintas: true }));
  const r45 = { 3: [], 4: [] };
  for (const region of REGIONES) {
    const dentro = new Uint8Array(81);
    for (const i of region.celdas) dentro[i] = 1;
    let sumaEnteros = 0, sumaParciales = 0;
    const faltan = [], sobran = [], vistos = new Set();
    for (const i of region.celdas) {
      const k = grupoDe[i];
      if (vistos.has(k)) continue;
      vistos.add(k);
      const g = grupos[k];
      if (g.celdas.every((c) => dentro[c])) sumaEnteros += g.suma;
      else {
        sumaParciales += g.suma;
        for (const c of g.celdas) (dentro[c] ? faltan : sobran).push(c);
      }
    }
    const sumaFaltan = 45 * region.veces - sumaEnteros;
    if (faltan.length && faltan.length <= MAX_CASILLAS_45) {
      r45[region.nivel].push({ celdas: faltan, suma: sumaFaltan, distintas: region.veces === 1 });
    }
    if (sobran.length && sobran.length <= MAX_CASILLAS_45) {
      r45[region.nivel].push({ celdas: sobran, suma: sumaParciales - sumaFaltan, distintas: false });
    }
  }
  return { grupos: deGrupos, r45: r45[3], r45varias: r45[4] };
}

class Estado {
  constructor(tablero) {
    this.t = tablero.slice();
    this.cand = new Array(81).fill(0);
    this.valido = true;
    for (let i = 0; i < 81; i++) {
      if (this.t[i]) continue;
      let m = TODOS;
      for (const k of VECINAS[i]) if (this.t[k]) m &= ~(1 << this.t[k]);
      this.cand[i] = m;
      if (!m) this.valido = false;
    }
  }

  colocar(i, v) {
    this.t[i] = v;
    this.cand[i] = 0;
    const bit = 1 << v;
    for (const k of VECINAS[i]) {
      if (this.cand[k] & bit) {
        this.cand[k] &= ~bit;
        if (!this.cand[k] && !this.t[k]) this.valido = false;
      }
    }
  }

  /** Deja en la casilla i solo los candidatos de `mascara`. Devuelve true si cambió algo. */
  limitar(i, mascara) {
    if (this.t[i]) return false;
    const n = this.cand[i] & mascara;
    if (n === this.cand[i]) return false;
    this.cand[i] = n;
    if (!n) this.valido = false;
    return true;
  }

  get completo() {
    return this.t.every((v) => v !== 0);
  }
}

/**
 * Recorre todas las formas de rellenar una restricción con los candidatos actuales.
 * Devuelve, por casilla, los números que aparecen en alguna (`posibles`), y los números que
 * aparecen en todas las formas (`siempre`). `posibles` es null si no hay ninguna forma.
 */
function analizar(e, r) {
  const n = r.celdas.length;
  const posibles = new Array(n).fill(0);
  const val = new Array(n);
  let siempre = TODOS, alguna = false;
  const rec = (p, resto, usados) => {
    if (p === n) {
      if (resto) return;
      alguna = true;
      let m = 0;
      for (let q = 0; q < n; q++) { posibles[q] |= 1 << val[q]; m |= 1 << val[q]; }
      siempre &= m;
      return;
    }
    const i = r.celdas[p];
    const m = e.t[i] ? 1 << e.t[i] : e.cand[i];
    const quedanDespues = n - p - 1;
    for (let v = 1; v <= 9 && v + quedanDespues <= resto; v++) {
      if (!(m & (1 << v))) continue;
      if (r.distintas) {
        if (usados & (1 << v)) continue;
      } else {
        let choca = false;
        for (let q = 0; q < p; q++) if (val[q] === v && ES_VECINA[i][r.celdas[q]]) { choca = true; break; }
        if (choca) continue;
      }
      val[p] = v;
      rec(p + 1, resto - v, usados | (1 << v));
    }
  };
  rec(0, r.suma, 0);
  return alguna ? { posibles, siempre } : { posibles: null, siempre: 0 };
}

function aplicarSumas(e, lista) {
  for (const r of lista) {
    const { posibles } = analizar(e, r);
    if (!posibles) { e.valido = false; return true; }
    let cambio = false;
    r.celdas.forEach((i, q) => { if (e.limitar(i, posibles[q])) cambio = true; });
    if (cambio) return true;
  }
  return false;
}

// ---------- Nivel 1 ----------

function soloUnCandidato(e) {
  for (let i = 0; i < 81; i++) {
    if (!e.t[i] && contarBits(e.cand[i]) === 1) { e.colocar(i, unicoNumero(e.cand[i])); return true; }
  }
  return false;
}

function soloUnSitio(e) {
  for (const u of UNIDADES) {
    for (let v = 1; v <= 9; v++) {
      const bit = 1 << v;
      let sitio = -1, n = 0, esta = false;
      for (const i of u) {
        if (e.t[i] === v) { esta = true; break; }
        if (e.cand[i] & bit) { sitio = i; n++; }
      }
      if (!esta && n === 1) { e.colocar(sitio, v); return true; }
    }
  }
  return false;
}

// ---------- Nivel 2 ----------

function intersecciones(e) {
  // Bloque → línea: si en un bloque un número solo puede ir en una fila (o columna), sale del resto de esa línea.
  for (let b = 0; b < 9; b++) {
    const bloqueU = UNIDADES[18 + b];
    for (let v = 1; v <= 9; v++) {
      const bit = 1 << v;
      const sitios = bloqueU.filter((i) => e.cand[i] & bit);
      if (sitios.length < 2) continue;
      for (const linea of UNIDADES_DE[sitios[0]].slice(0, 2)) {
        if (!sitios.every((i) => linea.includes(i))) continue;
        let cambio = false;
        for (const i of linea) if (bloque(i) !== b && e.limitar(i, ~bit)) cambio = true;
        if (cambio) return true;
      }
    }
  }
  // Línea → bloque: si en una línea un número solo puede ir dentro de un bloque, sale del resto del bloque.
  for (let l = 0; l < 18; l++) {
    const linea = UNIDADES[l];
    for (let v = 1; v <= 9; v++) {
      const bit = 1 << v;
      const sitios = linea.filter((i) => e.cand[i] & bit);
      if (sitios.length < 2 || !sitios.every((i) => bloque(i) === bloque(sitios[0]))) continue;
      let cambio = false;
      for (const i of UNIDADES[18 + bloque(sitios[0])]) if (!linea.includes(i) && e.limitar(i, ~bit)) cambio = true;
      if (cambio) return true;
    }
  }
  return false;
}

function obligados(e, grupos) {
  // Número que va seguro en un grupo que está entero en una unidad: no puede ir en el resto de la unidad.
  for (const r of grupos) {
    const { siempre } = analizar(e, r);
    if (!siempre) continue;
    for (const u of UNIDADES_DE[r.celdas[0]]) {
      if (!r.celdas.every((i) => u.includes(i))) continue;
      let cambio = false;
      for (const i of u) if (!r.celdas.includes(i) && e.limitar(i, ~siempre)) cambio = true;
      if (cambio) return true;
    }
  }
  return false;
}

// ---------- Nivel 4 ----------

function parejasDesnudas(e) {
  for (const u of UNIDADES) {
    const vacias = u.filter((i) => !e.t[i]);
    for (let a = 0; a < vacias.length; a++) {
      const m = e.cand[vacias[a]];
      if (contarBits(m) !== 2) continue;
      for (let b = a + 1; b < vacias.length; b++) {
        if (e.cand[vacias[b]] !== m) continue;
        let cambio = false;
        for (const i of vacias) if (i !== vacias[a] && i !== vacias[b] && e.limitar(i, ~m)) cambio = true;
        if (cambio) return true;
      }
    }
  }
  return false;
}

/**
 * Intenta resolver solo con deducción.
 * @param {number[]} tablero  0 = vacía
 * @param {ReturnType<typeof prepararReglas>} reglas
 * @returns {{ resuelto: boolean, nivel: number, tablero: number[] }}
 *   nivel = técnica más difícil que hizo falta (0 si ya estaba completo).
 */
export function resolverConTecnicas(tablero, reglas, nivelMaximo = NIVEL_MAXIMO) {
  const tecnicas = [
    [1, soloUnCandidato],
    [1, soloUnSitio],
    [1, (e) => aplicarSumas(e, reglas.grupos)],
    [2, intersecciones],
    [2, (e) => obligados(e, reglas.grupos)],
    [3, (e) => aplicarSumas(e, reglas.r45)],
    [4, parejasDesnudas],
    [4, (e) => aplicarSumas(e, reglas.r45varias)],
  ];
  const e = new Estado(tablero);
  let nivel = 0;
  while (e.valido && !e.completo) {
    let avance = false;
    for (const [n, tecnica] of tecnicas) {
      if (n > nivelMaximo) break;
      if (tecnica(e)) {
        nivel = Math.max(nivel, n);
        avance = true;
        break; // volver a empezar por las técnicas más fáciles
      }
    }
    if (!avance) break;
  }
  return { resuelto: e.valido && e.completo, nivel, tablero: e.t };
}
