// Cálculos cruzados — interfaz común de juego (ESPECIFICACION.md §2.4 y §5.4).
import { h, icono, barraJuego, ponerPrecio, lineaPartes } from '../../core/ui.js';
import { botonAyuda, ayudaAbierta } from '../../core/ayuda.js';
import { AYUDA } from './ayuda.js';
import { cronometro } from '../../core/formato.js';
import { Reloj } from '../../core/reloj.js';
import { tarjetaFinal, datoDestacado, esRecord, mostrarFlotante, avisoFlotante } from '../../core/final.js';
import { pesetasDificultad, pagarEntrada, pagarAyudaEnPartida, cobrarPartida, lineasPerdida, lineaPesetas, lineaSaldo, avisoEntrada, textoPrecio } from '../../core/hucha.js';
import { DIFICULTADES, buscarJuego } from '../catalogo.js';
import { elegirPartida } from '../../pantallas/elegir-partida.js';
import * as R from './reglas.js';
import { sonar } from '../../core/sonido.js';

const ID = 'calculos';
const CASILLA_MAXIMA = 88;   // tamaño del diseño
const NOMBRE_OPERADOR = { [R.SUMA]: 'más', [R.RESTA]: 'menos', [R.POR]: 'por', [R.ENTRE]: 'entre' };

const INSTRUCCION = () => ['Coloca los números para que ', h('strong', {}, 'todas las cuentas'), ' sean correctas.'];

function cargarEstilos() {
  if (document.getElementById('estilos-calculos')) return;
  document.head.append(h('link', { id: 'estilos-calculos', rel: 'stylesheet', href: 'js/juegos/calculos/calculos.css' }));
}

const trasPintar = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

let actual = null;

class PartidaCalculos {
  constructor(contenedor, ctx) {
    this.ctx = ctx;
    this.contenedor = contenedor;
    this.sel = -1;
    this.terminada = false;
    this.reloj = new Reloj(0, () => this.pintarReloj());
    this.alCambiarVisibilidad = () => this.visibilidad();
  }

  async iniciar() {
    const { ctx } = this;
    this.raiz = h('div', { class: 'calculos juego-calculos' }, h('p', { class: 'calculos-preparando' }, 'Preparando el tablero…'));
    this.contenedor.append(this.raiz);

    const guardada = ctx.nueva ? null : await ctx.partidas.obtener(ID);
    if (!ctx.nueva && !guardada?.estado?.solucion) { ctx.navegar(''); return; }
    if (guardada) {
      this.p = guardada.estado;
      this.inicio = guardada.inicio;
      this.reloj.base = guardada.segundos || 0;
    } else {
      await trasPintar();
      const dificultad = ctx.nueva.dificultad || 'facil';
      // v2.0 (§4.5): con límite de errores es una apuesta; sin pesetas para la entrada, sin límite
      const limite = Number(ctx.ajustes.obtener('calculos.limiteErrores')) || 0;
      const pes = pesetasDificultad(dificultad, limite, limite ? await ctx.hucha.saldo() : 0);
      this.p = R.crearPartida(R.generarCalculos(dificultad), { limiteErrores: pes.limite });
      this.p.pesetas = pes;
      this.inicio = Date.now();
      await pagarEntrada(ctx.hucha, ID, pes);
      await this.guardar();
      this.aviso = avisoEntrada(pes);
    }
    // v2.0: lo que hay en la hucha, para la línea de la apuesta
    this.saldoHucha = await ctx.hucha?.saldo().catch(() => null);
    if (actual !== this) return;

    this.construir();
    this.pintar();
    this.reloj.arrancar();
    document.addEventListener('visibilitychange', this.alCambiarVisibilidad);
    if (this.aviso) {
      this.reloj.parar();
      await avisoFlotante(this.raiz, this.aviso);
      this.reloj.arrancar();
    }
    if (R.resuelto(this.p)) this.terminar();
    else if (R.perdida(this.p)) this.perder();
  }

  // ---------- Pantalla ----------

