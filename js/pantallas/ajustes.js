// Pantalla de Ajustes (ESPECIFICACION.md §4.3; diseños Settings-*).
// Solo se muestran las secciones de los juegos disponibles.
// La copia de seguridad se añade en el paso 6.
import { h, barraJuego, segmentado, siNo } from '../core/ui.js';
import { buscarJuego } from '../juegos/catalogo.js';
import { VERSION } from '../version.js';

const disponible = (id) => buscarJuego(id)?.disponible;

export function montar(contenedor, { ajustes, navegar }) {
  const opcion = (clave, etiqueta, opciones) =>
    segmentado(etiqueta, opciones, ajustes.obtener(clave), (v) => ajustes.cambiar(clave, v));
  // v1.8: los ajustes de sí o no, como los demás: el nombre en negrita y debajo «Sí | No»
  // (para el lector de pantalla, con el nombre del juego delante)
  const siNoDe = (clave, texto, juego) =>
    grupo(texto, siNo(`${juego}: ${texto.toLowerCase()}`, ajustes.obtener(clave), (v) => ajustes.cambiar(clave, v)));
  // v1.8: cada tarjeta lleva su título («Generales», «Sudoku», «Rummy»…) y dentro, cada ajuste
  // con su nombre corto («Nivel de los rivales»; para el lector de pantalla, con el del juego delante)
  const seccion = (titulo, orden, clase, ...hijos) =>
    h('section', { class: `tarjeta seccion-ajustes ${clase}`, style: { order: orden } },
      h('h2', { class: 'titulo-seccion' }, titulo), ...hijos);
  const grupo = (nombre, control) => h('div', { class: 'grupo-ajuste' }, h('h3', {}, nombre), control);
  // v1.9: al llegar al límite, la partida se pierde (vale para las partidas nuevas)
  const limiteErrores = (juego, nombre) => grupo('Límite de errores', opcion(`${juego}.limiteErrores`, `${nombre}: límite de errores`, [
    { valor: 'no', texto: 'Ninguno' },
    { valor: '3', texto: '3' },
    { valor: '5', texto: '5' },
  ]));

  const generales = seccion('Generales', 1, 'seccion-generales',
    h('div', { class: 'generales-grupos' },
      grupo('Tema', opcion('tema', 'Tema', [
        { valor: 'claro', texto: 'Claro' },
        { valor: 'oscuro', texto: 'Oscuro' },
        { valor: 'auto', texto: 'Automático' },
      ])),
      grupo('Tamaño del texto', opcion('texto', 'Tamaño del texto', [
        { valor: 'normal', texto: 'Normal' },
        { valor: 'grande', texto: 'Grande', clase: 'texto-grande' },
      ])),
      // v1.8: Sonido, como un grupo más (título y debajo «Sí | No»), en la misma fila que Tema y
      // Tamaño del texto en horizontal
      grupo('Sonido', siNo('Sonido', ajustes.obtener('sonido'), (v) => ajustes.cambiar('sonido', v)))));

  const sudoku = disponible('sudoku') && seccion('Sudoku', 2, '',
    siNoDe('sudoku.marcarErrores', 'Marcar errores en rojo', 'Sudoku'),
    siNoDe('sudoku.cronometro', 'Mostrar cronómetro', 'Sudoku'),
    siNoDe('sudoku.resaltarIguales', 'Resaltar números iguales', 'Sudoku'),
    limiteErrores('sudoku', 'Sudoku'));

  const sumas = disponible('sumas') && seccion('Sudoku de sumas', 2, '',
    siNoDe('sumas.marcarErrores', 'Marcar errores en rojo', 'Sudoku de sumas'),
    siNoDe('sumas.cronometro', 'Mostrar cronómetro', 'Sudoku de sumas'),
    siNoDe('sumas.resaltarIguales', 'Resaltar números iguales', 'Sudoku de sumas'),
    limiteErrores('sumas', 'Sudoku de sumas'));

  const palabras = disponible('palabras') && seccion('Palabras', 3, '',
    grupo('Modo de juego', opcion('palabras.modo', 'Palabras: modo de juego', [
      { valor: 'crucigrama', texto: 'Crucigrama' },
      { valor: 'lista', texto: 'Lista (más difícil)' },
    ])));

  const calculos = disponible('calculos') && seccion('Cálculos cruzados', 4, '',
    siNoDe('calculos.marcarErrores', 'Marcar errores en rojo', 'Cálculos cruzados'));

  const rummy = disponible('rummy') && seccion('Rummy', 5, '',
    grupo('Nivel de los rivales', opcion('rummy.nivel', 'Rummy: nivel de los rivales', [
      { valor: 'principiante', texto: 'Principiante' },
      { valor: 'intermedio', texto: 'Intermedio' },
      { valor: 'experto', texto: 'Experto' },
    ])),
    grupo('Tiempo por turno', opcion('rummy.tiempoTurno', 'Rummy: tiempo por turno', [
      { valor: 'no', texto: 'Sin límite' },
      { valor: '2min', texto: '2 min' },
      { valor: '1min', texto: '1 min' },
      { valor: '30s', texto: '30 s' },
    ])),
    grupo('Velocidad de los rivales', opcion('rummy.velocidad', 'Rummy: velocidad de los rivales', [
      { valor: 'normal', texto: 'Normal' },
      { valor: 'despacio', texto: 'Despacio' },
      { valor: 'muyDespacio', texto: 'Muy despacio' },
    ])),
    siNoDe('rummy.cronometro', 'Mostrar cronómetro', 'Rummy'));

  contenedor.append(h('div', { class: 'pantalla ajustes' },
    barraJuego({ alInicio: () => navegar(''), titulo: 'Ajustes', clase: 'barra-neutra' }),
    // v1.8: arriba, a todo el ancho, los ajustes generales; debajo, los de los juegos en dos
    // columnas (en horizontal; en vertical, una sola columna)
    h('div', { class: 'ajustes-generales' }, generales),
    h('div', { class: 'ajustes-columnas' },
      h('div', { class: 'ajustes-columna' }, sudoku, sumas, palabras, calculos),
      h('div', { class: 'ajustes-columna' }, rummy)),
    h('p', { class: 'pie' }, `Pasatiempos · versión ${VERSION}`)));
}
