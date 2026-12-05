// Ventana que aparece al tocar «Jugar» (ESPECIFICACION.md §4.1):
// pregunta la dificultad (recordando la última) y, si hay una partida a medias,
// ofrece seguir con ella.
import { h, dialogo } from '../core/ui.js';
import { DIFICULTADES } from '../juegos/catalogo.js';
import { fraseEleccion, notaDificultad, avisoAbandono, CON_LIMITE } from '../core/hucha.js';

const claveUltima = (id) => `${id}.ultimaDificultad`;

/**
 * Devuelve { continuar: true } | { dificultad } | undefined (cancelado).
 * Si el juego no tiene dificultades ni partida a medias, empieza directamente.
 */
export async function elegirPartida(juego, { db, partidas, hucha, ajustes }) {
  const enCurso = await partidas.obtener(juego.id);
  if (!juego.dificultades.length && !enCurso) return { dificultad: null };

  const ultima = (await db.obtener('progreso', claveUltima(juego.id))) ?? juego.dificultades[0];
  // v2.0 (§4.5): lo que cuesta o lo que se gana
  const limite = CON_LIMITE.includes(juego.id) ? Number(ajustes?.obtener(`${juego.id}.limiteErrores`)) || 0 : 0;
  const frase = hucha ? fraseEleccion(juego.id, limite) : '';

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
          h('p', { class: 'dialogo-subtitulo' },
            juego.dificultades.length ? 'O empieza una nueva:' : 'O empieza otra:'));
        // v2.0: lo que cuesta dejarla a medias
        if (hucha && avisoAbandono(enCurso)) partes.push(h('p', { class: 'dialogo-pesetas' }, avisoAbandono(enCurso)));
      } else {
        partes.push(h('p', { class: 'dialogo-subtitulo' }, 'Elige la dificultad'));
      }
      if (frase) partes.push(h('p', { class: 'dialogo-pesetas' }, frase));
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
        partes.push(h('button', { type: 'button', class: 'dialogo-nivel dialogo-nivel-ancho',
          on: { click: () => cerrar({ dificultad: null }) } }, 'Nueva partida'));
      }
      return h('div', { class: 'dialogo-cuerpo' }, partes);
    },
  });

  if (!eleccion) return undefined;
  if (eleccion.continuar) return eleccion;
  if (eleccion.dificultad) await db.poner('progreso', eleccion.dificultad, claveUltima(juego.id));
  // Empezar una nueva deja la anterior como abandonada. v2.0 (§4.5): la entrada ya pagada no se
  // devuelve, y en el Rummy se pagan los puntos del atril (la partida guarda cuánto en `abandono`).
  if (enCurso) {
    await partidas.cerrar(juego.id, 'abandonada');
    if (enCurso.abandono < 0) await hucha?.mover(juego.id, 'abandono', enCurso.abandono).catch((e) => console.error(e));
  }
  return eleccion;
}
