// Pantalla de Estadísticas (ESPECIFICACION.md §4.2; diseños Stats-*).
import { h, barraJuego, segmentado, dialogo, dibujo } from '../core/ui.js';
import { cerditoNormal, cerditoRoto } from '../core/cerdito.js';
import { resumenHucha, historicoHucha, pesetas, conSigno, textoConcepto, SALDO_INICIAL } from '../core/hucha.js';
import { calcularEstadisticas, esExito, historicoMeses } from '../core/estadisticas.js';
import { fechaRelativa, fechaLarga, numero, tiempo, duracionTexto } from '../core/formato.js';
import { DIFICULTADES, juegosDisponibles, buscarJuego } from '../juegos/catalogo.js';

// Juego elegido en el selector; se recuerda mientras la app esté abierta.
let juegoElegido = null;

const NOMBRE_RESULTADO = { terminada: 'Terminada', ganada: 'Ganada', abandonada: 'Abandonada', perdida: 'Perdida' };

function cifra(valor, etiqueta, pequena = false) {
  return h('div', { class: 'cifra' },
    h('span', { class: `cifra-valor cifras${pequena ? ' cifra-larga' : ''}` }, valor),
    h('span', { class: 'cifra-etiqueta' }, etiqueta));
}

function lista(titulo, filas, vacia) {
  return h('section', { class: 'bloque-lista' },
    h('h2', {}, titulo),
    h('div', { class: 'lista' }, filas.length ? filas : h('div', { class: 'lista-fila texto-2' }, vacia)));
}

// ---------- Histórico por meses (v2.0) ----------

const veces = (n, uno, varios) => (n === 1 ? `1 ${uno}` : `${numero(n)} ${varios}`);

/** «Histórico»: este mes y los tres anteriores; `derecha(fila)` da lo de la derecha de cada fila. */
function listaHistorico(filas, derecha) {
  const bloque = lista('Histórico', filas.map((f) => h('div', { class: 'lista-fila' },
    h('span', {}, f.etiqueta),
    h('span', { class: 'lista-derecha' }, ...[].concat(derecha(f))))), '');
  bloque.classList.add('bloque-historico');
  return bloque;
}

const sinDatos = (texto) => h('span', { class: 'texto-2' }, texto);

/** Estadísticas de un juego por niveles (Palabras): nivel alcanzado y palabras extra. */
function contenidoNiveles(juego, resultados) {
  const e = calcularEstadisticas(resultados, juego.id, new Date());
  const propias = resultados.filter((r) => r.juego === juego.id && r.resultado === 'terminada');
  const nivel = Math.max(0, ...propias.map((r) => r.detalles?.nivel || 0));
  const extras = propias.reduce((s, r) => s + (r.detalles?.extras || 0), 0);
  const cifras = h('section', { class: 'cifras-grid', 'aria-label': 'Resumen' },
    cifra(nivel ? numero(nivel) : '—', 'Último nivel completado'),
    cifra(numero(extras), 'Palabras extra'),
    cifra(e.racha === 1 ? '1 día' : `${numero(e.racha)} días`, 'Racha actual'),
    cifra(duracionTexto(e.tiempoTotal).replace(/(\d) (h|min)/g, '$1\u00a0$2'), 'Tiempo total', true));
  const ultimas = e.ultimas.map((r) => h('div', { class: 'lista-fila' },
    h('span', {}, `${fechaRelativa(new Date(r.fin))} · Nivel ${numero(r.detalles?.nivel || 0)}`),
    h('span', { class: 'lista-derecha' },
      h('span', { class: 'negrita cifras' }, tiempo(r.duracionSeg)),
      h('span', { class: 'resultado-exito' }, juego.resultados?.[r.resultado] || NOMBRE_RESULTADO[r.resultado]))));
  const historico = listaHistorico(historicoMeses(resultados, juego.id), (f) => (f.jugadas
    ? [h('span', { class: 'texto-2' }, veces(f.jugadas, 'nivel', 'niveles')), h('span', { class: 'negrita cifras' }, duracionTexto(f.segundos))]
    : sinDatos('Sin niveles')));
  return h('div', { class: 'estadisticas-cuerpo' },
    cifras,
    historico,
    h('div', { class: 'estadisticas-listas' },
      lista('Últimos niveles', ultimas, 'Aún no has completado ningún nivel.')));
}

