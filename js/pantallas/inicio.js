// Pantalla de Inicio (ESPECIFICACION.md §4.1 y §3.3, v1.6: baldosas de colores por juego;
// referencia visual diseno/estilo-a.html).
import { h, icono, dibujo } from '../core/ui.js';
import { pesetas } from '../core/hucha.js';
import { cerditoNormal, cerditoRoto } from '../core/cerdito.js';
import { JUEGOS } from '../juegos/catalogo.js';
import { elegirPartida } from './elegir-partida.js';
import { mostrarFlotante, pastillaPesetas } from '../core/final.js';
import { PREMIO, TEXTO_PASTILLA, fraseReto } from '../core/reto.js';

/** Dibujo de cada juego (decorativo: lo lee el nombre de la baldosa). */
function iconoJuego(id) {
  const base = { class: `icono-juego icono-${id}`, 'aria-hidden': 'true' };
  switch (id) {
    case 'sudoku':
      return h('div', base, ['5', '', '3', '', '8', '', '1', '', '9'].map((n, i) =>
        h('span', { class: i % 4 === 0 ? 'lleno' : null }, n)));
    case 'sumas':
      // Un grupo de dos casillas con su suma en la esquina
      return h('div', base, h('span', { class: 'icono-sumas-grupo' },
        h('b', {}, '12'), h('span', {}, '5'), h('span', { class: 'lleno' }, '7')));
    case 'palabras':
      return h('div', base,
        h('span', { style: { left: '50%', top: '22%' } }, 'A'),
        h('span', { style: { left: '80%', top: '55%' } }, 'M'),
        h('span', { style: { left: '50%', top: '83%' } }, 'O'),
        h('span', { style: { left: '20%', top: '55%' } }, 'R'));
    case 'parejas':
      return h('div', base, h('span', {}, '3'), h('span', {}, '7'));
    case 'calculos':
      return h('div', base, h('span', {}, '2+3'));
    case 'rummy':
      return h('div', base, ['7', '8', '9'].map((n) => h('span', { class: 'mini-ficha rojo' }, n, h('i', {}, '●'))));
    default:
      return h('div', base);
  }
}

function baldosa(juego, ctx) {
  const contenido = (sub) => [
    h('span', { class: 'baldosa-dibujo' }, iconoJuego(juego.id)),   // v1.8: todos en un hueco del mismo ancho
    h('span', { class: 'baldosa-texto' },
      h('span', { class: 'baldosa-nombre' }, juego.nombre),
      sub),
  ];
  // En horizontal la baldosa es más baja: subtítulo corto si lo hay.
  const sub = juego.subtituloCorto
    ? [h('span', { class: 'baldosa-sub solo-vertical' }, juego.subtitulo),
       h('span', { class: 'baldosa-sub solo-horizontal' }, juego.subtituloCorto)]
    : h('span', { class: 'baldosa-sub' }, juego.subtitulo);
  if (!juego.disponible) {
    return h('div', { class: `baldosa juego-${juego.id}` }, contenido(sub),
      h('span', { class: 'baldosa-jugar' }, 'Próximamente'));
  }
  return h('button', {
    type: 'button', class: `baldosa juego-${juego.id}`, 'aria-label': `Jugar a ${juego.nombre}`,
    on: { click: () => abrirJuego(juego, ctx) },
  }, contenido(sub), h('span', { class: 'baldosa-jugar', 'aria-hidden': 'true' }, 'Jugar'));
}

/** Tocar un juego: elegir partida (o abrirlo directamente si no hay nada que elegir). */
async function abrirJuego(juego, ctx) {
  if (juego.sinEleccion) { ctx.jugar(juego.id); return; }
  const eleccion = await elegirPartida(juego, ctx);
  if (eleccion) ctx.jugar(juego.id, eleccion);
}

// ---------- Reto de hoy (v2.1, §4.5) ----------

/**
 * La fila del juego del reto: en vez del subtítulo, la pastilla «Reto de hoy: +25 pesetas».
 * Las demás, como siempre (al volver a la app otro día, la marca del reto anterior se quita).
 */
