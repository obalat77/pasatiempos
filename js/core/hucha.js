// La hucha: pesetas que se ganan y se pierden (ESPECIFICACION.md §4.5, v2.0).
//
// Parte pura (precios y cuentas, se prueba con node --test) y `crearHucha(db)`, que guarda.
// El saldo no se guarda aparte: es SALDO_INICIAL más la suma de los movimientos desde el
// último «Volver a 100 pesetas». Así cada cobro o pago es una sola escritura (no puede quedar a medias).
//
// Lo que cada partida guarda sobre sus pesetas (`p.pesetas`, en el estado de la partida):
//   { apuesta: true,  entrada, cobro, precioPista, precioAñadir? }   con apuesta (entrada ya pagada)
//   { apuesta: false, premio, precioPista }                          sin apuesta (premio pequeño)
//   { rummy: true }                                                  Rummy, a peseta el punto
// Las partidas de antes de la v2.0 no tienen `pesetas`: se terminan sin pesetas.
import { numero } from './formato.js';
import { ETIQUETAS_MESES, mesesAtras } from './estadisticas.js';

export const SALDO_INICIAL = 100;
export const MAXIMO_RUMMY = 50;

/** Juegos con dificultad y límite de errores (Sudoku, Sudoku de sumas, Cálculos cruzados). */
export const PRECIOS_DIFICULTAD = {
  facil: { premio: 2, entrada: 10, pista: 2 },
  medio: { premio: 4, entrada: 20, pista: 5 },
  dificil: { premio: 8, entrada: 40, pista: 10 },
  experto: { premio: 16, entrada: 80, pista: 20 },
};
/** Lo que se cobra al terminar, en veces la entrada, según el límite de errores. */
export const VECES_COBRO = { 3: 2, 5: 1.5 };

// Parejas, medido con 2.000 partidas simuladas (fase 8): gana el 50 % quien no ve 1 de cada 3
// parejas, el 66 % quien elige al azar y el 91 % quien mira un paso adelante; se añaden números
// de 2,2 a 3,5 veces por partida. Con «Añadir números» a 2 pesetas, el despistado queda casi
// igual (−2 por partida) y quien juega bien gana de 7 a 21.
export const PRECIOS_PAREJAS = { entrada: 20, cobro: 50, pista: 5, añadir: 2 };
export const PRECIO_PISTA_PALABRAS = 1;

/** «1 peseta», «20 pesetas», «1.250 pesetas» */
export function pesetas(n) {
  return `${numero(n)} ${Math.abs(n) === 1 ? 'peseta' : 'pesetas'}`;
}

/** Con signo, para los movimientos: «+40», «−20», «0» */
export function conSigno(n) {
  return n > 0 ? `+${numero(n)}` : numero(n);
}

/**
 * Pesetas de una partida nueva de Sudoku, Sudoku de sumas o Cálculos.
 * `limite`: 0 (sin límite), 3 o 5. `saldo`: lo que hay en la hucha.
 * Si hay límite pero no llega para la entrada, la partida es sin apuesta y sin límite
 * (`sinPesetas: true`, para avisar).
 */
export function pesetasDificultad(dificultad, limite, saldo) {
  const precios = PRECIOS_DIFICULTAD[dificultad] || PRECIOS_DIFICULTAD.facil;
  if (limite && VECES_COBRO[limite]) {
    if (saldo >= precios.entrada) {
      return { apuesta: true, entrada: precios.entrada, cobro: Math.round(precios.entrada * VECES_COBRO[limite]),
        precioPista: precios.pista, limite };
    }
    // Sin pesetas para la entrada: sin apuesta, pero el límite de errores (un ajuste del juego) sigue
    return { apuesta: false, premio: precios.premio, precioPista: precios.pista, limite,
      sinPesetas: true, entradaQueFalta: precios.entrada };
  }
  return { apuesta: false, premio: precios.premio, precioPista: precios.pista, limite: 0 };
}

