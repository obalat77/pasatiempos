// Rummy — interfaz común de juego (ESPECIFICACION.md §2.4 y §5.5).
// Tú contra Kira, Toby y Milo (en ese orden de turno), que piensan en un Web Worker.
import { h, icono, barraJuego } from '../../core/ui.js';
import { botonAyuda, ayudaAbierta } from '../../core/ayuda.js';
import { AYUDA } from './ayuda.js';
import { numero, cronometro } from '../../core/formato.js';
import { Reloj } from '../../core/reloj.js';
import { crearAzar } from '../../core/azar.js';
import { buscarJuego } from '../catalogo.js';
import { elegirPartida } from '../../pantallas/elegir-partida.js';
import { mostrarFlotante, bloquePesetas } from '../../core/final.js';
import { pesetasRummy, lineasRummy } from '../../core/hucha.js';
import { sonar } from '../../core/sonido.js';
import * as R from './reglas.js';
import { volar, centrada, seMueve, sinMovimiento } from './vuelo.js';
import { carita } from './caritas.js';
import { crearDisposicion } from './disposicion.js';

const ID = 'rummy';
// En el ordenador de desarrollo, ?rapido acelera los turnos de los rivales para probar partidas enteras.
const RAPIDO = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('rapido');
// Cada paso de la jugada de un rival dura lo que diga el ajuste «Velocidad de los rivales» (v1.7)
const PIENSA_MIN_MS = RAPIDO ? 30 : 900;    // «Toby piensa…» se ve al menos este tiempo
const PLAZO_MAXIMO_MS = 10000;              // si el Worker no contesta en este tiempo, el rival roba
const NOMBRE_NIVEL = { principiante: 'Principiante', intermedio: 'Intermedio', experto: 'Experto' };
const MOTIVOS = {
  invalida: 'Hay una combinación no válida en la mesa.',
  'sin-fichas': 'Pon alguna ficha tuya en la mesa. Si prefieres robar, toca «Deshacer jugada».',
  fichas: 'Las fichas de la mesa no pueden volver a tu atril.',
  // v1.9: antes salía el aviso de los 30 puntos («llevas 39») aunque los tuvieras
  'primera-mesa': 'En tu primera bajada no puedes usar las combinaciones de la mesa, solo tus fichas.',
};
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// Movimientos de las fichas (v1.8), en milisegundos
const MIN_POR_BALDA = R.MIN_CASILLAS / 2;   // 10: con esto se calcula el tamaño normal de las fichas
/** Las fichas de un atril, sin importar el orden (para saber si han cambiado). */
const claveAtril = (atril) => [...atril].sort((a, b) => a - b).join(',');
// Al tener que hacer más pequeñas las fichas de la mesa, sitio que se deja para combinaciones de 3
// más. v2.0, a petición del usuario: ninguno (antes 2, y en la v1.8 una fila entera): las fichas
// solo encogen lo justo para que quepa la mesa, aunque así vuelvan a encoger antes
const COMBOS_DE_MAS = 0;
const AVISO_TIEMPO_MS = 8000;   // «Se acabó tu tiempo» se quita solo a los 8 s (o al tocar)
const VUELO_MIO = 400;          // una ficha que mueves tú
const VUELO_ORDENAR = 600;      // «Ordenar» y «Deshacer jugada»
const VUELO_ROBAR = 900;        // la ficha que robas, del montón a tu atril
const VUELO_MAX_RIVAL = 1000;   // lo que hacen los rivales (y nunca más del 75 % de su paso)
const REPARTO_VUELO = 650;      // reparto al empezar: cada ficha tarda esto…
const REPARTO_CADENCIA = 40;    // …y sale una cada tanto (56 fichas ≈ 3 s)
const recta = (r) => ({ left: r.left, top: r.top, width: r.width, height: r.height });

const CARITA = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M8 14.5c1 1.6 2.4 2.4 4 2.4s3-.8 4-2.4"/><circle cx="9" cy="9.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="9.5" r="1.2" fill="currentColor" stroke="none"/></svg>';

/**
 * Carga la hoja de estilos del Rummy y espera a que esté lista (v1.8): las animaciones miden
 * dónde está cada cosa, y sin estilos todo está en otro sitio. Si tarda, se sigue igualmente.
 */
let estilos = null;
function cargarEstilos() {
  if (estilos) return estilos;
  const enlace = document.getElementById('estilos-rummy')
    || h('link', { id: 'estilos-rummy', rel: 'stylesheet', href: 'js/juegos/rummy/rummy.css' });
  estilos = new Promise((listo) => {
    if (enlace.sheet) { listo(); return; }
    enlace.addEventListener('load', listo, { once: true });
    enlace.addEventListener('error', listo, { once: true });
    setTimeout(listo, 3000);
  });
  if (!enlace.isConnected) document.head.append(enlace);
  return estilos;
}

let actual = null;

class PartidaRummy {
  constructor(contenedor, ctx) {
    this.ctx = ctx;
    this.contenedor = contenedor;
    this.reloj = new Reloj(0, () => this.pintarReloj());
    this.relojTurno = null;       // cuenta atrás del turno de quien juega, si hay «Tiempo por turno» (v1.8: también los rivales)
    this.vivo = true;
    this.sel = null;              // id de la ficha elegida
    this.nuevas = new Set();      // fichas que han puesto los rivales en esta ronda (resaltadas)
    this.tocadas = new Set();     // combinaciones que está cambiando el rival (marco mientras juega)
    this.mensaje = null;          // { texto, aviso }
    this.enVuelo = new Set();     // fichas que están viajando: en su sitio aún no se ven (v1.8)
    this.vuelos = new Set();      // animaciones en curso (para terminarlas de golpe)
    this.reparto = null;          // durante el reparto animado: fichas que ya tiene cada uno
    this.disposicion = crearDisposicion();   // en qué fila va cada combinación de la mesa (v1.8)
    this.reservaMesa = null;      // durante la jugada de un rival: la mesa como quedará
    this.alCambiarVisibilidad = () => this.visibilidad();
    this.horizontal = matchMedia('(orientation: landscape)');
    this.alGirar = () => { this.colocarJugadores(); requestAnimationFrame(() => this.pintarJugadores()); };   // el contorno del tiempo, a la nueva medida
  }

  // ---------- Arranque ----------

  async iniciar() {
    const { ctx } = this;
    this.raiz = h('div', { class: 'rummy juego-rummy' }, h('p', { class: 'rummy-preparando' }, 'Repartiendo fichas…'));
    this.contenedor.append(this.raiz);
    const guardada = ctx.nueva ? null : await ctx.partidas.obtener(ID);
    if (!ctx.nueva && !guardada?.estado?.jugadores) { ctx.navegar(''); return; }
    if (guardada) {
      this.p = guardada.estado;
      // v2.1: los rivales se llaman ahora Kira, Toby y Milo (antes Lola, Paco y Carmen)
      this.p.jugadores.forEach((x, j) => { x.nombre = R.NOMBRES[j]; });
      this.inicio = guardada.inicio;
      this.reloj.base = guardada.segundos || 0;
    } else {
      this.p = R.crearPartida({ azar: crearAzar(), nivel: ctx.ajustes.obtener('rummy.nivel') });
      this.p.pesetas = { rummy: true };   // v2.0 (§4.5): a peseta el punto (las de antes, sin pesetas)
      this.inicio = Date.now();
    }
    // Atril en casillas (v1.7): se guarda con la partida para conservar tu orden
    const atrilInicial = this.p.jugadores[0].atril;
    // Al reanudar, el atril mide lo mismo que al dejarlo (como mucho, lo que necesita para ordenarse
    // de las dos formas: así una partida guardada con 12 por balda pasa a 10)
    const necesarias = R.casillasNecesarias(atrilInicial);
    this.casillas = Array.isArray(this.p.casillas)
      ? R.ajustarCasillas(this.p.casillas, atrilInicial, Math.min(this.p.casillas.length, necesarias))
      : R.colocarEnCasillas(atrilInicial, necesarias);   // partida nueva: como salen, sin agrupar
    this.tamOrdenado = { fichas: claveAtril(atrilInicial), casillas: this.casillas.length };
    // Se guarda antes de construir la pantalla: así no se puede tocar «Inicio» a mitad del arranque.
    if (actual !== this) return;
    await this.guardar();
    if (actual !== this) return;
    this.iniciarWorker();
    this.construir();
    this.reloj.arrancar();
    document.addEventListener('visibilitychange', this.alCambiarVisibilidad);
    if (!guardada) await this.repartir();   // solo al empezar una partida nueva
    if (!this.vivo) return;
    this.avanzar();
  }