function marcarReto(baldosas, idReto) {
  JUEGOS.forEach((juego, i) => {
    const fila = baldosas[i];
    const marcada = fila.querySelector('.baldosa-reto');
    if (juego.id === idReto) {
      if (marcada) return;
      fila.classList.add('con-reto');
      fila.querySelector('.baldosa-texto')?.append(h('span', { class: 'marcador-premio pastilla-gana baldosa-reto' }, TEXTO_PASTILLA));
      fila.setAttribute('aria-label', `Jugar a ${juego.nombre}. Reto de hoy: ${fraseReto(juego.id, juego.nombre)}`);
    } else if (marcada) {
      marcada.remove();
      fila.classList.remove('con-reto');
      fila.setAttribute('aria-label', `Jugar a ${juego.nombre}`);
    }
  });
}

/** El aviso «Reto de hoy», con «Jugar a …» (abre ese juego) y «Ahora no». */
function avisoReto(pantalla, juego, ctx) {
  let capa = null;
  const cerrar = () => capa?.remove();
  capa = mostrarFlotante(pantalla, h('section', { class: 'tarjeta-final aviso-reto' },
    h('h2', {}, 'Reto de hoy'),
    pastillaPesetas({ texto: `+${pesetas(PREMIO)}`, tipo: 'gana' }),
    // Como en la maqueta: el nombre del juego en negrita, empezando línea
    (() => {
      const frase = fraseReto(juego.id, juego.nombre);
      const i = frase.indexOf(juego.nombre);
      return h('p', {}, frase.slice(0, i).trimEnd(), h('br'), h('strong', {}, juego.nombre), frase.slice(i + juego.nombre.length));
    })(),
    h('div', { class: 'botones' },
      h('button', { type: 'button', class: 'boton boton-principal', on: { click: () => { cerrar(); abrirJuego(juego, ctx); } } },
        `Jugar a ${juego.nombreCorto}`),
      h('button', { type: 'button', class: 'boton boton-secundario', on: { click: cerrar } }, 'Ahora no'))));
  return capa;
}