/** Pesetas de una partida nueva de Parejas: siempre apuesta, si llega. */
export function pesetasParejas(saldo) {
  const { entrada, cobro, pista, añadir } = PRECIOS_PAREJAS;
  if (saldo >= entrada) return { apuesta: true, entrada, cobro, precioPista: pista, precioAñadir: añadir };
  return { apuesta: false, premio: 0, precioPista: 0, precioAñadir: 0, sinPesetas: true, entradaQueFalta: entrada };
}

/** Premio de un nivel de Palabras: 4 letras 1 · 5 letras 2 · 6 letras 3 · 7 letras 4; en Lista, 1 más. */
export function premioPalabras(letras, modo) {
  const base = Math.max(1, Math.min(4, letras - 3));
  return base + (modo === 'lista' ? 1 : 0);
}

export function pesetasPalabras(letras, modo) {
  return { apuesta: false, premio: premioPalabras(letras, modo), precioPista: PRECIO_PISTA_PALABRAS };
}

/**
 * Usar algo que cuesta (pista o «Añadir números»). Cambia `pes` y devuelve lo que hay que
 * sacar de la hucha (0 si es sin apuesta: entonces baja el premio, sin pasar de 0).
 * Con apuesta, si la hucha no llega, se saca lo que hay.
 */
export function pagarAyuda(pes, saldo, que = 'pista') {
  if (!pes) return 0;
  const precio = que === 'añadir' ? (pes.precioAñadir || 0) : (pes.precioPista || 0);
  if (!precio) return 0;
  if (pes.apuesta) {
    const pago = Math.min(precio, Math.max(0, saldo));
    pes.pagado = (pes.pagado || 0) + pago;
    return pago;
  }
  pes.premio = Math.max(0, (pes.premio || 0) - precio);
  return 0;
}

/** Lo que se cobra al terminar con éxito. */
export function cobroAlGanar(pes) {
  if (!pes) return 0;
  return pes.apuesta ? pes.cobro : (pes.premio || 0);
}

/**
 * Rummy, a peseta el punto (§4.5). `puntos`: la puntuación del jugador en la partida
 * (positiva si gana: lo de los rivales; negativa si pierde: lo de su atril).
 * Si pierde, paga como mucho MAXIMO_RUMMY.
 */
export function pesetasRummy(puntos) {
  return puntos >= 0 ? puntos : -Math.min(MAXIMO_RUMMY, -puntos);
}

// ---------- Ventana de elegir partida ----------

/** Juegos con límite de errores (y por tanto con apuesta si está activado). */
export const CON_LIMITE = ['sudoku', 'sumas', 'calculos'];

/**
 * Lo que cuesta dejar a medias la partida guardada `enCurso` al empezar otra (para preguntar antes):
 * la entrada ya pagada, o en el Rummy los puntos del atril. '' si no cuesta nada.
 */
export function costeAbandono(enCurso) {
  // Dos frases cortas, cada una en su línea (así la cifra no se parte)
  if (enCurso?.abandono < 0) return ['Si empiezas otra, pagas los puntos de tu atril.', `Son ${pesetas(-enCurso.abandono)}.`];
  const pes = enCurso?.estado?.pesetas;
  if (pes?.apuesta) return ['Si empiezas otra, pierdes la entrada de esta partida.', `Son ${pesetas(pes.entrada)}.`];
  return '';
}

/** Nota de cada botón de dificultad: «Entrada: 20 pesetas» o «Premio: 4 pesetas». */
export function notaDificultad(juego, dificultad, limite) {
  // Sin dificultades: la nota va en el botón «Nueva partida»
  if (juego === 'parejas') return `Entrada: ${pesetas(PRECIOS_PAREJAS.entrada)}`;
  if (juego === 'rummy') return 'A peseta el punto';
  if (!CON_LIMITE.includes(juego)) return '';
  const precios = PRECIOS_DIFICULTAD[dificultad];
  if (!precios) return '';
  return limite ? `Entrada: ${pesetas(precios.entrada)}` : `Premio: ${pesetas(precios.premio)}`;
}

// ---------- Resumen para Estadísticas ----------

export const CONCEPTOS = {
  entrada: 'Entrada',
  premio: 'Premio',
  pista: 'Pista',
  añadir: 'Añadir números',
  rummy: 'Partida',
  abandono: 'Abandono',
  reto: 'Reto de hoy',   // v2.1
};

