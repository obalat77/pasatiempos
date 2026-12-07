// Parejas de números — interfaz común de juego (ESPECIFICACION.md §2.4 y §5.3).
import { h, icono, barraJuego, ponerPrecio, lineaPartes, pintarMarcador, mostrarPago, botonPausa } from '../../core/ui.js';
import { botonAyuda, ayudaAbierta } from '../../core/ayuda.js';
import { AYUDA } from './ayuda.js';
import { cronometro } from '../../core/formato.js';
import { Reloj } from '../../core/reloj.js';
import { tarjetaFinal, datoDestacado, esRecord, mostrarFlotante, avisoFlotante, tarjetaPausa } from '../../core/final.js';
import { pesetasParejas, pagarEntrada, pagarAyudaEnPartida, cobrarPartida, lineasPerdida, datosMarcador, avisoEntrada, textoPrecio } from '../../core/hucha.js';
import { buscarJuego } from '../catalogo.js';
import { elegirPartida } from '../../pantallas/elegir-partida.js';
import * as R from './reglas.js';
import { sonar } from '../../core/sonido.js';

const ID = 'parejas';
const FILAS_MINIMAS = 8; // el tablero siempre muestra al menos 8 filas, como en el diseño

const INSTRUCCION = () => [
  'Toca dos números ', h('strong', {}, 'iguales'), ' o que ', h('strong', {}, 'sumen 10'), '.',
];

const MOTIVOS = {
  numeros: 'Esos dos no son iguales ni suman 10.',
  conexion: 'Esos dos no están seguidos: hay números en medio.',
};

function cargarEstilos() {
  if (document.getElementById('estilos-parejas')) return;
  document.head.append(h('link', { id: 'estilos-parejas', rel: 'stylesheet', href: 'js/juegos/parejas/parejas.css' }));
}

let actual = null;

class PartidaParejas {
  constructor(contenedor, ctx) {
    this.ctx = ctx;
    this.contenedor = contenedor;
    this.sel = -1;
    this.pistaMarcada = null;     // [i, j] o 'añadir'
    this.terminada = false;
    this.reloj = new Reloj(0, () => this.pintarReloj());
    this.alCambiarVisibilidad = () => this.visibilidad();
  }