  iniciarWorker() {
    this.pendientes = new Map();
    this.siguienteId = 1;
    try {
      this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      this.worker.addEventListener('message', (e) => {
        this.pendientes.get(e.data.id)?.(e.data.decision);
        this.pendientes.delete(e.data.id);
      });
      // Si el Worker falla (no carga, se queda sin memoria…), los rivales que esperaban roban
      // y desde entonces piensan en la página.
      this.worker.addEventListener('error', (e) => {
        console.error('El Worker de los rivales ha fallado', e);
        this.worker?.terminate();
        this.worker = null;
        for (const resolver of this.pendientes.values()) resolver({ tipo: 'robar' });
        this.pendientes.clear();
      });
    } catch (error) {
      console.warn('Sin Web Worker: los rivales pensarán en la página', error);
      this.worker = null;
    }
  }

  async pensar(datos) {
    if (this.worker) {
      const id = this.siguienteId++;
      // Nunca esperar para siempre: si no responde a tiempo, el rival roba y la partida sigue.
      return new Promise((resolver) => {
        const plazo = setTimeout(() => {
          this.pendientes.delete(id);
          resolver({ tipo: 'robar' });
        }, PLAZO_MAXIMO_MS);
        this.pendientes.set(id, (decision) => { clearTimeout(plazo); resolver(decision); });
        this.worker.postMessage({ id, datos });
      });
    }
    const { decidir } = await import('./ia.js');
    return decidir(datos);
  }

  // ---------- Pantalla ----------

  construir() {
    const { ajustes } = this.ctx;
    this.mostrarReloj = ajustes.obtener('rummy.cronometro');
    this.limiteTurno = R.segundosPorTurno(ajustes.obtener('rummy.tiempoTurno'));
    this.tiempoEl = h('span', { class: 'barra-tiempo', role: 'timer', 'aria-label': 'Tiempo de juego',
      hidden: !this.mostrarReloj });
    // v1.8: sobre el tapete y sin título a la vista («Rummy» queda solo para el lector de
    // pantalla); de quién es el turno se ve en la fila de jugadores, no en la barra
    // v1.8: solo el icono, como el «?» (a petición del usuario, para dejar sitio a los jugadores);
    // para el lector de pantalla sigue llamándose «Deshacer jugada»
    this.deshacerBtn = h('button', { type: 'button', class: 'boton-deshacer', 'aria-label': 'Deshacer jugada',
      title: 'Deshacer jugada', on: { click: () => this.deshacer() } }, icono('deshacer', 2.4));
    const cabecera = barraJuego({
      alInicio: () => this.ctx.navegar(''), titulo: h('h1', { class: 'solo-lectores' }, 'Rummy'),
      derecha: [this.tiempoEl, this.deshacerBtn,
        botonAyuda({ ayuda: AYUDA, clase: 'juego-rummy', alAbrir: () => { this.reloj.parar(); this.relojTurno?.parar(); }, alCerrar: () => this.visibilidad() })], clase: 'rummy-cabecera',
    });

    // Tú, Kira, Toby y Milo en una fila sobre el tapete, en el orden en que se juega (v1.8).
    // La tuya no avisa al lector de pantalla de cada segundo del tiempo por turno.
    this.jugadoresEl = [0, 1, 2, 3].map((j) => h('div', { class: 'jugador', 'aria-live': j === 0 ? null : 'polite' }));
    // v2.1 (a petición del usuario): tocar la tarjeta del rival que juega termina su jugada al momento
    for (const j of [1, 2, 3]) this.jugadoresEl[j].addEventListener('click', () => this.verYa(j));
    // Para el lector de pantalla, un botón aparte (dentro de la tarjeta se anunciaría en cada cambio)
    this.verYaBtn = h('button', { type: 'button', class: 'solo-lectores', hidden: true, on: { click: () => this.verYa(this.p.turno) } });
    this.mesaEl = h('section', { class: 'mesa', 'aria-label': 'Mesa' });
    // Con una ficha elegida, tocar el tapete junto a una combinación (a menos de una ficha) la pone ahí
    this.mesaEl.addEventListener('click', (e) => {
      if (this.sel === null || e.target.closest('[data-destino], [data-ficha]')) return;
      const destino = this.destinoEn([[e.clientX, e.clientY]])?.dataset.destino;
      if (destino) this.soltarEn(destino);
    });
    // Avisos («Hay una combinación no válida…», lo que ha hecho un rival): flotan sobre la parte
    // de abajo del tapete, sin empujar nada, y se van al tocar cualquier cosa (v1.7)
    this.avisoEl = h('p', { class: 'aviso-mesa', 'aria-live': 'polite' });
    this.marcoMesa = h('div', { class: 'marco-mesa' }, this.mesaEl, this.avisoEl);
    this.observador = new ResizeObserver(() => this.ajustarTamaños());
    this.observador.observe(this.mesaEl);

    this.atrilEl = h('div', { class: 'atril', role: 'group', 'aria-label': 'Tu atril', dataset: { destino: 'atril' } });
    this.zonaAtril = h('section', { class: 'zona-atril', 'aria-label': 'Tu atril' }, this.atrilEl);
    // Ordenar (v1.8): el botón es solo el ejemplo de lo que hace: tres sietes de colores (series) o
    // 7 8 9 (escaleras); para el lector de pantalla, «Ordenar por números iguales» / «por escaleras»
    const ordenarBtn = (etiqueta, muestra, agrupar) => h('button', {
      type: 'button', class: 'ordenar', 'aria-label': etiqueta, on: { click: () => this.ordenar(agrupar) },
    }, h('span', { class: 'muestra', 'aria-hidden': 'true' }, muestra.map(([n, c]) => h('span', { class: `mini c-${c}` }, String(n)))));
    // Botón único (v1.8): «Robar ficha · quedan 33» si no has cambiado nada; «Terminar turno» en
    // cuanto pones una ficha (en horizontal, «quedan 33» debajo)
    this.accionBtn = h('button', { type: 'button', class: 'robar', on: { click: () => this.accion() } });
    // v1.8: los dos «Ordenar» a la izquierda del atril y el botón único a la derecha (en
    // horizontal; en vertical, los dos grupos debajo del atril, igual que antes)
    this.ordenarCol = h('div', { class: 'rummy-botones ordenar-col' },
      ordenarBtn('Ordenar por números iguales', [[7, 'r'], [7, 'b'], [7, 'k']], R.agruparPorNumero),
      ordenarBtn('Ordenar por escaleras', [[7, 'b'], [8, 'b'], [9, 'b']], R.agruparPorColor));
    this.accionCol = h('div', { class: 'rummy-botones accion-col' }, this.accionBtn);

    // La fila de jugadores va encima del tapete; en horizontal, dentro de la barra (v1.8)
    this.filaJugadores = h('div', { class: 'jugadores' }, ...this.jugadoresEl, this.verYaBtn);
    this.centroEl = h('div', { class: 'rummy-centro' }, this.filaJugadores, this.marcoMesa);
    this.centroBarra = cabecera.querySelector('.barra-centro');
    this.raiz.replaceChildren(
      cabecera,
      this.centroEl,
      h('div', { class: 'rummy-abajo' }, this.ordenarCol, this.zonaAtril, this.accionCol));
    this.colocarJugadores();
    this.horizontal.addEventListener('change', this.alGirar);

    // Tocar cualquier cosa quita el aviso (sin repintar: el toque debe llegar a su sitio),
    // también el de «Se acabó tu tiempo» (v1.8; antes se quedaba toda la ronda de los rivales).
    this.raiz.addEventListener('pointerdown', () => {
      if (this.mensaje) this.quitarAviso();
      if (this.reparto) this.terminarVuelos();   // tocar la pantalla salta el reparto
    }, { capture: true });
    // Arrastrar fichas (además de tocar ficha → tocar destino)
    this.raiz.addEventListener('pointerdown', (e) => this.alPulsar(e));
    this.raiz.addEventListener('pointermove', (e) => this.alMover(e));
    this.raiz.addEventListener('pointerup', (e) => this.alSoltar(e));
    this.raiz.addEventListener('pointercancel', (e) => {
      if (this.arrastre?.puntero === e.pointerId) this.cancelarArrastre();
    });
  }

  /**
   * En horizontal (v1.8), los jugadores van dentro de la barra, entre «Inicio» y el cronómetro,
   * con el texto debajo de la carita: así el tapete gana alto, que es lo que falta. En vertical,
   * en su fila encima del tapete (ahí la barra no tiene sitio y sobra alto).
   */
  colocarJugadores() {
    const enBarra = this.horizontal.matches;
    if (enBarra && this.filaJugadores.parentNode !== this.centroBarra) this.centroBarra.append(this.filaJugadores);
    if (!enBarra && this.filaJugadores.parentNode !== this.centroEl) this.centroEl.prepend(this.filaJugadores);
    // v1.8: en horizontal el reloj de la partida baja encima del botón único, para dejar sitio a
    // los jugadores en la barra; en vertical sigue en la barra
    if (enBarra && this.tiempoEl.parentNode !== this.accionCol) this.accionCol.prepend(this.tiempoEl);
    if (!enBarra && this.tiempoEl.nextSibling !== this.deshacerBtn) this.deshacerBtn.before(this.tiempoEl);
  }