/**
 * A partir de los movimientos: saldo, y por juego lo ganado (lo que entra), lo perdido
 * (lo que sale) y el total. `juegos`: ids en el orden en que se muestran.
 */
export function resumenHucha(movimientos, juegos) {
  const porJuego = Object.fromEntries(juegos.map((j) => [j, { ganado: 0, perdido: 0, total: 0 }]));
  const enOrden = [...movimientos].sort((a, b) => a.fecha - b.fecha || (a.id ?? 0) - (b.id ?? 0));
  let saldo = SALDO_INICIAL;
  let maximo = SALDO_INICIAL;
  let ganado = 0;
  let perdido = 0;
  for (const m of enOrden) {
    saldo += m.importe;
    maximo = Math.max(maximo, saldo);
    if (m.importe > 0) ganado += m.importe; else perdido -= m.importe;
    const fila = porJuego[m.juego];
    if (!fila) continue;
    if (m.importe > 0) fila.ganado += m.importe; else fila.perdido -= m.importe;
    fila.total += m.importe;
  }
  // Últimos movimientos: los seguidos del mismo juego, la misma clase y el mismo día, juntos
  // («9 pistas», −45), para que unas cuantas pistas no tapen lo demás.
  const grupos = [];
  for (const m of enOrden) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.juego === m.juego && ultimo.concepto === m.concepto && mismoDia(ultimo.fecha, m.fecha)) {
      ultimo.veces++;
      ultimo.importe += m.importe;
      ultimo.fecha = m.fecha;
    } else {
      grupos.push({ juego: m.juego, concepto: m.concepto, fecha: m.fecha, importe: m.importe, veces: 1 });
    }
  }
  const ultimos = grupos.reverse().slice(0, 10);
  return { saldo, maximo, ganado, perdido, porJuego, ultimos };
}

function mismoDia(a, b) {
  const x = new Date(a), y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
}

/** «Pista», «9 pistas», «Premio (3 veces)» */
export function textoConcepto(concepto, veces = 1) {
  const nombre = CONCEPTOS[concepto] || concepto;
  if (veces === 1) return nombre;
  if (concepto === 'pista') return `${veces} pistas`;
  return `${nombre} (${veces} veces)`;
}

// ---------- Líneas de la tarjeta del final (v2.1) ----------
// Cada línea es un texto o, si lleva dibujo, un objeto: { texto, tipo: 'gana' | 'pierde' } va en
// la pastilla verde o roja; { texto, saldo } es «En la hucha: …» (con 0, la hucha rota).

const gana = (texto) => ({ texto, tipo: 'gana' });
const pierde = (texto) => ({ texto, tipo: 'pierde' });
const lineaHucha = (saldo) => ({ texto: `En la hucha: ${pesetas(saldo)}`, saldo });

/** El texto de una línea, sea texto u objeto. */
export const textoLinea = (l) => (typeof l === 'string' ? l : l.texto);

/** Qué cerdito va en la tarjeta del final: 'gana', 'pierde', 'rota' (hucha vacía) o 'normal'. */
export function escenaPesetas(lineas) {
  const conTipo = lineas.find((l) => l?.tipo);
  if (conTipo) return conTipo.tipo;
  return lineas.some((l) => l?.saldo === 0) ? 'rota' : 'normal';
}

// ---------- En la partida ----------
// Lo usan los juegos con `ctx.hucha`. Si algo falla al guardar, la partida sigue.

/**
 * v2.1 (§4.5): lo que se ve durante la partida, debajo del tablero (o encima de los botones):
 * - `cantidad`: lo que hay en la hucha («84 pesetas»), con el cerdito; null si no se enseña
 *   (Palabras, partidas de antes de la hucha o si no se pudo leer).
 * - `premio`: lo que se cobra al terminar, en la pastilla verde («+40 si la terminas»; sin
 *   apuesta, el premio que queda, que baja con las pistas) o «Sin premio»; null sin pesetas.
 * - `errores`: { hechos, limite } si hay límite de errores; si no, null.
 * Sustituye a la línea «Apuesta: 20 pesetas · En la hucha: 75 pesetas · Errores: 1 de 3» (v2.0).
 */
