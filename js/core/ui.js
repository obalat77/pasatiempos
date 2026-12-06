// Utilidades de interfaz: creación de elementos e iconos SVG en línea.
import { cerditoLinea } from './cerdito.js';
import { numero } from './formato.js';

/**
 * Crea un elemento. `attrs` admite: class, style (objeto o texto), dataset (objeto),
 * on (objeto { evento: función }), y cualquier atributo normal (aria-*, type…).
 * Los hijos pueden ser texto, nodos, arrays, null o false.
 */
export function h(etiqueta, attrs = {}, ...hijos) {
  const el = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(attrs || {})) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (clave === 'class') el.className = valor;
    else if (clave === 'style' && typeof valor === 'object') Object.assign(el.style, valor);
    else if (clave === 'dataset') Object.assign(el.dataset, valor);
    else if (clave === 'on') for (const [ev, fn] of Object.entries(valor)) el.addEventListener(ev, fn);
    else if (clave in el && typeof valor !== 'string') el[clave] = valor;
    else el.setAttribute(clave, valor === true ? '' : valor);
  }
  añadir(el, hijos);
  return el;
}

function añadir(el, hijos) {
  for (const hijo of hijos) {
    if (hijo === null || hijo === undefined || hijo === false) continue;
    if (Array.isArray(hijo)) añadir(el, hijo);
    else el.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
  }
}

// Iconos de trazo sencillo (viewBox 24×24). Siempre acompañados de texto.
const TRAZOS = {
  atras: '<path d="M15 6l-6 6 6 6"/>',
  estadisticas: '<path d="M3 20h18M6 16v-5M11 16V6M16 16v-8"/>',
  ajustes: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  deshacer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  borrar: '<path d="M20 20H9l-5-5a2 2 0 0 1 0-3l8-8a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-8 8"/><path d="M9 8l7 7"/>',
  notas: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/>',
  pista: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  pausa: '<path d="M9 6v12M15 6v12"/>',
  seguir: '<path d="M8 5l11 7-11 7z"/>',
  mezclar: '<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
  ayuda: '<circle cx="12" cy="12" r="10"/><path d="M9.5 9.2a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1.9-1.1 1.6v.6"/><path d="M12 17.3v.2"/>',
};

export function icono(nombre, grosor = 2) {
  const plantilla = document.createElement('template');
  plantilla.innerHTML = `<svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${grosor}" stroke-linecap="round" stroke-linejoin="round">${TRAZOS[nombre]}</svg>`;
  return plantilla.content.firstElementChild;
}

/** Botón «‹ Inicio» de la esquina superior izquierda. */
export function botonInicio(alPulsar) {
  return h('button', { type: 'button', class: 'boton-inicio', on: { click: alPulsar } },
    icono('atras', 2.4), 'Inicio');
}

/**
 * Barra de arriba, igual en todas las pantallas menos Inicio (ESPECIFICACION.md §3.3):
 * «‹ Inicio» a la izquierda, título (y subtítulo) en el centro, y a la derecha el cronómetro,
 * el contador o la acción de la pantalla. `clase`: p. ej. la del juego para ajustes propios,
 * o 'barra-neutra' en Estadísticas y Ajustes (sin color de juego).
 */
export function barraJuego({ alInicio, titulo, subtitulo = null, derecha = [], clase = '' }) {
  return h('header', { class: `barra-juego ${clase}`.trim() },
    botonInicio(alInicio),
    h('div', { class: 'barra-centro' },
      titulo instanceof Node ? titulo : h('h1', {}, titulo),
      subtitulo === null ? null : h('p', { class: 'barra-sub' }, subtitulo)),
    h('div', { class: 'barra-derecha' }, derecha));
}

/** Selector segmentado. `opciones`: [{ valor, texto, clase? }]. */
export function segmentado(etiqueta, opciones, valorActual, alCambiar) {
  const grupo = h('div', { class: 'segmentado', role: 'group', 'aria-label': etiqueta });
  const pintar = (valor) => {
    for (const b of grupo.children) b.setAttribute('aria-pressed', String(b.dataset.valor === valor));
  };
  for (const op of opciones) {
    grupo.append(h('button', {
      type: 'button', class: op.clase || null, dataset: { valor: op.valor },
      on: { click: () => { pintar(op.valor); alCambiar(op.valor); } },
    }, op.texto));
  }
  pintar(valorActual);
  return grupo;
}

/**
 * Ventana modal sencilla (sin animaciones). Arriba, una barra con el título y el botón de
 * cerrar: solo la «X» (v1.8, a petición del usuario; el lector de pantalla dice «Cerrar»);
 * también se cierra al tocar fuera o con Escape.
 * `clase` (opcional) añade p. ej. el color de un juego (`juego-sudoku`) a la barra.
 * `contenido` recibe la función `cerrar` y devuelve los nodos del cuerpo.
 * Devuelve una promesa que se resuelve al cerrarse, con el valor pasado a `cerrar`
 * (undefined si se cerró sin elegir).
 */
export function dialogo({ titulo, contenido, clase = '' }) {
  return new Promise((resolver) => {
    const d = h('dialog', { class: `dialogo ${clase}`.trim(), 'aria-labelledby': 'titulo-dialogo' });
    let valor;
    const cerrar = (v) => { valor = v; d.close(); };
    d.append(
      h('div', { class: 'dialogo-cabecera' },
        h('h2', { id: 'titulo-dialogo', class: 'dialogo-titulo' }, titulo),
        // v1.8 (a petición del usuario): solo la «X», como el «?»; el lector de pantalla dice «Cerrar»
        h('button', { type: 'button', class: 'dialogo-cerrar', 'aria-label': 'Cerrar', title: 'Cerrar', on: { click: () => cerrar(undefined) } },
          icono('cerrar', 2.4))),
      contenido(cerrar));
    // Tocar fuera de la ventana (en el fondo oscurecido) la cierra.
    d.addEventListener('click', (e) => {
      const r = d.getBoundingClientRect();
      const fuera = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (e.target === d && fuera) cerrar(undefined);
    });
    d.addEventListener('close', () => { d.remove(); resolver(valor); });
    document.body.append(d);
    d.showModal();
  });
}