  construir() {
    const { p } = this;
    const dificultad = DIFICULTADES[p.dificultad];
    this.raiz.classList.toggle('grande', p.m === 4);

    this.tiempoEl = h('span', { class: 'barra-tiempo', role: 'timer', 'aria-label': 'Tiempo de juego' });
    const cabecera = barraJuego({
      alInicio: () => this.ctx.navegar(''), titulo: 'Cálculos cruzados', subtitulo: dificultad,
      derecha: [this.tiempoEl,
        botonAyuda({ ayuda: AYUDA, clase: 'juego-calculos', alAbrir: () => this.reloj.parar(), alCerrar: () => this.visibilidad() })], clase: 'calculos-cabecera',
    });

    this.instruccion = h('p', { class: 'calculos-instruccion', 'aria-live': 'polite' }, INSTRUCCION());

    // Tablero: se construye una vez; pintar() solo actualiza los huecos.
    const { lado, casillas } = R.plano(p);
    this.lado = lado;
    this.huecosEl = new Map();
    this.tablero = h('div', { class: 'calculos-tablero', role: 'group', 'aria-label': 'Tablero de cuentas',
      style: { gridTemplateColumns: `repeat(${lado}, var(--casilla))` } });
    casillas.forEach((c, pos) => {
      const fila = Math.floor(pos / lado) + 1, col = (pos % lado) + 1;
      let el;
      if (c.tipo === 'numero' && R.esHueco(p, c.k)) {
        el = h('button', { type: 'button', class: 'cc hueco', on: { click: () => this.seleccionar(c.k) } });
        el.dataset.fila = fila; el.dataset.col = col;
        this.huecosEl.set(c.k, el);
      } else if (c.tipo === 'numero') {
        el = h('div', { class: 'cc dado', 'aria-label': `Fila ${fila}, columna ${col}, ${p.solucion[c.k]}` }, String(p.solucion[c.k]));
      } else if (c.tipo === 'operador') {
        el = h('div', { class: 'cc operador', 'aria-label': NOMBRE_OPERADOR[c.v] }, c.v);
      } else if (c.tipo === 'igual') {
        el = h('div', { class: 'cc operador', 'aria-label': 'igual' }, '=');
      } else if (c.tipo === 'resultado') {
        el = h('div', { class: 'cc resultado', 'aria-label': `resultado ${c.v}` }, String(c.v));
      } else {
        el = h('div', { class: 'cc', 'aria-hidden': 'true' });
      }
      this.tablero.append(el);
    });
    this.zona = h('div', { class: 'calculos-zona' }, this.tablero);
    this.observador = new ResizeObserver(() => this.ajustarTamaño());
    this.observador.observe(this.zona);

    this.fichas = h('div', { class: 'fichas', role: 'group', 'aria-label': 'Números para colocar' });
    this.bandejaEl = h('div', { class: 'calculos-bandeja' },
      h('span', { class: 'etiqueta' }, 'Toca una casilla vacía y después un número:'),
      this.fichas);

    const herramienta = (nombre, texto, accion) =>
      h('button', { type: 'button', class: 'herramienta', on: { click: accion } }, icono(nombre), texto);
    this.controles = h('div', { class: 'calculos-controles' },
      herramienta('deshacer', 'Deshacer', () => this.accion(() => {
        const k = R.deshacer(this.p);
        if (k >= 0) this.sel = k;
        return k >= 0;
      })),
      herramienta('borrar', 'Borrar', () => this.accion(() => this.sel >= 0 && R.borrar(this.p, this.sel))),
      this.pistaBtn = herramienta('pista', 'Pista', () => this.accion(() => {
        const k = R.darPista(this.p, this.sel);
        if (k >= 0) { this.sel = k; this.pagarPista(); }   // también si con ella se termina
        return k >= 0;
      }, () => sonar('pista'))));

    // v2.0: «Apuesta: 20 pesetas · Errores: 1 de 3» (o «Premio: 4 pesetas») encima de la bandeja
    this.erroresEl = h('p', { class: 'contador-errores' });
    this.lateral = h('div', { class: 'calculos-lateral' },
      this.instruccion, this.bandejaEl, h('div', { class: 'calculos-abajo' }, this.erroresEl, this.controles));   // v2.0: la línea de las pesetas, encima de los botones
    this.raiz.replaceChildren(cabecera, this.zona, this.lateral);
    ponerPrecio(this.pistaBtn, textoPrecio(this.p.pesetas));
  }