export function datosMarcador(pes, saldo, { ganar = 'si la terminas', errores = 0, limite = 0, conHucha = true } = {}) {
  const conSaldo = conHucha && pes && saldo !== null && saldo !== undefined;
  let premio = null;
  if (pes) {
    const importe = pes.apuesta ? pes.cobro : pes.premio;
    premio = importe > 0
      ? { texto: `+${numero(importe)} ${ganar}`, aria: `${ganar[0].toUpperCase()}${ganar.slice(1)}, ganas ${pesetas(importe)}`, gana: true }
      : { texto: 'Sin premio', aria: 'Sin premio', gana: false };
  }
  return {
    cantidad: conSaldo ? pesetas(saldo) : null,
    premio,
    errores: limite ? { hechos: Math.min(errores, limite), limite } : null,
  };
}

/** Precio para el botón de la ayuda («2 pesetas»), o '' si es gratis. */
export function textoPrecio(pes, que = 'pista') {
  const precio = que === 'añadir' ? pes?.precioAñadir : pes?.precioPista;
  return precio ? pesetas(precio) : '';
}

/** Al empezar: paga la entrada si es una apuesta. Devuelve lo que queda en la hucha (o null). */
export async function pagarEntrada(hucha, juego, pes) {
  if (!hucha || !pes?.apuesta) return null;
  try { return (await hucha.mover(juego, 'entrada', -pes.entrada)).saldo; }
  catch (e) { console.error('No se pudo pagar la entrada', e); return null; }
}

/** Al usar una pista (`que` = 'pista') o «Añadir números» ('añadir'). Devuelve lo pagado. */
export async function pagarAyudaEnPartida(hucha, juego, pes, que = 'pista') {
  if (!hucha || !pes) return 0;
  try {
    const pago = pagarAyuda(pes, pes.apuesta ? await hucha.saldo() : 0, que);
    if (pago) await hucha.mover(juego, que, -pago);
    return pago;
  } catch (e) {
    console.error('No se pudo pagar la ayuda', e);
    return 0;
  }
}

/** Al terminar con éxito: cobra. Devuelve las líneas para la tarjeta del final. */
export async function cobrarPartida(hucha, juego, pes) {
  if (!hucha || !pes) return [];
  try {
    const cobro = cobroAlGanar(pes);
    const { saldo } = await hucha.mover(juego, 'premio', cobro);
    return [cobro ? gana(`Has ganado ${pesetas(cobro)}`) : 'Esta vez, sin premio', lineaHucha(saldo)];
  } catch (e) {
    console.error('No se pudo cobrar', e);
    return [];
  }
}

/** Al perder: la entrada ya se pagó. Devuelve las líneas para la tarjeta del final. */
export async function lineasPerdida(hucha, pes) {
  if (!hucha || !pes) return [];
  try {
    const saldo = await hucha.saldo();
    return [pes.apuesta ? pierde(`Has perdido la entrada: ${pesetas(pes.entrada)}`) : 'Esta vez, sin premio',
      lineaHucha(saldo)];
  } catch (e) {
    console.error('No se pudo leer la hucha', e);
    return [];
  }
}

/** Aviso al empezar si no había pesetas para la entrada. */
export function avisoSinPesetas(pes) {
  // Cada frase en su línea (lista: la tarjeta pone un salto entre ellas)
  return pes?.sinPesetas
    ? [`No tienes pesetas para la entrada (${pesetas(pes.entradaQueFalta)}).`, 'Esta partida es sin apuesta.']
    : '';
}

/**
 * Tarjeta al empezar una partida nueva que mueve la hucha (§4.5): la entrada pagada y lo que se
 * cobra al ganar, o que esta vez va sin apuesta. `ganar`: cómo se gana en ese juego.
 * Devuelve { titulo, texto } o null (partidas sin apuesta normales: no hay nada que avisar).
 */
