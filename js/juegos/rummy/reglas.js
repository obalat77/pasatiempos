// Rummy de fichas (ESPECIFICACION.md §5.5), sin pantalla.
//
// Fichas: 106 = números del 1 al 13 en 4 colores, dos de cada, más 2 comodines.
// Una ficha es un número (su id, 0–105). Con fichaDe(id) se obtiene { id, n, c }:
//   n = 1–13 (0 en el comodín), c = 'r' (rojo) | 'b' (azul) | 'k' (negro) | 'o' (verde; era naranja hasta la v11) | null.
// Una combinación es una lista de ids. La mesa es una lista de combinaciones.

export const COLORES = ['r', 'b', 'k', 'o'];
export const NOMBRE_COLOR = { r: 'roja', b: 'azul', k: 'negra', o: 'verde' };
export const SIMBOLO = { r: '●', b: '▲', k: '■', o: '◆' };
export const COMODINES = [104, 105];
export const VALOR_COMODIN_ATRIL = 30;
export const PRIMERA_BAJADA = 30;
export const FICHAS_INICIALES = 14;

/** Ajuste «Tiempo por turno» → segundos (0 = sin límite). Valores desconocidos: sin límite. */
export const TIEMPO_POR_TURNO = Object.freeze({ no: 0, '2min': 120, '1min': 60, '30s': 30 });
export const segundosPorTurno = (valor) => TIEMPO_POR_TURNO[valor] ?? 0;

/**
 * Parte del tiempo por turno que le queda a quien juega (v1.8: el anillo de su carita), de 1
 * (entero) a 0 (agotado). Sin límite, null.
 */
export const fraccionRestante = (limite, usados) => (limite ? Math.min(1, Math.max(0, 1 - usados / limite)) : null);

/** Ajuste «Velocidad de los rivales» (v1.7) → milisegundos por paso. Valores desconocidos: despacio. */
export const PASO_RIVALES = Object.freeze({ normal: 600, despacio: 1200, muyDespacio: 2000 });
export const pasoRivales = (valor) => PASO_RIVALES[valor] ?? PASO_RIVALES.despacio;

const FICHAS = (() => {
  const lista = [];
  for (let copia = 0; copia < 2; copia++) {
    for (const c of COLORES) for (let n = 1; n <= 13; n++) lista.push({ id: lista.length, n, c });
  }
  lista.push({ id: 104, n: 0, c: null }, { id: 105, n: 0, c: null });
  return lista;
})();

export const fichaDe = (id) => FICHAS[id];
export const esComodin = (id) => id >= 104;
export const todasLasFichas = () => FICHAS.map((f) => f.id);

/** Nombre para leer en voz alta: «7 roja», «comodín». */
export const nombreFicha = (id) => (esComodin(id) ? 'comodín' : `${fichaDe(id).n} ${NOMBRE_COLOR[fichaDe(id).c]}`);

// ---------- Combinaciones ----------

/**
 * Analiza una combinación. Devuelve null si no es válida, o
 * { tipo: 'serie'|'escalera', orden: [ids en orden para mostrar], puntos, representa: Map(idComodín → {n, c}) }.
 * - Serie: 3 o 4 fichas del mismo número y colores distintos (los comodines completan colores).
 * - Escalera: 3 o más números seguidos del mismo color, sin pasar del 13 al 1.
 * Si una combinación vale de las dos formas (p. ej. una ficha y dos comodines), se toma la de más puntos.
 */
export function analizar(ids) {
  if (ids.length < 3) return null;
  const comodines = ids.filter(esComodin);
  const normales = ids.filter((id) => !esComodin(id)).map(fichaDe);
  if (!normales.length) return null;
  const opciones = [analizarSerie(normales, comodines), analizarEscalera(normales, comodines)].filter(Boolean);
  if (!opciones.length) return null;
  return opciones.sort((a, b) => b.puntos - a.puntos)[0];
}

