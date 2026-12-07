// Arranque y navegación entre pantallas.
// Rutas (en el hash, para que recargar mantenga la pantalla):
//   #/              Inicio
//   #/estadisticas  Estadísticas
//   #/ajustes       Ajustes
//   #/juego/<id>    Un juego
import { abrirBD } from './core/db.js';
import { crearAjustes } from './core/ajustes.js';
import { crearPartidas } from './core/partidas.js';
import { crearHucha } from './core/hucha.js';
import { crearReto } from './core/reto.js';
import { iniciarTema } from './core/tema.js';
import { iniciarSonido } from './core/sonido.js';
import { iniciarActualizaciones } from './core/actualizacion.js';
import { h } from './core/ui.js';
import { cargarJuego, JUEGOS } from './juegos/catalogo.js';
import * as inicio from './pantallas/inicio.js';
import * as estadisticas from './pantallas/estadisticas.js';
import * as pantallaAjustes from './pantallas/ajustes.js';

// Sin zoom con dos dedos (v1.8, ESPECIFICACION.md §3): la app ya se ve grande y se ajusta a la
// pantalla, y un pellizco sin querer (p. ej. al arrastrar una ficha) amplía todo y cuesta volver.
// Safari ignora «user-scalable=no», así que se bloquea el gesto. El zoom de accesibilidad del
// iPad (tres dedos) no se ve afectado. El doble toque ya no amplía (touch-action en base.css).
for (const gesto of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(gesto, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('touchmove', (e) => {
  if (e.touches.length > 1 || (e.scale !== undefined && e.scale !== 1)) e.preventDefault();
}, { passive: false });

// Sin zoom al volver de otra app (v1.8): el iPad, a veces (sobre todo si se giró mientras tanto),
// devuelve la app ampliada, y con el pellizco bloqueado no se podría reducir. Si al volver la
// escala no es 1, se vuelve a aplicar la etiqueta «viewport» (con maximum-scale=1) para que la
// recalcule.
function restablecerZoom() {
  const escala = window.visualViewport?.scale ?? 1;
  if (escala <= 1.01) return;
  const meta = document.querySelector('meta[name="viewport"]');
  if (!meta) return;
  const contenido = meta.getAttribute('content');
  meta.setAttribute('content', `${contenido}, minimum-scale=1`);
  requestAnimationFrame(() => meta.setAttribute('content', contenido));
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') restablecerZoom(); });
window.addEventListener('pageshow', restablecerZoom);
window.addEventListener('orientationchange', () => setTimeout(restablecerZoom, 300));
window.visualViewport?.addEventListener('resize', () => setTimeout(restablecerZoom, 300));

const contenedor = document.getElementById('app');
const PANTALLAS = { '': inicio, estadisticas, ajustes: pantallaAjustes };

let desmontarActual = null;
let juegoActual = null; // módulo del juego montado (para guardar antes de actualizar)
let turno = 0; // evita que una carga lenta pise una navegación posterior
let seccionAnterior = null; // v2.1: de dónde se llega (el reto solo se sortea al llegar a Inicio desde un juego o al abrir)

function navegar(ruta) {
  const destino = `#/${ruta}`;
  if (location.hash === destino) mostrar();
  else location.hash = destino;
}

/** Partida nueva pedida desde Inicio; el juego la recibe en `ctx.nueva` al montarse. */
let nuevaPendiente = null;

/**
 * Abre un juego. `eleccion`: { continuar: true } para seguir la partida guardada,
 * o { dificultad } para empezar una nueva.
 */
function jugar(id, eleccion = { continuar: true }) {
  nuevaPendiente = eleccion.continuar ? null : { dificultad: eleccion.dificultad ?? null };
  navegar(`juego/${id}`);
}

/**
 * Contexto que reciben las pantallas y los juegos (ESPECIFICACION.md §2.4):
 *   db, ajustes, partidas, hucha (v2.0, §4.5), reto (v2.1, §4.5), navegar(ruta), jugar(id, eleccion)
 *   Las pantallas reciben además `desde`: la sección de la que se llega (null al abrir la app).
 * Los juegos reciben además `nueva`: { dificultad } si hay que empezar partida nueva,
 * o null para reanudar la guardada (si no hay, el juego decide).
 */
const ctx = { db: null, ajustes: crearAjustes(), partidas: null, hucha: null, reto: null, navegar, jugar };

async function mostrar() {
  const miTurno = ++turno;
  const ruta = location.hash.replace(/^#\/?/, '');

  try { desmontarActual?.(); } catch (e) { console.error(e); }
  desmontarActual = null;
  juegoActual = null;

  // Cada pantalla se monta en su propio hueco: si se navega mientras carga,
  // el hueco viejo ya no está en la página y no estorba.
  const hueco = document.createElement('div');
  contenedor.replaceChildren(hueco);
  window.scrollTo(0, 0);

  const [seccion, id] = ruta.split('/');
  const desde = seccionAnterior;
  seccionAnterior = seccion;
  try {
    if (seccion === 'juego' && JUEGOS.some((j) => j.id === id && j.disponible)) {
      const nueva = nuevaPendiente;
      nuevaPendiente = null;
      const juego = await cargarJuego(id);
      if (miTurno !== turno) return;
      await juego.montar(hueco, { ...ctx, nueva });
      juegoActual = juego;
      desmontarActual = () => juego.desmontar();
      return;
    }
    const pantalla = PANTALLAS[seccion] || inicio;
    const fin = await pantalla.montar(hueco, { ...ctx, subruta: id, desde });   // p. ej. #/estadisticas/hucha
    if (typeof fin === 'function') {
      if (miTurno === turno) desmontarActual = fin;
      else fin();
    }
  } catch (error) {
    console.error(error);
    hueco.textContent = 'Algo ha fallado. Vuelve a abrir la app.';
  }
}

async function arrancar() {
  ctx.db = await abrirBD();
  ctx.partidas = crearPartidas(ctx.db);
  ctx.hucha = crearHucha(ctx.db);
  ctx.hucha.desde().catch(() => {});   // v2.0: la hucha cuenta desde la primera vez que se abre la app
  // v2.1: reto de hoy. Para probarlo en local sin esperar al azar: «?reto» (un juego al azar) o
  // «?reto=parejas»; en GitHub Pages no hace nada.
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const forzar = local ? new URLSearchParams(location.search).get('reto') : null;
  ctx.reto = crearReto(ctx.db, { forzar: forzar === null ? null : (forzar || true) });
  try {
    await ctx.ajustes.cargar(ctx.db);
  } catch (error) {
    console.error('No se pudieron leer los ajustes', error);
  }
  iniciarTema(ctx.ajustes);
  iniciarSonido(ctx.ajustes);
  if (ctx.db.tipo === 'memoria') avisarSinGuardado();

  // Pedir que el navegador no borre los datos por falta de espacio.
  navigator.storage?.persist?.().catch(() => {});

  window.addEventListener('hashchange', mostrar);
  await mostrar();

  // Modo sin conexión y aviso «Hay una versión nueva».
  iniciarActualizaciones(() => juegoActual?.guardar?.());
}

/** IndexedDB no se ha podido abrir: lo que se juegue ahora no se guardará. */
function avisarSinGuardado() {
  document.body.append(h('button', {
    type: 'button',
    class: 'aviso-guardado',
    on: { click: () => location.reload() },
  }, 'No se puede guardar el progreso. Toca para volver a intentarlo.'));
  document.body.classList.add('con-aviso');
}

arrancar();