  /** Mi turno ya preparado (empezarMiTurno) y sin animaciones en curso. */
  esMiTurno() {
    return this.miTurno && !this.p.terminada && this.p.turno === 0 && !this.animando;
  }

  ficha(id, { movible = false, elegida = false, nueva = false, puesta = false } = {}) {
    const f = R.fichaDe(id);
    const clases = ['ficha-r', R.esComodin(id) ? 'comodin' : `c-${f.c}`];
    if (elegida) clases.push('elegida');
    if (nueva) clases.push('nueva');
    if (puesta) clases.push('puesta');
    if (this.enVuelo.has(id)) clases.push('en-vuelo');
    const contenido = R.esComodin(id)
      ? [Object.assign(document.createElement('template'), { innerHTML: CARITA }).content.firstElementChild]
      : [h('span', { class: 'num' }, String(f.n)), h('span', { class: 'sim', 'aria-hidden': 'true' }, R.SIMBOLO[f.c])];
    const etiqueta = R.esComodin(id) ? 'Comodín' : `Ficha ${f.n} ${R.NOMBRE_COLOR[f.c]}`;
    if (!movible) return h('div', { class: clases.join(' '), role: 'img', 'aria-label': etiqueta, dataset: { f: id } }, contenido);
    return h('button', { type: 'button', class: clases.join(' '), 'aria-label': etiqueta,
      'aria-pressed': String(elegida), dataset: { ficha: id, f: id } }, contenido);
  }

  /**
   * Fila de jugadores (v1.8): una tarjeta por jugador con su carita, su nombre («Tú» para ti) y,
   * debajo, sus fichas. La de quien juega se ilumina: en la tuya, «tu turno» (y junto a «Tú», el
   * tiempo que te queda si hay «Tiempo por turno»; contorno rojo con 10 s o menos); en la de un rival, lo
   * que está haciendo («pensando…», «pone 7 roja»). Dos líneas de alto fijo, para que el tapete
   * no cambie de tamaño. Durante el reparto, las fichas que ya le han llegado a cada uno.
   */
  pintarJugadores() {
    if (!this.jugadoresEl) return;
    const { p } = this;
    const restante = this.restanteTurno();
    p.jugadores.forEach((x, j) => {
      const n = this.reparto ? this.reparto[j] : x.atril.length;
      const activo = !p.terminada && p.turno === j;
      const fichas = n === 1 ? '1 ficha' : `${n} fichas`;
      let linea = fichas;
      let nombre = x.nombre;
      const fraccion = activo && this.relojTurno ? R.fraccionRestante(this.limiteTurno, this.relojTurno.segundos()) : null;
      if (activo && j === 0) {
        // Tras la jugada del último rival hay un momento en que el turno ya es tuyo pero aún no puedes tocar
        linea = this.miTurno ? 'tu turno' : 'te toca…';
        // El tiempo por turno, junto a «Tú» (en la línea de abajo no cabe en vertical)
        if (this.miTurno && restante !== null) nombre = `Tú\u202F·\u202F${Math.floor(restante / 60)}:${String(restante % 60).padStart(2, '0')}`;   // espacios estrechos: en vertical con texto Grande, justo cabe
      } else if (activo && this.animando) {
        linea = this.lineaRival(this.textoRival || 'piensa…');
      }
      const el = this.jugadoresEl[j];
      // Turno que empieza: el contorno se pone entero de golpe (sin esto, la transición de 1 s lo
      // rellenaba deprisa desde como quedó en el turno anterior, y a veces a medias)
      const empieza = fraccion !== null && !el.classList.contains('con-tiempo');
      el.classList.toggle('activo', activo);
      el.classList.toggle('apurado', activo && restante !== null && restante <= 10);   // contorno rojo
      el.classList.toggle('urgente', activo && restante !== null && restante <= 10);   // y el fondo late (v2.1: desde 10 s; antes 5)
      if (!el.firstChild) el.append(carita(x.nombre), h('span', { class: 'jugador-texto' }), this.bordeTiempo());
      // Tiempo por turno (v1.8): el contorno de la tarjeta se va consumiendo; sin límite, no se ve
      el.classList.toggle('con-tiempo', fraccion !== null);
      if (fraccion !== null) this.pintarBorde(el, fraccion, empieza);
      el.querySelector('.jugador-texto').replaceChildren(
        h('span', { class: 'jugador-nombre' }, nombre),
        h('span', { class: 'jugador-linea' }, linea));
    });
  }

  /**
   * Lo que hace el rival, en su tarjeta (v1.8: frases cortas para que quepan con texto Grande; lo
   * demás ya se ve en la mesa). «pone» va con la ficha dibujada; el lector de pantalla oye «pone 7 roja».
   */
  lineaRival(texto) {
    if (typeof texto === 'string') return texto;
    const id = texto.pone;
    const f = R.fichaDe(id);
    // El comodín, también dibujado (la carita): «pone comodín» no cabía en vertical
    const dibujo = R.esComodin(id)
      ? h('span', { class: 'mini mini-linea comodin', 'aria-hidden': 'true' },
        Object.assign(document.createElement('template'), { innerHTML: CARITA }).content.firstElementChild)
      : h('span', { class: `mini mini-linea c-${f.c}`, 'aria-hidden': 'true' }, String(f.n));
    return h('span', { 'aria-label': `pone ${R.nombreFicha(id)}` }, h('span', { 'aria-hidden': 'true' }, 'pone '), dibujo);
  }

  /** Contorno de la tarjeta que se consume con el tiempo por turno (v1.8): una pista tenue y lo que queda. */
  bordeTiempo() {
    const plantilla = document.createElement('template');
    plantilla.innerHTML = '<svg class="borde-tiempo" aria-hidden="true" focusable="false">'
      + '<path class="borde-pista" pathLength="100"/><path class="borde-resto" pathLength="100"/></svg>';
    return plantilla.content.firstElementChild;
  }

