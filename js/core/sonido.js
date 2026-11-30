// Sonidos de la app (v1.8, ESPECIFICACION.md §3.5). Se generan en el momento con el sintetizador
// del navegador (Web Audio): sin archivos ni internet.
//
// Criterios: el sonido acompaña, nunca sustituye (todo se ve también en pantalla); tonos medios
// (300–1.500 Hz, los que mejor se oyen con la edad), arranque suave y sonidos cortos; los errores,
// un «toc» grave y amable; nada de prisas ni cuentas atrás. Si el iPad está en silencio, no suena
// (sesión de audio «ambient»), y no corta la música de otras apps. Se quitan en Ajustes.

/** Volumen general (0–1): suave; el usuario lo sube o baja con los botones del iPad. */
const VOLUMEN = 0.35;
/** El mismo sonido no se repite antes de esto (p. ej. el reparto: 56 fichas en 2–3 s). */
const SEPARACION_MS = 45;

let ajustes = null;
let ctx = null;
let salida = null;
const ultimo = new Map();

function contexto() {
  if (ctx) return ctx;
  const Contexto = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Contexto) return null;
  ctx = new Contexto();
  salida = ctx.createGain();
  salida.gain.value = VOLUMEN;
  salida.connect(ctx.destination);
  return ctx;
}

/**
 * El iPad solo deja sonar una página tras un toque: el primer toque crea el sintetizador y lo
 * despierta (y lo vuelve a despertar si iOS lo ha dormido, p. ej. al volver de otra app).
 * Se escucha al apoyar el dedo y también al levantarlo: para Safari, lo que cuenta como toque
 * del usuario es levantar el dedo (`pointerup`, `touchend`, `click`), no apoyarlo.
 */
function desbloquear() {
  if (!ajustes?.obtener('sonido')) return;
  const c = contexto();
  if (c && c.state !== 'running') c.resume().catch(() => {});
}

/** Se llama una vez al arrancar la app. */
export function iniciarSonido(misAjustes) {
  ajustes = misAjustes;
  // En silencio, callado; y sin cortar la música de otras apps (Safari 17+; si no, lo normal en iOS)
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* sin efecto */ }
  for (const evento of ['pointerdown', 'pointerup', 'touchend', 'click']) {
    document.addEventListener(evento, desbloquear, { capture: true, passive: true });
  }
}

// ---------- Piezas ----------

