// Sudoku de sumas — interfaz común de juego (ESPECIFICACION.md §2.4 y §5.7).
// Une la lógica (reglas.js; el generador va en worker.js) con la pantalla y el guardado.
// La pantalla es la del Sudoku (§5.1) con los grupos: línea discontinua y suma en la esquina.
import { h, icono, barraJuego, ponerPrecio, lineaPartes, mostrarPago } from '../../core/ui.js';
import { botonAyuda, ayudaAbierta } from '../../core/ayuda.js';
import { AYUDA } from './ayuda.js';
import { cronometro } from '../../core/formato.js';
import { Reloj } from '../../core/reloj.js';
import { tarjetaFinal, datoDestacado, esRecord, mostrarFlotante, avisoFlotante } from '../../core/final.js';
import { pesetasDificultad, pagarEntrada, pagarAyudaEnPartida, cobrarPartida, lineasPerdida, lineaPesetas, lineaSaldo, avisoEntrada, textoPrecio } from '../../core/hucha.js';
import { DIFICULTADES, buscarJuego } from '../catalogo.js';
import { elegirPartida } from '../../pantallas/elegir-partida.js';
import { generarSumas } from './generador.js';
import { fila, columna, bloque } from '../../core/sudoku-base.js';
import * as R from './reglas.js';
import { sonar } from '../../core/sonido.js';

const ID = 'sumas';
const TITULO = 'Sudoku de sumas';
const TITULO_MIN = 22;   // px: el título se reduce hasta aquí si no cabe en una línea (§5.7)

function cargarEstilos() {
  if (document.getElementById('estilos-sumas')) return;
  document.head.append(h('link', { id: 'estilos-sumas', rel: 'stylesheet', href: 'js/juegos/sumas/sumas.css' }));
}

/**
 * Prepara un tablero en un Web Worker (en Experto puede tardar más de un segundo); si el
 * Worker no arranca, aquí mismo.
 */
function prepararTablero(dificultad) {
  return new Promise((resolver) => {
    let worker;
    try {
      worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    } catch {
      resolver(generarSumas(dificultad));
      return;
    }
    worker.addEventListener('message', (e) => { worker.terminate(); resolver(e.data); });
    worker.addEventListener('error', (e) => {
      console.error('No se pudo preparar el tablero en segundo plano', e);
      worker.terminate();
      resolver(generarSumas(dificultad));
    });
    worker.postMessage({ dificultad });
  });
}

let actual = null; // instancia montada

class PartidaSumas {
  constructor(contenedor, ctx) {
    this.ctx = ctx;
    this.contenedor = contenedor;
    this.sel = -1;
    this.modoNotas = false;
    this.pausada = false;
    this.terminada = false;
    this.reloj = new Reloj(0, () => this.pintarReloj());
    this.alCambiarVisibilidad = () => this.visibilidad();
    this.alPulsarTecla = (e) => this.tecla(e);
  }

  // ---------- Arranque ----------

  async iniciar() {
    const { ctx } = this;
    const raiz = h('div', { class: 'sumas juego-sumas' }, h('p', { class: 'sumas-preparando' }, 'Preparando el tablero…'));
    this.raiz = raiz;
    this.contenedor.append(raiz);

    let guardada = ctx.nueva ? null : await ctx.partidas.obtener(ID);
    if (!ctx.nueva && !guardada) {
      // Nada que reanudar (p. ej. se recargó tras terminar): volver a Inicio.
      ctx.navegar('');
      return;
    }
    if (guardada?.estado?.solucion) {
      this.p = guardada.estado;
      this.inicio = guardada.inicio;
      this.reloj.base = guardada.segundos || 0;
    } else {
      const dificultad = ctx.nueva?.dificultad || 'facil';
      const tablero = await prepararTablero(dificultad);
      if (actual !== this) return; // se salió mientras se preparaba
      // v2.0 (§4.5): con límite de errores es una apuesta; sin pesetas para la entrada, sin límite
      const limite = Number(ctx.ajustes.obtener('sumas.limiteErrores')) || 0;
      const pes = pesetasDificultad(dificultad, limite, limite ? await ctx.hucha.saldo() : 0);
      this.p = R.crearPartida({ ...tablero, limiteErrores: pes.limite });
      this.p.pesetas = pes;
      this.inicio = Date.now();
      await pagarEntrada(ctx.hucha, ID, pes);
      await this.guardar();
      this.aviso = avisoEntrada(pes);
    }
    // v2.0: lo que hay en la hucha, para la línea de la apuesta
    this.saldoHucha = await ctx.hucha?.saldo().catch(() => null);
    if (actual !== this) return; // se salió mientras se preparaba

    this.construir();
    this.pintar();
    this.arrancarReloj();
    document.addEventListener('visibilitychange', this.alCambiarVisibilidad);
    document.addEventListener('keydown', this.alPulsarTecla);
    if (this.aviso) {
      this.pararReloj();
      await avisoFlotante(this.raiz, this.aviso);
      this.arrancarReloj();
    }
    // Una partida guardada ya resuelta (p. ej. se cerró la app al terminar): cerrarla al abrir.
    if (R.resuelto(this.p)) this.terminar();
    else if (R.perdida(this.p)) this.perder();
  }

