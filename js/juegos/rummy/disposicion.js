// Rummy: dónde va cada combinación de la mesa (v1.8, a petición del usuario).
//
// Antes las combinaciones iban una detrás de otra, como las palabras de un párrafo: si una
// crecía y ya no cabía en su fila, bajaba a la siguiente y empujaba a todas las de detrás. Ahora
// cada combinación se queda en su fila. La que crece y ya no cabe sale de su fila (queda un hueco
// al final de esa fila) y va al primer hueco donde quepa, de arriba abajo; si no hay, al final.
// Las nuevas de los rivales, también al primer hueco; las tuyas, al final (donde está «Nueva
// combinación», para que la ficha aparezca donde la sueltas). Si la mesa ya no cabe, primero se
// recoloca todo sin huecos y, si aun así no cabe, las fichas se hacen más pequeñas.
//
// Comparado en 300 partidas simuladas por orientación: las combinaciones que saltan de fila sin
// haber cambiado bajan del orden de un 75 % (1.374 → 299 en horizontal; 2.416 → 599 en vertical).
//
// Lógica pura (sin DOM): los anchos se calculan con las mismas medidas que el CSS (rummy.css).

export const FICHA_MIN = 34;   // px: más pequeñas no; si aun así no cabe, la mesa se desplaza
const SEP_FICHA = 4;           // px entre fichas de una combinación
const RELLENO_COMBO = 8;       // px: relleno de la combinación (4 a cada lado; lo compensa su margen de −4)
const tolerancia = 0.01;

/** Lo que ocupa a lo ancho una combinación de `n` fichas (como mínimo, lo de 3, más 8). */
export const anchoCombo = (n, fm) => Math.max(n * fm + SEP_FICHA * (n - 1), 3 * fm + 8);
/** «Nueva combinación»: lo de 3 fichas más 8. */
export const anchoZona = (fm) => 3 * fm + 8;
/** Alto de una fila: el de una ficha. */
export const altoFila = (fm) => fm * 1.375;
/**
 * Separación entre combinaciones de una fila y entre filas: media ficha, siempre (v1.8, a petición
 * del usuario: antes el alto que sobraba se repartía entre las filas, hasta una ficha de separación,
 * y con pocas filas o al encoger quedaban desproporcionadamente separadas). Lo que sobra queda
 * abajo, donde crece la mesa.
 */
export const separacion = (fm) => fm * 0.5;

/** ¿Caben `filas` filas en el alto `H` con fichas de `fm`? */
export const cabenFilas = (filas, fm, H) => filas * altoFila(fm) + (filas - 1) * separacion(fm) <= H + tolerancia;

/**
 * Empareja las combinaciones de antes ({id, fichas}) con las de ahora (listas de fichas): cada
 * una de ahora es la de antes con la que comparte más fichas. Devuelve índice de ahora → id.
 */
export function emparejar(antes, ahora) {
  const pares = [];
  ahora.forEach((c, i) => {
    const s = new Set(c);
    antes.forEach((a, k) => {
      const n = a.fichas.filter((x) => s.has(x)).length;
      if (n) pares.push({ i, k, n });
    });
  });
  pares.sort((x, y) => y.n - x.n || x.k - y.k || x.i - y.i);
  const deI = new Map();
  const usadas = new Set();
  for (const { i, k } of pares) {
    if (deI.has(i) || usadas.has(k)) continue;
    deI.set(i, antes[k].id);
    usadas.add(k);
  }
  return deI;
}

/**
 * Crea la disposición de una mesa (una por partida en pantalla). `colocar` se llama cada vez que
 * se pinta la mesa y recuerda dónde estaba cada combinación.
 */
