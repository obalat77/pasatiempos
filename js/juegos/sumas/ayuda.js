// Ayuda del Sudoku de sumas (ESPECIFICACION.md §5.6)
export const AYUDA = {
  titulo: 'Cómo se juega al Sudoku de sumas',
  secciones: [
    { titulo: 'Objetivo', texto: 'Rellenar todas las casillas con números del 1 al 9 sin que se repita ninguno en la misma fila, en la misma columna ni en el mismo cuadrado de 3 × 3. Además, los números de cada grupo (las casillas rodeadas con una línea de puntos) tienen que sumar el número pequeño de su esquina, y dentro de un grupo no se repite ningún número.' },
    { titulo: 'Cómo se juega', pasos: [
      'Toca una casilla vacía.',
      'Toca un número de abajo.',
      'Si te equivocas, el número sale en rojo: elige esa casilla y toca «Borrar». Los números correctos ya no se pueden cambiar.',
    ] },
    { titulo: 'Los botones', puntos: [
      '«Notas»: si está en «sí», los números se apuntan pequeños, como recordatorio.',
      '«Pista»: pone el número correcto en la casilla elegida.',
      'Arriba, junto al reloj, el de las dos rayitas: pausa. Para el reloj y tapa el tablero.',
    ] },
    { titulo: 'Límite de errores', texto: 'En Ajustes puedes poner un límite de 3 o 5 errores (de entrada no hay ninguno). Con límite, encima de los botones se ve cuántos llevas y, al llegar al límite, la partida termina. Borrar un error no lo descuenta.' },
    { titulo: 'Pesetas', puntos: [
      'Sin límite de errores, si terminas ganas unas pesetas (2, 4, 8 o 16, según la dificultad). Cada pista baja ese premio.',
      'Con límite, la partida es una apuesta: al empezar pagas la entrada (10, 20, 40 u 80 pesetas) y, si terminas, cobras el doble con 3 errores o una vez y media con 5. Cada pista cuesta pesetas de la hucha.',
      'Si llegas al límite o empiezas otra partida sin acabar esta, pierdes la entrada.',
      'Si no tienes pesetas para la entrada, la partida va sin apuesta, con su límite de errores.',
      'Lo que llevas se ve en Inicio y en Estadísticas, en «Hucha».',
      'Algunos días, en Inicio, sale un «Reto de hoy»: si ese día terminas una partida del juego que dice (en Palabras, un nivel), aunque la pierdas, te llevas 25 pesetas más.',
    ] },
    { titulo: 'Consejo', texto: 'Empieza por los grupos de dos casillas con sumas muy pequeñas o muy grandes: un 3 solo puede ser 1 y 2, y un 17, 8 y 9. Y recuerda que cada fila, cada columna y cada cuadrado suman 45.' },
  ],
};