  async iniciar() {
    const { ctx } = this;
    this.raiz = h('div', { class: 'parejas juego-parejas' }, h('p', { class: 'parejas-preparando' }, 'Preparando el tablero…'));
    this.contenedor.append(this.raiz);

    const guardada = ctx.nueva ? null : await ctx.partidas.obtener(ID);
    if (!ctx.nueva && !guardada?.estado?.valores) { ctx.navegar(''); return; }
    if (guardada) {
      this.p = guardada.estado;
      this.inicio = guardada.inicio;
      this.reloj.base = guardada.segundos || 0;
    } else {
      this.p = R.crearPartida(R.generarTablero());
      // v2.0 (§4.5): Parejas siempre es una apuesta (si hay pesetas para la entrada)
      this.p.pesetas = pesetasParejas(await ctx.hucha.saldo());
      this.inicio = Date.now();
      await pagarEntrada(ctx.hucha, ID, this.p.pesetas);
      await this.guardar();
      this.aviso = avisoEntrada(this.p.pesetas, 'Si dejas el tablero vacío');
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
    // Una partida guardada podría haberse quedado ya sin jugadas: cerrarla al abrir.
    const estado = R.estado(this.p);
    if (estado === 'ganada') this.terminar('ganada');
    else if (estado === 'sin-jugadas') this.terminar('perdida');
  }

  // ---------- Pantalla ----------

  construir() {
    this.quedanEl = h('span', {});
    this.tiempoEl = h('span', { class: 'barra-tiempo', role: 'timer', 'aria-label': 'Tiempo de juego' });
    this.pausaBtn = botonPausa(() => this.pausar());   // v2.1: con pausa, como el Sudoku
    const cabecera = barraJuego({
      alInicio: () => this.ctx.navegar(''), titulo: 'Parejas de números', subtitulo: this.quedanEl,
      derecha: [this.tiempoEl, this.pausaBtn,
        botonAyuda({ ayuda: AYUDA, clase: 'juego-parejas', alAbrir: () => this.reloj.parar(), alCerrar: () => this.visibilidad() })], clase: 'parejas-cabecera',
    });

    this.instruccion = h('p', { class: 'parejas-instruccion', 'aria-live': 'polite' }, INSTRUCCION());

    this.rejilla = h('div', { class: 'parejas-rejilla', role: 'group', 'aria-label': 'Tablero de números' });
    this.tablero = h('div', { class: 'parejas-tablero' }, this.rejilla);

    const herramienta = (nombre, texto, accion) =>
      h('button', { type: 'button', class: 'herramienta', on: { click: accion } }, icono(nombre), texto);
    this.quedanAñadirV = h('span', { class: 'quedan-añadir solo-vertical' });
    this.quedanAñadirH = h('span', { class: 'quedan-añadir solo-horizontal' });
    this.añadirBtn = h('button', { type: 'button', class: 'herramienta boton-añadir', on: { click: () => this.añadir() } },
      h('span', {}, 'Añadir números'), this.quedanAñadirV, this.quedanAñadirH);
    this.controles = h('div', { class: 'parejas-controles' },
      herramienta('deshacer', 'Deshacer', () => this.deshacer()),
      this.pistaBtn = herramienta('pista', 'Pista', () => this.pista()),
      this.añadirBtn);

    // v2.0: «Apuesta: 20 pesetas»
    this.pesetasEl = h('p', { class: 'contador-errores parejas-pesetas' });
    this.lateral = h('div', { class: 'parejas-lateral' },
      this.instruccion, h('div', { class: 'parejas-abajo' }, this.pesetasEl, this.controles));   // v2.0: la línea de las pesetas, encima de los botones
    this.raiz.replaceChildren(cabecera, this.tablero, this.lateral);
    ponerPrecio(this.pistaBtn, textoPrecio(this.p.pesetas));
  }

  pintar() {
    if (this.pausaBtn) this.pausaBtn.hidden = !!this.terminada;
    const { p } = this;
    const total = Math.max(FILAS_MINIMAS * R.COLUMNAS, Math.ceil(p.valores.length / R.COLUMNAS) * R.COLUMNAS);
    const marcadas = Array.isArray(this.pistaMarcada) ? this.pistaMarcada : [];
    const celdas = [];
    for (let i = 0; i < total; i++) {
      if (i >= p.valores.length) {
        celdas.push(h('div', { class: 'celda', 'aria-hidden': 'true' }));
        continue;
      }
      const v = p.valores[i];
      const quitada = p.quitadas[i];
      const clases = ['celda'];
      if (quitada) clases.push('quitada');
      if (i === this.sel) clases.push('seleccionada');
      if (marcadas.includes(i)) clases.push('pista');
      const etiqueta = `Fila ${Math.floor(i / 9) + 1}, columna ${(i % 9) + 1}, ${v}`
        + (quitada ? ', ya emparejado' : '') + (i === this.sel ? ', seleccionado' : '')
        + (marcadas.includes(i) ? ', pareja sugerida' : '');
      celdas.push(h('button', {
        type: 'button', class: clases.join(' '), 'aria-label': etiqueta,
        'aria-disabled': quitada ? 'true' : null,
        on: { click: () => this.tocar(i) },
      }, String(v)));
    }
    this.rejilla.replaceChildren(...celdas);

    const { texto } = R.resumen(p);
    this.quedanEl.textContent = texto;
    // v2.0: y lo que cuesta («Quedan 4 · 2 pesetas»)
    const precio = textoPrecio(p.pesetas, 'añadir');
    lineaPartes(this.quedanAñadirV, [`Quedan ${p.añadidosRestantes}`, precio]);
    this.quedanAñadirH.textContent = `(quedan ${p.añadidosRestantes})`;
    this.añadirBtn.classList.toggle('con-precio', !!precio);   // en horizontal, en dos líneas como en vertical
    pintarMarcador(this.pesetasEl, this.marcador());
    this.añadirBtn.disabled = p.añadidosRestantes <= 0 || this.terminada;
    this.añadirBtn.setAttribute('aria-label', `Añadir números, quedan ${p.añadidosRestantes}`);
    this.añadirBtn.classList.toggle('pista', this.pistaMarcada === 'añadir');
    this.pintarReloj();
  }

  pintarReloj() {
    if (this.tiempoEl) this.tiempoEl.textContent = cronometro(this.reloj.segundos());
  }

  avisar(texto) {
    if (texto) {
      this.instruccion.textContent = texto;
      this.instruccion.classList.add('aviso');
    } else {
      this.instruccion.replaceChildren(...INSTRUCCION());
      this.instruccion.classList.remove('aviso');
    }
  }

  // ---------- Jugadas ----------

  tocar(i) {
    if (this.terminada || this.p.quitadas[i]) return;
    if (this.sel === -1 || this.sel === i) {
      this.sel = this.sel === i ? -1 : i;
      this.avisar(null);
      this.pintar();
      return;
    }
    const motivo = R.motivoNoPareja(this.p, this.sel, i);
    if (motivo) {
      // Aviso suave; queda seleccionado el segundo número.
      sonar('error');
      this.sel = i;
      this.avisar(MOTIVOS[motivo] || null);
      this.pintar();
      return;
    }
    const antes = this.p.valores.length;
    R.emparejar(this.p, this.sel, i);
    // v1.8: «pop» al quitar la pareja; si se va una fila entera, el barrido (salvo si la partida
    // termina: entonces suena solo el final)
    if (R.estado(this.p) === 'jugando') sonar(this.p.valores.length < antes ? 'barrido' : 'pop');
    this.despuesDeJugar();
  }

  añadir() {
    if (this.terminada || !R.añadirNumeros(this.p)) return;
    this.pagar('añadir');   // v2.0: cuesta pesetas (deshacer no las devuelve)
    if (R.estado(this.p) === 'jugando') sonar('cascada');
    this.despuesDeJugar();
    this.tablero.scrollTop = this.tablero.scrollHeight; // que se vean los números nuevos
  }

  deshacer() {
    if (this.terminada || !R.deshacer(this.p)) return;
    this.despuesDeJugar();
  }

  pista() {
    if (this.terminada) return;
    const yaMarcada = this.pistaMarcada;
    const pista = R.darPista(this.p);
    // v2.0: volver a tocar «Pista» con la pareja ya marcada no cobra otra vez
    if (pista) { sonar('pista'); if (!yaMarcada) this.pagar('pista'); }
    this.pistaMarcada = pista;
    this.sel = -1;
    if (pista === 'añadir') this.avisar('No quedan parejas a la vista. Toca «Añadir números».');
    else this.avisar('Te marco una pareja: tócala para quitarla.');
    this.pintar();
    if (Array.isArray(pista)) {
      this.rejilla.children[pista[0]]?.scrollIntoView({ block: 'nearest' });
    }
    this.guardar();
  }

  /** v2.1 (§4.5): la zona de las pesetas: la hucha y lo que se gana si dejas el tablero vacío. */
  marcador() {
    return datosMarcador(this.p.pesetas, this.saldoHucha, { ganar: 'si dejas el tablero vacío' });
  }

  /** v2.0: una pista o «Añadir números» con apuesta se paga de la hucha. */
  async pagar(que) {
    const pagado = await pagarAyudaEnPartida(this.ctx.hucha, ID, this.p.pesetas, que);
    if (pagado) {
      this.saldoHucha = await this.ctx.hucha.saldo().catch(() => null);
      // Solo la línea de las pesetas: pintar todo quitaría la pareja marcada por la pista
      pintarMarcador(this.pesetasEl, this.marcador());
      mostrarPago(this.pesetasEl, pagado, true);   // v2.1: el cerdito triste y el «−2»
      this.guardar();
    }
  }

  despuesDeJugar() {
    this.sel = -1;
    this.pistaMarcada = null;
    this.avisar(null);
    this.pintar();
    const estado = R.estado(this.p);
    if (estado === 'ganada') this.terminar('ganada');
    else if (estado === 'sin-jugadas') this.terminar('perdida');
    else this.guardar();
  }

  visibilidad() {
    if (this.terminada) return;
    if (document.visibilityState === 'hidden') { this.reloj.parar(); this.guardar(); }
    else if (!ayudaAbierta() && !this.pausada) this.reloj.arrancar();
  }

  // ---------- Pausa (v2.1) ----------

  /** Para el reloj y tapa el tablero con la tarjeta «En pausa» (como en el Sudoku). */
  pausar() {
    if (this.terminada || this.pausada) return;
    this.pausada = true;
    this.reloj.parar();
    this.raiz.classList.add('en-pausa');
    this.guardar();
    this.avisoPausa = mostrarFlotante(this.raiz, tarjetaPausa(() => this.seguir()));
  }

  seguir() {
    this.pausada = false;
    this.avisoPausa?.remove();
    this.raiz.classList.remove('en-pausa');
    if (!ayudaAbierta()) this.reloj.arrancar();
  }

  // ---------- Guardar y terminar ----------

  guardar() {
    if (!this.p || this.terminada) return Promise.resolve();
    const s = this.reloj.segundos();
    const quedan = R.quedan(this.p);
    const quitados = this.p.parejas * 2;
    return this.ctx.partidas.guardar({
      juego: ID,
      dificultad: null,
      inicio: this.inicio,
      segundos: Math.round(s),
      resumen: {
        titulo: 'Parejas de números',
        detalle: `${R.resumen(this.p).texto} · ${cronometro(s)}`,
        progreso: quitados / Math.max(1, quitados + quedan),
      },
      estado: this.p,
    }).catch((e) => console.error('No se pudo guardar la partida', e));
  }

  async terminar(resultado) {
    if (this.terminada) return;
    this.terminada = true; // desde ya, el tablero no admite más jugadas
    sonar(resultado === 'ganada' ? 'ganar' : 'perder');
    const segundos = this.reloj.detenerFinal();
    this.pintar();
    const anteriores = (await this.ctx.partidas.resultados(ID).catch(() => [])).filter((r) => r.resultado === 'ganada');
    const record = resultado === 'ganada' && esRecord(segundos, anteriores);
    const quedaban = R.quedan(this.p);
    await this.ctx.partidas.cerrar(ID, resultado, {
      segundos,
      detalles: {
        pistas: this.p.pistas,
        parejas: this.p.parejas,
        añadidos: R.AÑADIDOS_POR_PARTIDA - this.p.añadidosRestantes,
        quedaban,
      },
      partida: { dificultad: null, inicio: this.inicio, segundos },
    }).catch((e) => console.error('No se pudo guardar el resultado', e));
    let pesetas = resultado === 'ganada'
      ? await cobrarPartida(this.ctx.hucha, ID, this.p.pesetas)
      : await lineasPerdida(this.ctx.hucha, this.p.pesetas);
    pesetas = await this.ctx.reto?.alTerminar(this.ctx.hucha, ID, resultado, pesetas) ?? pesetas;   // v2.1: reto de hoy

    const opciones = { alOtraPartida: () => this.otraPartida(), alInicio: () => this.ctx.navegar(''), pesetas };
    const tarjeta = resultado === 'ganada'
      ? tarjetaFinal({ ...opciones, titulo: '¡Enhorabuena!', texto: 'Has dejado el tablero vacío en', segundos,
          destacado: datoDestacado({ record, pistas: this.p.pistas }) })
      : tarjetaFinal({ ...opciones, titulo: 'No quedan jugadas',
          texto: `Ya no hay parejas ni números para añadir. Quedaban ${quedaban === 1 ? '1 número' : `${quedaban} números`}.`,
          destacado: this.p.parejas === 1 ? 'Has quitado 1 pareja' : `Has quitado ${this.p.parejas} parejas` });
    this.avisar(resultado === 'ganada' ? '¡Tablero vacío!' : 'Partida terminada.');
    mostrarFlotante(this.raiz, tarjeta);
  }

  async otraPartida() {
    const eleccion = await elegirPartida(buscarJuego(ID), this.ctx);
    if (eleccion) this.ctx.jugar(ID, eleccion);
  }

  desmontar() {
    document.removeEventListener('visibilitychange', this.alCambiarVisibilidad);
    this.reloj.parar();
    this.guardar(); // «Inicio» durante una partida guarda y sale sin preguntar
    this.raiz?.remove();
  }
}

export default {
  id: ID,
  nombre: 'Parejas de números',

  async montar(contenedor, ctx) {
    cargarEstilos();
    actual = new PartidaParejas(contenedor, ctx);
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