export function crearDisposicion() {
  let estado = null;   // { combos: [{id, fichas}], filas: [[id]], fm, W, H, tope }
  let siguiente = 0;
  const alFinal = new Set();   // tus combinaciones nuevas de este turno: si crecen y no caben, al final

  /**
   * `mesa`: lista de combinaciones (listas de fichas). Medidas en px: `W` y `H`, lo que mide por
   * dentro la mesa; `tope`, el tamaño normal de las fichas. `propias`: las combinaciones nuevas
   * son tuyas (van al final). `reservar`: la mesa como quedará al final de la jugada de un rival;
   * cada combinación cuenta ya con el ancho que tendrá, para no tener que moverla después.
   * `combosDeMas`: al tener que hacer las fichas más pequeñas, dejar sitio detrás de «Nueva
   * combinación» para tantas combinaciones de 3 fichas más.
   * Devuelve { fm, filas (índices de `mesa` por fila), zonaAparte (si «Nueva combinación» va
   * en una fila propia), desborda }.
   */
  function colocar(mesa, { W, H, tope, propias = false, reservar = null, combosDeMas = 0 }) {
    const deI = emparejar(estado?.combos || [], mesa);
    if (!propias) alFinal.clear();
    const combos = mesa.map((fichas, i) => {
      if (deI.has(i)) return { id: deI.get(i), fichas: [...fichas] };
      const id = siguiente++;
      if (propias) alFinal.add(id);
      return { id, fichas: [...fichas], nueva: true };
    });
    const antesPorId = new Map((estado?.combos || []).map((c) => [c.id, c.fichas.length]));
    // Fichas con las que cuenta cada combinación: las que tiene o, si un rival va a ponerle más,
    // las que tendrá
    const fichas = new Map(combos.map((c) => [c.id, c.fichas.length]));
    if (reservar) {
      const deR = emparejar(combos, reservar);
      reservar.forEach((r, i) => { if (deR.has(i)) fichas.set(deR.get(i), Math.max(fichas.get(deR.get(i)), r.length)); });
    }
    const ancho = (fm) => (id) => anchoCombo(fichas.get(id), fm);
    // Ninguna combinación puede ser más ancha que la mesa (se partiría en dos líneas y parecerían
    // dos): con una escalera larga, las fichas no pasan de lo que permite su ancho. En el CSS, la
    // combinación tiene `max-width: 100%` contando su relleno, así que una sola en su fila tiene
    // RELLENO_COMBO px menos (medido en el navegador: con W justas, una de 13 se parte)
    const mayor = Math.max(3, ...fichas.values());
    const limite = Math.max(FICHA_MIN, Math.min(tope, Math.floor((W - RELLENO_COMBO - SEP_FICHA * (mayor - 1)) / mayor)));
    const anchoFila = (fila, fm) => fila.reduce((s, id, i) => s + ancho(fm)(id) + (i ? separacion(fm) : 0), 0);
    const cabeAlFinal = (fila, extra, fm) => anchoFila(fila, fm) + (fila.length ? separacion(fm) : 0) + extra <= W + tolerancia;
    const ponerAlFinal = (filas, id, fm) => {
      const ult = filas.at(-1);
      if (ult && cabeAlFinal(ult, ancho(fm)(id), fm)) ult.push(id);
      else filas.push([id]);
    };
    const ponerEnHueco = (filas, id, fm) => {
      const fila = filas.find((f) => cabeAlFinal(f, ancho(fm)(id), fm));
      if (fila) fila.push(id);
      else filas.push([id]);
    };
    // Filas que ocupa todo, con «Nueva combinación» al final y, detrás, `deMas` combinaciones de 3
    const filasTotales = (filas, fm, deMas = 0) => {
      let total = filas.length;
      let usado = total ? anchoFila(filas.at(-1), fm) : 0;
      for (const w of [anchoZona(fm), ...Array(deMas).fill(anchoCombo(3, fm))]) {
        if (total && usado + separacion(fm) + w <= W + tolerancia) usado += separacion(fm) + w;
        else { total++; usado = w; }
      }
      return total;
    };
    const cabe = (filas, fm, deMas = 0) => cabenFilas(filasTotales(filas, fm, deMas), fm, H);
    const repartir = (orden, fm) => {
      const filas = [];
      for (const id of orden) ponerAlFinal(filas, id, fm);
      return filas;
    };
    // El tamaño más grande (hasta `desde`, al píxel) con el que cabe todo recolocado sin huecos.
    // Si hay que encoger, con sitio para `combosDeMas` combinaciones más; si ni con el mínimo cabe
    // ese sitio de más, el más grande sin él (si no, las fichas bajarían al mínimo sin necesidad)
    const mayorQueCabe = (orden, desde, deMas) => {
      for (let p = desde; p >= FICHA_MIN; p--) {
        const filas = repartir(orden, p);
        if (cabe(filas, p, deMas)) return { fm: p, filas };
      }
      return null;
    };
    const ajustar = (orden, desde) => {
      const filas = repartir(orden, desde);
      if (cabe(filas, desde)) return { fm: desde, filas };
      return mayorQueCabe(orden, desde - 1, combosDeMas) || mayorQueCabe(orden, desde - 1, 0)
        || { fm: FICHA_MIN, filas: repartir(orden, FICHA_MIN) };
    };

    const presentes = new Set(combos.map((c) => c.id));
    const ordenLectura = () => {
      const vistos = (estado?.filas || []).flat().filter((id) => presentes.has(id));
      const ya = new Set(vistos);
      return [...vistos, ...combos.map((c) => c.id).filter((id) => !ya.has(id))];
    };
    // Empezar de cero (en orden de lectura y con el tamaño más grande que quepa): la primera vez,
    // si cambia el ancho de la mesa o el tamaño normal (al girar el iPad), si una combinación ya
    // no cabe a lo ancho, o si la mesa gana al menos una fila de alto y las fichas son más
    // pequeñas de lo normal. Por menos no (con más de 20 fichas, el atril encoge un poco y la mesa
    // gana unos píxeles: no merece mover toda la mesa)
    const creceUnaFila = estado && H - estado.H >= altoFila(tope) + separacion(tope);
    const deCero = !estado || estado.W !== W || estado.tope !== tope || (creceUnaFila && estado.fm < limite)
      || estado.fm > limite;
    let fm;
    let filas;
    if (deCero) {
      ({ fm, filas } = ajustar(ordenLectura(), limite));
    } else {
      fm = estado.fm;
      filas = estado.filas.map((f) => f.filter((id) => presentes.has(id)));
      const pendientes = [];
      const crecida = (id) => antesPorId.has(id) && fichas.get(id) > antesPorId.get(id);
      for (const fila of filas) {
        while (fila.length && anchoFila(fila, fm) > W + tolerancia) {
          // Sale la que ha crecido (la de más a la derecha); si ninguna, la última
          let k = -1;
          for (let i = fila.length - 1; i >= 0; i--) if (crecida(fila[i])) { k = i; break; }
          if (k < 0) k = fila.length - 1;
          pendientes.push(fila.splice(k, 1)[0]);
        }
      }
      const colocadas = new Set([...filas.flat(), ...pendientes]);
      pendientes.push(...combos.map((c) => c.id).filter((id) => !colocadas.has(id)));
      filas = filas.filter((f) => f.length);
      for (const id of pendientes) (alFinal.has(id) ? ponerAlFinal : ponerEnHueco)(filas, id, fm);
      if (!cabe(filas, fm)) ({ fm, filas } = ajustar(filas.flat(), fm));
    }
    estado = { combos: combos.map(({ id, fichas: f }) => ({ id, fichas: f })), filas, fm, W, H, tope };
    const indice = new Map(combos.map((c, i) => [c.id, i]));
    const total = filasTotales(filas, fm);
    return {
      fm,
      filas: filas.map((f) => f.map((id) => indice.get(id))),
      zonaAparte: total > filas.length,
      desborda: !cabenFilas(total, fm, H),
    };
  }

  return {
    colocar,
    /** Para «Deshacer jugada»: volver a como estaba la mesa al empezar el turno. */
    instantanea: () => ({ estado: estado && structuredClone(estado), alFinal: [...alFinal] }),
    restaurar(copia) {
      estado = copia.estado && structuredClone(copia.estado);
      alFinal.clear();
      for (const id of copia.alFinal) alFinal.add(id);
    },
  };
}
