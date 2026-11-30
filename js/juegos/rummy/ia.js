// Inteligencia de los rivales del Rummy (ESPECIFICACION.md §5.5).
// Se ejecuta en un Web Worker (worker.js) para no bloquear la pantalla; aquí no hay DOM.
import { buscar } from './buscador.js';
import { esComodin, motivoTurnoNoValido, analizar } from './reglas.js';

export const NIVELES = {
  principiante: { limiteMs: 300 },
  intermedio: { limiteMs: 1000 },
  experto: { limiteMs: 2500 },
};

/**
 * Decide la jugada de un rival.
 * @param {{ mesa: number[][], atril: number[], bajado: boolean, nivel: string,
 *           otros: number[], pozo: number, azar?: () => number, escala?: number }} e
 *   otros: número de fichas de los demás jugadores; pozo: fichas que quedan por robar;
 *   escala: multiplica los tiempos (las pruebas lo usan para ir más deprisa).
 * @returns {{ tipo: 'jugar', mesa: number[][], atril: number[], puestas: number[] } | { tipo: 'robar' }}
 */
export function decidir({ mesa, atril, bajado, nivel = 'intermedio', otros = [], pozo = 1, azar = Math.random, escala = 1 }) {
  const { limiteMs } = NIVELES[nivel] || NIVELES.intermedio;
  const tiempo = Math.max(10, limiteMs * escala);

  const intentar = (opcionales, ms) => (bajado
    ? buscar({ obligatorias: mesa.flat(), opcionales, limiteMs: ms, preferidas: mesa })
    : buscar({ obligatorias: [], opcionales, limiteMs: ms, minPuntos: 30 }));

  const aJugada = (resultado, combinaciones = resultado.combinaciones) => {
    if (!combinaciones) return null;
    const nuevaMesa = bajado ? combinaciones : [...mesa, ...combinaciones];
    const enMesa = new Set(nuevaMesa.flat());
    const puestas = atril.filter((id) => enMesa.has(id));
    if (!puestas.length) return null;
    return { tipo: 'jugar', mesa: nuevaMesa, atril: atril.filter((id) => !enMesa.has(id)), puestas };
  };

  let jugada;
  let guarda = false;   // el experto se guarda fichas a propósito
  if (nivel === 'experto') {
    const peligro = otros.some((n) => n <= 3) || pozo === 0;
    const propiosComodines = atril.filter(esComodin);
    const conTodo = intentar(atril, propiosComodines.length ? tiempo / 2 : tiempo);
    jugada = aJugada(conTodo);
    // El comodín solo cuando aporta mucho (o para cerrar la partida)
    if (jugada && propiosComodines.length && jugada.atril.length > 0 && !peligro) {
      const sinComodin = aJugada(intentar(atril.filter((id) => !esComodin(id)), tiempo / 2));
      if (sinComodin && sinComodin.puestas.length + 3 > jugada.puestas.length) jugada = sinComodin;
      else if (!sinComodin && jugada.puestas.length < 4) jugada = null;
    }
    // Guardarse fichas para bajar muchas de golpe, salvo que alguien vaya a cerrar
    if (jugada && bajado && !peligro && jugada.atril.length > 0 && jugada.puestas.length <= 2 && atril.length <= 12) {
      jugada = null;
      guarda = true;
    }
  } else {
    const resultado = intentar(atril, tiempo);
    jugada = aJugada(resultado);
    // Principiante: a veces se conforma con la primera jugada que encuentra
    if (nivel === 'principiante' && resultado.primera && azar() < 0.3) {
      jugada = aJugada(resultado, resultado.primera.combinaciones) || jugada;
    }
  }

  // v1.8: red de seguridad. Si la búsqueda no ha encontrado nada a tiempo (pasa con mesas muy
  // llenas), antes de robar se prueba lo sencillo: añadir fichas a la mesa o bajar solo con las suyas
  if (!jugada && !guarda && bajado) {
    const sencilla = jugadaSencilla(mesa, atril, Math.max(10, 150 * escala));
    if (sencilla) jugada = sencilla;
  }

  // v1.8: si las mismas fichas caben sin deshacer nada de la mesa (alargando combinaciones o con
  // combinaciones nuevas), se juega así; si hace falta reorganizar, se deshace lo mínimo (una, dos
  // o tres combinaciones) en vez de rehacer toda la mesa
  if (jugada && bajado) {
    const sencilla = sinReorganizar(mesa, jugada.puestas, Math.max(10, 200 * escala))
      || reorganizarPoco(mesa, jugada.puestas, Math.max(20, 400 * escala));
    if (sencilla) jugada = { ...jugada, mesa: sencilla };
  }

  // Seguridad: nunca devolver una jugada que no cumpla las reglas
  if (jugada && motivoTurnoNoValido({ mesaAntes: mesa, atrilAntes: atril, mesa: jugada.mesa, atril: jugada.atril, bajado })) {
    jugada = null;
  }
  return jugada || { tipo: 'robar' };
}

