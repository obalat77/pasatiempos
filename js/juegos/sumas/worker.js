// Web Worker: prepara el tablero del Sudoku de sumas sin dejar la pantalla parada.
// Mensaje de entrada: { dificultad }. Respuesta: el resultado de generarSumas().
import { generarSumas } from './generador.js';

self.addEventListener('message', (evento) => {
  self.postMessage(generarSumas(evento.data.dificultad));
});