  /**
   * Dibuja el contorno de la tarjeta `el` (del tamaño que tenga) empezando arriba en el centro y
   * en el sentido de las agujas del reloj, y deja a la vista la parte `fraccion` que queda.
   */
  pintarBorde(el, fraccion, deGolpe = false) {
    const w = el.offsetWidth;
    const alto = el.offsetHeight;
    const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, alto / 2, w / 2);
    const d = `M${w / 2} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${alto - r}A${r} ${r} 0 0 1 ${w - r} ${alto}`
      + `H${r}A${r} ${r} 0 0 1 0 ${alto - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`;
    const svg = el.querySelector('.borde-tiempo');
    for (const camino of svg.children) camino.setAttribute('d', d);
    const resto = svg.lastChild;
    if (deGolpe) resto.style.transition = 'none';
    resto.style.strokeDashoffset = String(100 * (1 - fraccion));
    if (deGolpe) {
      resto.getBoundingClientRect();   // que se aplique ya, sin transición
      resto.style.transition = '';
    }
  }

  pintar() {
    const { p } = this;
    const turnoMio = this.esMiTurno();
    const mesa = this.vistaMesa || (turnoMio ? this.mesaT : p.mesa);
    const antes = new Set((this.mesaAntes || []).flat());
    const puedoMoverMesa = turnoMio && p.jugadores[0].bajado;
    this.pintarJugadores();

    // Mesa
    const combos = mesa.map((combo, k) => {
      const valida = R.esValida(combo);
      const orden = valida ? R.analizar(combo).orden : R.ordenarPorNumero(combo);
      const marcar = !valida && turnoMio;   // durante la jugada de un rival no se marca nada
      // El marco solo se ve mientras el rival juega; después quedan solo sus fichas teñidas
      const cambiada = !marcar && this.animando && combo.some((id) => this.tocadas.has(id));
      return h('div', {
        class: `combinacion destino${marcar ? ' no-valida' : ''}${cambiada ? ' cambiada' : ''}`,
        role: 'group',
        // El número, el del orden en que se leen (lo pone colocarMesa)
        dataset: { etiqueta: `${marcar ? ', no válida' : ''}: ${orden.map(R.nombreFicha).join(', ')}`, destino: `combo:${k}` },
        on: { click: (e) => { if (!e.target.closest('[data-ficha]')) this.soltarEn(`combo:${k}`); } },
      }, orden.map((id) => {
        const deEsteTurno = turnoMio && !antes.has(id);
        return this.ficha(id, {
          movible: turnoMio && (deEsteTurno || puedoMoverMesa),
          elegida: this.sel === id,
          nueva: this.nuevas.has(id),
          puesta: deEsteTurno,
        });
      }));
    });
    // v1.8: «Nueva combinación» ocupa siempre su sitio (fuera de tu turno, invisible y sin poder
    // tocarse): si apareciera y desapareciera, las fichas cambiarían de tamaño en cada turno y
    // toda la mesa se movería
    const nueva = turnoMio
      ? h('button', { type: 'button', class: 'zona-nueva', dataset: { destino: 'nueva' }, on: { click: () => this.soltarEn('nueva') } }, 'Nueva combinación')
      : h('button', { type: 'button', class: 'zona-nueva oculta', disabled: true, tabindex: '-1', 'aria-hidden': 'true' }, 'Nueva combinación');   // mismo elemento: mide igual
    // Se colocan en sus filas al final, en ajustarTamaños (hace falta el tamaño de las fichas)
    this.mesaVista = { mesa, combos, nueva };

    // Atril (dos baldas)
    const mio = turnoMio ? this.atrilT : p.jugadores[0].atril;
    // Casillas (v1.7): cada ficha se queda donde la pones; las vacías separan tus grupos
    // Tras «Ordenar», y mientras no cambien tus fichas, no se quitan casillas: el atril mide lo
    // mismo con los dos órdenes
    const minimo = this.tamOrdenado?.fichas === claveAtril(mio) ? this.tamOrdenado.casillas : undefined;
    this.casillas = R.ajustarCasillas(this.casillas, mio, minimo);
    const porBalda = this.casillas.length / 2;
    this.medidaBaldas = [{ ancho: porBalda, piezas: porBalda }];
    const casilla = (id, k) => h('div', { class: 'casilla-atril', dataset: { destino: `casilla:${k}` } },
      id === null ? null : this.ficha(id, { movible: true, elegida: this.sel === id, nueva: this.ultimaRobada === id }));
    this.atrilEl.replaceChildren(
      h('div', { class: 'balda' }, this.casillas.slice(0, porBalda).map((id, k) => casilla(id, k))),
      h('div', { class: 'balda' }, this.casillas.slice(porBalda).map((id, k) => casilla(id, porBalda + k))));
    // Con una ficha de la mesa elegida, tocar una casilla vacía la devuelve ahí (o al atril)
    this.atrilEl.onclick = (e) => {
      if (e.target.closest('[data-ficha]') || this.sel === null || !this.esMiTurno() || this.atrilT.includes(this.sel)) return;
      this.soltarEn(e.target.closest('[data-destino^="casilla:"]')?.dataset.destino || 'atril');
    };

    // Aviso flotante (v1.7: sin instrucciones; solo avisos y lo que ha hecho un rival)
    this.avisoEl.hidden = !this.mensaje;
    this.avisoEl.textContent = this.mensaje?.texto || '';
    this.avisoEl.classList.toggle('error', !!this.mensaje?.aviso);

    // Botones
    const cambios = turnoMio && this.hayCambios();
    this.deshacerBtn.disabled = !cambios;
    // Botón único (v1.8)
    const accion = R.accionPrincipal({ cambios, pozo: p.pozo.length });
    this.accionBtn.disabled = !turnoMio;
    const quedan = p.pozo.length ? `quedan\u00A0${numero(p.pozo.length)}` : 'vacío';
    if (!turnoMio) {
      // v1.8 (a petición del usuario): mientras juegan los demás no es un botón que no responde,
      // sino el montón (de ahí roban todos), con cuántas fichas quedan
      // Una pila de fichas boca abajo (más baja cuantas menos quedan) y debajo «quedan 22» (el
      // número no va sobre la ficha: parecería una ficha del 22, que no existe)
      const n = p.pozo.length;
      // Hasta 5 fichas revueltas, más cuantas más quedan; la de arriba, con el canto de varias
      // debajo (que se vea un montón, no dos fichas)
      const capas = n === 0 ? 0 : n < 5 ? 1 : n < 12 ? 2 : n < 25 ? 3 : n < 40 ? 4 : 5;
      const pila = h('span', { class: `pila${capas ? '' : ' vacia'}`, 'aria-hidden': 'true' },
        Array.from({ length: capas }, (_, i) => h('span', { class: `dorso-pila d${capas - 1 - i}${i === capas - 1 && n > 3 ? ' grueso' : ''}` })));
      this.accionBtn.className = 'monton';
      this.accionBtn.replaceChildren(pila, h('span', { class: 'monton-texto', 'aria-hidden': 'true' }, n ? quedan : 'montón vacío'));
      this.accionBtn.setAttribute('aria-label', `Montón, ${quedan.replace('\u00A0', ' ')}`);
      this.ajustarTamaños();
      return;
    }
    this.accionBtn.className = accion === 'terminar' ? 'terminar' : 'robar';
    this.accionBtn.replaceChildren(...(accion === 'terminar' ? ['Terminar turno']
      : accion === 'robar'
        // En dos líneas juntas: «Robar ficha» (grande) y debajo «quedan 23» (sin el punto)
        ? [h('span', { class: 'robar-titulo' }, 'Robar ficha'), h('span', { class: 'robar-sep' }, '\u00A0·\u00A0'),
          h('span', { class: 'robar-quedan' }, `quedan\u00A0${numero(p.pozo.length)}`)]
        : ['Pasar turno']));
    this.accionBtn.setAttribute('aria-label', accion === 'robar' ? `Robar ficha, quedan ${numero(p.pozo.length)}`
      : accion === 'terminar' ? 'Terminar turno' : 'Pasar turno');
    this.ajustarTamaños();
  }

  // ---------- Fichas que se mueven (v1.8) ----------

  /** Dónde está ahora cada ficha a la vista (id → recta). */
  posiciones() {
    const m = new Map();
    for (const el of this.raiz.querySelectorAll('.ficha-r[data-f]:not(.volando)')) m.set(Number(el.dataset.f), recta(el.getBoundingClientRect()));
    return m;
  }

  /** ¿Se anima? No con «Reducir movimiento», en modo rápido ni con la app en segundo plano. */
  conMovimiento() {
    return !sinMovimiento() && !RAPIDO && !this.prisa && document.visibilityState !== 'hidden';
  }

  /**
   * Pinta y hace viajar a su nuevo sitio cada ficha que se ha movido, desde donde estaba o desde
   * `origenes` (id → recta; con `centrar`, la ficha sale del centro de esa recta: un botón, una
   * tarjeta). La promesa se cumple cuando han llegado todas.
   */
  pintarMoviendo({ duracion, origenes = new Map() } = {}) {
    const animar = this.conMovimiento();
    const antes = animar ? this.posiciones() : null;
    this.pintar();
    if (!animar) return Promise.resolve();
    const viajes = [];
    for (const el of this.raiz.querySelectorAll('.ficha-r[data-f]:not(.volando)')) {
      const id = Number(el.dataset.f);
      const origen = origenes.get(id) || antes.get(id);
      if (!origen) continue;
      const hasta = recta(el.getBoundingClientRect());
      const desde = origen.centrar ? centrada(origen, hasta) : origen;
      if (seMueve(desde, hasta)) viajes.push(this.lanzar(el, id, desde, hasta, duracion));
    }
    return Promise.all(viajes);
  }

  /**
   * Una ficha viaja de `desde` a su sitio (`el`, que no se ve hasta que llega). `bocaAbajo`: viaja
   * como dorso (reparto). Aunque se repinte por el camino, la ficha sigue oculta hasta llegar.
   */
  lanzar(el, id, desde, hasta, duracion, { retraso = 0, bocaAbajo = false, alLlegar = null } = {}) {
    const clon = el.cloneNode(true);
    clon.classList.remove('en-vuelo', 'elegida');
    clon.classList.add('volando');
    if (bocaAbajo) clon.classList.add('boca-abajo');
    clon.removeAttribute('data-ficha');
    clon.setAttribute('aria-hidden', 'true');
    clon.style.setProperty('--ancho', getComputedStyle(el).getPropertyValue('--ancho'));
    this.enVuelo.add(id);
    el.classList.add('en-vuelo');
    const v = volar(clon, this.raiz, desde, hasta, {
      duracion, retraso,
      alLlegar: () => {
        this.enVuelo.delete(id);
        const ahora = this.raiz.querySelector(`.ficha-r[data-f="${id}"]:not(.volando)`);
        ahora?.classList.remove('en-vuelo');
        alLlegar?.(ahora);
      },
    });
    this.vuelos.add(v.animacion);
    return v.terminado.then(() => this.vuelos.delete(v.animacion));
  }

  /** Un dorso viaja de `desde` (el montón) a la tarjeta del rival `j`. */
  dorsoAl(j, desde, duracion, { retraso = 0, alLlegar = null } = {}) {
    if (!this.conMovimiento()) { alLlegar?.(); return Promise.resolve(); }
    const tarjeta = this.jugadoresEl[j];
    const destino = recta((tarjeta.querySelector('.carita') || tarjeta).getBoundingClientRect());
    // Sale del montón del tamaño de una ficha de la mesa y llega a la mitad, desvaneciéndose
    const fm = parseFloat(getComputedStyle(this.raiz).getPropertyValue('--fm-ancho')) || 48;
    const hasta = centrada(destino, { width: fm / 2, height: fm * 0.6875 });
    const clon = h('div', { class: 'ficha-r boca-abajo volando', 'aria-hidden': 'true' });
    clon.style.setProperty('--ancho', `${fm / 2}px`);
    const v = volar(clon, this.raiz, centrada(desde, { width: fm, height: fm * 1.375 }), hasta,
      { duracion, retraso, alLlegar, opacidadFinal: 0.3 });
    this.vuelos.add(v.animacion);
    return v.terminado.then(() => this.vuelos.delete(v.animacion));
  }

  /** Termina de golpe lo que se esté moviendo (tocar durante el reparto, salir del juego). */
  terminarVuelos() {
    for (const a of [...this.vuelos]) {
      try { a.finish(); } catch { /* ya terminada */ }
    }
  }

  /**
   * Reparto al empezar una partida nueva (v1.8): las fichas salen del montón de una en una, por
   * turnos; las tuyas llegan boca abajo a su casilla y se dan la vuelta, y en la tarjeta de cada
   * rival se van sumando dorsos. Unos 3 segundos; tocar la pantalla lo termina.
   */
  async repartir() {
    if (!this.conMovimiento()) return;
    const mias = R.fichasEnCasillas(this.casillas);
    this.reparto = [0, 0, 0, 0];
    for (const id of mias) this.enVuelo.add(id);
    this.pintar();
    const monton = recta(this.accionBtn.getBoundingClientRect());
    let k = 0;
    const viajes = R.ordenReparto().map((j, i) => {
      const retraso = i * REPARTO_CADENCIA;
      if (j !== 0) {
        return this.dorsoAl(j, monton, REPARTO_VUELO, { retraso, alLlegar: () => { if (this.reparto) this.reparto[j]++; this.pintarJugadores(); sonar('ficha', { volumen: 0.3 }); } });
      }
      const id = mias[k++];
      const el = this.raiz.querySelector(`.ficha-r[data-f="${id}"]:not(.volando)`);
      if (!el) { this.enVuelo.delete(id); return Promise.resolve(); }
      const hasta = recta(el.getBoundingClientRect());
      return this.lanzar(el, id, centrada(monton, hasta), hasta, REPARTO_VUELO, {
        retraso, bocaAbajo: true,
        alLlegar: (ahora) => {
          ahora?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });   // se da la vuelta
          if (this.reparto) this.reparto[0]++;
          this.pintarJugadores();
          sonar('ficha', { volumen: 0.3 });
        },
      });
    });
    await Promise.all(viajes);
    this.reparto = null;
    this.enVuelo.clear();
    if (this.vivo) this.pintar();
  }

  /**
   * Ordena el atril con huecos entre combinaciones. Solo se agrupan las fichas que están en el
   * atril; las que has puesto en la mesa este turno quedan al final (sin verse) por si vuelven.
   */
  ordenar(agrupar) {
    const mio = this.esMiTurno() ? this.atrilT : this.p.jugadores[0].atril;
    this.casillas = R.colocarEnCasillas(agrupar(mio), R.casillasNecesarias(mio));   // mismo tamaño con los dos órdenes
    this.tamOrdenado = { fichas: claveAtril(mio), casillas: this.casillas.length };
    this.pintarMoviendo({ duracion: VUELO_ORDENAR });
    this.guardar();
  }

  /**
   * Tamaños (v1.8). Las fichas del atril son como las del tapete: las que caben con 10 por balda
   * (72 px como mucho; en el iPad, 71 en horizontal y 64 en vertical). El atril tiene siempre sitio
   * para 20 fichas (10 por balda) y su ancho no depende de nada más; con más fichas se ensancha (en horizontal, a costa
   * de lo que sobre, nunca de los botones, que tienen un ancho fijo) y, si no cabe, las fichas se hacen
   * más pequeñas. Mesa: fichas de ese mismo tamaño mientras quepan; si no, más pequeñas.
   */
  ajustarTamaños() {
    if (!this.atrilEl) return;
    const horizontal = matchMedia('(orientation: landscape)').matches;
    const estilo = getComputedStyle(this.raiz);
    const interior = this.raiz.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
    // En horizontal, a los lados del atril, los botones (de ancho fijo: unos 240 px entre los dos)
    const hueco = parseFloat(getComputedStyle(this.zonaAtril.parentElement).columnGap) || 0;
    const anchoMaximo = horizontal ? interior - this.ordenarCol.offsetWidth - this.accionCol.offsetWidth - 2 * hueco : interior;
    const tamFicha = 72;   // como mucho; lo normal es que lo limite el ancho (10 casillas por balda)
    // Cada balda: relleno 28 px, separación 6 px entre casillas
    const anchoBalda = (fa, { ancho, piezas }) => ancho * fa + (piezas - 1) * 6 + 28;
    const fa = Math.floor(Math.min(tamFicha,
      ...this.medidaBaldas.map(({ ancho, piezas }) => (anchoMaximo - 28 - (piezas - 1) * 6) / ancho)));
    this.raiz.style.setProperty('--fa-ancho', `${fa}px`);
    this.atrilEl.style.width = `${Math.ceil(Math.max(...this.medidaBaldas.map((m) => anchoBalda(fa, m))))}px`;
    // Mesa: fichas del tamaño normal (el del atril con 10 por balda; v1.8: antes, el del atril tal
    // cual, y con muchas fichas en el atril la mesa encogía aunque sobrara tapete) mientras quepan
    const normal = Math.floor(Math.min(tamFicha, (anchoMaximo - 28 - (MIN_POR_BALDA - 1) * 6) / MIN_POR_BALDA));
    this.colocarMesa(Math.max(fa, normal));
  }

  /**
   * Coloca las combinaciones en sus filas (v1.8, a petición del usuario; disposicion.js): cada
   * una se queda en su fila; la que crece y ya no cabe va al primer hueco donde quepa, y las
   * tuyas nuevas, al final. Si no cabe la mesa, primero se cierran los huecos y luego las fichas
   * se hacen más pequeñas (34 px como mínimo; si ni así, la mesa se desplaza).
   */
  colocarMesa(tope, corrigiendo = false) {
    const vista = this.mesaVista;
    if (!vista) return;
    const mesa = this.mesaEl;
    const estilo = getComputedStyle(mesa);
    const W = mesa.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight);
    // La corrección de alto vale para estas medidas; si cambian (al girar el iPad, al crecer el
    // atril…), se vuelve a empezar sin ella (no mientras se corrige: el límite de 60 px lo para)
    const medidas = `${mesa.clientWidth}×${mesa.clientHeight}×${tope}`;
    if (!corrigiendo && this.correccionMesa?.medidas !== medidas) this.correccionMesa = { medidas, px: 0 };
    const H = mesa.clientHeight - parseFloat(estilo.paddingTop) - parseFloat(estilo.paddingBottom) - this.correccionMesa.px;
    if (!(W > 0 && H > 0)) return;
    const r = this.disposicion.colocar(vista.mesa, {
      W, H, tope, propias: this.esMiTurno(), reservar: this.reservaMesa, combosDeMas: COMBOS_DE_MAS,
    });
    this.raiz.style.setProperty('--fm-ancho', `${r.fm}px`);
    const fila = (hijos) => h('div', { class: 'fila-mesa' }, hijos);
    const filas = r.filas.map((f) => fila(f.map((k) => vista.combos[k])));
    if (r.zonaAparte || !filas.length) filas.push(fila([vista.nueva]));
    else filas.at(-1).append(vista.nueva);
    // Para el lector de pantalla, numeradas en el orden en que se leen
    r.filas.flat().forEach((k, n) => vista.combos[k].setAttribute('aria-label', `Combinación ${n + 1}${vista.combos[k].dataset.etiqueta}`));
    mesa.replaceChildren(...filas);
    // Por si las medidas calculadas no coinciden con las de verdad: si sobresale, se descuenta
    // ese alto y se vuelve a colocar (nunca a costa de desplazar sin necesidad)
    const exceso = mesa.scrollHeight - mesa.clientHeight;
    if (exceso > 0 && !r.desborda && this.correccionMesa.px < 60) {
      this.correccionMesa.px += exceso;
      this.colocarMesa(tope, true);
    }
  }

  // ---------- Tu turno ----------

  empezarMiTurno() {
    const yo = this.p.jugadores[0];
    this.mesaAntes = this.p.mesa.map((c) => [...c]);
    this.atrilAntes = [...yo.atril];
    this.mesaT = this.p.mesa.map((c) => [...c]);
    this.atrilT = [...yo.atril];
    this.copiaMesa = this.disposicion.instantanea();   // «Deshacer jugada»: cada combinación, a su sitio
    this.casillasAntes = [...this.casillas];          // … y cada ficha, a su casilla del atril
    this.sel = null;
    this.miTurno = true;
    this.iniciarTiempoTurno();
    sonar('turno');   // v1.8: avisa sin tener que mirar
    // Al empezar tu turno manda «Tu turno…» (lo que han puesto los rivales sigue resaltado en la mesa)
    if (this.mensaje && !this.mensaje.aviso) this.mensaje = null;
    this.pintar();
  }

  // ---------- Tiempo: cronómetro de la partida y límite por turno (ajustes) ----------

  pintarReloj() {
    if (this.tiempoEl && this.mostrarReloj) this.tiempoEl.textContent = cronometro(this.reloj.segundos());
  }

  /** Segundos que te quedan en este turno (null si no hay límite). */
  restanteTurno() {
    if (!this.relojTurno) return null;
    return Math.max(0, Math.ceil(this.limiteTurno - this.relojTurno.segundos()));
  }

  iniciarTiempoTurno() {
    this.pararTiempoTurno();
    if (!this.limiteTurno) return;
    this.relojTurno = new Reloj(0, () => this.alPasarSegundoTurno());
    // Con la ayuda abierta no corre (también si empieza el turno de otro): lo arranca al cerrarla
    if (document.visibilityState !== 'hidden' && !ayudaAbierta()) this.relojTurno.arrancar();
  }

  pararTiempoTurno() {
    this.relojTurno?.parar();
    this.relojTurno = null;
  }

  alPasarSegundoTurno() {
    this.pintarJugadores();
    if (this.restanteTurno() === 0 && this.esMiTurno()) this.tiempoAgotado();
  }

  /** Quita el aviso de la mesa sin repintar el resto. */
  quitarAviso() {
    this.mensaje = null;
    this.avisoEl.hidden = true;
    this.avisoEl.textContent = '';
  }

  /** Se acabó tu tiempo: lo mismo que tocar «Robar ficha» (lo puesto vuelve a tu atril). */
  tiempoAgotado() {
    this.pararTiempoTurno();
    this.cancelarArrastre();
    this.sel = null;
    this.robar(this.p.pozo.length ? 'Se acabó tu tiempo: has robado una ficha.' : 'Se acabó tu tiempo: pasas el turno.');
  }

  hayCambios() {
    return !!this.atrilT && R.hayCambios({ mesaAntes: this.mesaAntes, atrilAntes: this.atrilAntes, mesa: this.mesaT, atril: this.atrilT });
  }

  /** Botón único (v1.8): terminar si has cambiado algo; si no, robar (o pasar). */
  accion() {
    if (!this.esMiTurno()) return;
    if (this.hayCambios()) this.terminarTurno();
    else this.robar();
  }

  /** ¿Se puede coger esta ficha? */
  movible(id) {
    if (!this.esMiTurno()) return false;
    if (this.atrilT.includes(id)) return true;
    const deLaMesaAntes = this.mesaAntes.flat().includes(id);
    return !deLaMesaAntes || this.p.jugadores[0].bajado;
  }

  elegir(id) {
    if (!this.movible(id)) return;
    this.mensaje = null;
    this.sel = this.sel === id ? null : id;
    this.pintar();
  }

  /**
   * Lleva la ficha elegida al destino: 'combo:k', 'nueva' o 'atril'. `origen`: dónde la soltaste
   * al arrastrarla (desde ahí termina de llegar a su sitio).
   */
  soltarEn(destino, id = this.sel, origen = null) {
    const origenes = origen ? new Map([[id, origen]]) : undefined;
    if (id === null || id === undefined) return;
    // Una casilla de tu atril (v1.7): si la ficha ya está en el atril, solo se cambia de sitio
    // (también durante el turno de los rivales); si viene de la mesa, vuelve a esa casilla.
    const casilla = destino.startsWith('casilla:') ? Number(destino.slice(8)) : null;
    if (casilla !== null) {
      const mio = this.esMiTurno() ? this.atrilT : this.p.jugadores[0].atril;
      if (mio.includes(id)) {
        this.casillas = R.moverEnCasillas(this.casillas, id, casilla);
        this.sel = null;
        this.pintarMoviendo({ duracion: VUELO_MIO, origenes }).then(() => sonar('ficha', { volumen: 0.6 }));
        this.guardar();
        return;
      }
      destino = 'atril';
    }
    if (!this.esMiTurno()) return;
    const deMiAtril = this.atrilAntes.includes(id);
    if (destino === 'atril' && !deMiAtril) {
      sonar('error');
      this.mensaje = { texto: MOTIVOS.fichas, aviso: true };
      this.sel = null;
      this.pintar();
      return;
    }
    ({ mesa: this.mesaT, atril: this.atrilT } = R.moverFicha({ mesa: this.mesaT, atril: this.atrilT }, id, destino));
    if (casilla !== null) this.casillas = R.moverEnCasillas(this.casillas, id, casilla);
    this.quitarResaltes();
    this.sel = null;
    this.mensaje = null;
    this.pintarMoviendo({ duracion: VUELO_MIO, origenes }).then(() => {
      sonar('ficha');   // al llegar a su sitio
      this.terminarSiAtrilVacio();
    });
  }

  /**
   * v1.8 (a petición del usuario): si has puesto tu última ficha y la mesa está bien, la partida
   * termina sola (ganas), sin tener que tocar «Terminar turno». Si la mesa aún no está bien,
   * no pasa nada: el botón sigue ahí y, al arreglarla, termina igual.
   */
  terminarSiAtrilVacio() {
    if (!this.esMiTurno() || this.atrilT.length > 0) return;
    const motivo = R.motivoTurnoNoValido({
      mesaAntes: this.mesaAntes, atrilAntes: this.atrilAntes, mesa: this.mesaT, atril: this.atrilT,
      bajado: this.p.jugadores[0].bajado,
    });
    if (!motivo) this.terminarTurno();
  }

  /** Lo que han hecho los rivales sigue marcado hasta que mueves algo. */
  quitarResaltes() {
    this.nuevas.clear();
    this.tocadas.clear();
  }

  deshacer() {
    if (!this.esMiTurno()) return;
    this.mesaT = this.mesaAntes.map((c) => [...c]);
    this.atrilT = [...this.atrilAntes];
    if (this.copiaMesa) this.disposicion.restaurar(this.copiaMesa);
    // Si no has cambiado de sitio las fichas del atril, cada una vuelve a su casilla; si lo has
    // reordenado, se respeta tu orden y las que vuelven de la mesa van detrás
    if (this.casillasAntes && R.mismoSitio(this.casillas, this.casillasAntes)) this.casillas = [...this.casillasAntes];
    this.sel = null;
    this.mensaje = null;
    this.pintarMoviendo({ duracion: VUELO_ORDENAR });
  }

  async terminarTurno() {
    if (!this.esMiTurno()) return;
    const motivo = R.motivoTurnoNoValido({
      mesaAntes: this.mesaAntes, atrilAntes: this.atrilAntes, mesa: this.mesaT, atril: this.atrilT,
      bajado: this.p.jugadores[0].bajado,
    });
    if (motivo) {
      const texto = motivo === 'primera'
        ? `La primera bajada debe sumar 30 puntos (llevas ${R.puntosBajada(this.mesaAntes, this.mesaT)}).`
        : MOTIVOS[motivo];
      this.mensaje = { texto, aviso: true };
      sonar('error');
      this.pintar();
      return;
    }
    this.miTurno = false;
    this.sel = null;
    this.pararTiempoTurno();
    this.ultimaRobada = null;
    R.aplicarJugada(this.p, 0, this.mesaT, this.atrilT);
    this.atrilT = null;
    this.quitarResaltes();
    await this.despuesDeTurno();
  }

  /**
   * `avisoTiempo`: texto si se roba porque se acabó el tiempo. Ese aviso es «fijo»: no lo tapan
   * los mensajes de los rivales; se quita al tocar la pantalla, a los AVISO_TIEMPO_MS o, como
   * tarde, al empezar tu turno (v1.8; antes duraba toda la ronda de los rivales).
   */
  async robar(avisoTiempo = null) {
    if (!this.esMiTurno()) return;
    const monton = recta(this.accionBtn.getBoundingClientRect());   // de aquí sale la ficha
    if (this.hayCambios()) this.deshacer();   // se devuelven al atril las fichas puestas
    if (avisoTiempo) {
      const aviso = { texto: avisoTiempo, fijo: true };
      this.mensaje = aviso;
      setTimeout(() => { if (this.vivo && this.mensaje === aviso) this.quitarAviso(); }, AVISO_TIEMPO_MS);
    }
    this.miTurno = false;
    this.sel = null;
    this.pararTiempoTurno();
    const ficha = R.robar(this.p, 0);
    this.atrilT = null;
    this.quitarResaltes();
    if (ficha !== undefined) {
      this.ultimaRobada = ficha;
      sonar('robar');
      // La ficha viaja del montón (el botón) a su casilla del atril
      await this.pintarMoviendo({ duracion: VUELO_ROBAR, origenes: new Map([[ficha, { ...monton, centrar: true }]]) });
    }
    await this.despuesDeTurno();
  }

  // ---------- Arrastrar ----------

  alPulsar(e) {
    const el = e.target.closest('[data-ficha]');
    if (this.arrastre || !el || this.reparto) return;   // un solo arrastre a la vez; nada durante el reparto
    const id = Number(el.dataset.ficha);
    // Las fichas de tu atril se pueden cambiar de sitio siempre; lo demás, solo en tu turno
    if (this.esMiTurno() ? !this.movible(id) : !el.closest('.atril')) return;
    this.arrastre = { id, x: e.clientX, y: e.clientY, el, movido: false, puntero: e.pointerId };
  }

  alMover(e) {
    const a = this.arrastre;
    if (!a || e.pointerId !== a.puntero) return;
    if (!a.movido && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 12) return;
    if (!a.movido) {
      a.movido = true;
      const r = a.el.getBoundingClientRect();
      a.fantasma = a.el.cloneNode(true);
      a.fantasma.classList.add('fantasma');
      Object.assign(a.fantasma.style, { width: `${r.width}px`, height: `${r.height}px` });
      // La ficha sigue al dedo desde el punto donde la cogiste (no desde donde empezó a moverse)
      a.dx = a.x - r.left; a.dy = a.y - r.top;
      document.body.append(a.fantasma);
      try { this.raiz.setPointerCapture(e.pointerId); } catch { /* sin captura también funciona */ }
    }
    a.fantasma.style.left = `${e.clientX - a.dx}px`;
    a.fantasma.style.top = `${e.clientY - a.dy}px`;
    // Se marca la combinación (o zona) que recibirá la ficha si la sueltas aquí
    this.apuntar(this.destinoEn(this.puntosArrastre(a, e)));
    e.preventDefault();
  }

  /** Dónde está la ficha que arrastras: su centro y, después, la punta del dedo. */
  puntosArrastre(a, e) {
    const r = a.fantasma.getBoundingClientRect();
    return [[r.left + r.width / 2, r.top + r.height / 2], [e.clientX, e.clientY]];
  }

  /**
   * Destino en esos puntos (combinación, «Nueva combinación» o atril). Si caen en el tapete
   * fuera de toda combinación, vale la más cercana a menos de una ficha de distancia (v1.7):
   * así se puede soltar «después del 5» aunque el dedo quede en el hueco verde.
   */
  destinoEn(puntos) {
    for (const [x, y] of puntos) {
      const el = document.elementFromPoint(x, y)?.closest('[data-destino]');
      if (el) return el;
    }
    const [x, y] = puntos[0];
    const m = this.mesaEl.getBoundingClientRect();
    if (x < m.left || x > m.right || y < m.top || y > m.bottom) return null;
    const margen = parseFloat(getComputedStyle(this.raiz).getPropertyValue('--fm-ancho')) || 48;
    let mejor = null;
    let distancia = Infinity;
    for (const c of this.mesaEl.querySelectorAll('.combinacion')) {
      const r = c.getBoundingClientRect();
      const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (d < distancia) { distancia = d; mejor = c; }
    }
    return distancia <= margen ? mejor : null;
  }

  /** Contorno en el destino al que apunta la ficha que arrastras (combinaciones, «Nueva» y casillas). */
  apuntar(el) {
    const marcable = el && (el.closest('.mesa') || el.classList.contains('casilla-atril')) ? el : null;
    if (this.apuntado === marcable) return;
    this.apuntado?.classList.remove('apuntada');
    marcable?.classList.add('apuntada');
    this.apuntado = marcable;
  }

  alSoltar(e) {
    const a = this.arrastre;
    if (!a || e.pointerId !== a.puntero) return;   // otro dedo: no afecta al arrastre en curso
    this.arrastre = null;
    if (!a.movido) { this.tocarFicha(a.id, a.el); return; }
    const destino = this.destinoEn(this.puntosArrastre(a, e))?.dataset.destino;
    const soltada = recta(a.fantasma.getBoundingClientRect());
    a.fantasma.remove();
    this.apuntar(null);
    if (destino) this.soltarEn(destino, a.id, soltada);
  }

  /** Tocar una ficha: elegirla, o (si ya hay otra elegida) usarla como destino. */
  tocarFicha(id, el) {
    if (!this.esMiTurno()) return;   // fuera de tu turno, las fichas del atril solo se arrastran
    if (this.sel === null || this.sel === id) { this.elegir(id); return; }
    const combo = el.closest('[data-destino^="combo:"]');
    if (combo) { this.soltarEn(combo.dataset.destino); return; }
    const enAtril = el.closest('.atril');
    if (enAtril && !this.atrilT.includes(this.sel)) { this.soltarEn('atril'); return; }
    this.elegir(id);
  }

  cancelarArrastre() {
    this.arrastre?.fantasma?.remove();
    this.arrastre = null;
    this.apuntar(null);
  }

  // ---------- Turnos de los rivales ----------

  async avanzar() {
    while (this.vivo && !this.p.terminada && this.p.turno !== 0) {
      try {
        await this.turnoRival(this.p.turno);
      } catch (error) {
        this.prisa = false;
        // Si algo falla al pensar, el rival roba para que la partida siga.
        console.error(error);
        this.pararTiempoTurno();
        this.animando = false;
        this.vistaMesa = null;
        this.reservaMesa = null;
        if (this.p.turno !== 0 && !this.p.terminada) R.robar(this.p, this.p.turno);
      }
      this.prisa = false;
    }
    if (!this.vivo) return;
    if (this.p.terminada) { this.terminarPartida(); return; }
    this.empezarMiTurno();
  }

  /**
   * Espera `ms` y, si la ayuda está abierta, hasta que se cierre: con la ayuda abierta la partida
   * está en pausa, también para los rivales (antes seguían jugando detrás de la ventana).
   */
  async esperar(ms) {
    // Con prisa (has tocado la tarjeta del rival), sin esperas; si llega mientras espera, la corta
    if (!this.prisa) {
      await new Promise((listo) => {
        const t = setTimeout(listo, ms);
        this.cortarEspera = () => { clearTimeout(t); listo(); };
      });
      this.cortarEspera = null;
    }
    while (this.vivo && ayudaAbierta()) await espera(250);
  }

  /**
   * v2.1 (a petición del usuario): al tocar la tarjeta del rival que está jugando, su jugada
   * termina al momento: lo que vuela llega, no hay más esperas ni vuelos y las fichas quedan
   * en su sitio, teñidas como siempre. Solo para ese rival; el siguiente juega a su ritmo.
   */
  verYa(j) {
    if (!this.animando || this.prisa || j === 0 || this.p.turno !== j) return;
    this.prisa = true;
    this.verYaBtn.hidden = true;
    this.terminarVuelos();
    this.cortarEspera?.();
  }

  async turnoRival(j) {
    const { p } = this;
    const yo = p.jugadores[j];
    this.prisa = false;
    this.animando = true;
    this.verYaBtn.textContent = `Ver ya la jugada de ${yo.nombre}`;
    this.verYaBtn.hidden = false;
    this.textoRival = 'piensa…';
    this.iniciarTiempoTurno();   // v1.8: su anillo del tiempo por turno (solo se ve; siempre termina su jugada)
    if (!this.mensaje?.fijo) this.mensaje = null;
    // Las fichas que han puesto los rivales anteriores de esta ronda siguen teñidas;
    // el marco es solo para la jugada de este rival
    this.tocadas.clear();
    this.pintar();
    const paso = RAPIDO ? 30 : R.pasoRivales(this.ctx.ajustes.obtener('rummy.velocidad'));
    const vuelo = Math.min(VUELO_MAX_RIVAL, Math.round(paso * 0.75));
    const tarjeta = recta(this.jugadoresEl[j].querySelector('.carita').getBoundingClientRect());   // de aquí salen sus fichas
    const inicio = Date.now();
    const decision = await this.pensar({
      mesa: p.mesa, atril: yo.atril, bajado: yo.bajado, nivel: p.nivel,
      otros: p.jugadores.filter((_, i) => i !== j).map((x) => x.atril.length),
      pozo: p.pozo.length,
    });
    await this.esperar(Math.max(0, PIENSA_MIN_MS - (Date.now() - inicio)));
    if (!this.vivo) return;

    if (decision.tipo === 'jugar') {
      // Lo que no cambia se queda en su sitio de la mesa (v1.8): el buscador la devuelve en cualquier orden
      decision.mesa = R.mantenerOrden(p.mesa, decision.mesa);
      // Se enseña despacio: primero la mesa reorganizada sin sus fichas nuevas, luego cada ficha.
      const puestas = decision.puestas;
      const sinNuevas = decision.mesa.map((c) => c.filter((id) => !puestas.includes(id))).filter((c) => c.length);
      const reorganiza = JSON.stringify(sinNuevas.map((c) => [...c].sort()).sort()) !== JSON.stringify(p.mesa.map((c) => [...c].sort()).sort());
      const { quitadas, puestas: cambiadas } = R.combinacionesCambiadas(p.mesa, decision.mesa);
      // 1) Se enmarcan las combinaciones de la mesa que va a cambiar, aún sin tocarlas
      if (quitadas.length) {
        for (const id of quitadas) this.tocadas.add(id);
        this.textoRival = 'juega…';
        this.pintar();
        await this.esperar(paso);
        if (!this.vivo) return;
      }
      // 2) La mesa ya reorganizada (sin sus fichas nuevas), con lo cambiado enmarcado
      for (const id of cambiadas) this.tocadas.add(id);
      this.vistaMesa = sinNuevas;
      this.reservaMesa = decision.mesa;   // cada combinación, ya en el sitio donde cabrá entera
      this.textoRival = reorganiza ? 'reorganiza' : 'coloca';
      const t0 = Date.now();
      await this.pintarMoviendo({ duracion: vuelo });   // las fichas de la mesa van a su nuevo sitio
      await this.esperar(Math.max(0, paso - (Date.now() - t0)));
      const visibles = new Set(sinNuevas.flat());
      for (const id of puestas) {
        if (!this.vivo) return;
        visibles.add(id);
        this.nuevas.add(id);
        this.vistaMesa = decision.mesa.map((c) => c.filter((x) => visibles.has(x))).filter((c) => c.length);
        this.textoRival = { pone: id };
        const t1 = Date.now();
        // La ficha sale de la tarjeta del rival y va a su sitio en la mesa
        await this.pintarMoviendo({ duracion: vuelo, origenes: new Map([[id, { ...tarjeta, centrar: true }]]) });
        if (!this.prisa) sonar('fichaSuave');   // v1.8: más suave que las tuyas (el clic resultaba molesto)
        await this.esperar(Math.max(0, paso - (Date.now() - t1)));
      }
      if (this.prisa) sonar('fichaSuave');   // con prisa, un solo «tac» al quedar todo puesto
      this.vistaMesa = null;
      this.reservaMesa = null;
      R.aplicarJugada(p, j, decision.mesa, decision.atril);
    } else {
      // Mientras aún es su turno, un dorso va del montón a su tarjeta; después roba de verdad
      // (y el turno pasa al siguiente)
      if (p.pozo.length) {
        this.textoRival = 'roba';
        this.pintar();
        sonar('robar', { volumen: 0.5 });
        await this.dorsoAl(j, recta(this.accionBtn.getBoundingClientRect()), vuelo);
        if (!this.vivo) return;
      }
      R.robar(p, j);   // con el montón vacío, pasa
      this.textoRival = null;
    }
    this.pararTiempoTurno();
    this.animando = false;
    this.verYaBtn.hidden = true;
    this.pintar();
    await this.guardar();
    await this.esperar(paso);
  }


  async despuesDeTurno() {
    this.pintar();
    await this.guardar();
    this.avanzar();
  }

  visibilidad() {
    if (this.p?.terminada) return;
    if (document.visibilityState === 'hidden') { this.reloj.parar(); this.relojTurno?.parar(); this.guardar(); }
    else if (!ayudaAbierta()) { this.reloj.arrancar(); this.relojTurno?.arrancar(); }
  }

  // ---------- Guardar y terminar ----------

  guardar() {
    if (!this.p || this.p.terminada || this.cerrada) return Promise.resolve();
    const yo = this.p.jugadores[0];
    return this.ctx.partidas.guardar({
      juego: ID,
      dificultad: null,
      inicio: this.inicio,
      segundos: Math.round(this.reloj.segundos()),
      resumen: {
        titulo: `Rummy · ${NOMBRE_NIVEL[this.p.nivel]}`,
        detalle: `Te quedan ${yo.atril.length === 1 ? '1 ficha' : `${yo.atril.length} fichas`}`,
        progreso: Math.max(0, Math.min(1, 1 - yo.atril.length / 20)),
        // Para la tarjeta «Continuar» de Inicio: las primeras fichas del atril, en su orden.
        muestra: (this.casillas ? R.fichasEnCasillas(this.casillas) : yo.atril).filter((id) => yo.atril.includes(id) && !R.esComodin(id)).slice(0, 8)
          .map((id) => ({ n: R.fichaDe(id).n, c: R.fichaDe(id).c, simbolo: R.SIMBOLO[R.fichaDe(id).c] })),
      },
      estado: { ...this.p, casillas: this.casillas },   // el turno en curso empieza de nuevo al reanudar
      // v2.0: lo que se paga si se abandona (los puntos de tu atril, 50 como mucho)
      abandono: this.p.pesetas ? pesetasRummy(-R.puntosAtril(yo.atril)) : 0,
    }).catch((e) => console.error('No se pudo guardar la partida', e));
  }

  async terminarPartida() {
    if (this.cerrada) return;
    this.cerrada = true;
    const { p } = this;
    this.pararTiempoTurno();
    const segundos = this.reloj.detenerFinal();
    await this.ctx.partidas.cerrar(ID, p.ganador === 0 ? 'ganada' : 'perdida', {
      segundos,
      detalles: { nivel: p.nivel, ganador: p.ganador, nombres: p.jugadores.map((x) => x.nombre), puntos: p.puntos },
      partida: { dificultad: null, inicio: this.inicio, segundos },
    }).catch((e) => console.error('No se pudo guardar el resultado', e));
    let pesetas = await this.cobrarPesetas();
    pesetas = await this.ctx.reto?.alTerminar(this.ctx.hucha, ID, p.ganador === 0 ? 'ganada' : 'perdida', pesetas) ?? pesetas;   // v2.1: reto de hoy
    this.mensaje = null;
    this.pintar();
    sonar(p.ganador === 0 ? 'ganar' : 'perder');
    const ganador = p.jugadores[p.ganador];
    const porAtrilVacio = ganador.atril.length === 0;
    const filas = p.jugadores.map((x, i) => [
      h('span', { class: i === p.ganador ? 'ganador' : null }, x.nombre),
      h('span', { class: 'cifras' }, x.atril.length === 1 ? '1 ficha' : `${x.atril.length} fichas`),
      h('span', { class: `cifras${i === p.ganador ? ' ganador' : ''}` }, `${p.puntos[i] > 0 ? '+' : ''}${numero(p.puntos[i])}`),
    ]);
    const tarjeta = h('section', { class: 'tarjeta-final', role: 'status' },
      h('h2', {}, p.ganador === 0 ? '¡Has ganado!' : `Ha ganado ${ganador.nombre}`),
      h('p', {}, porAtrilVacio
        ? (p.ganador === 0 ? 'Te has quedado sin fichas.' : `${ganador.nombre} se ha quedado sin fichas.`)
        : 'No quedaban fichas por robar: gana quien tiene menos puntos en el atril.'),
      h('div', { class: 'tabla-puntos', 'aria-label': 'Puntos' }, filas),
      bloquePesetas(pesetas),   // v2.1: con el cerdito
      h('div', { class: 'botones' },
        h('button', { type: 'button', class: 'boton boton-principal', on: { click: () => this.otraPartida() } }, 'Otra partida'),
        h('button', { type: 'button', class: 'boton boton-secundario', on: { click: () => this.ctx.navegar('') } }, 'Inicio')));
    mostrarFlotante(this.raiz, tarjeta);   // v1.8: flotando; la mesa y el atril se quedan como están
  }

  /** v2.0 (§4.5): a peseta el punto; si pierdes, pagas 50 como mucho. Devuelve las líneas de la tarjeta. */
  async cobrarPesetas() {
    if (!this.p.pesetas || !this.ctx.hucha) return [];
    try {
      const debido = pesetasRummy(this.p.puntos[0]);
      const { importe, saldo } = await this.ctx.hucha.mover(ID, 'rummy', debido);
      return lineasRummy(debido, importe, saldo);
    } catch (e) {
      console.error('No se pudo apuntar en la hucha', e);
      return [];
    }
  }

  async otraPartida() {
    const eleccion = await elegirPartida(buscarJuego(ID), this.ctx);
    if (eleccion) this.ctx.jugar(ID, eleccion);
  }

  desmontar() {
    this.vivo = false;
    document.removeEventListener('visibilitychange', this.alCambiarVisibilidad);
    this.horizontal.removeEventListener('change', this.alGirar);
    this.observador?.disconnect();
    this.cancelarArrastre();
    this.terminarVuelos();
    this.worker?.terminate();
    this.reloj.parar();
    this.pararTiempoTurno();
    this.guardar();
    this.raiz?.remove();
  }
}

export default {
  id: ID,
  nombre: 'Rummy',

  async montar(contenedor, ctx) {
    const partida = new PartidaRummy(contenedor, ctx);
    actual = partida;
    await cargarEstilos();
    if (actual !== partida) return;   // se salió mientras se cargaban
    await partida.iniciar();
  },

  desmontar() {
    actual?.desmontar();
    actual = null;
  },

  guardar() {
    return actual?.guardar();
  },
};