/**
 * Coloca todas las fichas `sueltas` sin tocar las combinaciones `fijas` más que para añadirles
 * fichas (alargar una escalera, completar una serie de 4); lo que no se pueda añadir va en
 * combinaciones nuevas. Prueba dos órdenes (primero añadir y luego formar, y al revés).
 * Devuelve todas las combinaciones, o null si no se puede.
 */
function colocarSin(fijas, sueltas, limiteMs) {
  const anadir = (combos, quedan) => {
    for (let cambio = true; cambio;) {
      cambio = false;
      for (const id of [...quedan]) {
        const c = combos.find((x) => analizar([...x, id]));
        if (c) {
          c.push(id);
          quedan.splice(quedan.indexOf(id), 1);
          cambio = true;
        }
      }
    }
  };
  const formar = (combos, quedan) => {
    if (!quedan.length) return;
    const r = buscar({ obligatorias: [...quedan], opcionales: [], limiteMs: limiteMs / 2 });
    if (!r.combinaciones) return;
    combos.push(...r.combinaciones.map((c) => [...c]));
    quedan.length = 0;
  };
  for (const orden of [[anadir, formar], [formar, anadir]]) {
    const combos = fijas.map((c) => [...c]);
    const quedan = [...sueltas];
    for (const paso of orden) paso(combos, quedan);
    if (!quedan.length && combos.every((c) => analizar(c))) return combos.map((c) => analizar(c).orden);
  }
  return null;
}

/**
 * Coloca `puestas` (fichas del atril) sin deshacer ninguna combinación de la mesa (v1.8): cada
 * combinación de antes se queda entera, como mucho con fichas añadidas, y lo demás va en
 * combinaciones nuevas hechas solo con `puestas`. Devuelve la mesa nueva, o null si para
 * colocarlas todas hace falta reorganizar.
 */
export function sinReorganizar(mesa, puestas, limiteMs = 200) {
  return colocarSin(mesa, puestas, limiteMs);
}

/**
 * Si hace falta reorganizar, lo mínimo (v1.8): deshace una sola combinación de la mesa (y, si no
 * basta, dos, o tres) y vuelve a colocar sus fichas junto con `puestas`, sin tocar las demás más que para
 * añadirles fichas. Devuelve la mesa nueva, o null si así no se consigue (entonces vale la
 * reorganización completa del buscador). Se para al agotar `limiteMs`.
 */
export function reorganizarPoco(mesa, puestas, limiteMs = 300, ahora = () => Date.now()) {
  const fin = ahora() + limiteMs;
  const cada = Math.max(4, limiteMs / 40);
  const probar = (quitar) => colocarSin(mesa.filter((_, k) => !quitar.includes(k)), [...quitar.flatMap((k) => mesa[k]), ...puestas], cada);
  for (let a = 0; a < mesa.length; a++) {
    if (ahora() > fin) return null;
    const r = probar([a]);
    if (r) return r;
  }
  for (let a = 0; a < mesa.length; a++) {
    for (let b = a + 1; b < mesa.length; b++) {
      if (ahora() > fin) return null;
      const r = probar([a, b]);
      if (r) return r;
    }
  }
  for (let a = 0; a < mesa.length; a++) {
    for (let b = a + 1; b < mesa.length; b++) {
      for (let c = b + 1; c < mesa.length; c++) {
        if (ahora() > fin) return null;
        const r = probar([a, b, c]);
        if (r) return r;
      }
    }
  }
  return null;
}

/**
 * La jugada más sencilla (v1.8, red de seguridad): añadir a las combinaciones de la mesa todas
 * las fichas del atril que se pueda (sin el comodín) y formar con el resto combinaciones nuevas.
 * Devuelve la jugada, o null si no pone ninguna ficha.
 */
export function jugadaSencilla(mesa, atril, limiteMs = 150) {
  const combos = mesa.map((c) => [...c]);
  const quedan = atril.filter((id) => !esComodin(id));
  for (let cambio = true; cambio;) {
    cambio = false;
    for (const id of [...quedan]) {
      const c = combos.find((x) => analizar([...x, id]));
      if (c) { c.push(id); quedan.splice(quedan.indexOf(id), 1); cambio = true; }
    }
  }
  const r = buscar({ obligatorias: [], opcionales: quedan, limiteMs });
  if (r.combinaciones) combos.push(...r.combinaciones);
  const enMesa = new Set(combos.flat());
  const puestas = atril.filter((id) => enMesa.has(id));
  if (!puestas.length) return null;
  return { tipo: 'jugar', mesa: combos.map((c) => analizar(c).orden), atril: atril.filter((id) => !enMesa.has(id)), puestas };
}