function analizarSerie(normales, comodines) {
  const total = normales.length + comodines.length;
  if (total > 4) return null;
  const n = normales[0].n;
  if (normales.some((f) => f.n !== n)) return null;
  const colores = new Set(normales.map((f) => f.c));
  if (colores.size !== normales.length) return null;
  const libres = COLORES.filter((c) => !colores.has(c));
  const representa = new Map(comodines.map((j, i) => [j, { n, c: libres[i] }]));
  const orden = [...normales.sort((a, b) => COLORES.indexOf(a.c) - COLORES.indexOf(b.c)).map((f) => f.id), ...comodines];
  return { tipo: 'serie', orden, puntos: n * total, representa };
}

function analizarEscalera(normales, comodines) {
  const c = normales[0].c;
  if (normales.some((f) => f.c !== c)) return null;
  const ordenadas = [...normales].sort((a, b) => a.n - b.n);
  for (let i = 1; i < ordenadas.length; i++) if (ordenadas[i].n === ordenadas[i - 1].n) return null;
  const min = ordenadas[0].n, max = ordenadas.at(-1).n;
  const huecos = max - min + 1 - ordenadas.length;
  if (huecos > comodines.length) return null;
  const total = ordenadas.length + comodines.length;
  if (total > 13) return null;
  // Los comodines sobrantes alargan por arriba (o por abajo si no caben)
  let sobran = comodines.length - huecos;
  let alto = max, bajo = min;
  while (sobran > 0 && alto < 13) { alto++; sobran--; }
  while (sobran > 0 && bajo > 1) { bajo--; sobran--; }
  const pendientes = [...comodines];
  const orden = [];
  const representa = new Map();
  let puntos = 0;
  for (let n = bajo; n <= alto; n++) {
    const f = ordenadas.find((x) => x.n === n);
    if (f) orden.push(f.id);
    else { const j = pendientes.shift(); orden.push(j); representa.set(j, { n, c }); }
    puntos += n;
  }
  return { tipo: 'escalera', orden, puntos, representa };
}

export const esValida = (ids) => analizar(ids) !== null;
export const puntosDe = (ids) => analizar(ids)?.puntos ?? 0;

/** Puntos de las fichas que quedan en un atril (comodín = 30). */
export const puntosAtril = (ids) => ids.reduce((s, id) => s + (esComodin(id) ? VALOR_COMODIN_ATRIL : fichaDe(id).n), 0);

// ---------- Partida ----------

export const NOMBRES = ['Tú', 'Kira', 'Toby', 'Milo'];   // abajo, izquierda, arriba, derecha (v2.1; antes Lola, Paco y Carmen)

/** Reparte: 14 fichas a cada jugador; empieza uno al azar. */
export function crearPartida({ azar, nivel = 'intermedio' }) {
  const pozo = azar.barajar(todasLasFichas());
  const jugadores = NOMBRES.map((nombre) => ({ nombre, atril: pozo.splice(0, FICHAS_INICIALES), bajado: false }));
  return {
    nivel,
    jugadores,
    mesa: [],
    pozo,
    turno: azar.entero(0, 3),
    pasesSeguidos: 0,      // turnos seguidos sin jugar ni robar (pozo vacío)
    terminada: false,
    ganador: null,
  };
}

/** Clave de una mesa para comparar contenidos (sin importar el orden de las combinaciones). */
const claveMesa = (mesa) => mesa.map((c) => [...c].sort((a, b) => a - b).join(',')).sort().join('|');

/** ¿Has cambiado algo en este turno (fichas puestas o mesa reorganizada)? */
export function hayCambios({ mesaAntes, atrilAntes, mesa, atril }) {
  return atril.length !== atrilAntes.length || claveMesa(mesa) !== claveMesa(mesaAntes);
}

/**
 * Botón único de tu turno (v1.8): «Terminar turno» en cuanto has cambiado algo; si no, «Robar
 * ficha» (o «Pasar turno» con el montón vacío). Para robar después de poner fichas, primero
 * «Deshacer jugada».
 */
export const accionPrincipal = ({ cambios, pozo }) => (cambios ? 'terminar' : pozo > 0 ? 'robar' : 'pasar');

