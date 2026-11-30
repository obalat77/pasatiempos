// Buscador de jugadas del Rummy (núcleo común de la inteligencia de los rivales).
//
// Dadas las fichas que deben quedar en la mesa (obligatorias) y las del atril (opcionales),
// busca un reparto en combinaciones válidas que coloque el máximo de fichas del atril
// (a igualdad, el máximo de puntos). Búsqueda con vuelta atrás y poda, con límite de tiempo:
// si se agota, devuelve la mejor solución encontrada hasta entonces.
import { fichaDe, esComodin, COLORES, analizar } from './reglas.js';

const clave = (n, c) => `${n}${c}`;

/**
 * @param {{ obligatorias: number[], opcionales: number[], limiteMs?: number,
 *           minPuntos?: number, preferidas?: number[][], ahora?: () => number }} opciones
 *   minPuntos: puntos mínimos de las combinaciones (primera bajada: 30, solo con fichas propias).
 *   preferidas (v1.8): las combinaciones que hay ahora en la mesa. Se prueban primero ellas (y
 *   las que más se les parecen): así la búsqueda encuentra enseguida una solución (la mesa como
 *   está) y solo la cambia para mejorarla. Sin esto, con más de 50 fichas en la mesa a veces se
 *   acababa el tiempo sin ninguna solución y el rival robaba pudiendo jugar.
 * @returns {{ combinaciones: number[][], usadas: number[], puntos: number, completa: boolean,
 *             primera: object|null, nodos: number }}
 *   completa = la búsqueda terminó sin agotar el tiempo. primera = primera solución con fichas propias.
 */
export function buscar({ obligatorias, opcionales, limiteMs = 1000, minPuntos = 0, preferidas = [], ahora = () => Date.now() }) {
  const limite = ahora() + limiteMs;
  // Cada ficha de la mesa → la combinación en la que está ahora, como «número+color» (dos fichas
  // iguales valen lo mismo)
  const preferidaDe = new Map();
  const comboDe = new Map();   // ficha de la mesa → número de la combinación en la que está
  preferidas.forEach((c, k) => {
    const claves = c.map(claveDe);
    for (const id of c) { preferidaDe.set(id, claves); comboDe.set(id, k); }
  });
  const esOblig = new Set(obligatorias);
  const libres = new Set([...obligatorias, ...opcionales]);
  const opcOrden = [...opcionales].sort((a, b) => valorOrden(a) - valorOrden(b));

  let mejor = null;
  let primera = null;
  let nodos = 0;
  let agotado = false;
  const combos = [];
  let usadas = 0, puntosUsados = 0, puntosCombos = 0;

  const puntuar = () => usadas * 1000 + puntosUsados;
  const registrar = () => {
    if (minPuntos && usadas && puntosCombos < minPuntos) return;
    if (!mejor || puntuar() > mejor.valor) {
      mejor = { valor: puntuar(), combinaciones: combos.map((c) => [...c]), puntos: puntosCombos, usadasN: usadas };
    }
    if (!primera && usadas > 0) primera = { combinaciones: combos.map((c) => [...c]), puntos: puntosCombos };
  };

  const tiempo = () => {
    if ((++nodos & 31) === 0 && ahora() > limite) agotado = true;
    return agotado;
  };

  const poner = (combo) => {
    for (const id of combo) {
      libres.delete(id);
      if (!esOblig.has(id)) { usadas++; puntosUsados += valorPuntos(id); }
    }
    puntosCombos += analizar(combo).puntos;
    combos.push(combo);
  };
  const quitar = () => {
    const combo = combos.pop();
    puntosCombos -= analizar(combo).puntos;
    for (const id of combo) {
      libres.add(id);
      if (!esOblig.has(id)) { usadas--; puntosUsados -= valorPuntos(id); }
    }
  };

  // Fase 1: colocar todas las obligatorias (fichas de la mesa).
  const fase1 = () => {
    if (tiempo()) return;
    const ancla = siguienteObligatoria(libres, esOblig);
    if (ancla === undefined) { fase2(0); return; }
    // cota: aunque se usaran todas las opcionales que quedan, ¿se mejoraría?
    if (mejor && usadas + contarOpcionales(libres, esOblig) < mejor.usadasN) return;
    for (const combo of ordenarPorParecido(candidatas(ancla, libres, esOblig, comboDe.size > 0 ? comboDe : null), preferidaDe.get(ancla), comboDe, comboDe.get(ancla))) {
      poner(combo);
      fase1();
      quitar();
      if (agotado) return;
    }
  };

  // Fase 2: con la mesa ya colocada, añadir combinaciones nuevas solo con fichas del atril.
  const fase2 = (desde) => {
    registrar();
    if (tiempo()) return;
    for (let i = desde; i < opcOrden.length; i++) {
      const ancla = opcOrden[i];
      if (!libres.has(ancla) || esComodin(ancla)) continue;
      const restantes = opcOrden.slice(i).filter((x) => libres.has(x)).length;
      if (mejor && usadas + restantes < mejor.usadasN) return;
      const soloAtril = new Set([...libres].filter((x) => !esOblig.has(x)));
      for (const combo of candidatas(ancla, soloAtril, esOblig)) {
        poner(combo);
        fase2(i + 1);
        quitar();
        if (agotado) return;
      }
    }
  };

  fase1();
  if (!mejor) {
    // No se encontró reparto (no debería pasar si la mesa ya era válida): no jugar.
    return { combinaciones: null, usadas: [], puntos: 0, completa: !agotado, primera: null, nodos };
  }
  const enMesa = new Set(mejor.combinaciones.flat());
  return {
    combinaciones: mejor.combinaciones.map((c) => analizar(c).orden),
    usadas: opcionales.filter((id) => enMesa.has(id)),
    puntos: mejor.puntos,
    completa: !agotado,
    primera,
    nodos,
  };
}

