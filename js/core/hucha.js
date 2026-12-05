// La hucha: pesetas que se ganan y se pierden (ESPECIFICACION.md §4.5, v2.0).
//
// Parte pura (precios y cuentas, se prueba con node --test) y `crearHucha(db)`, que guarda.
// El saldo no se guarda aparte: es SALDO_INICIAL más la suma de los movimientos desde el
// último «Empezar de cero». Así cada cobro o pago es una sola escritura (no puede quedar a medias).
//
// Lo que cada partida guarda sobre sus pesetas (`p.pesetas`, en el estado de la partida):
//   { apuesta: true,  entrada, cobro, precioPista, precioAñadir? }   con apuesta (entrada ya pagada)
//   { apuesta: false, premio, precioPista }                          sin apuesta (premio pequeño)
// Las partidas de antes de la v2.0 no tienen `pesetas`: se terminan sin pesetas.
import { numero } from './formato.js';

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

export const PRECIOS_PAREJAS = { entrada: 20, cobro: 60, pista: 5, añadir: 5 };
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
    return { apuesta: false, premio: precios.premio, precioPista: precios.pista, limite: 0,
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

// ---------- Resumen para Estadísticas ----------

export const CONCEPTOS = {
  entrada: 'Entrada',
  premio: 'Premio',
  pista: 'Pista',
  añadir: 'Añadir números',
  rummy: 'Rummy',
};

/**
 * A partir de los movimientos: saldo, y por juego lo ganado (lo que entra), lo perdido
 * (lo que sale) y el total. `juegos`: ids en el orden en que se muestran.
 */
export function resumenHucha(movimientos, juegos) {
  const porJuego = Object.fromEntries(juegos.map((j) => [j, { ganado: 0, perdido: 0, total: 0 }]));
  let saldo = SALDO_INICIAL;
  for (const m of movimientos) {
    saldo += m.importe;
    const fila = porJuego[m.juego];
    if (!fila) continue;
    if (m.importe > 0) fila.ganado += m.importe; else fila.perdido -= m.importe;
    fila.total += m.importe;
  }
  const ultimos = [...movimientos].sort((a, b) => b.fecha - a.fecha || (b.id ?? 0) - (a.id ?? 0)).slice(0, 10);
  return { saldo, porJuego, ultimos };
}

// ---------- Guardado ----------

/**
 * La hucha guardada en la base de datos: `progreso.hucha.desde` (fecha del último
 * «Empezar de cero», o de la primera vez) y el almacén `movimientos`.
 */
export function crearHucha(db, ahora = () => Date.now()) {
  async function movimientos() {
    return db.todos('movimientos');
  }

  async function saldo() {
    return (await movimientos()).reduce((s, m) => s + m.importe, SALDO_INICIAL);
  }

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
    async mover(juego, concepto, importe) {
      importe = Math.round(importe);
      const antes = await saldo();
      if (importe < 0) importe = -Math.min(-importe, Math.max(0, antes)) || 0;
      if (importe !== 0) await db.poner('movimientos', { fecha: ahora(), juego, concepto, importe });
      return { importe, saldo: antes + importe };
    },

    /** «Empezar de cero»: borra los movimientos y vuelve a SALDO_INICIAL desde hoy. */
    async empezarDeCero() {
      await db.vaciar('movimientos');
      await db.poner('progreso', { desde: ahora() }, 'hucha');
    },
  };
}
