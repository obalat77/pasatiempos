// Ventana que aparece al tocar «Jugar» (ESPECIFICACION.md §4.1):
// pregunta la dificultad (recordando la última) y, si hay una partida a medias,
// ofrece seguir con ella.
import { h, dialogo } from '../core/ui.js';
import { DIFICULTADES } from '../juegos/catalogo.js';
import { notaDificultad, costeAbandono, CON_LIMITE } from '../core/hucha.js';

const claveUltima = (id) => `${id}.ultimaDificultad`;

/**
 * Devuelve { continuar: true } | { dificultad } | undefined (cancelado).
 * Si el juego no tiene dificultades ni partida a medias, empieza directamente.
 */
export async function elegirPartida(juego, { db, partidas, hucha, ajustes }) {
  const enCurso = await partidas.obtener(juego.id);
  if (!juego.dificultades.length && !enCurso) return { dificultad: null };

  // «La última vez»: la de la partida a medias si la hay (es la última que se empezó), y si no,
  // la última elegida en esta ventana
  const ultima = (enCurso?.dificultad && juego.dificultades.includes(enCurso.dificultad) ? enCurso.dificultad : null)
    ?? (await db.obtener('progreso', claveUltima(juego.id))) ?? juego.dificultades[0];
  // v2.0 (§4.5): lo que cuesta o lo que se gana
  const limite = CON_LIMITE.includes(juego.id) ? Number(ajustes?.obtener(`${juego.id}.limiteErrores`)) || 0 : 0;

  const eleccion = await dialogo({
    titulo: juego.nombre,
    clase: `juego-${juego.id}`,
    contenido: (cerrar) => {
      const partes = [];
      if (enCurso) {
        const detalle = [DIFICULTADES[enCurso.dificultad], enCurso.resumen?.detalle].filter(Boolean).join(' · ');
        partes.push(
          h('button', { type: 'button', class: 'dialogo-seguir', on: { click: () => cerrar({ continuar: true }) } },
            h('span', { class: 'dialogo-seguir-titulo' }, 'Seguir con la partida empezada'),
            detalle ? h('span', { class: 'dialogo-seguir-detalle' }, detalle) : null),
          // Sin dificultades (Parejas, Rummy) basta el botón «Nueva partida», sin el «O empieza otra:»
          juego.dificultades.length ? h('p', { class: 'dialogo-subtitulo' }, 'O empieza una nueva:') : null);
      } else {
        partes.push(h('p', { class: 'dialogo-subtitulo' }, 'Elige la dificultad'));
      }
      if (juego.dificultades.length) {
        partes.push(h('div', { class: 'dialogo-niveles' }, juego.dificultades.map((dif) =>
          h('button', {
            type: 'button',
            class: `dialogo-nivel${dif === ultima ? ' ultima' : ''}`,
            'aria-label': [DIFICULTADES[dif], hucha ? notaDificultad(juego.id, dif, limite) : '',
              dif === ultima ? '(la última que elegiste)' : ''].filter(Boolean).join(', '),
            on: { click: () => cerrar({ dificultad: dif }) },
          }, DIFICULTADES[dif],
            hucha && notaDificultad(juego.id, dif, limite) ? h('span', { class: 'dialogo-nivel-precio' }, notaDificultad(juego.id, dif, limite)) : null,
            dif === ultima ? h('span', { class: 'dialogo-nivel-nota', 'aria-hidden': 'true' }, 'la última vez') : null))));
      } else {
        const nota = hucha ? notaDificultad(juego.id, null, 0) : '';
        partes.push(h('button', { type: 'button', class: 'dialogo-nivel dialogo-nivel-ancho',
          'aria-label': ['Nueva partida', nota].filter(Boolean).join(', '),
          on: { click: () => cerrar({ dificultad: null }) } }, 'Nueva partida',
          nota ? h('span', { class: 'dialogo-nivel-precio' }, nota) : null));
      }
      return h('div', { class: 'dialogo-cuerpo' }, partes);
    },
  });

  if (!eleccion) return undefined;
  if (eleccion.continuar) return eleccion;
  // v2.0 (§4.5): si dejar la partida a medias cuesta pesetas, se pregunta antes
  const coste = hucha ? costeAbandono(enCurso) : '';
  if (coste) {
    const otra = await dialogo({
      titulo: 'Empezar otra partida',
      clase: `juego-${juego.id}`,
      contenido: (cerrar) => h('div', { class: 'dialogo-cuerpo' },
        h('p', { class: 'dialogo-pesetas' }, coste[0], h('br'), coste[1]),
        h('div', { class: 'dialogo-botones' },
          h('button', { type: 'button', class: 'boton boton-principal', on: { click: () => cerrar('otra') } }, 'Empezar otra'),
          h('button', { type: 'button', class: 'boton boton-secundario', on: { click: () => cerrar('seguir') } }, 'Seguir con esta'))),
    });
    if (otra === 'seguir') return { continuar: true };
    if (otra !== 'otra') return undefined;   // cerrada con la «X» o tocando fuera: no se hace nada
  }
  if (eleccion.dificultad) await db.poner('progreso', eleccion.dificultad, claveUltima(juego.id));
  // Empezar una nueva deja la anterior como abandonada. v2.0 (§4.5): la entrada ya pagada no se
  // devuelve, y en el Rummy se pagan los puntos del atril (la partida guarda cuánto en `abandono`).
  if (enCurso) {
    await partidas.cerrar(juego.id, 'abandonada');
    if (enCurso.abandono < 0) await hucha?.mover(juego.id, 'abandono', enCurso.abandono).catch((e) => console.error(e));
  }
  return eleccion;
}