const claveDe = (id) => (esComodin(id) ? 'J' : clave(fichaDe(id).n, fichaDe(id).c));

/**
 * Ordena las candidatas (v1.8): primero la combinación que ya había alargada con fichas del
 * atril (las más largas antes), luego la misma tal como está, y después las que más fichas
 * comparten con ella; a igualdad, las más largas. Las que cogen fichas de otra combinación de
 * la mesa van después (deshacerla es reorganizar). `preferida`: la de ahora, como claves.
 */
function ordenarPorParecido(lista, preferida, comboDe, comboAncla) {
  if (!preferida) return lista;
  const valor = (c) => {
    const quedan = [...preferida];
    let comunes = 0;
    for (const k of c.map(claveDe)) {
      const i = quedan.indexOf(k);
      if (i >= 0) { quedan.splice(i, 1); comunes++; }
    }
    const ajenas = c.filter((id) => comboDe.has(id) && comboDe.get(id) !== comboAncla).length;
    const base = comunes === preferida.length ? (c.length > preferida.length ? 20000 : 10000) : comunes * 100;
    return base + c.length - ajenas * 15000;   // coger fichas de otra combinación, siempre detrás
  };
  return lista.map((c) => [valor(c), c]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

const valorOrden = (id) => (esComodin(id) ? 100 : fichaDe(id).n * 4 + COLORES.indexOf(fichaDe(id).c));
const valorPuntos = (id) => (esComodin(id) ? 30 : fichaDe(id).n);

function siguienteObligatoria(libres, esOblig) {
  let comodin;
  for (const id of libres) {
    if (!esOblig.has(id)) continue;
    if (!esComodin(id)) return id;
    comodin = id;
  }
  return comodin;
}

function contarOpcionales(libres, esOblig) {
  let n = 0;
  for (const id of libres) if (!esOblig.has(id)) n++;
  return n;
}

/**
 * Combinaciones válidas que contienen `ancla`, con fichas de `disponibles`.
 * Entre dos fichas iguales (mismo número y color) se prefiere la obligatoria, y solo se
 * usa una de ellas por combinación (evita repetir soluciones equivalentes). Con `gemelas`
 * (v1.8), si una de las dos está en el atril, se añade también la variante con ella: si no,
 * para añadir a una serie el 12 azul del atril se cogía el 12 azul de una escalera de la mesa,
 * deshaciéndola, y a menudo no se encontraba la jugada.
 * Se devuelven primero las que colocan más fichas.
 */
function candidatas(ancla, disponibles, esOblig, comboDe = null) {
  const gemelas = !!comboDe;
  const enSuCombo = (id) => !!comboDe && comboDe.has(id) && comboDe.get(id) === comboDe.get(ancla);
  const porClave = new Map();
  const otraGemela = new Map();   // ficha obligatoria → su gemela del atril
  const comodines = [];
  for (const id of disponibles) {
    if (esComodin(id)) { comodines.push(id); continue; }
    const f = fichaDe(id);
    const k = clave(f.n, f.c);
    const actual = porClave.get(k);
    // Entre dos gemelas de la mesa, la que ya está en la combinación del ancla (v1.8)
    const mismaMesa = actual !== undefined && esOblig.has(id) && esOblig.has(actual) && actual !== ancla && enSuCombo(id) && !enSuCombo(actual);
    if (actual === undefined || (esOblig.has(id) && !esOblig.has(actual)) || id === ancla || mismaMesa) {
      if (actual !== undefined && esOblig.has(id) !== esOblig.has(actual)) otraGemela.set(id, actual);
      porClave.set(k, id);
    } else if (esOblig.has(actual) !== esOblig.has(id)) otraGemela.set(actual, id);
  }
  // Los comodines que ya están en la combinación del ancla, primero (v1.8)
  comodines.sort((a, b) => enSuCombo(b) - enSuCombo(a));
  const salida = [];
  const anclas = esComodin(ancla) ? [...porClave.values()] : [ancla];
  const comodinesLibres = comodines.filter((j) => j !== ancla);
  const conComodin = esComodin(ancla);

  for (const base of anclas) {
    const f = fichaDe(base);
    const otros = conComodin ? [ancla, ...comodinesLibres] : comodines;
    // Series: mismo número, colores distintos
    const deOtrosColores = COLORES.filter((c) => c !== f.c).map((c) => porClave.get(clave(f.n, c))).filter((x) => x !== undefined);
    for (const subconjunto of subconjuntos(deOtrosColores)) {
      for (let j = 0; j <= Math.min(2, otros.length); j++) {
        const total = 1 + subconjunto.length + j;
        if (total < 3 || total > 4) continue;
        const usados = otros.slice(0, j);
        if (conComodin && !usados.includes(ancla)) continue;
        salida.push([base, ...subconjunto, ...usados]);
      }
    }
    // Escaleras: mismo color, números seguidos que incluyen al ancla
    for (let desde = Math.max(1, f.n - 12); desde <= f.n; desde++) {
      let faltan = 0;
      const tramo = [];
      let roto = false;
      for (let n = desde; n < f.n; n++) {
        const id = porClave.get(clave(n, f.c));
        if (id === undefined) faltan++; else tramo.push(id);
        if (faltan > otros.length) { roto = true; break; }
      }
      if (roto) continue;
      const izquierda = tramo.slice(), faltanIzq = faltan;
      let fin = f.n;
      const derecha = [];
      let faltanDer = 0;
      for (;;) {
        const largo = fin - desde + 1;
        const necesita = faltanIzq + faltanDer;
        if (largo >= 3 && necesita <= otros.length) {
          const usados = otros.slice(0, necesita);
          if (!conComodin || usados.includes(ancla)) salida.push([...izquierda, base, ...derecha, ...usados]);
        }
        fin++;
        if (fin > 13) break;
        const id = porClave.get(clave(fin, f.c));
        if (id === undefined) faltanDer++; else derecha.push(id);
        if (faltanIzq + faltanDer > otros.length) break;
      }
    }
  }
  // Variantes con la gemela del atril (v1.8)
  if (gemelas && otraGemela.size) {
    for (const c of [...salida]) {
      const cambiables = c.filter((id) => id !== ancla && otraGemela.has(id));
      for (let m = 1; m < (1 << Math.min(cambiables.length, 3)); m++) {
        salida.push(c.map((id) => { const i = cambiables.indexOf(id); return i >= 0 && i < 3 && (m >> i) & 1 ? otraGemela.get(id) : id; }));
      }
    }
  }
  // Quitar repetidas y comprobar (por seguridad) que son válidas
  const vistas = new Set();
  const validas = [];
  for (const c of salida) {
    const k = [...c].sort((a, b) => a - b).join(',');
    if (vistas.has(k) || !analizar(c)) continue;
    vistas.add(k);
    validas.push(c);
  }
  return validas.sort((a, b) => b.length - a.length);
}

function subconjuntos(lista) {
  const salida = [[]];
  for (const x of lista) {
    const n = salida.length;
    for (let i = 0; i < n; i++) salida.push([...salida[i], x]);
  }
  return salida;
}