export function avisoEntrada(pes, ganar = 'Si la terminas') {
  if (pes?.sinPesetas) return { titulo: 'Sin apuesta', texto: avisoSinPesetas(pes), dibujo: 'rota' };
  if (!pes?.apuesta) return null;
  return {
    titulo: `Entrada: ${pesetas(pes.entrada)}`,
    pastilla: pierde(`−${pesetas(pes.entrada)}`),   // v2.1
    texto: [`Has pagado ${pesetas(pes.entrada)} por entrar.`, `${ganar}, cobras ${pesetas(pes.cobro)}.`],
  };
}

// ---------- Guardado ----------

/**
 * La hucha guardada en la base de datos: `progreso.hucha.desde` (fecha del último
 * «Volver a 100 pesetas», o de la primera vez) y el almacén `movimientos`.
 */
export function crearHucha(db, ahora = () => Date.now()) {
  async function movimientos() {
    return db.todos('movimientos');
  }

  async function saldo() {
    return (await movimientos()).reduce((s, m) => s + m.importe, SALDO_INICIAL);
  }

  let cola = Promise.resolve();

  return {
    saldo,
    movimientos,

    /** Fecha desde la que se cuenta (se fija la primera vez que se pregunta). */
    async desde() {
      let datos = await db.obtener('progreso', 'hucha');
      if (!datos?.desde) {
        datos = { desde: ahora() };
        await db.poner('progreso', datos, 'hucha');
      }
      return datos.desde;
    },

    /**
     * Apunta un movimiento. Un pago (importe negativo) nunca deja la hucha por debajo de 0:
     * se paga lo que haya. Devuelve { importe, saldo } con lo que de verdad se ha apuntado.
     */
    mover(juego, concepto, importe) {
      // En fila: dos pagos seguidos (p. ej. dos pistas rápidas) no leen el mismo saldo.
      const hecho = cola.then(async () => {
        importe = Math.round(importe);
        const antes = await saldo();
        if (importe < 0) importe = -Math.min(-importe, Math.max(0, antes)) || 0;
        if (importe !== 0) await db.poner('movimientos', { fecha: ahora(), juego, concepto, importe });
        return { importe, saldo: antes + importe };
      });
      cola = hecho.catch(() => {});
      return hecho;
    },

    /** «Volver a 100 pesetas»: borra los movimientos y vuelve a SALDO_INICIAL desde hoy. */
    async empezarDeCero() {
      await db.vaciar('movimientos');
      await db.poner('progreso', { desde: ahora() }, 'hucha');
    },
  };
}

/**
 * v2.0: lo ganado y perdido en este mes y los tres anteriores (Estadísticas → Hucha).
 * @returns {Array<{ etiqueta, ganado, perdido, total }>}
 */
export function historicoHucha(movimientos, hoy = new Date()) {
  const filas = ETIQUETAS_MESES.map((etiqueta) => ({ etiqueta, ganado: 0, perdido: 0, total: 0 }));
  for (const m of movimientos) {
    const fila = filas[mesesAtras(m.fecha, hoy)];
    if (!fila) continue;
    if (m.importe > 0) fila.ganado += m.importe; else fila.perdido -= m.importe;
    fila.total += m.importe;
  }
  return filas;
}

/**
 * Líneas de la tarjeta final del Rummy. `debido`: lo que tocaba (pesetasRummy); `importe`: lo que
 * se ha movido de verdad (menos si la hucha no llegaba); `saldo`: lo que queda.
 */
export function lineasRummy(debido, importe, saldo) {
  const lineas = [];
  if (importe > 0) lineas.push(gana(`Has ganado ${pesetas(importe)}`));
  else if (debido < 0 && importe === 0) lineas.push('No has pagado nada', `Te tocaba pagar ${pesetas(-debido)}, pero la hucha estaba vacía.`);
  else if (importe < 0) {
    lineas.push(pierde(`Has pagado ${pesetas(-importe)}`));
    if (-importe < -debido) lineas.push(`Te tocaba pagar ${pesetas(-debido)}, pero solo tenías ${pesetas(-importe)}.`);
  } else lineas.push('Esta vez, sin pesetas');
  lineas.push(lineaHucha(saldo));
  return lineas;
}