/**
 * Orden del reparto animado (v1.8): de una en una y por turnos, empezando por ti
 * (0 = tú, 1 = Kira, 2 = Toby, 3 = Milo). Devuelve el jugador que recibe cada ficha.
 */
export function ordenReparto(jugadores = NOMBRES.length, fichas = FICHAS_INICIALES) {
  return Array.from({ length: jugadores * fichas }, (_, k) => k % jugadores);
}

/**
 * ¿Es válido terminar el turno pasando de (mesaAntes, atrilAntes) a (mesa, atril)?
 * Devuelve null si sí, o el motivo:
 *  'invalida'     hay una combinación no válida en la mesa
 *  'sin-fichas'   no se ha puesto ninguna ficha propia
 *  'fichas'       la mesa ha perdido fichas o han aparecido fichas que no eran del atril
 *  'primera-mesa' en la primera bajada se han tocado las combinaciones de la mesa
 *  'primera'      la primera bajada no llega a 30 puntos
 */
export function motivoTurnoNoValido({ mesaAntes, atrilAntes, mesa, atril, bajado }) {
  const antes = new Set(mesaAntes.flat());
  const ahora = mesa.flat();
  const puestas = ahora.filter((id) => !antes.has(id));
  // Las fichas de la mesa no pueden volver al atril y solo puede bajar fichas del atril
  if (ahora.length !== new Set(ahora).size) return 'fichas';
  if ([...antes].some((id) => !ahora.includes(id))) return 'fichas';
  if (puestas.some((id) => !atrilAntes.includes(id))) return 'fichas';
  if (atril.length !== atrilAntes.length - puestas.length || atril.some((id) => !atrilAntes.includes(id) || ahora.includes(id))) return 'fichas';
  if (mesa.some((c) => !esValida(c))) return 'invalida';
  if (!puestas.length) return 'sin-fichas';
  if (!bajado) {
    // Primera bajada: combinaciones nuevas solo con fichas propias, sin tocar las de la mesa.
    const originales = mesa.filter((c) => c.every((id) => antes.has(id)));
    if (claveMesa(originales) !== claveMesa(mesaAntes)) return 'primera-mesa';
    const nuevas = mesa.filter((c) => c.some((id) => !antes.has(id)));
    if (nuevas.some((c) => c.some((id) => antes.has(id)))) return 'primera-mesa';
    if (nuevas.reduce((s, c) => s + puntosDe(c), 0) < PRIMERA_BAJADA) return 'primera';
  }
  return null;
}

/** Puntos de la primera bajada que se está preparando (combinaciones nuevas, solo con fichas propias). */
export function puntosBajada(mesaAntes, mesa) {
  const antes = new Set(mesaAntes.flat());
  return mesa.filter((c) => c.every((id) => !antes.has(id)) && esValida(c)).reduce((s, c) => s + puntosDe(c), 0);
}

/**
 * Mueve una ficha durante tu turno (sin validar el turno): de la mesa o del atril
 * a 'combo:k', 'nueva' o 'atril'. Devuelve { mesa, atril } nuevos; no cambia los de entrada.
 * Llevarla a la combinación donde ya está no cambia nada (las combinaciones se ordenan solas).
 */
export function moverFicha({ mesa, atril }, id, destino) {
  const desde = mesa.findIndex((c) => c.includes(id));
  if (desde >= 0 && destino === `combo:${desde}`) return { mesa, atril };
  const destinoK = destino.startsWith('combo:') ? Number(destino.slice(6)) : -1;
  let nuevaMesa = mesa.map((c) => c.filter((x) => x !== id));
  let nuevoAtril = atril.filter((x) => x !== id);
  if (destino === 'atril') nuevoAtril.push(id);
  else if (destino === 'nueva') nuevaMesa.push([id]);
  else if (nuevaMesa[destinoK]) nuevaMesa[destinoK].push(id);
  else return { mesa, atril };  // destino que ya no existe: no se mueve nada
  nuevaMesa = nuevaMesa.filter((c) => c.length);
  return { mesa: nuevaMesa, atril: nuevoAtril };
}

