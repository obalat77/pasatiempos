// Generador del Sudoku de sumas con solución única, en el dispositivo (ESPECIFICACION.md §5.7).
//
// 1. Se crea una solución completa al azar.
// 2. Se reparte en grupos (grupos.js) del tamaño de la dificultad.
// 3. Se quitan números en orden aleatorio; cada hueco se mantiene solo si el tablero sigue
//    pudiéndose resolver por deducción con las técnicas permitidas (eso garantiza también
//    que la solución es única).
// 4. Se comprueba que el tablero necesita la técnica mínima de su dificultad y no tiene más
//    cifras de partida de las previstas. Si no, otra solución (hasta agotar el tiempo;
//    entonces se usa el mejor).
// Va en un Web Worker (worker.js), para que la pantalla no se quede parada mientras tanto.
import { crearAzar } from '../../core/azar.js';
import { solucionAleatoria } from '../../core/sudoku-base.js';
import { hacerGrupos } from './grupos.js';
import { prepararReglas, resolverConTecnicas } from './tecnicas.js';

export const NIVELES = {
  // v1.9, revisados con el usuario (antes eran demasiado difíciles; ver ESPECIFICACION.md §5.7).
  //        tamaño de los grupos   cifras de partida   técnica mínima y máxima (ver tecnicas.js)
  facil:   { tam: { min: 2, max: 3 }, dados: 36, nivelMin: 1, nivelMax: 1 },
  medio:   { tam: { min: 2, max: 3 }, dados: 26, nivelMin: 2, nivelMax: 2 },
  dificil: { tam: { min: 2, max: 4 }, dados: 16, nivelMin: 3, nivelMax: 3 },
  experto: { tam: { min: 2, max: 5 }, dados: 8, nivelMin: 4, nivelMax: 4 },
};

const contarDados = (t) => t.reduce((n, v) => n + (v ? 1 : 0), 0);

function vaciar(solucion, reglas, { dados, nivelMax }, azar) {
  const t = solucion.slice();
  let quedan = 81;
  for (const i of azar.barajar([...Array(81).keys()])) {
    if (quedan <= dados) break;
    const v = t[i];
    t[i] = 0;
    if (resolverConTecnicas(t, reglas, nivelMax).resuelto) quedan--;
    else t[i] = v;
  }
  return t;
}

/**
 * @param {'facil'|'medio'|'dificil'|'experto'} dificultad
 * @param {{ azar?: object, semilla?: number, tiempoMax?: number, ahora?: () => number }} opciones
 * @returns {{ tablero: number[], solucion: number[], grupos: { celdas: number[], suma: number }[],
 *             dificultad: string, nivel: number, dados: number, intentos: number }}
 */
export function generarSumas(dificultad, opciones = {}) {
  const config = NIVELES[dificultad];
  if (!config) throw new Error(`Dificultad desconocida: ${dificultad}`);
  const azar = opciones.azar || crearAzar(opciones.semilla);
  const ahora = opciones.ahora || (() => Date.now());
  const limite = ahora() + (opciones.tiempoMax ?? 4000);

  let mejor = null;
  let intentos = 0;
  do {
    intentos++;
    const solucion = solucionAleatoria(azar);
    const { grupos, grupoDe } = hacerGrupos(solucion, config.tam, azar);
    const reglas = prepararReglas(grupos, grupoDe);
    const tablero = vaciar(solucion, reglas, config, azar);
    const { nivel } = resolverConTecnicas(tablero, reglas, config.nivelMax);
    const candidato = { tablero, solucion, grupos, dificultad, nivel, dados: contarDados(tablero) };
    if (nivel >= config.nivelMin && candidato.dados <= config.dados) return { ...candidato, intentos };
    // Si no, quedarse con el mejor: primero el que llega al nivel, después el de menos cifras.
    const puntos = (c) => (c.nivel >= config.nivelMin ? 1000 : c.nivel * 100) - c.dados;
    if (!mejor || puntos(candidato) > puntos(mejor)) mejor = candidato;
  } while (ahora() < limite);
  return { ...mejor, intentos };
}