  // ---------- Pantalla ----------

  construir() {
    const { ctx } = this;
    this.mostrarReloj = ctx.ajustes.obtener('sumas.cronometro');

    this.tiempoEl = h('span', { class: 'barra-tiempo', role: 'timer', 'aria-label': 'Tiempo de juego',
      hidden: !this.mostrarReloj });
    this.pausaBtn = h('button', { type: 'button', class: 'boton-pausa', on: { click: () => this.alternarPausa() } });

    const cabecera = barraJuego({
      alInicio: () => ctx.navegar(''), titulo: TITULO, subtitulo: DIFICULTADES[this.p.dificultad],
      derecha: [this.tiempoEl, this.pausaBtn,
        botonAyuda({ ayuda: AYUDA, clase: 'juego-sumas', alAbrir: () => this.pararReloj(), alCerrar: () => this.visibilidad() })], clase: 'sumas-cabecera',
    });

    this.casillas = [];
    this.valores = [];
    const tablero = h('div', { class: 'sumas-tablero', role: 'group', 'aria-label': 'Tablero del Sudoku de sumas' });
    const grupoDe = new Array(81);
    this.p.grupos.forEach((g, k) => g.celdas.forEach((c) => { grupoDe[c] = k; }));
    for (let i = 0; i < 81; i++) {
      const f = fila(i), c = columna(i);
      const clases = ['sc'];
      if (c % 3 === 2 && c < 8) clases.push('borde-bloque-d');
      if (r3(f) && f < 8) clases.push('borde-bloque-a');
      if (c === 8) clases.push('ultima-columna');
      if (f === 8) clases.push('ultima-fila');
      const g = this.p.grupos[grupoDe[i]];
      const conSuma = g.celdas[0] === i;
      if (conSuma) clases.push('con-suma');
      const valor = h('span', { class: 'sc-valor' });
      const b = h('button', { type: 'button', class: clases.join(' '), on: { click: () => this.seleccionar(i) } },
        lineaDelGrupo(i, grupoDe),
        conSuma ? h('span', { class: 'sc-suma', 'aria-hidden': 'true' }, String(g.suma)) : null,
        valor);
      this.casillas.push(b);
      this.valores.push(valor);
      tablero.append(b);
    }
    this.tableroEl = tablero;

    const herramienta = (nombre, texto, accion) =>
      h('button', { type: 'button', class: 'herramienta', on: { click: accion } }, icono(nombre), texto);
    this.notasBtn = herramienta('notas', 'Notas: no', () => this.alternarNotas());
    this.notasBtn.setAttribute('aria-pressed', 'false');

    this.teclas = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) =>
      h('button', { type: 'button', class: 'sumas-tecla', 'aria-label': `Escribir ${n}`, on: { click: () => this.numero(n) } }, String(n)));

    // v1.9: con límite de errores, el contador va encima de los botones (en la barra no cabía)
    this.erroresEl = h('p', { class: 'contador-errores' });
    this.controles = h('div', { class: 'sumas-controles' },
      this.erroresEl,
      h('div', { class: 'sumas-herramientas' },
        herramienta('borrar', 'Borrar', () => this.accion(() => this.sel >= 0 && R.borrar(this.p, this.sel))),
        this.notasBtn,
        this.pistaBtn = herramienta('pista', 'Pista', () => this.accion(() => {
          const i = R.darPista(this.p, this.sel);
          if (i >= 0) { this.sel = i; this.pagarPista(); }   // también si con ella se termina
          return i >= 0;
        }, () => sonar('pista')))),
      h('div', { class: 'sumas-teclado' }, this.teclas));

    this.lateral = h('div', { class: 'sumas-lateral' }, this.controles);
    this.raiz.replaceChildren(cabecera, tablero, this.lateral);
    this.tituloEl = cabecera.querySelector('h1');
    // Al girar, al cambiar el tamaño del texto y cuando acaba de cargar la letra
    this.observador = new ResizeObserver(() => this.ajustarTitulo());
    this.observador.observe(cabecera);
    document.fonts?.ready.then(() => this.ajustarTitulo());
    ponerPrecio(this.pistaBtn, textoPrecio(this.p.pesetas));   // v2.0
  }

  pintar() {
    const { p, sel } = this;
    const ajustes = this.ctx.ajustes;
    const resaltarIguales = ajustes.obtener('sumas.resaltarIguales');
    const valorSel = sel >= 0 ? p.valores[sel] : 0;

    for (let i = 0; i < 81; i++) {
      const b = this.casillas[i];
      const caja = this.valores[i];
      const v = p.valores[i];
      const relacionada = sel >= 0 && i !== sel &&
        (fila(i) === fila(sel) || columna(i) === columna(sel) || bloque(i) === bloque(sel));
      b.classList.toggle('dada', R.esDado(p, i));
      b.classList.toggle('seleccionada', i === sel);
      b.classList.toggle('relacionada', relacionada);
      b.classList.toggle('mismo-numero', resaltarIguales && i !== sel && valorSel !== 0 && v === valorSel);
      b.classList.toggle('error', R.esError(p, i));   // v1.9: los errores siempre se marcan (decisión del usuario)

      let etiqueta = `Fila ${fila(i) + 1}, columna ${columna(i) + 1}, `;
      if (v) {
        caja.textContent = String(v);
        etiqueta += R.esDado(p, i) ? `${v}, número inicial` : String(v);
      } else if (p.notas[i]) {
        const notas = [];
        caja.replaceChildren(h('span', { class: 'sc-notas', 'aria-hidden': 'true' },
          [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
            const tiene = R.tieneNota(p, i, n);
            if (tiene) notas.push(n);
            return h('span', {}, tiene ? String(n) : '');
          })));
        etiqueta += `vacía, notas ${notas.join(' ')}`;
      } else {
        caja.textContent = '';
        etiqueta += 'vacía';
      }
      const g = R.grupoDe(p, i);
      etiqueta += `; grupo de ${g.celdas.length} ${g.celdas.length === 1 ? 'casilla que suma' : 'casillas que suman'} ${g.suma}`;
      if (i === sel) etiqueta += ', seleccionada';
      b.setAttribute('aria-label', etiqueta);
    }

    this.teclas.forEach((t, k) => t.classList.toggle('completa', R.numeroCompleto(p, k + 1)));
    this.notasBtn.setAttribute('aria-pressed', String(this.modoNotas));
    this.notasBtn.lastChild.textContent = this.modoNotas ? 'Notas: sí' : 'Notas: no';
    this.raiz.classList.toggle('modo-notas', this.modoNotas);
    this.raiz.classList.toggle('en-pausa', this.pausada);
    this.raiz.classList.toggle('terminada', this.terminada);
    this.pausaBtn.replaceChildren(...(this.pausada ? [icono('seguir'), 'Seguir'] : [icono('pausa', 2.4), 'Pausa']));
    this.pausaBtn.hidden = this.terminada;
    if (this.erroresEl) lineaPartes(this.erroresEl, this.textoErrores());
    // v2.0: con «En la hucha» la línea puede ocupar dos (texto Grande, vertical): el tablero cede ese alto
    this.raiz.classList.toggle('con-saldo', !!lineaSaldo(this.p.pesetas, this.saldoHucha));
    this.pintarReloj();
  }

  /**
   * «Sudoku de sumas» en una línea: si no cabe (vertical con texto Grande), letra más pequeña,
   * sin bajar de TITULO_MIN; la barra no crece (§5.7).
   */
  ajustarTitulo() {
    const t = this.tituloEl;
    if (!t) return;
    t.style.fontSize = '';
    let tamaño = parseFloat(getComputedStyle(t).fontSize);
    while (t.scrollWidth > t.clientWidth + 1 && tamaño > TITULO_MIN) {
      tamaño = Math.max(TITULO_MIN, tamaño - 1);
      t.style.fontSize = `${tamaño}px`;
    }
  }

  // ---------- Jugadas ----------

  seleccionar(i) {
    if (this.pausada || this.terminada) return;
    this.sel = i;
    this.pintar();
  }

  numero(n) {
    if (this.sel < 0) return;
    const i = this.sel;
    this.accion(() => (this.modoNotas ? R.alternarNota(this.p, i, n) : R.ponerNumero(this.p, i, n)), () => {
      if (this.modoNotas) return;
      // clic al poner; «toc» si está mal (v1.9: siempre); dos notas si completa algo
      const mal = this.p.valores[i] !== this.p.solucion[i];
      if (mal) sonar('error');
      else if (!mal && (R.unidadesCompletas(this.p, i) || R.grupoCompleto(this.p, i))) sonar('logro');
      else sonar('clic');
    });
  }

  alternarNotas() {
    if (this.pausada || this.terminada) return;
    this.modoNotas = !this.modoNotas;
    this.pintar();
  }

  /** Ejecuta una jugada; si cambió algo, repinta, guarda y comprueba si se ha terminado. */
  accion(fn, alHacer = null) {
    if (this.pausada || this.terminada) return;
    if (!fn()) return;
    this.pintar();
    if (R.resuelto(this.p)) this.terminar();
    else if (R.perdida(this.p)) this.perder();
    else { alHacer?.(); this.guardar(); }   // al resolverlo suena el final, no lo de la jugada
  }

  tecla(e) {
    if (this.pausada || this.terminada || ayudaAbierta() || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[1-9]$/.test(e.key)) { this.numero(Number(e.key)); e.preventDefault(); return; }
    if (e.key === 'Backspace' || e.key === 'Delete') {
      this.accion(() => this.sel >= 0 && R.borrar(this.p, this.sel));
      e.preventDefault();
      return;
    }
    const mover = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (mover) {
      const base = this.sel < 0 ? 40 : this.sel;
      const destino = base + mover;
      const mismaFila = Math.abs(mover) === 1 ? fila(destino) === fila(base) : true;
      if (destino >= 0 && destino < 81 && mismaFila) this.seleccionar(destino);
      e.preventDefault();
    }
  }

  // ---------- Tiempo ----------

  segundos() {
    return this.reloj.segundos();
  }

  arrancarReloj() {
    if (this.pausada || this.terminada) return;
    this.reloj.arrancar();
  }

  pararReloj() {
    this.reloj.parar();
  }

  pintarReloj() {
    if (this.tiempoEl && this.mostrarReloj) this.tiempoEl.textContent = cronometro(this.segundos());
  }

  alternarPausa() {
    if (this.terminada) return;
    this.pausada = !this.pausada;
    if (this.pausada) { this.pararReloj(); this.mostrarAvisoPausa(); this.guardar(); }
    else { this.avisoPausa?.remove(); this.arrancarReloj(); }
    this.pintar();
  }

  mostrarAvisoPausa() {
    // Flotando sobre el tablero (v1.8): nada cambia de sitio
    this.avisoPausa = mostrarFlotante(this.raiz, h('section', { class: 'tarjeta-final' },
      h('h2', {}, 'En pausa'),
      h('p', {}, 'El tiempo está parado.'),
      h('button', { type: 'button', class: 'boton boton-principal boton-grande boton-ancho',
        on: { click: () => this.alternarPausa() } }, 'Seguir jugando')));
  }

  visibilidad() {
    if (this.terminada) return;
    if (document.visibilityState === 'hidden') {
      this.pararReloj();
      this.guardar();
    } else if (!this.pausada && !ayudaAbierta()) {
      this.arrancarReloj();
    }
  }

  // ---------- Guardar y terminar ----------

  guardar() {
    if (!this.p || this.terminada) return Promise.resolve();
    const s = this.segundos();
    const { texto, progreso } = R.resumen(this.p);
    const detalle = this.ctx.ajustes.obtener('sumas.cronometro') ? `${texto} · ${cronometro(s)}` : texto;
    return this.ctx.partidas.guardar({
      juego: ID,
      dificultad: this.p.dificultad,
      inicio: this.inicio,
      segundos: Math.round(s),
      resumen: { titulo: `${TITULO} · ${DIFICULTADES[this.p.dificultad]}`, detalle, progreso },
      estado: this.p,
    }).catch((e) => console.error('No se pudo guardar la partida', e));
  }

  async terminar() {
    if (this.terminada) return;
    this.terminada = true; // desde ya, el tablero no admite más jugadas
    sonar('ganar');
    const segundos = this.reloj.detenerFinal(); // el reloj de arriba y el tiempo final coinciden
    this.sel = -1;
    this.pintar();
    const dificultad = this.p.dificultad;
    // Mejor tiempo anterior en esta dificultad (para el dato destacado)
    const anteriores = (await this.ctx.partidas.resultados(ID).catch(() => []))
      .filter((r) => r.dificultad === dificultad && r.resultado === 'terminada');
    const record = esRecord(segundos, anteriores);

    await this.ctx.partidas.cerrar(ID, 'terminada', {
      segundos,
      detalles: { pistas: this.p.pistas, errores: this.p.errores },
      partida: { dificultad, inicio: this.inicio, segundos },
    }).catch((e) => console.error('No se pudo guardar el resultado', e));
    const pesetas = await cobrarPartida(this.ctx.hucha, ID, this.p.pesetas);

    const aviso = tarjetaFinal({
      titulo: '¡Enhorabuena!',
      texto: `${TITULO} ${DIFICULTADES[dificultad].toLowerCase()} terminado en`,
      segundos,
      destacado: datoDestacado({ record, pistas: this.p.pistas }),
      pesetas,
      alOtraPartida: () => this.otraPartida(),
      alInicio: () => this.ctx.navegar(''),
    });
    mostrarFlotante(this.raiz, aviso);
  }

  /** v1.9: «Errores: 1 de 3» encima de los botones, solo con límite de errores. */
  textoErrores() {
    const limite = this.p.limiteErrores || 0;
    const errores = limite ? `Errores: ${Math.min(this.p.errores, limite)} de ${limite}` : '';
    return [lineaPesetas(this.p.pesetas), lineaSaldo(this.p.pesetas, this.saldoHucha), errores];   // v2.0: y las pesetas
  }

  /** v2.0: la pista cuesta pesetas (con apuesta, de la hucha; sin apuesta, baja el premio). */
  async pagarPista() {
    const pes = this.p.pesetas;
    const premioAntes = pes?.premio || 0;
    const pago = pagarAyudaEnPartida(this.ctx.hucha, ID, pes);
    this.pintar();
    if (pes && !pes.apuesta) mostrarPago(this.erroresEl, premioAntes - (pes.premio || 0), false);   // v2.1: baja el premio
    const pagado = await pago;
    if (pagado) {
      this.saldoHucha = await this.ctx.hucha.saldo().catch(() => null);
      this.pintar();
      mostrarPago(this.erroresEl, pagado, true);   // v2.1: el cerdito triste y el «−2»
      this.guardar();
    }
  }

  /** v1.9: se ha llegado al límite de errores. */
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
    document.removeEventListener('keydown', this.alPulsarTecla);
    this.observador?.disconnect();
    this.pararReloj();
    this.guardar(); // «Inicio» durante una partida guarda y sale sin preguntar
    this.raiz?.remove();
  }
}

