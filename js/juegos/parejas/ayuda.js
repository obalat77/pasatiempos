// Ayuda de Parejas de números (ESPECIFICACION.md §5.6)
export const AYUDA = {
  titulo: 'Cómo se juega a Parejas de números',
  secciones: [
    { titulo: 'Objetivo', texto: 'Quitar todos los números del tablero, de dos en dos.' },
    { titulo: 'Cómo se juega', pasos: [
      'Toca un número y después otro.',
      'Se quitan si son iguales (5 y 5) o si suman 10 (3 y 7).',
      'Tienen que estar juntos: al lado, encima, debajo o en diagonal. También valen si entre ellos solo hay casillas ya quitadas, o si uno está al final de una fila y el otro al principio de la siguiente.',
    ] },
    { titulo: 'Los botones', puntos: [
      '«Añadir números»: copia al final los números que quedan (4 veces por partida).',
      '«Pista»: señala una pareja.',
      '«Deshacer»: vuelve atrás.',
      'Arriba, junto al reloj, el de las dos rayitas: pausa. Para el reloj y tapa el tablero.',
    ] },
    { titulo: 'Pesetas', puntos: [
      'Cada partida cuesta 20 pesetas. Si dejas el tablero vacío, cobras 50.',
      'La pista cuesta 5 pesetas y «Añadir números», 2. Deshacer no las devuelve.',
      'Si no quedan jugadas o empiezas otra partida sin acabar esta, pierdes la entrada.',
      'Si no tienes 20 pesetas, la partida va sin apuesta: no pagas nada, las ayudas son gratis y no hay premio.',
      'Lo que llevas se ve en Inicio y en Estadísticas, en «Hucha».',
      'Algunos días, en Inicio, sale un «Reto de hoy»: si ese día terminas una partida del juego que dice (en Palabras, un nivel), aunque la pierdas, te llevas 25 pesetas más.',
    ] },
    { titulo: 'Consejo', texto: 'Antes de añadir números, busca bien: suele quedar alguna pareja.' },
  ],
};