  /** Casillas tan grandes como quepan (máximo 88 px), sin recortar nunca el tablero. */
  ajustarTamaño() {
    const hueco = parseFloat(getComputedStyle(this.raiz).getPropertyValue('--hueco')) || 6;
    const { width, height } = this.zona.getBoundingClientRect();
    const lado = Math.floor(Math.min((width - (this.lado - 1) * hueco) / this.lado,
      (height - (this.lado - 1) * hueco) / this.lado, CASILLA_MAXIMA));
    if (lado > 0) this.raiz.style.setProperty('--casilla', `${lado}px`);
  }

  pintar() {
    const { p } = this;
    const marcarErrores = this.marcaErrores();
    p.bloquearCorrectos = marcarErrores;   // v2.0: con los errores a la vista, lo correcto no se cambia
    for (const [k, el] of this.huecosEl) {
      const v = p.valores[k];
      el.textContent = v ? String(v) : '';
      el.classList.toggle('lleno', v !== 0);
      el.classList.toggle('seleccionado', k === this.sel);
      el.classList.toggle('error', marcarErrores && R.esError(p, k));
      el.setAttribute('aria-label', `Fila ${el.dataset.fila}, columna ${el.dataset.col}, ${v ? v : 'vacía'}`
        + (k === this.sel ? ', seleccionada' : ''));
    }
    const quedan = R.bandeja(p);
    this.fichas.replaceChildren(...(quedan.length
      ? quedan.map((n) => h('button', { type: 'button', class: 'ficha', 'aria-label': `Colocar ${n}`,
          on: { click: () => this.colocar(n) } }, String(n)))
      : [h('span', { class: 'sin-fichas' }, 'Ya están todos colocados')]));
    lineaPartes(this.erroresEl, this.textoErrores());
    this.pintarReloj();
  }

  /** v2.0: con límite de errores, los errores se marcan siempre (si no, se perdería sin verlos). */
  marcaErrores() {
    return this.ctx.ajustes.obtener('calculos.marcarErrores') || (this.p.limiteErrores || 0) > 0;
  }

  textoErrores() {
    const limite = this.p.limiteErrores || 0;
    const errores = limite ? `Errores: ${Math.min(this.p.errores, limite)} de ${limite}` : '';
    return [lineaPesetas(this.p.pesetas), lineaSaldo(this.p.pesetas, this.saldoHucha), errores];
  }

  /** v2.0: la pista cuesta pesetas (con apuesta, de la hucha; sin apuesta, baja el premio). */
  async pagarPista() {
    const pago = pagarAyudaEnPartida(this.ctx.hucha, ID, this.p.pesetas);
    this.pintar();
    if (await pago) {
      this.saldoHucha = await this.ctx.hucha.saldo().catch(() => null);
      this.pintar();
      this.guardar();
    }
  }

  pintarReloj() {
    if (this.tiempoEl) this.tiempoEl.textContent = cronometro(this.reloj.segundos());
  }

  avisar(texto) {
    if (texto) { this.instruccion.textContent = texto; this.instruccion.classList.add('aviso'); }
    else { this.instruccion.replaceChildren(...INSTRUCCION()); this.instruccion.classList.remove('aviso'); }
  }

  // ---------- Jugadas ----------

  seleccionar(k) {
    if (this.terminada) return;
    this.sel = k;
    this.avisar(null);
    this.pintar();
  }

  colocar(n) {
    if (this.terminada) return;
    let k = this.sel;
    if (k < 0) {
      // Sin casilla elegida: si solo queda un hueco vacío, va ahí; si no, se pide elegir.
      const vacios = this.p.huecos.filter((x) => !this.p.valores[x]);
      if (vacios.length !== 1) { this.avisar('Primero toca una casilla vacía.'); return; }
      k = vacios[0];
      this.sel = k;
    }
    this.accion(() => R.colocar(this.p, k, n), () => {
      // v1.8: clic al colocar; «toc» si está mal (solo con «Marcar errores en rojo»); dos notas si sale una cuenta
      const mal = this.p.valores[k] !== this.p.solucion[k];
      if (mal && this.marcaErrores()) sonar('error');
      else if (R.cuentasCompletasCon(this.p, k)) sonar('logro');
      else sonar('clic');
    });
  }

  accion(fn, alHacer = null) {
    if (this.terminada || !fn()) return;
    this.avisar(null);
    this.pintar();
    if (R.resuelto(this.p)) { this.terminar(); return; }
    if (R.perdida(this.p)) { this.perder(); return; }
    alHacer?.();
    if (R.bandeja(this.p).length === 0) {
      this.avisar('Están todos colocados, pero alguna cuenta no sale. Cambia algún número.');
    }
    this.guardar();
  }

