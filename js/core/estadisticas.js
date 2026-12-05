// Cálculo de estadísticas a partir de `resultados` (ESPECIFICACION.md §4.2).
// Funciones puras: no tocan la base de datos ni el navegador.

const EXITO = new Set(['terminada', 'ganada']);

export const esExito = (r) => EXITO.has(r.resultado);

function claveDia(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/**
 * Días seguidos con al menos una partida terminada o ganada.
 * La racha sigue viva si la última fue hoy o ayer (hoy aún se puede jugar).
 */
export function rachaActual(resultados, hoy = new Date()) {
  const dias = new Set(resultados.filter(esExito).map((r) => claveDia(r.fin)));
  const dia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 12);
  if (!dias.has(claveDia(dia.getTime()))) dia.setDate(dia.getDate() - 1);
  let racha = 0;
  while (dias.has(claveDia(dia.getTime()))) {
    racha++;
    dia.setDate(dia.getDate() - 1);
  }
  return racha;
}

/**
 * Estadísticas de un juego.
 * @param {Array} resultados  filas de `resultados` (de cualquier juego; se filtran)
 * @param {string} juego
 * @param {Date} hoy
 * @returns {{
 *   jugadas: number, exitos: number, racha: number, tiempoTotal: number,
 *   mejorTiempo: Object<string, number>,   // dificultad → segundos (solo las que tienen)
 *   ultimas: Array                          // 5 como máximo, la más reciente primero
 * }}
 */
export function calcularEstadisticas(resultados, juego, hoy = new Date()) {
  const propias = resultados.filter((r) => r.juego === juego);
  const exitos = propias.filter(esExito);

  const mejorTiempo = {};
  for (const r of exitos) {
    const dif = r.dificultad ?? 'unica';
    if (r.duracionSeg > 0 && (mejorTiempo[dif] === undefined || r.duracionSeg < mejorTiempo[dif])) {
      mejorTiempo[dif] = r.duracionSeg;
    }
  }

  return {
    jugadas: propias.length,
    exitos: exitos.length,
    racha: rachaActual(propias, hoy),
    tiempoTotal: propias.reduce((s, r) => s + (r.duracionSeg || 0), 0),
    mejorTiempo,
    ultimas: [...propias].sort((a, b) => b.fin - a.fin).slice(0, 5),
  };
}

// ---------- Histórico por meses (v2.0) ----------

export const ETIQUETAS_MESES = ['Este mes', 'El mes pasado', 'Hace 2 meses', 'Hace 3 meses'];

/** Cuántos meses de calendario hay entre la fecha `ms` y `hoy` (0 = este mes; negativo si es futura). */
export function mesesAtras(ms, hoy = new Date()) {
  const d = new Date(ms);
  return (hoy.getFullYear() - d.getFullYear()) * 12 + hoy.getMonth() - d.getMonth();
}

/**
 * Partidas de un juego en este mes y los tres anteriores (meses de calendario).
 * @returns {Array<{ etiqueta, jugadas, exitos, segundos, puntos }>}  `puntos`: los tuyos (Rummy)
 */
export function historicoMeses(resultados, juego, hoy = new Date()) {
  const filas = ETIQUETAS_MESES.map((etiqueta) => ({ etiqueta, jugadas: 0, exitos: 0, segundos: 0, puntos: 0 }));
  for (const r of resultados) {
    if (r.juego !== juego) continue;
    const fila = filas[mesesAtras(r.fin, hoy)];
    if (!fila) continue;
    fila.jugadas++;
    if (esExito(r)) fila.exitos++;
    fila.segundos += r.duracionSeg || 0;
    fila.puntos += r.detalles?.puntos?.[0] || 0;
  }
  return filas;
}
