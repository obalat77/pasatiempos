// Reglas de una partida del Sudoku de sumas (ESPECIFICACION.md §5.7, que remite a §5.1), sin pantalla.
// Son las del Sudoku, con los grupos guardados en la partida.
// La partida es un objeto simple (se puede guardar tal cual en IndexedDB).
// Las funciones lo modifican (v2.0: sin «Deshacer», así que ya no guardan los cambios).
import { VECINAS, UNIDADES, candidatosDe, contarBits } from '../../core/sudoku-base.js';

/**
 * @param {{ tablero: number[], solucion: number[], grupos: { celdas: number[], suma: number }[],
 *           dificultad: string }} sumas
 */
export function crearPartida({ tablero, solucion, grupos, dificultad, limiteErrores = 0 }) {
  return {
    dificultad,
    grupos: grupos.map((g) => ({ celdas: g.celdas.slice(), suma: g.suma })),
    dados: tablero.slice(),          // números iniciales (no se pueden cambiar)
    solucion: solucion.slice(),
    valores: tablero.slice(),        // lo que hay ahora en cada casilla
    notas: new Array(81).fill(0),    // máscara de bits 1–9 por casilla
    pistas: 0,
    errores: 0,                      // números equivocados puestos (para estadísticas y el límite)
    limiteErrores,                   // v1.9: 0 = sin límite; 3 o 5 (el ajuste, al empezar la partida)
  };
}

export const esDado = (p, i) => p.dados[i] !== 0;
export const esError = (p, i) => p.valores[i] !== 0 && p.valores[i] !== p.solucion[i];
/** v2.0: un número correcto ya no se puede cambiar ni borrar (los errores se ven en rojo, así que no hace falta). */
export const esCorrecto = (p, i) => p.valores[i] !== 0 && p.valores[i] === p.solucion[i];
const bloqueada = (p, i) => esDado(p, i) || esCorrecto(p, i);
export const tieneNota = (p, i, n) => (p.notas[i] & (1 << n)) !== 0;
export const casillasLlenas = (p) => p.valores.reduce((s, v) => s + (v ? 1 : 0), 0);
export const resuelto = (p) => p.valores.every((v, i) => v === p.solucion[i]);
/** v1.9: con límite de errores, la partida se pierde al llegar a él (las partidas de antes no tienen límite). */
export const perdida = (p) => (p.limiteErrores || 0) > 0 && p.errores >= p.limiteErrores;

/** Cuántas veces está puesto el número n (los 9 → su botón se atenúa). */
export const vecesPuesto = (p, n) => p.valores.reduce((s, v) => s + (v === n ? 1 : 0), 0);
export const numeroCompleto = (p, n) => vecesPuesto(p, n) >= 9;

/**
 * Pone el número n en la casilla i y quita esa nota de su fila, columna y bloque.
 * Devuelve false si no se puede (casilla inicial o el mismo número ya puesto).
 */
export function ponerNumero(p, i, n, { esPista = false } = {}) {
  if (bloqueada(p, i) || p.valores[i] === n) return false;
  p.valores[i] = n;
  p.notas[i] = 0;
  const bit = 1 << n;
  for (const k of VECINAS[i]) {
    p.notas[k] &= ~bit;
  }
  if (!esPista && n !== p.solucion[i]) p.errores++;
  return true;
}

/** Pone o quita la nota n en la casilla i (solo si está vacía). */
export function alternarNota(p, i, n) {
  if (esDado(p, i) || p.valores[i]) return false;
  p.notas[i] ^= 1 << n;
  return true;
}

/** Vacía la casilla i (número y notas). */
export function borrar(p, i) {
  if (bloqueada(p, i) || (!p.valores[i] && !p.notas[i])) return false;
  p.valores[i] = 0;
  p.notas[i] = 0;
  return true;
}

/**
 * Pista: rellena correctamente la casilla seleccionada si está vacía o equivocada;
 * si no, una casilla que solo admita un número; si no hay, la vacía con menos posibilidades.
 * Devuelve la casilla rellenada, o -1 si el tablero ya está resuelto.
 */
export function darPista(p, seleccionada = -1) {
  const pendiente = (i) => p.valores[i] !== p.solucion[i];
  let elegida = -1;

  if (seleccionada >= 0 && !esDado(p, seleccionada) && pendiente(seleccionada)) {
    elegida = seleccionada;
  } else {
    // Candidatos calculados solo con los números correctos (los errores no cuentan).
    const correctos = p.valores.map((v, i) => (v === p.solucion[i] ? v : 0));
    let menos = 10;
    for (let i = 0; i < 81; i++) {
      if (!pendiente(i)) continue;
      const n = contarBits(candidatosDe(correctos, i));
      if (n < menos) { menos = n; elegida = i; }
      if (n === 1) break;
    }
  }
  if (elegida < 0) return -1;
  ponerNumero(p, elegida, p.solucion[elegida], { esPista: true });
  p.pistas++;
  return elegida;
}

/** Grupo de la casilla i. */
export const grupoDe = (p, i) => p.grupos.find((g) => g.celdas.includes(i));

/** ¿El grupo de la casilla i está completo y bien? (para el sonido de «completar») */
export const grupoCompleto = (p, i) => grupoDe(p, i).celdas.every((k) => p.valores[k] === p.solucion[k]);

/** Resumen para Inicio («Continuar partida»). */
export function resumen(p) {
  const llenas = casillasLlenas(p);
  return { llenas, progreso: llenas / 81, texto: `${llenas} de 81 casillas` };
}


/**
 * Cuántas unidades (fila, columna, bloque) de la casilla i quedan completas y correctas
 * (para el sonido de «completar»).
 */
export function unidadesCompletas(p, i) {
  return UNIDADES.filter((u) => u.includes(i) && u.every((k) => p.valores[k] === p.solucion[k])).length;
}