  visibilidad() {
    if (this.terminada) return;
    if (document.visibilityState === 'hidden') { this.reloj.parar(); this.guardar(); }
    else if (!ayudaAbierta()) this.reloj.arrancar();
  }

  // ---------- Guardar y terminar ----------

  guardar() {
    if (!this.p || this.terminada) return Promise.resolve();
    const s = this.reloj.segundos();
    const { texto, progreso } = R.resumen(this.p);
    return this.ctx.partidas.guardar({
      juego: ID,
      dificultad: this.p.dificultad,
      inicio: this.inicio,
      segundos: Math.round(s),
      resumen: { titulo: `Cálculos · ${DIFICULTADES[this.p.dificultad]}`, detalle: `${texto} · ${cronometro(s)}`, progreso },
      estado: this.p,
    }).catch((e) => console.error('No se pudo guardar la partida', e));
  }

  async terminar() {
    if (this.terminada) return;
    this.terminada = true; // desde ya, el tablero no admite más jugadas
    sonar('ganar');
    const segundos = this.reloj.detenerFinal();
    this.sel = -1;
    this.pintar();
    const dificultad = this.p.dificultad;
    const anteriores = (await this.ctx.partidas.resultados(ID).catch(() => []))
      .filter((r) => r.dificultad === dificultad && r.resultado === 'terminada');
    await this.ctx.partidas.cerrar(ID, 'terminada', {
      segundos,
      detalles: { pistas: this.p.pistas, errores: this.p.errores },
      partida: { dificultad, inicio: this.inicio, segundos },
    }).catch((e) => console.error('No se pudo guardar el resultado', e));
    const pesetas = await cobrarPartida(this.ctx.hucha, ID, this.p.pesetas);
    this.avisar('¡Todas las cuentas son correctas!');
    mostrarFlotante(this.raiz, tarjetaFinal({
      titulo: '¡Enhorabuena!',
      texto: `Nivel ${DIFICULTADES[dificultad].toLowerCase()} terminado en`,
      segundos,
      destacado: datoDestacado({ record: esRecord(segundos, anteriores), pistas: this.p.pistas }),
      pesetas,
      alOtraPartida: () => this.otraPartida(),
      alInicio: () => this.ctx.navegar(''),
    }));
  }

  /** v2.0: se ha llegado al límite de errores (como en el Sudoku). */
  async perder() {
    if (this.terminada) return;
    this.terminada = true;
    sonar('perder');
    const segundos = this.reloj.detenerFinal();
    this.sel = -1;
    this.pintar();
    const dificultad = this.p.dificultad;
    await this.ctx.partidas.cerrar(ID, 'perdida', {
      segundos,
      detalles: { pistas: this.p.pistas, errores: this.p.errores, limiteErrores: this.p.limiteErrores },
      partida: { dificultad, inicio: this.inicio, segundos },
    }).catch((e) => console.error('No se pudo guardar el resultado', e));
    const pesetas = await lineasPerdida(this.ctx.hucha, this.p.pesetas);
    mostrarFlotante(this.raiz, tarjetaFinal({
      titulo: 'Partida terminada',
      texto: `Has llegado a ${this.p.limiteErrores} errores, el límite que tienes en Ajustes.`,
      pesetas,
      alOtraPartida: () => this.otraPartida(),
      alInicio: () => this.ctx.navegar(''),
    }));
  }

  async otraPartida() {
    const eleccion = await elegirPartida(buscarJuego(ID), this.ctx);
    if (eleccion) this.ctx.jugar(ID, eleccion);
  }

  desmontar() {
    document.removeEventListener('visibilitychange', this.alCambiarVisibilidad);
    this.observador?.disconnect();
    this.reloj.parar();
    this.guardar();
    this.raiz?.remove();
  }
}

export default {
  id: ID,
  nombre: 'Cálculos cruzados',

  async montar(contenedor, ctx) {
    cargarEstilos();
    actual = new PartidaCalculos(contenedor, ctx);
    await actual.iniciar();
  },

  desmontar() {
    actual?.desmontar();
    actual = null;
  },

  guardar() {
    return actual?.guardar();
  },
};