/** Aplica un turno ya validado: nueva mesa y atril; si se ha quedado sin fichas, gana. */
export function aplicarJugada(p, j, mesa, atril) {
  const jugador = p.jugadores[j];
  jugador.atril = atril;
  jugador.bajado = true;
  p.mesa = mesa.map((c) => analizar(c).orden);
  p.pasesSeguidos = 0;
  if (!atril.length) terminar(p, j);
  else siguienteTurno(p);
}

/** Roba una ficha (o pasa si el pozo está vacío). */
export function robar(p, j) {
  const jugador = p.jugadores[j];
  const ficha = p.pozo.shift();
  if (ficha !== undefined) { jugador.atril.push(ficha); p.pasesSeguidos = 0; }
  else p.pasesSeguidos++;
  // Pozo vacío y una vuelta entera sin que nadie juegue: gana quien tenga menos puntos.
  if (!p.pozo.length && p.pasesSeguidos >= p.jugadores.length) {
    const puntos = p.jugadores.map((x) => puntosAtril(x.atril));
    terminar(p, puntos.indexOf(Math.min(...puntos)));
  } else siguienteTurno(p);
  return ficha;
}

function siguienteTurno(p) {
  p.turno = (p.turno + 1) % p.jugadores.length;
}

/** Puntuación final: cada perdedor resta lo que tiene en el atril; el ganador suma el total. */
function terminar(p, ganador) {
  p.terminada = true;
  p.ganador = ganador;
  const restas = p.jugadores.map((x, i) => (i === ganador ? 0 : puntosAtril(x.atril)));
  const total = restas.reduce((s, x) => s + x, 0);
  p.puntos = p.jugadores.map((_, i) => (i === ganador ? total : -restas[i]));
}

// ---------- Atril ----------

const ordenNumero = (a, b) => {
  const fa = fichaDe(a), fb = fichaDe(b);
  if (esComodin(a) !== esComodin(b)) return esComodin(a) ? 1 : -1;
  return fa.n - fb.n || COLORES.indexOf(fa.c) - COLORES.indexOf(fb.c) || a - b;
};
const ordenColor = (a, b) => {
  const fa = fichaDe(a), fb = fichaDe(b);
  if (esComodin(a) !== esComodin(b)) return esComodin(a) ? 1 : -1;
  return COLORES.indexOf(fa.c) - COLORES.indexOf(fb.c) || fa.n - fb.n || a - b;
};
export const ordenarPorNumero = (atril) => [...atril].sort(ordenNumero);
export const ordenarPorColor = (atril) => [...atril].sort(ordenColor);

// ---------- Atril con huecos (v1.7) ----------
// Al ordenar, las combinaciones que ya tienes en el atril se ponen primero, cada una
// separada por un hueco: series (mismo número, colores distintos) con «Ordenar 1 2 3» y
// escaleras (números seguidos del mismo color) con «Ordenar por color». Detrás, el resto.

/** Marca de hueco en el orden del atril (no es ninguna ficha). */
export const HUECO = -1;

const conHuecos = (grupos, resto) => {
  const salida = [];
  for (const g of grupos) salida.push(...g, HUECO);
  salida.push(...resto);
  return limpiarHuecos(salida);
};

/** «Ordenar 1 2 3»: series de 3 o 4 primero (una ficha de cada color), después el resto por número. */
export function agruparPorNumero(atril) {
  const ordenadas = ordenarPorNumero(atril);
  const grupos = [];
  const resto = [];
  for (let n = 1; n <= 13; n++) {
    const deEse = ordenadas.filter((id) => !esComodin(id) && fichaDe(id).n === n);
    const serie = COLORES.map((c) => deEse.find((id) => fichaDe(id).c === c)).filter((id) => id !== undefined);
    if (serie.length >= 3) grupos.push(serie);
  }
  const usadas = new Set(grupos.flat());
  for (const id of ordenadas) if (!usadas.has(id)) resto.push(id);
  return conHuecos(grupos, resto);
}

