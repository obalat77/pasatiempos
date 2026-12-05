// Lista de juegos que muestra la plataforma, en el orden de ESPECIFICACION.md §4.1.
// Solo datos de presentación; la lógica de cada juego vive en js/juegos/<id>/.
//
//   nombreCorto     en el selector de Estadísticas
//   subtituloCorto  (opcional) en horizontal, donde la tarjeta de Inicio es más estrecha
//   dificultades    [] si el juego no pregunta dificultad
//   exito           'terminadas' | 'ganadas' (cómo se llaman las partidas con éxito)
//   resultados      (opcional) nombres propios de resultados en Estadísticas, p. ej. { perdida: 'Sin jugadas' }
//   disponible      false → en Inicio aparece «Próximamente» y no sale en Ajustes ni Estadísticas
//   sinEleccion     «Jugar» abre directamente la partida (sin preguntar dificultad ni «empezar otra»)
//   porNiveles      Estadísticas por niveles (nivel alcanzado, palabras extra) en lugar de mejor tiempo
//   subtituloDinamico (opcional) async (db) => texto para Inicio, p. ej. «Nivel 3 de 1.000»

import { numero } from '../core/formato.js';

export const DIFICULTADES = {
  facil: 'Fácil',
  medio: 'Medio',
  dificil: 'Difícil',
  experto: 'Experto',
};

const CUATRO = ['facil', 'medio', 'dificil', 'experto'];

export const JUEGOS = [
  { id: 'sudoku', nombre: 'Sudoku', nombreCorto: 'Sudoku', subtitulo: 'Fácil · Medio · Difícil · Experto',
    subtituloCorto: '4 dificultades', dificultades: CUATRO, exito: 'terminadas', disponible: true },
  { id: 'sumas', nombre: 'Sudoku de sumas', nombreCorto: 'Sumas', subtitulo: 'Fácil · Medio · Difícil · Experto',
    subtituloCorto: '4 dificultades', dificultades: CUATRO, exito: 'terminadas', disponible: true },
  { id: 'palabras', nombre: 'Palabras', nombreCorto: 'Palabras', subtitulo: 'Forma palabras con las letras',
    dificultades: [], exito: 'terminadas', disponible: true, sinEleccion: true, porNiveles: true,
    resultados: { terminada: 'Completado' },
    subtituloDinamico: async (db) => {
      const n = (await db.obtener('progreso', 'palabras.nivel')) || 1;
      return n > 1000 ? 'Todos los niveles completados' : `Nivel ${numero(n)} de 1.000`;
    } },
  { id: 'parejas', nombre: 'Parejas de números', nombreCorto: 'Parejas', subtitulo: 'Iguales o que sumen 10',
    dificultades: [], exito: 'ganadas', resultados: { perdida: 'Sin jugadas' }, disponible: true },
  { id: 'calculos', nombre: 'Cálculos cruzados', nombreCorto: 'Cálculos', subtitulo: 'Cuentas en forma de crucigrama',
    dificultades: CUATRO, exito: 'terminadas', disponible: true },
  { id: 'rummy', nombre: 'Rummy', nombreCorto: 'Rummy', subtitulo: 'Contra 3 rivales',
    dificultades: [], exito: 'ganadas', disponible: true, estadisticasRummy: true,
    subtituloDinamico: async (db) => {
      const nivel = (await db.obtener('ajustes', 'rummy.nivel')) || 'intermedio';
      return `Contra 3 rivales · ${{ principiante: 'Principiante', intermedio: 'Intermedio', experto: 'Experto' }[nivel]}`;
    } },
];

export const juegosDisponibles = () => JUEGOS.filter((j) => j.disponible);
export const buscarJuego = (id) => JUEGOS.find((j) => j.id === id);

export function cargarJuego(id) {
  return import(`./${id}/index.js`).then((m) => m.default);
}
