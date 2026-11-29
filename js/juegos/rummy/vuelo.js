// Rummy — fichas que se mueven de un sitio a otro (v1.8, ESPECIFICACION.md §5.5).
// Movimientos suaves, sin rebotes ni giros, con la API de animaciones del navegador. Con
// «Reducir movimiento» activado en el iPad no se anima nada: la ficha aparece en su sitio.

/** Recta del tamaño de `tam` centrada en `rect` (p. ej. una ficha que sale del centro de un botón). */
export function centrada(rect, tam) {
  return {
    left: rect.left + (rect.width - tam.width) / 2,
    top: rect.top + (rect.height - tam.height) / 2,
    width: tam.width,
    height: tam.height,
  };
}

/**
 * Transformación que lleva visualmente un elemento colocado en `hasta` a la posición y el
 * tamaño de `desde` (con el origen arriba a la izquierda). Animándola hasta «none», el elemento
 * viaja de `desde` a `hasta`.
 */
export function transformacion(desde, hasta) {
  const dx = desde.left - hasta.left;
  const dy = desde.top - hasta.top;
  const sx = hasta.width ? desde.width / hasta.width : 1;
  const sy = hasta.height ? desde.height / hasta.height : 1;
  return `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
}

/** ¿Merece la pena animar? (no, si apenas se mueve) */
export const seMueve = (desde, hasta) =>
  Math.abs(desde.left - hasta.left) > 2 || Math.abs(desde.top - hasta.top) > 2
  || Math.abs(desde.width - hasta.width) > 2;

export const sinMovimiento = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Hace viajar `clon` (un elemento suelto, que se añade a `capa` con posición fija en `hasta`)
 * desde `desde` hasta `hasta`, y lo quita al llegar. `opacidadFinal` < 1: se va desvaneciendo
 * por el camino (un dorso que «entra» en la tarjeta de un rival). Devuelve { animacion, terminado }: la
 * promesa se cumple al llegar (o, como mucho, poco después del tiempo previsto, aunque el
 * navegador no llegue a pintar la animación, p. ej. con la app en segundo plano).
 */
export function volar(clon, capa, desde, hasta, { duracion, retraso = 0, alLlegar = null, opacidadFinal = 1 } = {}) {
  Object.assign(clon.style, {
    position: 'fixed',
    left: `${hasta.left}px`,
    top: `${hasta.top}px`,
    width: `${hasta.width}px`,
    height: `${hasta.height}px`,
    margin: '0',
    zIndex: '15',
    pointerEvents: 'none',
    transformOrigin: '0 0',
  });
  capa.append(clon);
  const animacion = clon.animate(
    [{ transform: transformacion(desde, hasta), opacity: 1 }, { transform: 'none', opacity: opacidadFinal }],
    { duration: duracion, delay: retraso, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' });
  let hecho = false;
  const terminar = () => {
    if (hecho) return;
    hecho = true;
    clon.remove();
    alLlegar?.();
  };
  const terminado = Promise.race([
    animacion.finished.catch(() => {}),
    new Promise((r) => setTimeout(r, retraso + duracion + 400)),
  ]).then(terminar);
  return { animacion, terminado };
}