/** «Ordenar por color»: escaleras de 3 o más primero, después el resto por color. */
export function agruparPorColor(atril) {
  const ordenadas = ordenarPorColor(atril);
  const grupos = [];
  for (const c of COLORES) {
    let tramo = [];
    const cerrar = () => { if (tramo.length >= 3) grupos.push(tramo); tramo = []; };
    for (let n = 1; n <= 13; n++) {
      const id = ordenadas.find((x) => !esComodin(x) && fichaDe(x).c === c && fichaDe(x).n === n);
      if (id === undefined) cerrar();
      else tramo.push(id);
    }
    cerrar();
  }
  const usadas = new Set(grupos.flat());
  return conHuecos(grupos, ordenadas.filter((id) => !usadas.has(id)));
}

/** Quita los huecos del principio, del final y los repetidos (p. ej. al irse fichas del atril). */
export function limpiarHuecos(orden) {
  const salida = [];
  for (const x of orden) {
    if (x === HUECO && (!salida.length || salida.at(-1) === HUECO)) continue;
    salida.push(x);
  }
  while (salida.at(-1) === HUECO) salida.pop();
  return salida;
}

// ---------- Atril con casillas (v1.7) ----------
// El atril es una lista de casillas: la balda de arriba y después la de abajo, con el mismo
// número de casillas cada una (10 como mínimo; v1.8: fichas más grandes, durante un tiempo fueron 12). Cada casilla tiene una ficha o null (vacía).

export const MIN_CASILLAS = 20;   // 10 por balda (v1.8: fichas más grandes; antes 12)
const porBaldaDe = (casillas) => casillas.length / 2;

/**
 * Coloca un orden (con huecos) en casillas sin partir ninguna combinación: las combinaciones
 * llenan la balda de arriba y, la que no cabe entera, pasa abajo (con una casilla vacía entre
 * una y otra). Las fichas sueltas (lo que va detrás del último hueco) van abajo; si no caben,
 * las primeras llenan entero el final de la balda de arriba (si quedan 5 casillas o más) y el
 * resto sigue abajo. Sin combinaciones, se llena arriba primero.
 * Si así no cabe, las baldas crecen una casilla (las vacías de separación también cuentan).
 * Para que el tamaño no cambie al pasar de un orden a otro, la vista pasa como `minimo` lo que
 * necesitaría el que más ocupa (casillasNecesarias).
 */
export function colocarEnCasillas(orden, minimo = MIN_CASILLAS) {
  const lista = limpiarHuecos(orden);
  const tramos = [[]];
  for (const x of lista) {
    if (x === HUECO) tramos.push([]);
    else tramos.at(-1).push(x);
  }
  // Lo último es el resto (fichas sueltas), salvo que sea una combinación
  const sueltas = tramos.length === 1 || !esValida(tramos.at(-1)) ? tramos.pop() : [];
  const fichas = lista.filter((x) => x !== HUECO).length;
  for (let n = Math.max(minimo / 2, Math.ceil(fichas / 2)); ; n++) {
    const filas = repartirEnFilas(tramos, sueltas, n, MIN_SUELTAS_ARRIBA);
    if (filas) return filas.flatMap((f) => [...f, ...Array(n - f.length).fill(null)]);
  }
}

/**
 * Casillas que necesita el atril para ordenarse de cualquiera de las dos formas sin partir
 * combinaciones ni quitar las casillas vacías de separación (v1.8, a petición del usuario: el
 * atril crece si hace falta, pero igual con «7 7 7» que con «7 8 9», para que no cambie de
 * tamaño al pasar de un orden a otro).
 */
export function casillasNecesarias(atril, minimo = MIN_CASILLAS) {
  return Math.max(...[agruparPorNumero, agruparPorColor].map((agrupar) => colocarEnCasillas(agrupar(atril), minimo).length));
}

const MIN_SUELTAS_ARRIBA = 5;