/**
 * Selector «Sí | No» para un ajuste que se activa o se desactiva (v1.8: sustituye al
 * interruptor, que apenas se distinguía encendido o apagado). `etiqueta` es lo que oye el
 * lector de pantalla; `alCambiar` recibe true o false.
 */
export function siNo(etiqueta, activo, alCambiar) {
  const control = segmentado(etiqueta, [
    { valor: 'si', texto: 'Sí' },
    { valor: 'no', texto: 'No' },
  ], activo ? 'si' : 'no', (v) => alCambiar(v === 'si'));
  control.classList.add('segmentado-si-no');
  return control;
}

/**
 * v2.0 (§4.5): precio de una ayuda debajo del texto de su botón («Pista» / «2 pesetas»).
 * Sin texto, se quita. El nombre del botón para el lector de pantalla lo incluye.
 */
export function ponerPrecio(boton, texto) {
  let columna = boton.querySelector('.herramienta-columna');
  if (!columna) {
    if (!texto) return;
    const nombre = [...boton.childNodes].filter((n) => n.nodeType === 3 || (n.nodeType === 1 && n.tagName !== 'svg'));
    columna = h('span', { class: 'herramienta-columna' }, h('span', { class: 'herramienta-nombre' }, nombre),
      h('span', { class: 'herramienta-precio' }));
    boton.append(columna);
  }
  columna.querySelector('.herramienta-precio').textContent = texto || '';
  columna.classList.toggle('sin-precio', !texto);
}

/** v2.0: rellena una línea con partes («Apuesta: 20 pesetas», «Errores: 1 de 3») que no se parten por dentro. */
export function lineaPartes(el, partes) {
  const visibles = partes.filter(Boolean);
  // v2.1: los «−2» que están saliendo se quedan hasta que terminan
  const flotantes = el.querySelectorAll(':scope > .pago-flotante');
  el.replaceChildren(...visibles.flatMap((t, i) => [i ? h('span', { class: 'separador', 'aria-hidden': 'true' }, ' · ') : null,
    t?.hucha ? parteHucha(t) : h('span', { class: 'parte' }, t)].filter(Boolean)), ...flotantes);
  el.hidden = !visibles.length;
}

/** v2.1: lo que hay en la hucha: el cerdito y «88 pesetas» (el lector oye «En la hucha: 88 pesetas»). */
function parteHucha({ texto, cantidad }) {
  return h('span', { class: 'parte parte-hucha' },
    dibujo(cerditoLinea(), 'linea-cerdito'),
    h('span', { class: 'solo-lectores' }, texto),
    h('span', { 'aria-hidden': 'true' }, cantidad));
}

/**
 * v2.1 (§4.5): al pagar una pista o «Añadir números», en la línea de las pesetas `el`: un «−2» que
 * sube y se desvanece junto a la cantidad y, si se paga de la hucha (`deLaHucha`), el cerdito
 * triste un momento. Sin apuesta, el «−2» sale junto a «Premio: …» (la primera parte).
 */
export function mostrarPago(el, importe, deLaHucha) {
  if (!el || !(importe > 0)) return;
  if (deLaHucha) {
    el.classList.add('hucha-triste');
    clearTimeout(el.finTriste);
    el.finTriste = setTimeout(() => el.classList.remove('hucha-triste'), 1500);
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const junto = el.querySelector(deLaHucha ? '.parte-hucha' : '.parte');
  if (!junto) return;
  // Lo que ocupa el contenido (en horizontal la parte es una línea entera, más ancha que su texto)
  // (en la de la hucha, la cifra; el texto para el lector de pantalla no cuenta)
  const rango = document.createRange();
  rango.selectNodeContents(deLaHucha ? junto.lastElementChild : junto);
  const r = rango.getBoundingClientRect();
  const base = el.getBoundingClientRect();
  const f = h('span', { class: 'pago-flotante', 'aria-hidden': 'true' }, `−${numero(importe)}`);
  // A la derecha de la cantidad si allí no hay nada (en horizontal cada parte va en su línea);
  // si sigue otra parte en la misma línea («· Errores: 1 de 3»), encima, para no taparla.
  const siguiente = [...el.querySelectorAll('.parte')][[...el.querySelectorAll('.parte')].indexOf(junto) + 1];
  const ocupado = siguiente && Math.abs(siguiente.getBoundingClientRect().top - r.top) < r.height / 2;
  el.append(f);
  if (ocupado) {
    f.style.left = `${r.right - base.left - f.offsetWidth}px`;
    f.style.top = `${r.top - base.top - f.offsetHeight + 2}px`;
  } else {
    f.style.left = `${r.right - base.left + 8}px`;
    f.style.top = `${r.top - base.top + (r.height - f.offsetHeight) / 2}px`;
  }
  const quitar = () => f.remove();
  f.addEventListener('animationend', quitar);
  setTimeout(quitar, 2000);
}

/** v2.1: un dibujo hecho con una cadena SVG propia (p. ej. el cerdito de cerdito.js), en un span decorativo. */
export function dibujo(svg, clase) {
  const el = h('span', { class: clase, 'aria-hidden': 'true' });
  el.innerHTML = svg;
  return el;
}
