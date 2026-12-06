// Tarjeta del final de partida (ESPECIFICACION.md §4.4): sencilla, sin animaciones,
// con el tiempo, un dato destacado y los botones «Otra partida» e «Inicio».
import { h, dibujo } from './ui.js';
import { tiempo } from './formato.js';
import { escenaPesetas, textoLinea } from './hucha.js';
import { escenaCerdito, monedita } from './cerdito.js';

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
    bloquePesetas(pesetas),
    h('div', { class: 'botones' },
      h('button', { type: 'button', class: 'boton boton-principal', on: { click: alOtraPartida } }, textoOtra),
      h('button', { type: 'button', class: 'boton boton-secundario', on: { click: alInicio } }, 'Inicio')));
}

/** v2.1 (§4.5): pastilla verde («Has ganado 40 pesetas») o roja («−20 pesetas»), con la monedita. */
export function pastillaPesetas({ texto, tipo }) {
  return h('p', { class: `pastilla-pesetas pastilla-${tipo}` }, dibujo(monedita(), 'pastilla-moneda'), h('span', {}, texto));
}

/**
 * v2.1 (§4.5): las pesetas de la tarjeta del final: el cerdito (animado al ganar o perder), la
 * pastilla y las demás líneas («En la hucha: …»). `lineas`: textos u objetos de hucha.js.
 */
export function bloquePesetas(lineas) {
  if (!lineas?.length) return null;
  const escena = escenaPesetas(lineas);
  return h('div', { class: `pesetas-final pesetas-${escena}` },
    dibujo(escenaCerdito(escena), 'pesetas-cerdito'),
    lineas.map((l) => (l?.tipo ? pastillaPesetas(l) : h('p', {}, textoLinea(l)))));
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
export function avisoFlotante(raiz, { titulo, texto, boton = 'Empezar', pastilla = null, dibujo: queDibujo = null }) {
  return new Promise((resolver) => {
    let capa = null;
    const cerrar = () => { capa?.remove(); resolver(); };
    capa = mostrarFlotante(raiz, h('section', { class: 'tarjeta-final' },
      h('h2', {}, titulo),
      // v2.1: la hucha rota («Sin apuesta») o la pastilla roja de la entrada
      queDibujo === 'rota' ? dibujo(escenaCerdito('rota'), 'aviso-cerdito') : null,
      pastilla ? pastillaPesetas(pastilla) : null,
      // `texto` puede ser una lista de frases: cada una en su línea
      h('p', {}, ...[].concat(texto).flatMap((t, i) => (i ? [h('br'), t] : [t]))),
      h('button', { type: 'button', class: 'boton boton-principal boton-grande boton-ancho', on: { click: cerrar } }, boton)));
  });
}

/** La tarjeta «En pausa» (Sudoku, Sudoku de sumas y, desde la v2.1, Parejas y Cálculos). */
export function tarjetaPausa(alSeguir) {
  return h('section', { class: 'tarjeta-final' },
    h('h2', {}, 'En pausa'),
    h('p', {}, 'El tiempo está parado.'),
    h('button', { type: 'button', class: 'boton boton-principal boton-grande boton-ancho', on: { click: alSeguir } }, 'Seguir jugando'));
}