/** Una nota con envolvente suave: sube en `ataque` s y se apaga en `dur` s. */
function nota(c, t, frecuencia, dur, { tipo = 'sine', vol = 1, ataque = 0.008, hasta = null } = {}) {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(frecuencia, t);
  if (hasta) osc.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(salida);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Ruido filtrado (roce, deslizamiento). */
function roce(c, t, dur, { desde = 900, hasta = 2200, vol = 0.6 } = {}) {
  const muestras = Math.ceil(c.sampleRate * dur);
  const buffer = c.createBuffer(1, muestras, c.sampleRate);
  const datos = buffer.getChannelData(0);
  for (let i = 0; i < muestras; i++) datos[i] = Math.random() * 2 - 1;
  const fuente = c.createBufferSource();
  fuente.buffer = buffer;
  const filtro = c.createBiquadFilter();
  filtro.type = 'bandpass';
  filtro.Q.value = 1.2;
  filtro.frequency.setValueAtTime(desde, t);
  filtro.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  fuente.connect(filtro).connect(g).connect(salida);
  fuente.start(t);
  fuente.stop(t + dur + 0.02);
}

// ---------- Sonidos ----------

export const SONIDOS = Object.freeze({
  /** Ficha que se deja (clic de madera, corto) */
  ficha: (c, t, v) => {
    nota(c, t, 950, 0.06, { tipo: 'triangle', vol: 0.9 * v, hasta: 520 });
    nota(c, t, 1900, 0.025, { vol: 0.25 * v });
  },
  /**
   * Ficha que ponen los demás (v1.8: el clic de madera, aun más flojo, resultaba molesto): un
   * «tac» más grave y redondo, sin la parte aguda, y muy bajo
   */
  fichaSuave: (c, t, v) => nota(c, t, 620, 0.08, { vol: 0.35 * v, ataque: 0.006, hasta: 420 }),
  /** Robar: la ficha se desliza */
  robar: (c, t, v) => roce(c, t, 0.18, { vol: 0.7 * v }),
  /** Te toca: campanita de dos notas subiendo (la más importante: avisa sin mirar) */
  turno: (c, t, v) => {
    nota(c, t, 660, 0.5, { vol: 0.55 * v, ataque: 0.012 });
    nota(c, t + 0.16, 880, 0.7, { vol: 0.55 * v, ataque: 0.012 });
    nota(c, t + 0.16, 1760, 0.35, { vol: 0.08 * v });
  },
  /** Jugada no válida: «toc» grave y apagado (nunca un zumbido) */
  error: (c, t, v) => {
    nota(c, t, 220, 0.16, { vol: 0.8 * v, hasta: 180 });
    nota(c, t + 0.11, 196, 0.18, { vol: 0.6 * v, hasta: 160 });
  },
  /** Ganar: tres notas subiendo (do, mi, sol) */
  ganar: (c, t, v) => {
    [523, 659, 784].forEach((f, i) => nota(c, t + i * 0.15, f, 0.45, { tipo: 'triangle', vol: 0.7 * v }));
    nota(c, t + 0.3, 1046, 0.5, { vol: 0.15 * v });
  },
  /** Poner un número o una ficha en un tablero (Sudoku, Cálculos): clic de madera suave */
  clic: (c, t, v) => {
    nota(c, t, 820, 0.05, { tipo: 'triangle', vol: 0.6 * v, hasta: 500 });
  },
  /** Completar algo (fila, columna o bloque del Sudoku; una cuenta de Cálculos): dos notas subiendo */
  logro: (c, t, v) => {
    nota(c, t, 659, 0.3, { tipo: 'triangle', vol: 0.55 * v });
    nota(c, t + 0.12, 880, 0.4, { tipo: 'triangle', vol: 0.55 * v });
  },
  /** Pista: campanita suave */
  pista: (c, t, v) => {
    nota(c, t, 988, 0.45, { vol: 0.4 * v, ataque: 0.01 });
    nota(c, t, 1976, 0.2, { vol: 0.06 * v });
  },
  /** Palabras: una nota por letra, cada una un poco más aguda (escala pentatónica, sin chirriar) */
  letra: (c, t, v, { paso = 0 } = {}) => {
    const escala = [0, 2, 4, 7, 9, 12, 14, 16];
    const f = 440 * 2 ** (escala[Math.min(paso, escala.length - 1)] / 12);
    nota(c, t, f, 0.18, { tipo: 'triangle', vol: 0.4 * v });
  },
  /** Palabra correcta: campanita brillante (dos notas a la vez) */
  campanita: (c, t, v) => {
    nota(c, t, 784, 0.6, { vol: 0.45 * v, ataque: 0.01 });
    nota(c, t + 0.08, 1175, 0.6, { vol: 0.35 * v, ataque: 0.01 });
  },
  /** Palabra extra: campanita más suave y corta */
  campanitaSuave: (c, t, v) => nota(c, t, 880, 0.35, { vol: 0.3 * v, ataque: 0.01 }),
  /** Mezclar: soplido corto */
  soplido: (c, t, v) => roce(c, t, 0.25, { desde: 2200, hasta: 700, vol: 0.45 * v }),
  /** Parejas: «pop» doble al quitar una pareja */
  pop: (c, t, v) => {
    nota(c, t, 520, 0.07, { vol: 0.6 * v, hasta: 780 });
    nota(c, t + 0.08, 620, 0.07, { vol: 0.6 * v, hasta: 930 });
  },
  /** Parejas: se elimina una fila entera (barrido suave) */
  barrido: (c, t, v) => roce(c, t, 0.35, { desde: 500, hasta: 2600, vol: 0.4 * v }),
  /** Parejas: «Añadir números» (cascada de clics bajando) */
  cascada: (c, t, v) => {
    for (let i = 0; i < 6; i++) nota(c, t + i * 0.06, 900 - i * 70, 0.05, { tipo: 'triangle', vol: 0.4 * v });
  },
  /** Perder o sin jugadas: dos notas bajando, neutras */
  perder: (c, t, v) => {
    nota(c, t, 392, 0.35, { tipo: 'triangle', vol: 0.55 * v });
    nota(c, t + 0.18, 330, 0.45, { tipo: 'triangle', vol: 0.55 * v });
  },
});

/**
 * Suena `nombre` (una clave de SONIDOS) si el sonido está activado. `volumen` (0–1) para los
 * flojos (lo que hacen los rivales, el reparto). Nunca falla: sin sonido disponible, no hace nada.
 */
export function sonar(nombre, { volumen = 1, ...opciones } = {}) {
  try {
    if (!ajustes?.obtener('sonido') || !SONIDOS[nombre]) return;
    // Reloj que nunca va hacia atrás (con Date.now, si la hora del sistema retrocedía, el último
    // sonido quedaba «en el futuro» y los siguientes del mismo tipo se callaban unos segundos)
    const ahora = performance.now();
    const antes = ultimo.get(nombre);
    if (nombre !== 'letra' && antes !== undefined && ahora - antes < SEPARACION_MS) return;   // las letras, todas
    ultimo.set(nombre, ahora);
    globalThis.__registroSonidos?.push(nombre);   // solo para las pruebas (en el iPad no existe)
    const c = contexto();
    if (!c) return;
    if (c.state !== 'running') { c.resume().catch(() => {}); return; }
    SONIDOS[nombre](c, c.currentTime + 0.005, volumen, opciones);
  } catch (e) {
    console.warn('No se pudo reproducir el sonido', e);
  }
}
