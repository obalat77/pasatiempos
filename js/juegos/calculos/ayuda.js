// Ayuda de Cálculos cruzados (ESPECIFICACION.md §5.6)
export const AYUDA = {
  titulo: 'Cómo se juega a Cálculos cruzados',
  secciones: [
    { titulo: 'Objetivo', texto: 'Completar las cuentas, que se cruzan como en un crucigrama, para que todas den bien.' },
    { titulo: 'Cómo se juega', pasos: [
      'Toca una casilla vacía.',
      'Toca un número de abajo: solo están los que faltan.',
      'Las multiplicaciones y divisiones se hacen antes que las sumas y restas.',
      'Si te equivocas, el número sale en rojo. Los números correctos ya no se pueden cambiar.',
    ] },
    { titulo: 'Los botones', puntos: [
      '«Borrar»: devuelve el número a su sitio.',
      '«Pista»: pone un número correcto.',
      'Arriba, junto al reloj, el de las dos rayitas: pausa. Para el reloj y tapa el tablero.',
    ] },
    { titulo: 'Límite de errores', texto: 'En Ajustes puedes poner un límite de 3 o 5 errores (de entrada no hay ninguno). Con límite, encima de los números se ve cuántos llevas y, al llegar al límite, la partida termina. Borrar un error no lo descuenta.' },
    { titulo: 'Pesetas', puntos: [
      'Sin límite de errores, si terminas ganas unas pesetas (2, 4, 8 o 16, según la dificultad). Cada pista baja ese premio.',
      'Con límite, la partida es una apuesta: al empezar pagas la entrada (10, 20, 40 u 80 pesetas) y, si terminas, cobras el doble con 3 errores o una vez y media con 5. Cada pista cuesta pesetas de la hucha.',
      'Si llegas al límite o empiezas otra partida sin acabar esta, pierdes la entrada.',
      'Si no tienes pesetas para la entrada, la partida va sin apuesta, con su límite de errores.',
      'Lo que llevas se ve en Inicio y en Estadísticas, en «Hucha».',
      'Algunos días, en Inicio, sale un «Reto de hoy»: si ese día terminas una partida del juego que dice (en Palabras, un nivel), aunque la pierdas, te llevas 25 pesetas más.',
    ] },
    { titulo: 'Consejo', texto: 'Empieza por la cuenta a la que le falte un solo número.' },
  ],
};