const NIVEL_RUMMY = { principiante: 'Principiante', intermedio: 'Intermedio', experto: 'Experto' };

/** Estadísticas del Rummy: partidas ganadas por cada jugador y puntos (ESPECIFICACION.md §4.2). */
function contenidoRummy(juego, resultados) {
  const e = calcularEstadisticas(resultados, juego.id, new Date());
  const propias = resultados.filter((r) => r.juego === juego.id && r.detalles?.nombres);
  // Por puesto en la mesa (v2.1: los rivales se llaman ahora Kira, Toby y Milo; las partidas
  // de antes guardaron Lola, Paco y Carmen, que ocupaban los mismos puestos)
  const nombres = ['Tú', 'Kira', 'Toby', 'Milo'];
  const ganadas = nombres.map((_, i) => propias.filter((r) => r.detalles.ganador === i).length);
  const puntos = nombres.map((_, i) => propias.reduce((s, r) => s + (r.detalles.puntos?.[i] || 0), 0));
  const signo = (n) => `${n > 0 ? '+' : ''}${numero(n)}`;

  const cifras = h('section', { class: 'cifras-grid', 'aria-label': 'Resumen' },
    cifra(numero(e.jugadas), 'Partidas jugadas'),
    cifra(numero(e.exitos), 'Partidas ganadas'),
    cifra(e.racha === 1 ? '1 día' : `${numero(e.racha)} días`, 'Racha actual'),
    cifra(duracionTexto(e.tiempoTotal).replace(/(\d) (h|min)/g, '$1\u00a0$2'), 'Tiempo total', true));
  const porJugador = nombres.map((n, i) => h('div', { class: 'lista-fila' },
    h('span', { class: i === 0 ? 'negrita' : null }, n),
    h('span', { class: 'lista-derecha' },
      h('span', {}, ganadas[i] === 1 ? '1 ganada' : `${numero(ganadas[i])} ganadas`),
      h('span', { class: 'negrita cifras' }, `${signo(puntos[i])} puntos`))));
  const ultimas = e.ultimas.map((r) => {
    const ganador = r.detalles?.nombres ? nombres[r.detalles.ganador] : null;
    return h('div', { class: 'lista-fila' },
      h('span', {}, [fechaRelativa(new Date(r.fin)), NIVEL_RUMMY[r.detalles?.nivel]].filter(Boolean).join(' · ')),
      h('span', { class: 'lista-derecha' },
        h('span', { class: 'negrita cifras' }, tiempo(r.duracionSeg)),
        h('span', { class: esExito(r) ? 'resultado-exito' : 'texto-2' },
          esExito(r) ? 'Ganada' : ganador ? `Ganó ${ganador}` : 'Perdida')));
  });
  const historico = listaHistorico(historicoMeses(resultados, juego.id), (f) => (f.jugadas
    ? [h('span', { class: 'texto-2' }, `${veces(f.jugadas, 'partida', 'partidas')}, ${veces(f.exitos, 'ganada', 'ganadas')}`),
      h('span', { class: 'negrita cifras' }, `${signo(f.puntos)} puntos`)]
    : sinDatos('Sin partidas')));
  return h('div', { class: 'estadisticas-cuerpo' },
    cifras,
    historico,
    h('div', { class: 'estadisticas-listas' },
      lista('Por jugador', propias.length ? porJugador : [], 'Aún no has jugado ninguna partida.'),
      lista('Últimas partidas', ultimas, 'Aún no has jugado ninguna partida.')));
}

/**
 * v2.0 (§4.5): la Hucha. Lo que hay, desde cuándo, lo ganado y perdido en cada juego, los
 * últimos movimientos y «Volver a 100 pesetas».
 */
