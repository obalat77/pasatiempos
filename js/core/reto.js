// Reto de hoy (v2.1, ESPECIFICACION.md §4.5): de vez en cuando, al ver la pantalla de Inicio,
// aparece un reto: «Si hoy terminas una partida de Parejas de números, te llevas 25 pesetas.».
// Cada vez que se ve Inicio hay un 10 % de probabilidad, como mucho un reto al día; el juego se
// elige con más probabilidad para los menos jugados y nunca es el del reto anterior. Vale solo
// para ese día y basta con terminar la partida, aunque se pierda (en Palabras, completar un
// nivel); abandonarla no cuenta. Las funciones de arriba son puras; `crearReto` guarda el
// estado en `progreso.reto` y cobra en la hucha.

import { pesetas } from './hucha.js';

export const PROBABILIDAD = 0.1;   // cada vez que se ve Inicio (decisión del usuario)
export const PREMIO = 25;          // pesetas, en cualquier juego y nivel
export const DIAS_PESO = 14;       // partidas que cuentan para saber qué juegos se juegan menos

/** El día de una fecha, en hora local: '2026-12-07'. */
export function claveDia(fecha = new Date()) {
  const d = new Date(fecha);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Terminar cuenta aunque se pierda; abandonar, no. */
export const cuentaComoTerminada = (resultado) => resultado === 'terminada' || resultado === 'ganada' || resultado === 'perdida';

/**
 * Peso de cada juego para elegir el del reto: 1 / (1 + partidas terminadas en los últimos 14 días).
 * El del reto anterior no entra. Devuelve [[id, peso]].
 */
export function pesosJuegos(juegos, resultados, { hoy = Date.now(), excluir = null } = {}) {
  const desde = hoy - DIAS_PESO * 24 * 3600 * 1000;
  const cuenta = Object.fromEntries(juegos.map((j) => [j, 0]));
  for (const r of resultados) {
    if (r.juego in cuenta && (r.fin ?? 0) >= desde && cuentaComoTerminada(r.resultado)) cuenta[r.juego]++;
  }
  const candidatos = juegos.filter((j) => j !== excluir);
  return (candidatos.length ? candidatos : juegos).map((j) => [j, 1 / (1 + cuenta[j])]);
}

/** Elige un juego según sus pesos. `azar()`: número en [0, 1). */
export function elegirJuego(pesos, azar = Math.random) {
  const total = pesos.reduce((s, [, p]) => s + p, 0);
  let x = azar() * total;
  for (const [juego, peso] of pesos) {
    x -= peso;
    if (x < 0) return juego;
  }
  return pesos.at(-1)[0];
}

/** El reto de hoy, si lo hay (cumplido o no). */
export function retoDeHoy(estado, hoy = new Date()) {
  return estado?.fecha === claveDia(hoy) ? estado : null;
}

/**
 * Al ver Inicio: ¿sale un reto nuevo? Solo si hoy aún no ha salido ninguno, y con PROBABILIDAD.
 * Devuelve el estado nuevo o null. `forzar` (solo para probar en local): sale siempre y, si es
 * el id de un juego, de ese juego.
 */
export function sortear(estado, { juegos, resultados, hoy = new Date(), azar = Math.random, forzar = null }) {
  if (retoDeHoy(estado, hoy) && !forzar) return null;
  if (!forzar && azar() >= PROBABILIDAD) return null;
  const juego = juegos.includes(forzar) ? forzar
    : elegirJuego(pesosJuegos(juegos, resultados, { hoy: new Date(hoy).getTime(), excluir: estado?.juego ?? null }), azar);
  return { fecha: claveDia(hoy), juego, cumplido: false };
}

/** ¿Esta partida cumple el reto de hoy? */
export function cumpleReto(estado, juego, resultado, hoy = new Date()) {
  const reto = retoDeHoy(estado, hoy);
  return Boolean(reto && !reto.cumplido && reto.juego === juego && cuentaComoTerminada(resultado));
}

/** Frase del aviso y de la ayuda: «Si hoy terminas una partida de Rummy, te llevas 25 pesetas.» */
export function fraseReto(juego, nombre) {
  const que = juego === 'palabras' ? `completas un nivel de ${nombre}` : `terminas una partida de ${nombre}`;
  return `Si hoy ${que}, te llevas ${pesetas(PREMIO)}.`;
}

/** Pastilla de la fila del juego en Inicio y de la tarjeta del final. */
export const TEXTO_PASTILLA = `Reto de hoy: +${pesetas(PREMIO)}`;

/**
 * Añade el reto a las líneas de pesetas de la tarjeta del final: la pastilla verde antes de
 * «En la hucha: …», que pasa a contar ya las 25 pesetas (si no había líneas, las dos).
 */
export function lineasConReto(lineas, saldo) {
  const pastilla = { texto: TEXTO_PASTILLA, tipo: 'gana' };
  const hucha = { texto: `En la hucha: ${pesetas(saldo)}`, saldo };
  const i = lineas.findIndex((l) => l && typeof l === 'object' && 'saldo' in l);
  if (i < 0) return [...lineas, pastilla, hucha];
  return [...lineas.slice(0, i), pastilla, hucha, ...lineas.slice(i + 1)];
}

// ---------- Guardado ----------

/**
 * El reto guardado en `progreso.reto`: { fecha, juego, cumplido }. Se queda guardado después de
 * su día para saber cuál fue el último (el siguiente no repite juego).
 */
export function crearReto(db, { ahora = () => new Date(), azar = Math.random, forzar = null } = {}) {
  const leer = async () => (await db.obtener('progreso', 'reto')) ?? null;
  let forzado = false;   // el reto forzado sale una sola vez por carga de la página

  return {
    /** El reto de hoy si aún no se ha cumplido, o null. */
    async vigente() {
      const reto = retoDeHoy(await leer(), ahora());
      return reto && !reto.cumplido ? reto : null;
    },

    /**
     * Al ver Inicio: sortea y, si sale un reto nuevo, lo guarda y lo devuelve (para el aviso).
     * `juegos`: ids de los juegos disponibles; `resultados`: todas las partidas guardadas.
     */
    async alVerInicio(juegos, resultados) {
      const usarForzar = forzar && !forzado ? forzar : null;
      const nuevo = sortear(await leer(), { juegos, resultados, hoy: ahora(), azar, forzar: usarForzar });
      if (!nuevo) return null;
      if (usarForzar) forzado = true;
      await db.poner('progreso', nuevo, 'reto');
      return nuevo;
    },

    /**
     * Al cerrar una partida: si cumple el reto de hoy, lo marca como cumplido y mete el premio en
     * la hucha. Devuelve las líneas de pesetas con el reto añadido (o las mismas si no cumple).
     */
    async alTerminar(hucha, juego, resultado, lineas = []) {
      if (!hucha) return lineas;
      try {
        const estado = await leer();
        if (!cumpleReto(estado, juego, resultado, ahora())) return lineas;
        await db.poner('progreso', { ...estado, cumplido: true }, 'reto');
        const { saldo } = await hucha.mover(juego, 'reto', PREMIO);
        return lineasConReto(lineas, saldo);
      } catch (e) {
        console.error('No se pudo anotar el reto', e);
        return lineas;
      }
    },
  };
}