function tarjetaContinuar(partida, jugar) {
  const juego = JUEGOS.find((j) => j.id === partida.juego);
  const { titulo, detalle, progreso, muestra } = partida.resumen || {};
  const porcentaje = Math.round(Math.min(1, Math.max(0, progreso ?? 0)) * 100);
  // Rummy con fichas guardadas: sobre el tapete y con las fichas. El resto: color del juego y progreso.
  const conFichas = juego.id === 'rummy' && Array.isArray(muestra) && muestra.length > 0;
  const indicador = conFichas
    ? h('div', { class: 'continuar-fichas', 'aria-hidden': 'true' },
        muestra.map((f) => h('span', { class: `mini-ficha ${{ r: 'rojo', b: 'azul', k: 'negro', o: 'verde' }[f.c] || ''}` },
          String(f.n), h('i', {}, f.simbolo || ''))))
    : h('div', { class: 'progreso', role: 'progressbar', 'aria-label': 'Progreso de la partida',
        'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(porcentaje) },
        h('span', { style: { width: `${porcentaje}%` } }));
  return h('section', {
    class: `continuar juego-${juego.id}${conFichas ? ' continuar-tapete' : ''}`, 'aria-labelledby': 'titulo-continuar',
  },
    h('div', { class: 'continuar-texto' },
      h('p', { class: 'etiqueta' }, 'Continuar partida'),
      h('h2', { id: 'titulo-continuar' }, titulo || juego.nombre),
      detalle ? h('p', {}, detalle) : null),
    h('button', { type: 'button', class: 'boton continuar-reanudar',
      on: { click: () => jugar(juego.id) } }, 'Reanudar'),
    indicador);
}

export async function montar(contenedor, ctx) {
  const { navegar, partidas } = ctx;
  // v2.0 (§4.5): lo que hay en la hucha; abre la Hucha de Estadísticas
  let saldo = null;
  try { saldo = await ctx.hucha?.saldo(); } catch (e) { console.error('No se pudo leer la hucha', e); }
  const cabecera = h('header', { class: 'inicio-cabecera' },
    h('div', { class: 'inicio-titulo' },
      h('h1', {}, 'Pasatiempos')),
    saldo === null || saldo === undefined ? null : h('button', {
      type: 'button', class: 'boton boton-claro inicio-hucha',
      'aria-label': `En la hucha: ${pesetas(saldo)}. Ver la hucha`,
      on: { click: () => navegar('estadisticas/hucha') },
    },
    // v2.1: el cerdito a la izquierda; con 0 pesetas, la hucha rota
    dibujo(saldo > 0 ? cerditoNormal({ grueso: true }) : cerditoRoto(), 'inicio-hucha-cerdito'),
    h('span', { class: 'inicio-hucha-textos' },
      h('span', { class: 'inicio-hucha-etiqueta' }, 'En la hucha'), h('span', { class: 'inicio-hucha-saldo' }, pesetas(saldo)))));

  // «Continuar partida»: la más reciente de un juego disponible.
  let continuar = null;
  try {
    const partida = await partidas.masReciente();
    if (partida && JUEGOS.some((j) => j.id === partida.juego && j.disponible)) {
      continuar = tarjetaContinuar(partida, ctx.jugar);
    }
  } catch (error) {
    console.error('No se pudo leer la partida en curso', error);
  }

  const nav = h('nav', { class: 'inicio-nav', 'aria-label': 'Otras pantallas' },
    h('button', { type: 'button', class: 'boton boton-claro', on: { click: () => navegar('estadisticas') } },
      icono('estadisticas'), 'Estadísticas'),
    h('button', { type: 'button', class: 'boton boton-claro', on: { click: () => navegar('ajustes') } },
      icono('ajustes'), 'Ajustes'));

  // Subtítulos que dependen del progreso (p. ej. «Nivel 3 de 1.000»)
  const baldosas = JUEGOS.map((j) => baldosa(j, ctx));
  await Promise.all(JUEGOS.map(async (j, i) => {
    if (!j.disponible || !j.subtituloDinamico) return;
    try {
      const texto = await j.subtituloDinamico(ctx.db);
      baldosas[i].querySelectorAll('.baldosa-sub').forEach((el) => { el.textContent = texto; });
    } catch (e) { console.error(e); }
  }));

  const juegos = h('section', { class: 'juegos', 'aria-labelledby': 'titulo-juegos' },
    h('h2', { class: 'solo-lectores', id: 'titulo-juegos' }, 'Juegos'),
    baldosas);

  const pantalla = h('div', { class: 'pantalla inicio' },
    h('div', { class: 'inicio-izquierda' }, cabecera, continuar, nav),
    juegos);
  contenedor.append(pantalla);

  // Reto de hoy (v2.1, §4.5): la fila del juego, marcada mientras valga; y cada vez que se ve
  // Inicio (al abrir la app, al volver de un juego o al volver a la app estando aquí; no desde
  // Ajustes ni Estadísticas), un 10 % de que salga uno nuevo, como mucho uno al día
  const disponibles = JUEGOS.filter((j) => j.disponible);
  let aviso = null;
  const verReto = async (sortear) => {
    if (!ctx.reto || !pantalla.isConnected) return;
    try {
      let reto = await ctx.reto.vigente();
      // No sale encima de otra ventana (elegir partida) ni si ya se ha salido de Inicio
      if (sortear && !aviso?.isConnected && !document.querySelector('dialog[open]') && pantalla.isConnected) {
        const nuevo = await ctx.reto.alVerInicio(disponibles.map((j) => j.id), await partidas.resultados());
        if (nuevo) {
          reto = nuevo;
          aviso = avisoReto(pantalla, JUEGOS.find((j) => j.id === nuevo.juego), ctx);
        }
      }
      marcarReto(baldosas, reto?.juego ?? null);
    } catch (e) { console.error('No se pudo comprobar el reto', e); }
  };
  await verReto(ctx.desde === null || ctx.desde === undefined || ctx.desde === 'juego');
  const alVolver = () => { if (document.visibilityState === 'visible') verReto(true); };
  document.addEventListener('visibilitychange', alVolver);
  return () => document.removeEventListener('visibilitychange', alVolver);
}