function contenidoHucha({ movimientos, desde }, alEmpezarDeCero) {
  const juegos = juegosDisponibles();
  const { saldo, maximo, ganado, perdido, porJuego, ultimos } = resumenHucha(movimientos, juegos.map((j) => j.id));
  const cifras = h('section', { class: 'cifras-grid', 'aria-label': 'Resumen' },
    cifra(numero(saldo), saldo === 1 ? 'Peseta en la hucha' : 'Pesetas en la hucha'),
    cifra(numero(maximo), 'Lo más que ha tenido'),
    cifra(conSigno(ganado), 'Ganado'),
    cifra(conSigno(-perdido), 'Perdido'));
  const fila = (juego) => {
    const r = porJuego[juego.id];
    return h('div', { class: 'lista-fila' },
      h('span', {}, juego.nombreCorto),
      // Una sola cifra: lo que ha dejado ese juego (lo ganado y lo perdido ya están en las cajas)
      r.ganado || r.perdido
        ? h('span', { class: 'negrita cifras' }, conSigno(r.total))
        : sinDatos('Sin movimientos'));
  };
  const movs = ultimos.map((m) => h('div', { class: 'lista-fila' },
    h('span', {}, [fechaRelativa(new Date(m.fecha)), buscarJuego(m.juego)?.nombreCorto, textoConcepto(m.concepto, m.veces)].filter(Boolean).join(' · ')),
    h('span', { class: `negrita cifras${m.importe > 0 ? ' resultado-exito' : ''}` }, conSigno(m.importe))));
  return h('div', { class: 'estadisticas-cuerpo hucha' },
    h('div', { class: 'hucha-resumen' },
      cifras,
      // v2.1: el cerdito a la izquierda (con 0 pesetas, la hucha rota)
      h('div', { class: 'hucha-desde-fila' },
        dibujo(saldo > 0 ? cerditoNormal() : cerditoRoto(), 'hucha-cerdito'),
        h('div', { class: 'hucha-desde-textos' },
          h('p', { class: 'hucha-desde' }, `Desde el ${fechaLarga(new Date(desde))}.`),
          h('button', { type: 'button', class: 'boton boton-secundario hucha-cero', on: { click: alEmpezarDeCero } }, `Volver a ${pesetas(SALDO_INICIAL)}`)))),
    listaHistorico(historicoHucha(movimientos), (f) => (f.ganado || f.perdido
      ? h('span', { class: 'negrita cifras' }, conSigno(f.total))
      : sinDatos('Sin movimientos'))),
    h('div', { class: 'estadisticas-listas' },
      lista('Por juego', juegos.map(fila), ''),
      lista('Últimos movimientos', movs, 'Aún no se ha ganado ni perdido nada.')));
}

function contenido(juego, resultados) {
  if (juego.porNiveles) return contenidoNiveles(juego, resultados);
  if (juego.estadisticasRummy) return contenidoRummy(juego, resultados);
  const e = calcularEstadisticas(resultados, juego.id, new Date());

  const cifras = h('section', { class: 'cifras-grid', 'aria-label': 'Resumen' },
    cifra(numero(e.jugadas), 'Partidas jugadas'),
    cifra(numero(e.exitos), juego.exito === 'ganadas' ? 'Partidas ganadas' : 'Partidas terminadas'),
    cifra(e.racha === 1 ? '1 día' : `${numero(e.racha)} días`, 'Racha actual'),
    // Espacio duro entre número y unidad: si no cabe, salta entre «12 h» y «30 min».
    cifra(duracionTexto(e.tiempoTotal).replace(/(\d) (h|min)/g, '$1\u00a0$2'), 'Tiempo total', true));

  const dificultades = juego.dificultades.length ? juego.dificultades : ['unica'];
  const mejores = dificultades.map((dif) => {
    const t = e.mejorTiempo[dif];
    return h('div', { class: 'lista-fila' },
      h('span', {}, DIFICULTADES[dif] || 'Partida más rápida'),
      t === undefined
        ? h('span', { class: 'texto-2' }, 'Sin partidas')
        : h('span', { class: 'negrita cifras' }, tiempo(t)));
  });

  const ultimas = e.ultimas.map((r) => h('div', { class: 'lista-fila' },
    h('span', {}, [fechaRelativa(new Date(r.fin)), r.dificultad ? DIFICULTADES[r.dificultad] : null]
      .filter(Boolean).join(' · ')),
    h('span', { class: 'lista-derecha' },
      h('span', { class: 'negrita cifras' }, tiempo(r.duracionSeg)),
      h('span', { class: esExito(r) ? 'resultado-exito' : 'texto-2' },
        juego.resultados?.[r.resultado] || NOMBRE_RESULTADO[r.resultado] || r.resultado))));

  const exito = juego.exito === 'ganadas' ? ['ganada', 'ganadas'] : ['terminada', 'terminadas'];
  const historico = listaHistorico(historicoMeses(resultados, juego.id), (f) => (f.jugadas
    ? [h('span', { class: 'texto-2' }, `${veces(f.jugadas, 'partida', 'partidas')}, ${veces(f.exitos, ...exito)}`),
      h('span', { class: 'negrita cifras' }, duracionTexto(f.segundos))]
    : sinDatos('Sin partidas')));
  return h('div', { class: 'estadisticas-cuerpo' },
    cifras,
    historico,
    h('div', { class: 'estadisticas-listas' },
      lista('Mejor tiempo', mejores, 'Sin partidas'),
      lista('Últimas partidas', ultimas, 'Aún no has jugado ninguna partida.')));
}