const r3 = (f) => f % 3 === 2;

/**
 * Línea discontinua del grupo dentro de la casilla i: va a 3 px del borde por los lados que
 * dan a otro grupo y llega al borde por los que siguen en el mismo; en los rincones interiores,
 * un trocito para que la línea no se corte.
 */
function lineaDelGrupo(i, grupoDe) {
  const f = fila(i), c = columna(i), g = grupoDe[i];
  const mismo = (k) => grupoDe[k] === g;
  const arriba = f > 0 && mismo(i - 9), abajo = f < 8 && mismo(i + 9);
  const izq = c > 0 && mismo(i - 1), der = c < 8 && mismo(i + 1);
  const lados = [!arriba && 'a', !der && 'd', !abajo && 'b', !izq && 'i'].filter(Boolean).map((l) => `l-${l}`);
  const piezas = [h('span', { class: ['sc-linea', ...lados].join(' '), 'aria-hidden': 'true' })];
  const rincon = (cond, diag, clase) => {
    if (cond && !mismo(diag)) piezas.push(h('span', { class: `sc-rincon ${clase}`, 'aria-hidden': 'true' }));
  };
  rincon(arriba && izq, i - 10, 'r-ai');
  rincon(arriba && der, i - 8, 'r-ad');
  rincon(abajo && izq, i + 8, 'r-bi');
  rincon(abajo && der, i + 10, 'r-bd');
  return piezas;
}

export default {
  id: ID,
  nombre: TITULO,

  async montar(contenedor, ctx) {
    cargarEstilos();
    actual = new PartidaSumas(contenedor, ctx);
    await actual.iniciar();
  },

  desmontar() {
    actual?.desmontar();
    actual = null;
  },

  /** Guarda la partida ahora (p. ej. antes de actualizar la app). */
  guardar() {
    return actual?.guardar();
  },
};
