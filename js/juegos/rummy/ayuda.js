// Ayuda del Rummy (ESPECIFICACION.md §5.6)
export const AYUDA = {
  titulo: 'Cómo se juega al Rummy',
  secciones: [
    { titulo: 'Objetivo', texto: 'Quedarte sin fichas antes que Kira, Toby y Milo.' },
    { titulo: 'Combinaciones', puntos: [
      'Serie: 3 o 4 fichas del mismo número y de colores distintos (7 rojo, 7 azul, 7 negro).',
      'Escalera: 3 o más números seguidos del mismo color (4, 5 y 6 azules).',
      'El comodín (la carita) sirve por cualquier ficha.',
    ] },
    { titulo: 'Cómo se juega', pasos: [
      'En tu turno, toca una ficha de tu atril y después dónde ponerla: una combinación de la mesa o «Nueva combinación». También puedes arrastrarla.',
      'Cuando todo esté bien, toca «Terminar turno». Si pones tu última ficha y todo está bien, ganas al momento, sin tocar nada más.',
      'Si no puedes o no quieres poner nada, toca «Robar ficha» (es el mismo botón: dice una cosa u otra según hayas puesto fichas o no).',
    ] },
    { titulo: 'La primera vez', texto: 'Tus primeras fichas en la mesa tienen que sumar al menos 30 puntos, en combinaciones nuevas hechas solo con fichas tuyas: esa vez no puedes añadirlas a las combinaciones que ya hay en la mesa. Después ya puedes cambiar de sitio las fichas de la mesa, siempre que al terminar todo quede bien.' },
    { titulo: 'Los botones', puntos: [
      'Los dos «Ordenar»: el de los tres sietes junta los números iguales y el del 7 8 9, las escaleras; separan lo que ya tienes formado. También puedes mover tú las fichas del atril arrastrándolas.',
      '«Deshacer jugada»: devuelve todo a como estaba al empezar tu turno; tócalo también si has puesto fichas y prefieres robar.',
      'Mientras juega otro, si no quieres esperar, toca su nombre: su jugada se termina al momento y ves cómo queda la mesa.',
    ] },
    { titulo: 'Pesetas', puntos: [
      'Se juega a peseta el punto. Si ganas, cobras los puntos de las fichas que les quedan a los demás.',
      'Si pierdes, pagas los puntos de tus fichas, 50 como mucho. Si empiezas otra partida sin acabar esta, pagas los puntos que tengas en ese momento.',
      'Lo que llevas se ve en Inicio y en Estadísticas, en «Hucha».',
      'Algunos días, en Inicio, sale un «Reto de hoy»: si ese día terminas una partida del juego que dice (en Palabras, un nivel), aunque la pierdas, te llevas 25 pesetas más.',
    ] },
    { titulo: 'Consejo', texto: 'Las fichas que acaban de poner los rivales se ven con el fondo amarillo claro.' },
  ],
};