export async function montar(contenedor, { navegar, partidas, hucha, subruta }) {
  const disponibles = juegosDisponibles();
  if (subruta === 'hucha' && hucha) juegoElegido = 'hucha';   // v2.0: desde Inicio
  if (!juegoElegido || !(disponibles.some((j) => j.id === juegoElegido) || (juegoElegido === 'hucha' && hucha))) {
    juegoElegido = hucha ? 'hucha' : disponibles[0].id;   // v2.0: la Hucha, la primera
  }

  const resultados = await partidas.resultados();
  const titulo = h('h1', {});
  const zona = h('div', { class: 'estadisticas-zona' });
  const datosHucha = async () => ({ movimientos: await hucha.movimientos(), desde: await hucha.desde() });
  let datos = hucha ? await datosHucha().catch((e) => { console.error(e); return { movimientos: [], desde: Date.now() }; }) : null;

  const empezarDeCero = async () => {
    const si = await dialogo({
      titulo: `Volver a ${pesetas(SALDO_INICIAL)}`,
      contenido: (cerrar) => h('div', { class: 'dialogo-cuerpo' },
        h('p', { class: 'dialogo-pesetas' }, [`La hucha vuelve a tener ${pesetas(SALDO_INICIAL)}.`, h('br'), 'Se borra todo lo ganado y lo perdido.']),
        h('div', { class: 'dialogo-botones' },
          h('button', { type: 'button', class: 'boton boton-principal', on: { click: () => cerrar(true) } }, `Volver a ${pesetas(SALDO_INICIAL)}`),
          h('button', { type: 'button', class: 'boton boton-secundario', on: { click: () => cerrar(false) } }, 'Cancelar'))),
    });
    if (!si) return;
    await hucha.empezarDeCero();
    datos = await datosHucha();
    pintar();
  };

  const pintar = () => {
    if (juegoElegido === 'hucha') {
      titulo.textContent = 'Estadísticas';
      zona.replaceChildren(contenidoHucha(datos, empezarDeCero));
      return;
    }
    const juego = buscarJuego(juegoElegido);
    // Con un solo juego no hay selector: el nombre va en el título.
    titulo.textContent = disponibles.length > 1 ? 'Estadísticas' : `Estadísticas · ${juego.nombre}`;
    zona.replaceChildren(contenido(juego, resultados));
  };

  const opciones = disponibles.map((j) => ({ valor: j.id, texto: j.nombreCorto, clase: `juego-${j.id}` }));
  if (hucha) opciones.unshift({ valor: 'hucha', texto: 'Hucha', clase: 'opcion-hucha' });   // v2.0: la primera
  const selector = opciones.length > 1
    ? segmentado('Juego', opciones, juegoElegido, (id) => { juegoElegido = id; pintar(); })
    : null;
  selector?.classList.add('selector-juego');

  pintar();
  contenedor.append(h('div', { class: 'pantalla estadisticas' },
    barraJuego({ alInicio: () => navegar(''), titulo, clase: 'barra-neutra' }),
    selector,
    zona));
}
