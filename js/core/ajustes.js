// Ajustes de la app (ESPECIFICACION.md §4.3), guardados en el almacén `ajustes`.

export const AJUSTES_POR_DEFECTO = Object.freeze({
  tema: 'auto',                    // 'claro' | 'oscuro' | 'auto'
  texto: 'normal',                 // 'normal' | 'grande'
  sonido: true,                    // v1.8: sonidos de los juegos (activados por defecto)
  // v1.9: sin «Marcar errores en rojo» en los dos sudokus: los errores siempre se marcan
  'sudoku.cronometro': true,
  'sudoku.resaltarIguales': false,
  'sudoku.limiteErrores': 'no',    // v1.9: 'no' | '3' | '5'
  // v1.9: Sudoku de sumas, los mismos que el Sudoku
  'sumas.cronometro': true,
  'sumas.resaltarIguales': false,
  'sumas.limiteErrores': 'no',
  'palabras.modo': 'crucigrama',   // 'crucigrama' | 'lista'
  // v2.0: sin «Marcar errores en rojo» en Cálculos: los errores siempre se marcan, como en los sudokus
  'calculos.limiteErrores': 'no',  // v2.0: 'no' | '3' | '5' (con límite, la partida es una apuesta)
  'rummy.nivel': 'intermedio',     // 'principiante' | 'intermedio' | 'experto'
  'rummy.cronometro': true,
  'rummy.tiempoTurno': 'no',       // 'no' | '2min' | '1min' | '30s' (v1.6; por defecto sin límite)
  'rummy.velocidad': 'despacio',   // 'normal' | 'despacio' | 'muyDespacio' (v1.7): jugadas de los rivales
});

/** Valor guardado válido = mismo tipo que el valor por defecto. */
function valido(clave, valor) {
  return clave in AJUSTES_POR_DEFECTO && typeof valor === typeof AJUSTES_POR_DEFECTO[clave];
}

export function crearAjustes() {
  const valores = { ...AJUSTES_POR_DEFECTO };
  const oyentes = new Set();
  let db = null;

  return {
    /** Lee los ajustes guardados. A partir de aquí, cada cambio se guarda. */
    async cargar(baseDatos) {
      db = baseDatos;
      for (const [clave, valor] of await db.entradas('ajustes')) {
        if (valido(clave, valor)) valores[clave] = valor;
      }
    },
    obtener(clave) {
      if (!(clave in AJUSTES_POR_DEFECTO)) throw new Error(`Ajuste desconocido: ${clave}`);
      return valores[clave];
    },
    todos() {
      return { ...valores };
    },
    async cambiar(clave, valor) {
      if (!valido(clave, valor)) throw new Error(`Ajuste no válido: ${clave} = ${valor}`);
      valores[clave] = valor;
      for (const fn of oyentes) fn(clave, valor);
      if (db) await db.poner('ajustes', valor, clave);
    },
    /** Llama a `fn(clave, valor)` en cada cambio. Devuelve la función para dejar de escuchar. */
    alCambiar(fn) {
      oyentes.add(fn);
      return () => oyentes.delete(fn);
    },
  };
}
