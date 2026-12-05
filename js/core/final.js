// Tarjeta del final de partida (ESPECIFICACION.md §4.4): sencilla, sin animaciones,
// con el tiempo, un dato destacado y los botones «Otra partida» e «Inicio».
import { h } from './ui.js';
import { tiempo } from './formato.js';

/**
 * @param {{ titulo: string, texto: string, segundos?: number, destacado?: string, pesetas?: string[],
 *           alOtraPartida: () => void, alInicio: () => void, textoOtra?: string }} opciones
 *   pesetas (v2.0, §4.5): líneas de la hucha («Has ganado 40 pesetas», «En la hucha: …»).
 */
export function tarjetaFinal({ titulo, texto, segundos, destacado, pesetas = [], alOtraPartida, alInicio, textoOtra = 'Otra partida' }) {
  return h('section', { class: 'tarjeta-final', role: 'status' },
    h('h2', {}, titulo),
    h('p', {}, texto),
    segundos !== undefined ? h('p', { class: 'tiempo-final' }, tiempo(segundos)) : null,
    destacado ? h('p', { class: 'destacado' }, destacado) : null,
    pesetas.length ? h('div', { class: 'pesetas-final' }, pesetas.map((t) => h('p', {}, t))) : null,
    h('div', { class: 'botones' },
      h('button', { type: 'button', class: 'boton boton-principal', on: { click: alOtraPartida } }, textoOtra),
      h('button', { type: 'button', class: 'boton boton-secundario', on: { click: alInicio } }, 'Inicio')));
}

/**
 * Muestra una tarjeta (final de partida, pausa) flotando en el centro, sobre el juego, con un
 * velo detrás (v1.8). Lo de debajo no cambia de tamaño ni de sitio; antes la tarjeta ocupaba el
 * lugar de los controles y todo se recolocaba. Devuelve la capa, para quitarla con `.remove()`.
 */
export function mostrarFlotante(raiz, tarjeta) {
  const titulo = tarjeta.querySelector('h2')?.textContent || '';
  const capa = h('div', { class: 'capa-final', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo }, tarjeta);
  raiz.append(capa);
  tarjeta.querySelector('button')?.focus({ preventScroll: true });
  return capa;
}

/** «¡Nuevo mejor tiempo!», «Sin usar ninguna pista», «Con 1 pista», «Con 3 pistas». */
export function datoDestacado({ record, pistas }) {
  if (record) return '¡Nuevo mejor tiempo!';
  if (!pistas) return 'Sin usar ninguna pista';
  return pistas === 1 ? 'Con 1 pista' : `Con ${pistas} pistas`;
}

/** ¿Es `segundos` mejor que todos los tiempos anteriores con éxito? (falso si no había ninguno) */
export function esRecord(segundos, anteriores) {
  return anteriores.length > 0 && anteriores.every((r) => segundos < r.duracionSeg);
}

/**
 * Aviso que flota sobre el juego hasta que se toca su botón (v2.0: p. ej. «Sin apuesta», si no
 * hay pesetas para la entrada). Devuelve una promesa que se resuelve al cerrarlo.
 */
export function avisoFlotante(raiz, { titulo, texto, boton = 'Empezar' }) {
  return new Promise((resolver) => {
    let capa = null;
    const cerrar = () => { capa?.remove(); resolver(); };
    capa = mostrarFlotante(raiz, h('section', { class: 'tarjeta-final' },
      h('h2', {}, titulo),
      // `texto` puede ser una lista de frases: cada una en su línea
      h('p', {}, ...[].concat(texto).flatMap((t, i) => (i ? [h('br'), t] : [t]))),
      h('button', { type: 'button', class: 'boton boton-principal boton-grande boton-ancho', on: { click: cerrar } }, boton)));
  });
}