/** Reparte combinaciones y sueltas en dos filas de `n` casillas (null = vacía), o null si no cabe. */
function repartirEnFilas(combos, sueltas, n, minArriba) {
  const filas = [[], []];
  const libre = (fila) => n - fila.length - (fila.length ? 1 : 0);   // lo que cabe detrás, tras una vacía
  const poner = (fila, xs) => {
    if (!xs.length) return;
    if (fila.length) fila.push(null);
    fila.push(...xs);
  };
  let f = 0;
  for (const c of combos) {
    while (f < 2 && c.length > libre(filas[f])) f++;
    if (f === 2) return null;
    poner(filas[f], c);
  }
  if (!combos.length) {   // solo sueltas: arriba primero
    if (sueltas.length > 2 * n) return null;
    return [sueltas.slice(0, n), sueltas.slice(n)];
  }
  // Las sueltas van abajo. Si no caben, llenan entero el final de la balda de arriba y siguen
  // abajo: una tira larga y mezclada no parece una combinación (v1.8; antes subían solo las que
  // sobraban, y 3 o 4 sueltas junto a una serie parecían otra). Si arriba quedan menos de
  // `minArriba` casillas, no se usan.
  if (sueltas.length <= Math.max(0, libre(filas[1]))) {
    poner(filas[1], sueltas);
    return filas;
  }
  const arriba = Math.max(0, libre(filas[0]));
  if (arriba < minArriba || sueltas.length - arriba > Math.max(0, libre(filas[1]))) return null;
  poner(filas[0], sueltas.slice(0, arriba));
  poner(filas[1], sueltas.slice(arriba));
  return filas;
}

/** Una casilla más al final de cada balda. */
const crecer = (c) => { const n = porBaldaDe(c); return [...c.slice(0, n), null, ...c.slice(n), null]; };

/**
 * Pone las casillas al día con las fichas del atril: quita las que ya no están y coloca las
 * nuevas (la robada, la que vuelve de la mesa) detrás de la última ficha de la balda de arriba;
 * si no cabe, de la de abajo; si no, en cualquier casilla vacía; si no, el atril crece.
 * Si sobran casillas al final de las dos baldas (más de 10 por balda), se quitan, pero no por
 * debajo de `minimo`: la vista pasa `casillasNecesarias`, para que el tamaño que dio «Ordenar»
 * se mantenga igual con los dos órdenes.
 */
export function ajustarCasillas(casillas, atril, minimo = MIN_CASILLAS) {
  const quedan = new Set(atril);
  let c = casillas.map((x) => (x !== null && quedan.has(x) ? x : null));
  if (c.length < MIN_CASILLAS) c = [...c.slice(0, porBaldaDe(c)), ...Array(MIN_CASILLAS / 2 - porBaldaDe(c)).fill(null),
    ...c.slice(porBaldaDe(c)), ...Array(MIN_CASILLAS / 2 - porBaldaDe(c)).fill(null)];
  const puestas = new Set(c);
  for (const id of atril) {
    if (puestas.has(id)) continue;
    const n = porBaldaDe(c);
    let sitio = -1;
    for (const fila of [0, 1]) {
      const desde = fila * n;
      let ultima = -1;
      for (let k = 0; k < n; k++) if (c[desde + k] !== null) ultima = k;
      if (ultima + 1 < n) { sitio = desde + ultima + 1; break; }
    }
    if (sitio < 0) sitio = c.indexOf(null);
    if (sitio < 0) { c = crecer(c); sitio = porBaldaDe(c) - 1; }
    c[sitio] = id;
    puestas.add(id);
  }
  while (porBaldaDe(c) > Math.max(MIN_CASILLAS, minimo) / 2 && c[porBaldaDe(c) - 1] === null && c.at(-1) === null) {
    const n = porBaldaDe(c);
    c = [...c.slice(0, n - 1), ...c.slice(n, -1)];
  }
  return c;
}

/**
 * Lleva una ficha a una casilla: si está vacía, se mueve; si tiene otra ficha, se intercambian.
 * Si la ficha no estaba en el atril (vuelve de la mesa), la que ocupaba la casilla se queda
 * fuera y `ajustarCasillas` la recoloca.
 */
export function moverEnCasillas(casillas, id, destino) {
  const c = [...casillas];
  const desde = c.indexOf(id);
  if (destino < 0 || destino >= c.length || desde === destino) return c;
  const otra = c[destino];
  c[destino] = id;
  if (desde >= 0) c[desde] = otra;
  return c;
}

/**
 * ¿Están las fichas de `casillas` en la misma balda y casilla que en `antes`? (Las que faltan no
 * cuentan: son las que están en la mesa.) Las baldas pueden tener distinto número de casillas.
 */
export function mismoSitio(casillas, antes) {
  const sitio = (c, k) => { const n = porBaldaDe(c); return k < n ? k : 1000 + k - n; };
  const enAntes = new Map(antes.map((id, k) => [id, sitio(antes, k)]));
  return casillas.every((id, k) => id === null || enAntes.get(id) === sitio(casillas, k));
}

/** Las fichas del atril en el orden de sus casillas (arriba y después abajo). */
export const fichasEnCasillas = (casillas) => casillas.filter((x) => x !== null);

// ---------- Jugadas de los rivales (v1.7) ----------

/**
 * Orden de las combinaciones de la mesa tras una jugada (v1.8). El buscador devuelve la mesa
 * en cualquier orden; para que no se mueva todo, cada combinación nueva ocupa el sitio de la de
 * antes con la que comparte más fichas (si un rival añade una ficha o reorganiza solo una parte,
 * lo demás se queda donde estaba). Las que no se parecen a ninguna ocupan los sitios que han
 * quedado libres y, si no hay, van al final; un sitio que queda vacío lo ocupa la última.
 */
export function mantenerOrden(antes, despues) {
  const pares = [];
  despues.forEach((c, i) => {
    const fichas = new Set(c);
    antes.forEach((a, k) => {
      const comunes = a.filter((x) => fichas.has(x)).length;
      if (comunes) pares.push({ i, k, comunes });
    });
  });
  pares.sort((x, y) => y.comunes - x.comunes || x.k - y.k || x.i - y.i);
  const enSitio = new Map();   // sitio de antes → combinación nueva
  const usadas = new Set();
  for (const { i, k } of pares) {
    if (usadas.has(i) || enSitio.has(k)) continue;
    enSitio.set(k, i);
    usadas.add(i);
  }
  const sueltas = despues.map((_, i) => i).filter((i) => !usadas.has(i));
  const sitios = [];
  for (let k = 0; k < antes.length; k++) {
    if (enSitio.has(k)) sitios.push(enSitio.get(k));
    else sitios.push(sueltas.length ? sueltas.shift() : null);   // null: hueco
  }
  sitios.push(...sueltas);
  // Un hueco (una combinación que ha desaparecido) lo ocupa la última de la mesa: así se mueve
  // solo esa, en vez de correrse un puesto todas las que van detrás
  for (let k = 0; k < sitios.length; k++) {
    if (sitios[k] !== null) continue;
    while (sitios.length > k + 1 && sitios.at(-1) === null) sitios.pop();
    sitios[k] = sitios.length > k + 1 ? sitios.pop() : null;
  }
  return sitios.filter((i) => i !== null).map((i) => despues[i]);
}

const clave = (combo) => [...combo].sort((x, y) => x - y).join(',');

/**
 * Qué combinaciones ha cambiado una jugada: las de antes que ya no están igual (`quitadas`)
 * y las de después que son nuevas o distintas (`puestas`). Devuelve las fichas de cada lado.
 */
export function combinacionesCambiadas(antes, despues) {
  const claveAntes = new Set(antes.map(clave));
  const claveDespues = new Set(despues.map(clave));
  return {
    quitadas: antes.filter((c) => !claveDespues.has(clave(c))).flat(),
    puestas: despues.filter((c) => !claveAntes.has(clave(c))).flat(),
  };
}
