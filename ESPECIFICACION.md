# Pasatiempos — Especificación

Versión 2.1 · 6 de diciembre de 2026 (v1.6: rediseño visual «Cada juego, su color»; v1.7 y v1.8: ajustes a petición del usuario; v1.9: sexto juego, el Sudoku de sumas, §5.7; v2.0: la hucha, pesetas que se ganan y se pierden, §4.5; v2.1: el cerdito de la hucha y sus animaciones, §4.5)

Aplicación web instalable (PWA) para iPad con seis juegos de mesa y lógica (el sexto, el Sudoku de sumas, desde la v1.9: fase 7), pensada para **una persona mayor**. Uso personal: sin anuncios, sin servidores, sin cuentas, sin internet después de instalarla.

Referencia visual: carpeta `diseno/` del repositorio (ver `diseno/README.md`). Si este documento y los diseños no coinciden, **manda este documento**; si este documento no dice nada, mandan los diseños.

Desde la v1.6 el **estilo** (colores, bordes, barra de juego, baldosas de Inicio) es el de `diseno/estilo-a.html` y §3 de este documento. Los `.dc.html` siguen valiendo para la **disposición y los textos** de cada pantalla, no para su aspecto.

---

## 1. Principios

1. **Fácil de leer y de usar.** Letra grande, mucho contraste, poca información en pantalla, botones grandes con texto (no solo iconos).
2. **Todo en español** (España): textos, fechas (`lunes, 9 de noviembre`), números (`1.250`), mensajes de error.
3. **Sin prisas ni presión.** Sin límites de tiempo, sin anuncios, sin sonidos obligatorios, sin notificaciones. Única excepción, a petición del usuario (v1.6): el ajuste opcional «Tiempo por turno» del Rummy, que por defecto es «Sin límite».
4. **Nada sale del iPad.** Todos los datos se guardan solo en el dispositivo. No hay copia de seguridad (decisión del usuario, v1.2): si se borra la app o se cambia de iPad, se pierden partidas y estadísticas.
5. **Funciona sin conexión** desde la primera vez que se abre.
6. **Funciona en vertical y en horizontal.** Safari no permite bloquear la orientación en una web app; cada pantalla debe tener un diseño para cada orientación.

---

## 2. Plataforma técnica

### 2.1 Tecnología
- HTML, CSS y JavaScript **sin frameworks y sin paso de compilación** (módulos ES nativos).
- **Sin dependencias en tiempo de ejecución** ni llamadas a internet. Nada de CDN: la tipografía va incluida en el repositorio.
- Dependencias solo para desarrollo si son imprescindibles (preferir `node --test` para las pruebas).
- Objetivo: Safari de iPadOS 17 o superior.

### 2.2 Instalación y publicación
- Alojamiento: **GitHub Pages** (archivos estáticos, https).
- `manifest.webmanifest`: `name` y `short_name` «Pasatiempos», `lang: "es"`, `display: "standalone"`, sin `orientation`, iconos 180/192/512 px (icono, v2.1, a petición del usuario: la cara de su perro, foto recortada sobre `#0B7A6C`, con la cabeza grande y arriba —las puntas de las orejas quedan cortadas a los lados y el cuello llega al borde de abajo—; cuadrado y sin transparencia, el iPad redondea las esquinas; también el favicon de 32 px y el «maskable». Antes, letra «P» blanca sobre `#0B7A6C`).
- `apple-touch-icon` de 180 px y metas `apple-mobile-web-app-*` para que se vea a pantalla completa desde la pantalla de inicio.
- **Service worker** con caché «primero caché» de todos los archivos. Nombre de caché versionado (`pasatiempos-vN`); al publicar una versión nueva, subir N. La app avisa con un aviso discreto: «Hay una versión nueva. Toca para actualizar.»
- Instrucciones de instalación en `README.md`: abrir el enlace en Safari → Compartir → «Añadir a pantalla de inicio».

### 2.3 Estructura de carpetas (propuesta)
```
/index.html
/manifest.webmanifest
/sw.js
/css/            base.css (tokens, tipografía), componentes.css, pantallas.css (Inicio, Estadísticas, Ajustes)
/fonts/          Atkinson Hyperlegible Next (woff2, 400, 700 y 800) + licencia OFL
/icons/
/js/app.js       arranque, navegación entre pantallas
/js/core/        db.js (IndexedDB), ajustes.js, estadisticas.js, tema.js, ui.js
/js/juegos/<juego>/   index.js (interfaz común) + lógica + vista
/js/juegos/rummy/worker.js   inteligencia de los rivales (Web Worker)
/data/palabras/niveles.json
/tests/          pruebas de lógica (node --test)
/diseno/         referencia visual (no forma parte de la app)
```

GitHub Pages publica toda la raíz de `main`, así que `diseno/` y `tests/` también quedan accesibles en la web. Es inofensivo: la app no los enlaza y el service worker **no** los guarda en caché.

### 2.4 Interfaz común de un juego
Cada juego es un módulo independiente. Añadir o cambiar un juego no debe tocar los demás.
```js
export default {
  id: 'sudoku',                 // sudoku | sumas | palabras | parejas | calculos | rummy
  nombre: 'Sudoku',
  montar(contenedor, ctx),      // ctx: { db, ajustes, partidas, navegar, jugar, nueva }
  desmontar(),
  guardar(),                    // (opcional) guardar ya, p. ej. antes de actualizar la app
};
```
El nombre corto de cada juego y su subtítulo para Inicio están en `js/juegos/catalogo.js`, y el resumen de «Continuar partida» se guarda con la partida (§2.5). (v1.8: los juegos ya no repiten el subtítulo (`descripcion`) ni dan el resumen (`partidaEnCurso()`): nadie los usaba.)

(v1.9) El Sudoku y el Sudoku de sumas comparten la base del tablero 9×9 (geometría, máscaras de candidatos, resolutor por búsqueda y solución completa al azar), que pasa de `js/juegos/sudoku/` a `js/core/sudoku-base.js`. Es la única pieza común: lo propio de cada juego sigue en su carpeta.

### 2.5 Datos (IndexedDB)
Base `pasatiempos`, almacenes:
- `ajustes` — clave/valor (ver §5).
- `partidas_en_curso` — una por juego; se guarda **automáticamente tras cada jugada** y al pasar la app a segundo plano (`visibilitychange`).
- `resultados` — una fila por partida terminada o abandonada: `{ id, juego, dificultad, inicio, fin, duracionSeg, resultado: 'terminada'|'abandonada'|'ganada'|'perdida', detalles }`. `detalles` es específico del juego (pistas usadas, errores, puntos, nivel…).
- `progreso` — p. ej. nivel actual de Palabras y (v2.0) la hucha `{ desde }`.
- `movimientos` (v2.0, §4.5) — cada entrada, premio, pista pagada, resultado del Rummy o abandono, en pesetas. La base de datos pasa a la versión 2 (se crea el almacén sin tocar lo guardado).

Las estadísticas se **calculan** a partir de `resultados` (no se guardan duplicadas).

### 2.6 Copia de seguridad
**Descartada** (v1.2): la app es para un familiar y no se considera necesaria. Si se recupera en el futuro: exportar los almacenes a un JSON con `version` de esquema (hoja de compartir en iPad) e importarlo con validación y confirmación. `db.reemplazarTodo` ya permite la importación.

### 2.7 Orientación y tamaños
- Pantalla de referencia (v1.9): el iPad en el que se usa la app, de 8.ª generación (10,2"): **810 × 1080 pt (vertical) y 1080 × 810 pt (horizontal)**. Antes se tomó 820 × 1180, que tiene 100 pt más de alto en vertical y de ancho en horizontal, e Inicio no cabía en el iPad real. Se sigue comprobando también a 820 × 1180 y 1180 × 820. Debe verse bien en otros iPad (de 744 a 1032 pt de ancho en vertical): escalar el tablero, nunca recortar.
- Elegir el diseño con `@media (orientation: …)` o comparando ancho y alto; cambiar al girar sin perder la partida.
- Respetar `env(safe-area-inset-*)`.
- `touch-action: manipulation` y sin zoom con doble toque; sin selección de texto accidental en tableros.
- (v1.8) Sin zoom con dos dedos (pellizco) en toda la app: un pellizco sin querer lo amplía todo y cuesta volver; la app ya se ve grande (y tiene «Tamaño del texto: Grande»). Safari ignora `user-scalable=no`, así que se bloquean los gestos. El Zoom de accesibilidad del iPad (tres dedos) sigue funcionando. Además, `maximum-scale=1` en la etiqueta viewport (el iPad lo respeta para sus ampliaciones automáticas) y, al volver a la app, al reabrirla o al girar, si la escala no es 1 se vuelve a aplicar la etiqueta para que la recalcule (v1.8: a veces, al volver de otra app, aparecía muy ampliada).

---

## 3. Sistema visual

### 3.1 Tipografía
- **Atkinson Hyperlegible Next** (400, 700 y 800), incluida localmente (licencia SIL OFL). Es la versión nueva de la misma familia (Braille Institute): igual de legible, con más grosores. El 800 se usa en títulos («Pasatiempos», nombres de juego en Inicio, título de la barra de juego, de las ventanas y de las tarjetas de Ajustes), en los números y letras de tableros y teclas, en el cronómetro de la barra y en los botones y píldoras que deben destacar («Jugar», «Reanudar», dificultades, «Terminar turno»). Alternativa: `system-ui`. Los archivos `woff2` y la licencia se descargan **una sola vez** durante el desarrollo, de la fuente oficial, y se guardan en `/fonts/`; la app nunca los pide a internet.
- Tamaño mínimo de texto: **18 px**. Texto normal 19–21 px. Títulos de pantalla 26–40 px. El mínimo vale también para notas del Sudoku, etiquetas bajo iconos y textos auxiliares («14 fichas», «pone 7 roja», «Quedan 4»). Solo quedan fuera los dibujos de los iconos.
- Números de tablero: 40–48 px, negrita.
- Ajuste **«Tamaño del texto: Grande»** multiplica todos los tamaños por 1,2 (usar `rem` y una variable raíz). Los tableros pueden reducir el espacio entre casillas para que quepan.
- Cifras que cambian (cronómetros): `font-variant-numeric: tabular-nums`.

### 3.2 Colores (tokens CSS)
| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--fondo` | `#F2F2F7` | `#0E151D` | fondo de pantalla |
| `--superficie` | `#FFFFFF` | `#16202B` | tarjetas, botones, casillas |
| `--texto` | `#1C1C1E` | `#F0F4F8` | texto principal |
| `--texto-2` | `#545458` | `#A9B6C3` | texto secundario |
| `--acento` | `#0B7A6C` | `#43C9B3` | botones principales, selección |
| `--sobre-acento` | `#FFFFFF` | `#0E151D` | texto sobre `--acento` |
| `--acento-texto` | `#0B6E62` | `#6FE0CC` | texto en color acento, números del jugador |
| `--acento-suave` | `#DDF1EE` | `#173A3A` | fondos de iconos, botón activo |
| `--pista` | `#E5E5EA` | `#243140` | fondos de selectores, barras de progreso |
| `--borde` | `#858C94` | `#66727E` | borde de botones, teclas y casillas vacías (v1.6: contraste ≥ 3:1 con `--fondo`) |
| `--linea` | `#D1D1D6` | `#2A3644` | líneas finas de cuadrícula |
| `--linea-fuerte` | `#3A3A3C` | `#7D8D9E` | bordes de bloque/tablero |
| `--seleccion` | `#B9E3DC` | `#1F5552` | casilla seleccionada |
| `--resaltado` | `#EDEFF2` | `#1F2730` | fila/columna/bloque relacionados; fondo de los resultados en Cálculos (v1.6: gris neutro) |
| `--chip` | `rgb(255 255 255 / 0.74)` | `rgb(255 255 255 / 0.12)` | píldoras dentro de una baldosa de Inicio o de la barra de una ventana («Jugar», la «✕» de cerrar) |
| `--mismo-numero` | `#D2ECE7` | `#1D4240` | casillas con el mismo número |
| `--error` | `#C62828` | `#EF5350` | número incorrecto |
| `--error-fondo` | `--error` al 14 % sobre `--superficie` | ídem | (v2.0) fondo de la casilla con un número incorrecto |
| `--error-cifra` | `--error` al 75 % con `--texto` | ídem | (v2.0) la cifra incorrecta sobre `--error-fondo` (6,2:1 en claro, 5,3:1 en oscuro; con `--error` puro, en oscuro, solo 4,1:1) |
| `--eliminado` | `#C7C7CC` | `#5B6B7C` | números ya emparejados (Parejas) |
| `--gana-fondo` | `#CFEBDD` | `#1E4636` | (v2.1) pastilla «Has ganado …» (§4.5) |
| `--gana-texto` | `#1F5A45` | `#B8EBD3` | (v2.1) su texto (6,4:1 y 8,0:1) |
| `--pierde-fondo` | `#FFD6CC` | `#4E2219` | (v2.1) pastilla «Has perdido …», «−20 pesetas» (§4.5) |
| `--pierde-texto` | `#8A2414` | `#FFC2B5` | (v2.1) su texto (6,7:1 y 8,7:1) |

**Color de cada juego (v1.6).** Cada juego tiene su color: en Inicio rellena su baldosa y, dentro del juego, se usa **solo** en los botones de la barra de juego (v1.8; antes, toda la barra) y en lo que se elige o se destaca. Tableros, teclas y botones siguen en `--superficie` con `--borde`. Los números que pone el jugador van siempre en `--acento-texto`. En la pantalla de cada juego, la raíz lleva su clase (`juego-sudoku`, …) que define `--j-fondo`, `--j-texto`, `--j-fuerte` y `--j-suave`:

| Juego | `--j-fondo` (claro / oscuro) | `--j-texto` | `--j-fuerte` | `--j-suave` |
|---|---|---|---|---|
| Sudoku | `#FFE08A` / `#3A3118` | `#3B2C00` / `#FFE08A` | `#FFD45C` / `#6A5414` | `#FFEFBF` / `#3E3517` |
| Palabras | `#FFC9B5` / `#43261C` | `#4A190A` / `#FFC9B5` | `#4A190A` / `#FFC9B5` | — |
| Parejas | `#D9D0FF` / `#2A2550` | `#22154F` / `#D9D0FF` | `#BFB0FF` / `#463C8A` | — |
| Cálculos | `#BFE4FF` / `#14324A` | `#0A2F4C` / `#BFE4FF` | `#3D7FB0` / `#5FA3D6` | — |
| Rummy | `#CDEBDD` / `#183A30` | `#0F3A2E` / `#CDEBDD` | — | — |
| Sudoku de sumas (v1.9, «arena») | `#EADCC6` / `#3A3022` | `#3D2C12` / `#EADCC6` | `#DCC49E` / `#64523A` | `#F3EADC` / `#322A1F` |

Uso por juego:
- **Sudoku:** botones de la barra en `--j-fondo`; casilla seleccionada `--j-fuerte` (sustituye a `--seleccion`); casillas con el mismo número `--j-suave` (sustituye a `--mismo-numero`); fila, columna y bloque en `--resaltado`. Un número equivocado va en `--error-cifra` sobre `--error-fondo` (v2.0, a petición del usuario: fondo rojo claro; igual en el Sudoku de sumas y en Cálculos con los errores marcados); si además es la casilla seleccionada, conserva ese fondo con un anillo `--j-texto` (el rojo sobre `--j-fuerte` no llega a 3:1 en oscuro); las notas de la casilla seleccionada van en `--texto`.
- **Palabras:** botones de la barra, letras de la rueda y casillas de palabras encontradas en `--j-fondo` con letra `--j-texto`; letras ya tocadas y la línea que las une, invertidas (`--j-fuerte` de fondo, `--j-fondo` de letra); palabra en curso en una píldora `--j-fondo`. Letra descubierta con Pista en `--acento-texto`.
- **Parejas:** botones de la barra y botón «Añadir números» en `--j-fondo`; número seleccionado `--j-fuerte` (sustituye a `--seleccion`).
- **Cálculos:** botones de la barra en `--j-fondo`; huecos con borde discontinuo de 3 px `--j-fuerte`; hueco seleccionado con fondo `--j-fondo` y borde continuo `--j-texto`.
- **Rummy:** botones de la barra y la tarjeta del jugador al que le toca en `--j-fondo` con `--j-texto`; «Terminar turno» en `--j-texto` con texto `--j-fondo` (v1.8; antes en el verde del tapete, que ya es el fondo de toda la pantalla). Sobre el tapete van en blanco `#FFFFFF` el cronómetro y los nombres y fichas de los jugadores (v1.8). Avisos sobre el tapete (v1.7) en `--superficie` con contorno `--j-texto`; los de error («Hay una combinación no válida…»), con texto y contorno `--error` (sobre `--j-fondo` no llegan a 4,5:1). Tapete, atril y fichas no cambian.

Contrastes comprobados: `--j-texto` sobre `--j-fondo` ≥ 7:1 en los dos temas; `--acento-texto` sobre `--j-fuerte` del Sudoku ≥ 3:1 (números de 44 px en negrita). Sudoku de sumas (v1.9): `--j-texto` sobre `--j-fondo` 9,9:1 y 9,6:1; `--acento-texto` sobre `--j-fuerte` 3,6:1 y 4,7:1; `--texto` sobre `--j-fuerte` 10,1:1 y 6,8:1. Se usa como el Sudoku (barra, casilla seleccionada, mismo número).

Rummy (iguales en ambos temas): tapete `#2F6F5E` con borde interior `#275D4F`; ficha `#FBF6E9`, borde `#D9CDB8`, sombra `#CBBEA6`; dorso `#E9DFCB`; atril madera `#A86B3C`, balda `#8A5428`, sombra `#7A4A26`. Colores de ficha: rojo `#C62828` ●, azul añil `#3A2FD0` ▲ (v2.1, a petición del usuario: antes `#1565C0`, que se confundía con el verde, sobre todo con los ojos de una persona mayor; medido en OKLab, la distancia azul–verde pasa de 0,24 a 0,34 y, simulando el cristalino amarillento de la edad (tritanopía), de 0,04 a 0,10, sin acercarse al negro; contraste 7,8:1 sobre la ficha. Se descartaron un azul más vivo `#205BF7`, que mejoraba poco, y un añil más oscuro `#3810B2`, que se acercaba al negro), negro `#222222` ■, verde `#2E7D32` ◆ (v1.7; antes naranja `#AD5700`, que se confundía con el rojo). Comodín: carita dibujada en rojo. Zona «Nueva combinación»: borde discontinuo `#CFE5DD` y texto `#FFFFFF` sobre el tapete. Jugadas de los rivales (v1.7): marco `#FFE066` (solo durante su jugada) y cara de ficha resaltada `#FFF4C2`. Caritas de los jugadores (v1.8, `js/juegos/rummy/caritas.js`): Tú, piel `#F1C7A1`, rasgos `#3A2A20`, fondo `#FBE3A6` y pelo ondulado `#B07A4A`. (v2.1, a petición del usuario) Los rivales son **Kira, Toby y Milo**, los personajes ilustrados de su propuesta de diseño (antes Lola, Paco y Carmen, dibujados como personas): Kira, podenco canela (pelo `#D9A066`, hocico y lista `#FFF6EC`, ojos `#5A3720`, collar gris y rojo `#C8463D`), fondo `#9FB3D6`; Toby, border collie negro (`#1F1F24`, lista y pecho blancos, ojos `#B07A3C`, collar `#C8463D` con placa), fondo `#F2B880` (v2.1, a petición del usuario: intercambiados con Kira, cuyo canela apenas contrastaba con el naranja); Milo, gato atigrado naranja (`#E08A3C`, rayas `#C46E26`, hocico y pecho blancos, ojos `#D9A93E`), fondo `#BFE3CF`. Cada uno, el dibujo entero (también las orejas de Kira) dentro de su círculo, apoyado abajo. Sobre el tapete, todas las caritas llevan un aro blanco de 2 px (`--sobre-tapete`) que las despega del fondo; en la tarjeta de quien juega, el aro `--j-texto` de siempre. Las partidas guardadas con los nombres de antes pasan a los nuevos al abrirse (por puesto en la mesa), y en Estadísticas los rivales se muestran siempre con los nombres nuevos. En la tarjeta de quien juega (fondo `--j-fondo`, claro en el tema claro), la carita lleva un aro de 2 px en `--j-texto` para que su fondo pastel no se confunda con el de la tarjeta.

Iconos de los juegos en Inicio (v1.6): se dibujan con `--j-texto` y `--chip` sobre la baldosa del juego, así que siguen el tema; las fichas del icono del Rummy usan los colores fijos del Rummy. El `#FFF8EC` del icono antiguo del Sudoku deja de usarse.

El color `#095F54` (`a:hover`) de los diseños no se usa: en el iPad no hay estado «hover».

Todo texto debe cumplir contraste 4,5:1 (3:1 a partir de 24 px). **Excepción deliberada:** los números ya eliminados de Parejas (`--eliminado`) tienen poco contraste a propósito, para que se distingan claramente de los que siguen en juego; funcionan como elementos desactivados y su estado se anuncia por `aria-label` («5, ya emparejado»).

### 3.3 Componentes
- **Botón principal:** fondo `--acento`, texto `--sobre-acento`, 64–76 px de alto, forma de píldora o radio 20 px, texto 20–24 px negrita.
- **Botón secundario:** fondo `--superficie` con borde 2 px `--borde` (o 2 px `--acento`), mismo alto. Las teclas de números y las herramientas (Deshacer, Borrar, Notas, Pista, según el juego) son botones secundarios con radio 18–22 px.
- **Disposición común (v1.6):** todas las pantallas menos Inicio empiezan con la **barra** a todo el ancho, en las dos orientaciones, siempre en el mismo sitio. Márgenes exteriores iguales en todas las pantallas: 48 px a los lados y abajo en vertical, 40 px en horizontal; arriba, 24 px en las pantallas con barra (v1.8) y 44 px (40 en horizontal) en Inicio. En los juegos, en horizontal: barra arriba, tablero a la izquierda y controles a la derecha.
- **Barra de juego (v1.8; antes un bloque de color de 80 px con relleno):** arriba en todas las pantallas de juego, y en Estadísticas y Ajustes (ahí en gris: `--pista` y `--texto`). **Sin bloque ni relleno:** una fila de 56 px (lo que miden sus botones) directamente sobre el fondo de la pantalla, para dejar más sitio al juego. Tres zonas: a la izquierda el botón «Inicio»; en el centro el nombre del juego (28 px, 800) y a su lado, en la misma línea, el subtítulo (dificultad o nivel, 22 px, normal) — si no caben, el subtítulo pasa debajo sin que la barra crezca; a la derecha el cronómetro (texto `--j-texto`, 28 px; Palabras no lo lleva) y el contador o la acción del juego (la pausa, «1 de 3 palabras», «Deshacer jugada») y el «?» de Ayuda. (v2.1, a petición del usuario) **Pausa** en los cuatro juegos que cronometran y guardan el mejor tiempo (Sudoku, Sudoku de sumas, Parejas y Cálculos; no en el Rummy, que no tiene récord de tiempo y cuyos rivales ya esperan, ni en Palabras, que no tiene reloj): solo el icono de dos rayas en un círculo de 56 px, como el «?» (excepción a «botones con texto», como el «?», la «✕» y el deshacer del Rummy; el lector de pantalla oye «Pausa»; en pausa, el icono de seguir y «Seguir»). Para el reloj, tapa el tablero (y la bandeja en Cálculos) y muestra la tarjeta «En pausa» / «El tiempo está parado.» con «Seguir jugando». Los botones y píldoras de la barra van en `--j-fondo` con texto `--j-texto`. Misma altura y mismas piezas en el mismo sitio en todas las pantallas y en las dos orientaciones (medido con texto normal y Grande). Excepción: el Rummy (§5.5).
- **Botón «Inicio»:** píldora `--j-fondo` de 56 px con flecha «‹» + texto «Inicio», en la barra de juego, a la izquierda.
- **Baldosa de juego (Inicio, v1.6; en fila desde la v1.8):** radio 30 px, fondo `--j-fondo`, texto `--j-texto`; a la izquierda el dibujo (72 px; 64 px en horizontal y menos con texto grande, para que Inicio quepa sin desplazarse) en un hueco del mismo ancho para todos; al lado, el nombre (30 px, 800) y debajo el subtítulo (20 px; en horizontal el corto, p. ej. «4 dificultades»); a la derecha, la píldora «Jugar» `--chip`. Toda la baldosa es el botón.
- **Ventana (v1.6):** fondo `--superficie`, radio 32 px. Arriba, una barra con el color del juego: título a la izquierda y botón de cerrar a la derecha: solo la «✕» en un círculo de 56 px, como el «?» (v1.8, a petición del usuario; antes «✕ Cerrar» con texto; el lector de pantalla dice «Cerrar»). Con una ventana abierta, deslizar el dedo no mueve la pantalla de debajo, aunque la ventana no tenga nada que desplazar (v1.8). También se cierra al tocar fuera o con Escape. Al elegir partida: «Seguir con la partida empezada» destacado (fondo `--j-texto`, texto `--j-fondo`) con el detalle debajo; las dificultades en una cuadrícula de 2 × 2 de botones de 88 px; la última elegida, con fondo `--j-fondo` y la nota «la última vez».
- **Selector segmentado** (Ajustes, pestañas): fondo `--pista`, opción activa con fondo `--acento`; alto 56–64 px.
- **Ajustes de sí o no (v1.8, a petición del usuario; antes un interruptor de 76 × 44 px, que no se distinguía bien encendido o apagado y no encajaba junto a los selectores):** un selector segmentado «Sí | No», igual que los demás ajustes: el nombre en negrita a la izquierda y el selector a la derecha, en la misma fila (v1.9, a petición del usuario; en la v1.8 se prefirió el nombre arriba y el selector a todo el ancho debajo, pero ocupaba demasiado).
- Áreas táctiles de **56 px como mínimo** (nunca menos de 44 px).
- Sin emojis. Iconos de trazo sencillos (SVG en línea) siempre acompañados de texto o `aria-label`.
- Accesibilidad: elementos reales (`<button>`, `<a>`), `aria-label` en tableros («Fila 3, columna 5, vacía»), `aria-pressed` en los botones de los selectores.

### 3.4 Tema
Ajuste **Tema: Claro / Oscuro / Automático** (Automático = `prefers-color-scheme`). Valor por defecto: Automático.

### 3.5 Sonido (v1.8, a petición del usuario)
Ajuste **Sonido** (en «Generales»), **activado por defecto**. Para no repetir el mismo sonido en menos de 45 ms se usa un reloj que no va hacia atrás (`performance.now`; con la hora del sistema, si esta retrocedía, los sonidos se callaban unos segundos: lo descubrieron las partidas simuladas). Sin control de volumen propio: el de los botones del iPad. Módulo común `js/core/sonido.js`: los sonidos se generan con Web Audio (sin archivos ni internet).
- **Criterios:** el sonido acompaña, nunca sustituye (todo lo que suena se ve también); tonos medios (300–1.500 Hz), arranque suave, cortos (0,05–0,7 s); los errores, un «toc» grave y apagado, nunca un zumbido; pocos sonidos y con sentido (no suena cada botón; «Deshacer» no suena); nada de cuentas atrás ni tictac (el «Tiempo por turno» sigue sin sonido). Con el iPad en silencio no suena y no corta la música de otras apps (sesión de audio `ambient`). El iPad solo deja sonar tras el primer toque.
- **Comunes:** ganar (do-mi-sol subiendo), perder o sin jugadas (dos notas bajando, neutras), jugada no válida («toc» grave), pista (campanita suave).
- **Rummy:** dejar una ficha (clic de madera; más flojo al cambiarla de sitio en el atril), robar (deslizamiento), ficha que pone un rival (un «tac» grave, redondo y muy bajo, sin la parte aguda del clic: v1.8, el clic más flojo resultaba molesto), su robo (el deslizamiento, más flojo), **te toca** (campanita de dos notas subiendo), reparto (clics flojos), no se puede terminar el turno o la ficha no puede volver al atril («toc»), fin de partida (ganar / perder).
- **Sudoku:** poner número, clic (las notas, sin sonido); número equivocado, «toc» (v1.9: siempre, como la marca en rojo); completar fila, columna o bloque, dos notas subiendo; pista; resolverlo, ganar (y no el sonido de la última jugada).
- **Palabras:** una nota por letra al ir formando la palabra, cada una más aguda (escala pentatónica); palabra del nivel, campanita; extra, campanita más suave; repetida o no válida, «toc» (con menos de 3 letras, nada: suele ser sin querer); Mezclar, soplido; pista; nivel completado, ganar.
- **Parejas:** quitar una pareja, «pop» doble; si se va una fila entera, barrido; «Añadir números», cascada de clics; pareja que no vale, «toc»; pista; tablero vacío, ganar; sin jugadas, perder (con la jugada que termina la partida, sea ganando o perdiendo, suena solo el final).
- **Sudoku de sumas** (v1.9): los mismos que el Sudoku; completar un grupo con la suma correcta, también las dos notas subiendo.
- **Cálculos:** colocar, clic; número equivocado, «toc»; una cuenta completa y correcta, dos notas subiendo; pista; resolverlo, ganar.

---

## 4. Pantallas de la plataforma

### 4.1 Inicio
- Cabecera: título «Pasatiempos» (50 px, 800). (v1.6: sin el icono «P». v2.0: sin la fecha, a petición del usuario.)
- Tarjeta **«Continuar partida»** (solo si hay una en curso; la más reciente): arriba «Continuar partida»; título con el juego y su dificultad o nivel («Sudoku · Fácil», «Palabras · Nivel 12», «Rummy · Intermedio»), detalle (p. ej. «37 de 81 casillas · 04:12», con el tiempo solo si se muestra el cronómetro, o «Te quedan 16 fichas») y botón «Reanudar» (píldora `--superficie`). Fondo: el tapete del Rummy si es una partida de Rummy, con las primeras fichas del atril; en los demás juegos, `--j-fondo` de ese juego con su barra de progreso.
- **Juegos**, en este orden: Sudoku, Sudoku de sumas (v1.9), Palabras, Parejas de números, Cálculos cruzados, Rummy, como **baldosas de juego** (§3.3) en una **lista de cinco filas iguales** (v1.8, a petición del usuario: antes dos columnas y el Rummy, más bajo, a lo ancho, y las baldosas no medían lo mismo): en cada fila, el dibujo del juego (en un hueco del mismo ancho para todos), el nombre y el subtítulo, y «Jugar» a la derecha. Las filas reparten el alto disponible. (v1.9) Con el Sudoku de sumas son seis. Medido: con texto Grande en horizontal no cabían (955 px de alto en 820: «Parejas de números» y «Cuentas en forma de crucigrama» se partían en dos líneas), así que ahí el nombre baja a 30 px y el subtítulo a 19,2 px y caben en una línea; con texto Grande, el relleno de las baldosas pasa de 12 a 10 px (en vertical, con la partida a medias del Sudoku de sumas, sobraban 9 px). Con texto normal caben sin cambios. Se descartó 3 + 2 (tres arriba, dos abajo): con tres columnas, «Parejas de números» no cabe con texto Grande.
- (v2.0) Botón «En la hucha / 1.250 pesetas», que abre la Hucha de Estadísticas (§4.5): en vertical a la derecha del título y en horizontal debajo de él, centrado en la columna.
- Botones grandes **Estadísticas** y **Ajustes** (botones secundarios), abajo.
- Horizontal: columna izquierda de 340 px con cabecera, «Continuar» y Estadísticas/Ajustes; a la derecha las baldosas, con la misma disposición.
- (v1.9) **Medidas para el iPad de 8.ª generación** (810 × 1080), medido con texto normal y Grande, con y sin partida a medias (la más alta, la del Rummy con sus fichas): antes, en vertical, la pantalla se desplazaba (132 px de más) y en horizontal no cabía (204 px de más: con la columna izquierda de 420 px, «Sudoku de sumas», «Parejas de números» y «Cálculos cruzados» se partían en dos líneas). Ahora: en horizontal, columna izquierda de 340 px (antes 420), hueco del dibujo de 116 px (antes 140) y dibujos algo más pequeños (fichas del Rummy de 34 px, cartas de Parejas de 42); con texto Grande, el título «Pasatiempos» baja a 48 px para caber en la columna. En vertical, baldosas de 84 px (81 con Grande; antes 100): dibujos de 60 px (56 con Grande), relleno de 10 px, 12 px entre baldosas y Estadísticas/Ajustes de 72 px; con texto Grande, nombre de 30 px y subtítulo de 19,2 px, como en horizontal. Con más alto (sin partida a medias, o en un iPad mayor), las baldosas crecen para llenarlo. En horizontal, la tarjeta «Continuar partida» lleva el título a 26 px (también con texto Grande) para que quepa en una línea, y del Rummy enseña solo una fila con las 5 primeras fichas (antes 8 en dos filas y el título partido: la tarjeta resultaba demasiado cargada, a petición del usuario). Títulos largos como «Sudoku de sumas · Experto» siguen ocupando dos líneas.
- Al elegir un juego con dificultades, preguntar la dificultad con botones grandes (Fácil / Medio / Difícil / Experto), recordando la última elegida (se resalta).
- Si ese juego tiene una partida a medias, la ventana ofrece primero «Seguir con la partida empezada»; elegir una dificultad empieza una nueva y la anterior queda registrada como **abandonada**.
- Mientras un juego no esté terminado (fases futuras), su tarjeta muestra «Próximamente» en lugar de «Jugar».

### 4.2 Estadísticas
- Estilo (v1.6): pantalla sobria, con `--acento` y sin colores de juego salvo una muestra pequeña del color de cada juego junto a su nombre en el selector.
- Selector de juego: **Sudoku · Sumas · Palabras · Parejas · Cálculos · Rummy** (también en vertical; v1.9: «Sumas» es el nombre corto del Sudoku de sumas; medido: en vertical con texto Grande no caben en una fila —780 px en 724—, así que ahí van en dos filas de tres). Solo aparecen los juegos ya disponibles; con uno solo no hay selector y el título es «Estadísticas · Sudoku».
- Cuatro cifras: Partidas jugadas, Partidas terminadas (o ganadas), Racha actual (días seguidos con alguna partida terminada), Tiempo total. Las cuatro cajas miden lo mismo en todos los juegos y sus números tienen el mismo tamaño (v1.6). Su alto (180 px; 216 con texto Grande) ya cuenta con un valor o una etiqueta en dos líneas («menos de 1 min», «Lo más que ha tenido»), para que no cambie al pasar de una sección a otra (v2.0).
- **Mejor tiempo** por dificultad («Sin partidas» si no hay).
- **Últimas partidas** (5 como máximo): fecha relativa («Hoy», «Ayer», «7 nov»), dificultad, duración, resultado.
- Específicas: Palabras → nivel alcanzado y palabras extra; Rummy → partidas ganadas por jugador y puntos.
- (v2.0) **Histórico** en todas las secciones: lista con «Este mes», «El mes pasado», «Hace 2 meses» y «Hace 3 meses» (meses de calendario). Cada fila: en los juegos, «10 partidas, 5 terminadas» (o «ganadas» en Parejas) y el tiempo jugado en negrita; en Palabras, «14 niveles» y el tiempo; en el Rummy, «9 partidas, 3 ganadas» y tus puntos («+55 puntos»); en la Hucha, solo el total del mes («−15»). Sin nada ese mes: «Sin partidas» («Sin niveles»; en la Hucha, «Sin movimientos»). En vertical va debajo de las cuatro cajas; en horizontal, a todo lo ancho debajo de las dos columnas (en media pantalla las filas no caben en una línea). Lógica en `historicoMeses` (`js/core/estadisticas.js`) e `historicoHucha` (`js/core/hucha.js`), con pruebas.
- (v2.0, §4.5) **Hucha**, la primera opción del selector y la que se ve al abrir Estadísticas, sin muestra de color («Hucha · Sudoku · Sumas · … · Rummy»; luego se recuerda la elegida mientras la app esté abierta). Con siete, en vertical van en dos filas de cuatro (con texto Grande, tres filas de tres); en horizontal caben en una. Se abre también desde el botón de la hucha de Inicio (`#/estadisticas/hucha`). Muestra: cuatro cajas como las de los juegos («Pesetas en la hucha», «Lo más que ha tenido», «Ganado» con signo, «Perdido» con signo); debajo, «Desde el sábado, 5 de diciembre.» y el botón **«Volver a 100 pesetas»** (secundario; v2.0: antes «Empezar de cero», que parecía dejarla a 0), que pregunta antes en una ventana «Volver a 100 pesetas» («La hucha vuelve a tener 100 pesetas.» y, en otra línea, «Se borra todo lo ganado y lo perdido.», con «Volver a 100 pesetas» y «Cancelar»); la lista **«Por juego»** (cada juego: lo que ha dejado, una sola cifra con signo en negrita, «−72»; «Sin movimientos» si no ha movido nada. v2.0: el desglose «+20 y −92» se quitó a petición del usuario, por complicado); y **«Últimos movimientos»** (10 como máximo: fecha relativa, juego, qué ha sido —«Premio», «Entrada», «Pista», «Añadir números», «Partida» en el Rummy, «Abandono»— e importe con signo, los positivos en `--acento-texto`). Los movimientos seguidos del mismo juego, la misma clase y el mismo día van juntos («Hoy · Parejas · 9 pistas · −45»), para que unas pistas no tapen lo demás.

### 4.3 Ajustes
Estilo (v1.6): pantalla sobria, con `--acento`, sin colores de juego.

Disposición (v1.9, a petición del usuario: la de la v1.8 resultaba aparatosa, con mucho texto grande y los botones a todo el ancho): **una sola columna en las dos orientaciones** (como mucho 860 px de ancho, centrada), con las tarjetas en este orden: Generales, Sudoku, Sudoku de sumas, Palabras, Cálculos cruzados, Rummy. **Cada ajuste en una fila:** el nombre a la izquierda (20 px, 700) y el selector a la derecha, con botones a la medida de su texto (56 px de alto, al menos 72 de ancho, texto de 19 px; «Grande», a 22 px, enseña el tamaño), y una línea `--linea` entre filas. Si el selector no cabe junto al nombre (en vertical, «Tiempo por turno» y «Velocidad de los rivales»; con texto Grande, también Tema, Modo de juego y Nivel de los rivales), pasa debajo, alineado a la derecha, y el nombre no se parte. Cabecera de cada tarjeta (24 px, 800) con fondo **`--seleccion`** y texto `--texto` (v1.9: con `--acento-suave` apenas se distinguía del blanco de la tarjeta; se comparó con `--acento` y texto blanco, que se confundía con los botones elegidos). Medido a 810 × 1080 y 1080 × 810 con texto normal y Grande: nada se sale ni se parte. La pantalla se desplaza.

Disposición anterior (v1.8): en horizontal, arriba y a todo el ancho los ajustes generales (Tema, Tamaño del texto y Sonido, uno al lado del otro, cada uno con su título y debajo su selector; anchos 3 : 2 : 2 según el número de botones, para que los siete midan lo mismo; con texto Grande, 5 : 3 : 2, para que quepan «Automático» y «Grande»); debajo, los de los juegos en dos columnas: Sudoku, Sudoku de sumas (v1.9), Palabras y Cálculos a la izquierda y Rummy a la derecha (antes los generales ocupaban solos la columna izquierda); en estas columnas, un botón cuyo texto no cabe en su parte («Sin límite» y «Muy despacio» con texto Grande) se lleva lo que necesita y los demás se reparten el resto a partes iguales (v1.8; antes se partía en dos líneas). En vertical, una sola columna en el mismo orden (dos columnas no caben: los selectores del Rummy necesitan todo el ancho). Cada tarjeta empieza con una **cabecera** con su título (28 px, 800), todas iguales: fondo `--acento-suave` y texto `--texto` (v1.8, a petición del usuario; se probó con el color de cada juego y era demasiado color, sin ayudar a reconocerlos). Títulos: «Generales», «Sudoku», «Sudoku de sumas», «Palabras», «Cálculos cruzados», «Rummy»; dentro, cada ajuste con su nombre corto (22 px, 700): «Nivel de los rivales», «Tiempo por turno», «Velocidad de los rivales», «Mostrar cronómetro», «Modo de juego» (antes «Rummy: nivel de los rivales»…; para el lector de pantalla los selectores siguen llevando el nombre del juego delante).

Secciones (en vertical la pantalla se desplaza). Las de cada juego solo aparecen cuando ese juego está disponible:
- **Tema:** Claro / Oscuro / Automático.
- **Tamaño del texto:** Normal / Grande.
- **Sonido** (v1.8, §3.5): sí por defecto.
- **Sudoku:** Mostrar cronómetro (sí), Resaltar números iguales (no), Límite de errores (Ninguno | 3 | 5; por defecto Ninguno; v1.9, a petición del usuario). Sin «Marcar errores en rojo» desde la v1.9 (decisión del usuario: los errores se marcan siempre).
- **Sudoku de sumas** (v1.9): los mismos que el Sudoku, con sus propios valores: Mostrar cronómetro (sí), Resaltar números iguales (no), Límite de errores (Ninguno). Sin «Ayuda de sumas» (decisión del usuario, v1.9).
- **Palabras: modo de juego:** Crucigrama / Lista (más difícil).
- **Cálculos cruzados:** Límite de errores (Ninguno | 3 | 5; por defecto Ninguno; v2.0, §4.5 y §5.4). Sin «Marcar errores en rojo» desde la v2.0 (decisión del usuario, como en los sudokus: los errores se marcan siempre).
- **Rummy: nivel de los rivales:** Principiante / Intermedio / Experto (común a los tres; se aplica desde la próxima partida; v1.8: sin nota debajo, a petición del usuario).
- **Rummy: tiempo por turno** (v1.6): Sin límite (por defecto) / 2 min / 1 min / 30 s. (v1.8: sin nota debajo; antes «Si se acaba, robas una ficha. Se aplica desde tu próximo turno.»)
- **Rummy: velocidad de los rivales** (v1.7): Normal (0,6 s por paso) / Despacio (1,2 s, por defecto) / Muy despacio (2 s). (v1.8: sin nota debajo) Se aplica desde el siguiente turno de un rival.
- **Rummy: mostrar cronómetro** (v1.6): sí por defecto.
- Pie: versión de la app.

### 4.4 Comunes a todos los juegos
- Pausa automática del cronómetro cuando la app pasa a segundo plano.
- Al terminar: pantalla de enhorabuena sencilla (sin animaciones bruscas) con tiempo, dato destacado y botones «Otra partida» e «Inicio» (en el Rummy, en vez del tiempo, quién ha ganado y la tabla de puntos; en Parejas sin jugadas, cuántos números quedaban y cuántas parejas has quitado). (v1.8) Es una tarjeta que **flota en el centro, sobre el juego**, con el velo de las ventanas (`--velo`) detrás; el tablero y los controles se quedan como estaban (antes la tarjeta ocupaba el sitio de los controles y todo cambiaba de tamaño). Lo mismo la tarjeta «En pausa» del Sudoku. El foco va a su primer botón.
- «Inicio» durante una partida guarda y sale sin preguntar.
- **Deshacer** ilimitado dentro de la partida en Parejas (Palabras no lo tiene; en el Rummy, «Deshacer jugada» devuelve la mesa y el atril al principio del turno). (v2.0, decisión del usuario) Sudoku, Sudoku de sumas y Cálculos ya no lo tienen: como lo correcto queda fijo y los errores se ven en rojo, hacía lo mismo que «Borrar».

### 4.5 La hucha: pesetas que se ganan y se pierden (v2.0, fase 8)
A petición del usuario: una hucha común a toda la app, en **pesetas** (de juego; nada se compra ni se paga de verdad). Da emoción a las partidas sin cambiar las reglas de ningún juego. Lógica y precios en `js/core/hucha.js`, con pruebas en `tests/hucha.test.js`.

**Principios**
- **Todos los juegos dan pesetas.** Jugar sin límite de errores nunca hace perder: se gana poco. Con límite, la partida es **una apuesta**: se paga una entrada al empezar y se gana mucho más (decisión del usuario: así el límite decide si se arriesga). Excepciones decididas por el usuario: Parejas siempre es una apuesta y el Rummy siempre se juega «a peseta el punto».
- **La hucha nunca baja de 0.** Se empieza con **100 pesetas** (también al «Volver a 100 pesetas»). Un pago que no llega se queda en lo que hay.
- **Se escribe con letras:** «1.250 pesetas», «1 peseta»; nunca «Pts», «₧» ni otros símbolos. Números con punto de millar; en los movimientos, con signo («+40», «−20»).
- **Nunca impide jugar:** si no llega para la entrada, la partida se juega igual, sin apuesta (ver «Sin pesetas»). Palabras y las partidas sin límite siempre dan algo, y así la hucha se vuelve a llenar.
- **Abandonar es perder:** empezar otra partida con una a medias (la anterior queda `abandonada`) no devuelve la entrada; en el Rummy se pagan los puntos del atril. Al elegir empezar otra, si la que se deja costó algo (entrada pagada o, en el Rummy, puntos del atril), se pregunta antes en una ventana «Empezar otra partida»: «Si empiezas otra, pierdes la entrada de esta partida.» / «Si empiezas otra, pagas los puntos de tu atril.» y, en otra línea, «Son 20 pesetas.» (texto centrado, a 28 px de los botones como en los avisos flotantes; igual en «Volver a 100 pesetas»), con «Empezar otra» y «Seguir con esta» (la «X» no hace nada). Si no cuesta nada, no pregunta. (v2.0: la frase fija en la ventana se quitó; esta pregunta solo sale cuando hace falta.) Salir con «Inicio» no es abandonar: la partida se guarda y sigue.
- **Deshacer no devuelve pesetas** (una pista o «Añadir números» pagados siguen pagados). En Parejas, volver a tocar «Pista» con la pareja ya marcada no cobra otra vez.

**Precios**

| Juego | Sin límite de errores | Con límite (apuesta): entrada | Si la terminas, cobras | Pista (y «Añadir números») |
|---|---|---|---|---|
| Sudoku, Sudoku de sumas, Cálculos cruzados | Premio: Fácil 2 · Medio 4 · Difícil 8 · Experto 16 | Fácil 10 · Medio 20 · Difícil 40 · Experto 80 | Con límite 3: el doble de la entrada (20 · 40 · 80 · 160). Con límite 5: una vez y media (15 · 30 · 60 · 120) | Fácil 2 · Medio 5 · Difícil 10 · Experto 20 |
| Parejas de números | — (siempre es apuesta) | 20 | 50 | Pista 5 · «Añadir números» 2 |
| Palabras | Premio por nivel: 4 letras 1 · 5 letras 2 · 6 letras 3 · 7 letras 4; en modo Lista, 1 más | — (no se puede perder) | — | 1 |
| Rummy | — | — | «A peseta el punto» (abajo) | — |

- **«Cobras»** es lo que entra en la hucha al terminar (la entrada ya se pagó): con límite 3, ganas tanto como apostaste.
- **Las pistas, sin apuesta** (sin límite y Palabras): se restan del premio de esa partida, que no baja de 0; la hucha no se toca. **Con apuesta** (con límite y Parejas): se pagan de la hucha al usarlas; si no llega, la pista se da igual y se paga lo que haya. También se paga la pista que termina la partida.
- **Al llegar al límite de errores** o en Parejas «No quedan jugadas»: no se cobra nada (se pierde la entrada).
- **Rummy, a peseta el punto:** se usa la puntuación de la partida (§5.5). Si ganas, cobras de cada rival los puntos de sus fichas. Si pierdes, pagas los puntos de las tuyas, **50 como mucho** (para no perder media hucha de golpe si no has podido hacer la primera bajada). Al abandonar, pagas los puntos que tienes en ese momento, con el mismo máximo (al principio de la partida, casi siempre 50). Sin entrada: siempre se puede jugar.
- Las partidas que ya estaban a medias al llegar la v2.0 se terminan **sin pesetas** (no pagaron entrada; el Rummy tampoco paga ni cobra, ni al abandonarlo).

**Cómo se fijaron los precios** (medido en el PC con partidas simuladas, diciembre de 2026):
- *Parejas* (2.000 tableros por estrategia): gana el 50 % quien no ve 1 de cada 3 parejas, el 66 % quien elige al azar entre las que hay, el 73 % quien toma la primera y el 91 % quien mira un paso adelante; se añaden números de 2,2 a 3,5 veces por partida. Con la primera propuesta (cobro 60 y «Añadir números» a 5) el despistado perdía 8 pesetas por partida; con cobro 50 y «Añadir números» a 2, queda casi igual (−2) y quien juega bien gana de 7 a 21 por partida.
- *Rummy* (200 partidas por combinación, el jugador jugado por los propios rivales del ordenador, con su tiempo de pensar reducido a la décima parte para que diera tiempo): jugando como Intermedio se gana el 23–28 % de las partidas y de media entre +3 y +14 pesetas por partida (con 200 partidas el margen es de unas ±3, así que +3 es casi empatar); jugando como Principiante, unas −8 contra Intermedio o Experto. Con el tiempo reducido, Experto apenas se distinguió de Intermedio: estas cifras no miden la fuerza real de cada nivel. Al perder se pagan unos 15–20 de mediana; solo 1 de cada 10 derrotas pasa de 50, así que el máximo apenas cambia la media (con 30 o 40 sería parecido) y se queda en 50.
- *Sudoku, Sudoku de sumas y Cálculos*: los errores de una persona no se pueden simular; los precios son de criterio y se revisarán viendo cómo va la hucha.

**Sin pesetas:** si al empezar una partida con límite (o una de Parejas) la hucha no llega para la entrada, una tarjeta flotante «Sin apuesta» avisa «No tienes pesetas para la entrada (20 pesetas).» y, en otra línea, «Esta partida es sin apuesta.» con el botón «Empezar» (el reloj espera), y se juega sin apuesta: con el premio pequeño de las partidas sin límite y las pistas restándose de él (en Parejas, sin premio y con pistas gratis). El límite de errores, que es un ajuste del juego, se mantiene (v2.0: antes se quitaba, y el usuario vio que el límite «no aplicaba»); al llegar a él se pierde la partida, sin pesetas que perder.

**Dónde se ve**
- **Inicio:** botón «En la hucha / 1.250 pesetas» (56 px de alto, dos líneas: la etiqueta a 18 px y la cantidad a 22 px en negrita), que abre Estadísticas en «Hucha». En vertical, a la derecha del título (no ocupa alto); en horizontal, debajo del título. Medido a 810 × 1080, 1080 × 810, 820 × 1180 y 1180 × 820, con texto normal y Grande y con la partida a medias más alta (Rummy): cabe sin desplazarse.
- **Ventana de elegir dificultad:** en cada botón, debajo de la dificultad, «Entrada: 20 pesetas» o «Premio: 4 pesetas». En Parejas y el Rummy (sin dificultades; la ventana solo sale con una partida a medias) no hay «O empieza otra:»: el botón «Nueva partida» lleva debajo «Entrada: 20 pesetas» o «A peseta el punto». Sin frases explicativas (las quitó el usuario): las reglas están en la ayuda y en el aviso al empezar.
- **Durante la partida** (v2.1, a petición del usuario; antes la línea «Apuesta: 20 pesetas · En la hucha: 75 pesetas · Errores: 1 de 3», que era «aburrida» y repetía la entrada ya avisada al empezar): una **zona de pesetas** con tres piezas, sin «texto: valor»: (1) la **hucha**: el cerdito (56 × 47 px; 64 × 54 en horizontal) y «84 pesetas» en grande (28 px, 32 en horizontal; 800), en todas las partidas con pesetas, con apuesta o sin ella; (2) una **pastilla** con lo que se gana al terminar: «+40 si la terminas» (`--gana-fondo` / `--gana-texto`, 18 px, 800); sin apuesta, el premio que queda («+4 si la terminas», baja con las pistas) o, si ya no queda, «Sin premio» en gris (`--pista` / `--texto-2`); en Parejas, «+50 si dejas el tablero vacío»; en Palabras, «+2 al acabar el nivel» (sin hucha); (3) con límite, los **errores**: «Errores» y un círculo por error permitido (26 px, borde 3 px `--borde`; cada error, uno relleno de `--error-fondo` con borde `--error` y una ✕ dibujada en `--error-cifra`). El lector de pantalla oye frases enteras: «En la hucha: 84 pesetas», «Si la terminas, ganas 40 pesetas», «Errores: 1 de 3». La entrada («Apuesta: …») ya no se repite. Va donde iba la línea: en vertical, una fila centrada encima de los botones (en Cálculos, encima de la bandeja; en Palabras, encima de «Palabras extra»), que se parte en dos si no cabe, también sobre una tarjeta `--superficie` (v2.1, a petición del usuario: antes sin fondo en vertical; radio 24 px, relleno 6 × 24 px, a la medida de la fila; medido a 810 × 1080 con texto normal y Grande: cabe en todos los juegos); en horizontal, encima de los botones, en una **tarjeta** `--superficie` (radio 24 px) con la hucha arriba y la pastilla y los errores debajo (sin tarjeta si no hay hucha: Palabras). Lógica en `datosMarcador` (`js/core/hucha.js`), con pruebas; dibujo en `pintarMarcador` (`js/core/ui.js`). El precio va **en el botón**, debajo de su nombre: «Pista / 2 pesetas»; en Parejas, «Quedan 3 · 2 pesetas» en «Añadir números». La barra de juego no cambia.
- **Al empezar una partida con apuesta:** una tarjeta flotante «Entrada: 20 pesetas» con «Has pagado 20 pesetas por entrar.» y, en otra línea, «Si la terminas, cobras 40 pesetas.» (en Parejas, «Si dejas el tablero vacío, cobras 50 pesetas.») y el botón «Empezar»; el reloj espera. Si no llega para la entrada, la de «Sin apuesta» (abajo). Las partidas sin apuesta no la muestran.
- **Al terminar:** la tarjeta de enhorabuena añade, entre dos líneas finas, «Has ganado 40 pesetas» (o «Esta vez, sin premio») y «En la hucha: 1.250 pesetas»; la de partida perdida, «Has perdido la entrada: 20 pesetas»; en el Rummy, «Has ganado 87 pesetas» / «Has pagado 34 pesetas» debajo de la tabla de puntos; si la hucha no llegaba, lo dice: «Te tocaba pagar 21 pesetas, pero solo tenías 11 pesetas.» (o «…pero la hucha estaba vacía.» con «No has pagado nada»).
- **Estadísticas → Hucha** (§4.2).

**El cerdito (v2.1, a petición del usuario).** Dibujo propio de una hucha de cerdito, sacado del lienzo de diseño «Hucha de pesetas» y adaptado (fuente, tamaños y animaciones más suaves). Código en `js/core/cerdito.js`. Dos dibujos: **normal** y **rota** (partida en dos, con trocitos; la hucha «llena» del lienzo no se usa, decisión del usuario). Es decorativo (`aria-hidden`): lo que dice va siempre escrito al lado.
- **Inicio:** en el botón «En la hucha», a la izquierda de las dos líneas (48 × 40 px; el botón no crece). Con 0 pesetas, la rota.
- **Estadísticas → Hucha:** a la izquierda de «Desde el …» y «Volver a 100 pesetas» (96 × 80 px); con 0 pesetas, la rota.
- **Aviso «Sin apuesta»:** la rota, quieta, encima del texto.
- **Aviso «Entrada: 20 pesetas»:** sin cerdito; encima del texto, la pastilla roja «−20 pesetas».
- **Tarjeta del final** (todos los juegos y el Rummy): el cerdito encima de las líneas de pesetas (en lugar de la línea fina de arriba). Si has ganado algo, la escena **ganar** y la primera línea va en la **pastilla verde** («Has ganado 40 pesetas»); si has perdido la entrada o has pagado en el Rummy, la escena **perder** y la **pastilla roja** («Has perdido la entrada: 20 pesetas», «Has pagado 34 pesetas»); sin premio, el cerdito normal quieto y sin pastilla («Esta vez, sin premio»); si no has pagado porque la hucha estaba vacía, la rota. «En la hucha: …» sigue debajo, como antes. Si la tarjeta no cabe en la pantalla, el cerdito se hace más pequeño.
- **Al pagar en la partida** (v2.1, a petición del usuario): al pagar una pista (o «Añadir números»), la cantidad de la hucha baja de golpe, el cerdito pone ojos tristes y la lágrima durante 1,5 s (si se paga otra vez, cuenta desde el último pago), y junto a la cantidad aparece «−2» en `--pierde-texto`, en negrita, que sube unos 16 px despacio mientras se desvanece (1,2 s); cada pago, el suyo. Sale a la derecha si hay sitio; si no, encima, sin tapar nada. **Sin apuesta** (partidas sin límite y Palabras) el cerdito no cambia: el «−2» sale junto a la pastilla del premio, que baja (decisión del usuario: el premio se mantiene). Si no se paga nada (hucha vacía o premio ya a 0), no sale. Con «Reducir movimiento», el «−2» no sale: solo cambia la cifra.
- **Animaciones** (en la tarjeta del final; decisión del usuario; durante la partida, solo lo de arriba): se ven **una sola vez**, unos 2 s, y se quedan quietas en la imagen final; nada se repite. *Ganar:* una moneda cae despacio en la ranura, el cerdito da un saltito de 4 px (sin estirarse ni aplastarse), pone los ojos contentos y salen dos destellos dorados que se apagan. *Perder:* sin temblor; el cerdito se inclina un poco una vez y vuelve, una moneda sale de la ranura y se desliza fuera desvaneciéndose, y se queda con los ojos tristes y una lágrima (la lágrima, decisión del usuario). La pastilla aparece con un fundido cuando la moneda ha entrado o salido. Con «Reducir movimiento» se ve directamente la imagen final.
- **Colores fijos** (iguales en los dos temas): cuerpo `#F7A99A`, patas, oreja y rabo `#E98A7A`, hocico `#FFC9B4`, mejilla `#F08877`, ojos, ranura y boca `#3D2B12`, brillo blanco al 45 %, grieta `#D9705F`, trocitos de polvo `#B9B4C2`; moneda `#F2C14E` con borde `#C98F12` y centro `#FFF6DA`; destellos `#F2C14E`; lágrima `#6FB6F0`.
- **Pastillas** (tokens, §3.2): ganar `--gana-fondo` con texto `--gana-texto`; perder `--pierde-fondo` con `--pierde-texto`. Texto de 20 px en negrita, con la monedita dibujada delante (22 px), radio de píldora.

**Datos (§2.5):** el saldo no se guarda aparte: es 100 más la suma de los movimientos, y así cada cobro o pago es una sola escritura. Almacén `movimientos`: `{ id, fecha, juego, concepto: 'entrada'|'premio'|'pista'|'añadir'|'rummy'|'abandono', importe }` (positivo o negativo; los pagos van en fila para que dos seguidos no lean el mismo saldo). `progreso.hucha = { desde }`: fecha del último «Volver a 100 pesetas» (o de la primera vez que se abrió la app con la v2.0). La partida en curso guarda sus pesetas en el estado (`pesetas`: si es apuesta, entrada, cobro o premio, precios), para que reanudarla no cambie nada; la del Rummy guarda además `abandono` (lo que se paga si se abandona). «Volver a 100 pesetas» borra los movimientos y pone `desde` en hoy (no toca partidas ni estadísticas).

---

## 5. Juegos

### 5.1 Sudoku
- Tablero 9×9; casillas de 76 px en la pantalla de referencia; bloques 3×3 con línea de 3 px.
- **Generación en el dispositivo** con **solución única** (generar solución completa aleatoria → quitar números comprobando unicidad con un resolutor).
- Dificultades: **Fácil, Medio, Difícil, Experto**. Orientativo: 40, 32, 27 y 24 números dados; idealmente clasificar también por técnica necesaria.
- Interacción: tocar casilla → tocar número (teclado 1–9). Modo **Notas** (anotaciones pequeñas 3×3 en la casilla). Botones: Borrar, Notas (activo/inactivo), Pista (v2.0: sin Deshacer; en horizontal, «Borrar» y «Notas» en una fila y «Pista» a todo el ancho debajo).
- **Pista:** rellena correctamente la casilla seleccionada si está vacía o equivocada; si no, una con una sola posibilidad o, si no la hay, la que tenga menos. Contar pistas usadas.
- Resaltados: fila, columna y bloque de la seleccionada; números iguales (si el ajuste está activo).
- Errores: un número distinto de la solución se pinta siempre en `--error` (v1.9: ya no es un ajuste).
- (v2.0, a petición del usuario) **Un número correcto queda fijo:** no se puede cambiar por otro, ni borrar. Como los errores se ven siempre en rojo, un número que no está en rojo es correcto y nunca hace falta cambiarlo; así un toque sin querer no cuesta un error. Igual en el Sudoku de sumas.
- **Límite de errores** (v1.9, ajuste; por defecto ninguno): con 3 o 5, cuenta cada número equivocado que se pone (borrarlo no lo descuenta; las pistas no cuentan). El límite se fija al empezar la partida (cambiar el ajuste vale para las nuevas; las partidas de antes no tienen límite). Encima de los botones, «Errores: 1 de 3» (en la barra no cabía en vertical). Al llegar al límite: sonido de perder, el reloj se para y una tarjeta «Partida terminada · Has cometido 3 errores.» (v2.1, a petición del usuario; antes «Has llegado a 3 errores, el límite que tienes en Ajustes.») con «Otra partida» e «Inicio»; el resultado se guarda como `perdida`. Igual en el Sudoku de sumas.
- Al poner un número, borrar esa nota en la fila/columna/bloque.
- Números completos (9 colocados): botón del teclado atenuado.
- Diseños: `Sudoku-A` (vertical), `Sudoku-Light-H` (horizontal) y sus versiones oscuras.

### 5.2 Palabras
Rueda de letras con la que se forman palabras. **Dos modos** (ajuste):
- **Crucigrama:** las palabras se colocan cruzadas; las letras compartidas ayudan.
- **Lista** (estilo Zen Word): cada palabra en su propia fila de casillas, sin cruces; ordenadas por longitud, en dos columnas.

Reglas:
- **1.000 niveles fijos** (v1.4; antes 100) en `data/palabras/niveles.json`, de 4 letras (niveles 1–100) a 7 letras (651–1.000), con las palabras más frecuentes al principio. Sirven para ambos modos. Se generan con `herramientas/palabras/` y se validan en las pruebas.
- Formato de nivel:
```json
{ "id": 3, "letras": ["A","M","O","R"],
  "palabras": ["AMOR","MORA","ROMA","RAMO"],
  "extra": ["MAR","AMO","ORA"],
  "crucigrama": [ {"palabra":"AMOR","fila":0,"col":0,"dir":"H"},
                  {"palabra":"MORA","fila":0,"col":1,"dir":"V"} ] }
```
- Palabras en **mayúsculas sin tildes** (Á→A, Ü→U); la **Ñ** es una letra propia. Solo palabras españolas comunes, sin nombres propios, sin palabras malsonantes ni ofensivas, de 3 letras o más.
- Las palabras del nivel deben poder formarse con las letras (respetando cuántas veces aparece cada una). Las del crucigrama deben cruzarse sin contradicciones ni palabras accidentales en la cuadrícula.
- Crear un **script de validación** (`tests/`) que compruebe los 1.000 niveles; además, cada palabra ocupa una tira completa del crucigrama (no puede quedar dentro de otra). Fuentes: diccionario es_ES de LibreOffice (MPL 1.1) y FrequencyWords (CC BY-SA 4.0), citadas en `data/palabras/FUENTES.md`; todas las palabras de los niveles revisadas a mano (`excluidas.txt`).
- **Interacción:** deslizar el dedo por las letras **y también** tocar letras una a una. La palabra en curso aparece sobre la rueda; se comprueba al levantar el dedo o, en modo toque, al tocar la palabra en curso. Tocar fuera la borra.
- Palabras **extra** (válidas pero no del nivel): se guardan y se muestran como «Palabras extra encontradas».
- Botones: **Mezclar** (reordena la rueda) y **Pista** (descubre una letra de una palabra pendiente; si con eso se ve entera, cuenta como encontrada). Pistas ilimitadas pero contadas. En el crucigrama, una palabra pendiente que queda entera a la vista porque sus letras las han descubierto otras palabras y pistas también cuenta como encontrada, en el mismo momento, también si la última letra que le faltaba la descubre una pista para otra palabra (v1.8; antes no contaba y «Pista» dejaba de hacer nada: el nivel parecía atascado; y con la letra de una pista, hasta la siguiente jugada).
- Al completar: «¡Nivel completado!» y «Siguiente nivel». Se guarda el nivel alcanzado. «Jugar» en Inicio abre directamente el nivel en curso (sin ventana de elección); Inicio muestra «Nivel N de 1.000». Estadísticas de Palabras: último nivel completado, palabras extra, racha, tiempo total y últimos niveles.
- Diseños: `Palabras-Light`, `Palabras-H-Light` (crucigrama), `Palabras-Lista-Light`, `Palabras-Lista-H-Light` (lista) y oscuros.

### 5.3 Parejas de números
Juego clásico de emparejar números (tipo «Take Ten»).
- Tablero de **9 columnas**, números del 1 al 9.
- Se eliminan **parejas** de números **iguales** o que **sumen 10**.
- Dos casillas pueden emparejarse si están:
  - juntas en horizontal, vertical o diagonal; o
  - en la misma fila, columna o diagonal con **solo casillas ya eliminadas** entre ellas; o
  - una al **final de una fila** y la otra al **principio de la siguiente**, leyendo el tablero como texto seguido (saltando casillas eliminadas).
- Los números eliminados quedan visibles en gris claro (`--eliminado`). Cuando una fila queda entera eliminada, desaparece.
- **Añadir números:** copia los números restantes (en orden) al final del tablero. **4 usos** por partida.
- Pista: ilumina una pareja válida; si no hay, sugiere «Añadir números».
- Fin: tablero vacío → ganada. Sin parejas y sin «Añadir números» → «No quedan jugadas» con «Otra partida».
- Tablero inicial: aleatorio, unos 27–36 números (3–4 filas), garantizando al menos varias parejas posibles.
- Interacción: tocar un número (queda marcado con `--j-fuerte`, §3.2) y después el segundo; si no es válido, aviso suave y queda seleccionado el segundo.
- Concreción (v1.3): el tablero inicial tiene al menos 4 parejas posibles; el tablero muestra al menos 8 filas y se desplaza por dentro si hay más. En Estadísticas, las partidas sin jugadas aparecen como «Sin jugadas».
- Diseños: `Parejas-Light`, `Parejas-H-Light` y oscuros.

### 5.4 Cálculos cruzados
Crucigrama de cuentas.
- Tablero 7×7 (Fácil y Medio) y 9×9 (Difícil y Experto). Cuentas de la forma `a op b op c = r` (7×7) que se cruzan.
- Disposición (7×7, como en `Calculos-Light`): las cuentas horizontales ocupan las filas 0, 2 y 4 (el `=` en la columna 5 y el resultado en la columna 6); las verticales, las columnas 0, 2 y 4 (el `=` en la fila 5 y el resultado en la fila 6). La fila 6 y la columna 6 solo contienen resultados, no cuentas. En 9×9 es igual con 4 cuentas por sentido (filas/columnas 0, 2, 4, 6; `=` en la 7; resultado en la 8).
- Operadores por dificultad: **Fácil** + y −; **Medio** + − ×; **Difícil** + − × ÷; **Experto** + − × ÷, tableros 9×9 con más huecos.
- Se respeta la **prioridad de operaciones** (× y ÷ antes que + y −). Todos los resultados y pasos intermedios son **enteros no negativos**; la división siempre es exacta. Números de 1 a 20 (Fácil hasta 10).
- **Generación en el dispositivo:** crear valores válidos → elegir huecos → comprobar con un resolutor que la solución sea **única**.
- La **bandeja** contiene exactamente los números que faltan (con repeticiones si las hay).
- Interacción: tocar casilla vacía → tocar número de la bandeja. Borrar devuelve el número a la bandeja. Pista (coloca un número correcto). (v2.0: sin Deshacer.)
- (v2.1, a petición del usuario) En horizontal, la columna de la derecha sigue el mismo orden que en vertical y que el Sudoku: arriba la tarjeta de las pesetas, en medio los números de la bandeja (centrados a lo ancho y a lo alto; encima, si lo hay, el aviso) y abajo «Borrar» y «Pista». Antes, los números arriba y la tarjeta entre ellos y los botones.
- (v2.1, a petición del usuario) Sin textos de instrucciones en la pantalla: se quitaron «Coloca los números para que todas las cuentas sean correctas.» y «Toca una casilla vacía y después un número:» (cómo se juega está en la ayuda). La línea de encima del tablero solo aparece con un aviso («Primero toca una casilla vacía.», «Están todos colocados, pero alguna cuenta no sale…», «¡Todas las cuentas son correctas!»); al salir, el tablero se ajusta al sitio que queda.
- Errores: un número distinto de la solución se ve siempre en rojo (v2.0: antes era el ajuste «Marcar errores en rojo»; el usuario pidió que fuera así en todos los juegos). Un número correcto queda fijo, como en el Sudoku: no se cambia, ni se borra, ni se deshace.
- **Límite de errores** (v2.0, ajuste; por defecto ninguno): como en el Sudoku (§5.1): cuenta cada número distinto de la solución que se pone; «Errores: 1 de 3» encima de la bandeja; al llegar, tarjeta «Partida terminada» y resultado `perdida`. Con él la partida es una apuesta (§4.5).
- Fin: todas las cuentas correctas → enhorabuena.
- Concreción (v1.3): huecos por dificultad 5 / 6 (7×7) y 8 / 11 (9×9); resultados de 0 a 30 en Fácil y de 0 a 100 en el resto; en Medio y superiores hay al menos una × o ÷, y en Difícil y Experto al menos una ÷. La solución es única contando con los números exactos de la bandeja. (v1.8) Ningún 1 junto a × o ÷ (nada de «× 1» ni «÷ 1»: antes eran más de la mitad de las divisiones) y como mucho 1 de cada 10 números es un 1, redondeando hacia arriba: 1 en los tableros de 7×7 y 2 en los de 9×9 (antes, un 20–30 %); si en un aparato lento a mitad del tiempo de preparación aún no hay tablero, se vuelven a permitir, y si se acaba el tiempo sin ninguno, se sigue probando en vez de fallar. Si se tocan números sin haber elegido casilla y solo queda un hueco vacío, el número va ahí.
- Diseños: `Calculos-Light`, `Calculos-H-Light` y oscuros (el diseño vertical ya funciona de forma interactiva y sirve de ejemplo de tablero correcto).

### 5.5 Rummy (fichas)
Juego de fichas numeradas al estilo del Rummikub clásico (no usar ese nombre ni su logotipo). **El jugador contra 3 rivales del iPad:** Kira, Toby y Milo (v2.1; antes Lola, Paco y Carmen) (en pantalla, en una fila con el jugador y en el orden en que se juega; ver «Pantalla»).

**Material:** 106 fichas: números del 1 al 13 en 4 colores (rojo, azul, negro, verde), dos de cada, más 2 comodines.

**Reglas:**
- Cada jugador empieza con 14 fichas. Empieza un jugador al azar.
- Combinaciones válidas en la mesa:
  - **Serie:** 3 o 4 fichas del mismo número y colores distintos.
  - **Escalera:** 3 o más números seguidos del mismo color (el 1 no va después del 13).
- **Primera bajada:** suma mínima de **30 puntos** solo con fichas propias, sin tocar la mesa. Hasta entonces no se puede reorganizar la mesa.
- Después: se pueden añadir fichas y **reorganizar libremente** toda la mesa, siempre que al terminar el turno todas las combinaciones sean válidas y se haya puesto al menos una ficha propia.
- Si no puede o no quiere jugar: **roba una ficha** y termina el turno.
- **Comodín:** sustituye a cualquier ficha. Se puede recuperar de la mesa sustituyéndolo por la ficha que representa; el comodín recuperado debe usarse en ese mismo turno.
- **Fin:** gana quien se queda sin fichas. Si se acaba el montón y nadie puede jugar, gana quien tenga menos puntos en el atril. (v1.8, a petición del usuario) Si pones tu última ficha y la mesa está bien, la partida termina sola, sin tocar «Terminar turno»; si la mesa aún no está bien, termina en cuanto la arreglas.
- **Puntuación:** cada perdedor resta la suma de sus fichas (comodín = 30); el ganador suma el total.
- **Deshacer jugada** devuelve la mesa y el atril al estado del principio del turno.

**Interacción (pensada para una persona mayor):**
- **Tocar ficha → tocar destino** (combinación de la mesa, zona «Nueva combinación» o atril). También arrastrar.
- Al tocar una ficha, se levanta y se marca con un anillo `--acento` de 4 px por dentro (v1.8; antes un borde por fuera, que la hacía parecer más pequeña). Las que has puesto este turno, con un anillo de 3 px, también por dentro.
- Las combinaciones no válidas se marcan con borde rojo y al tocar «Terminar turno» un aviso explica por qué no se puede («Hay una combinación no válida en la mesa.» / «La primera bajada debe sumar 30 puntos (llevas 21).» / «En tu primera bajada no puedes usar las combinaciones de la mesa, solo tus fichas.»; v1.9: antes había un solo aviso para los dos casos y, si ponías fichas en combinaciones de otros, decía que no llegabas a 30 aunque los tuvieras).
- **Avisos (v1.7):** sin línea de instrucciones encima del atril. Los avisos aparecen en un cartel sobre la parte de abajo del tapete, sin empujar nada, y se quitan al tocar cualquier cosa (el de «Se acabó tu tiempo» no lo tapan los mensajes de los rivales y se quita al tocar, a los 8 s o, como tarde, al empezar tu turno: ver «Turno y tiempo»).
- Ordenar el atril: dos botones **«Ordenar»** que enseñan con un ejemplo lo que hacen (v1.8; antes «Ordenar 1 2 3» y «Ordenar por color», y el primero daba 4 4 4, lo contrario de lo que sugería): tres fichas pequeñas dibujadas (7 rojo, 7 azul, 7 negro, para las series; 7 8 9 azules, para las escaleras), sin la palabra «Ordenar» (a petición del usuario). Para el lector de pantalla: «Ordenar por números iguales» y «Ordenar por escaleras». (v1.7) Al ordenar, las combinaciones que ya tienes en el atril van primero, cada una separada por un hueco de media ficha: series de 3 o 4 (una ficha de cada color) con el primero y escaleras de 3 o más con el segundo; detrás, el resto. Al repartir en las dos baldas no se parte nunca una combinación (ver «Atril con casillas»).
- **Atril con casillas (v1.7):** el atril tiene casillas (2 baldas de 10 —v1.8, para que las fichas sean más grandes, como en el juego comercial de referencia; durante la v1.8 fueron 12, y antes 10—; si tienes más de 20 fichas, cada balda crece una casilla, y vuelve a 10 cuando sobran; una partida guardada con 12 por balda pasa a 10 si las casillas sobrantes están vacías, sin cambiar las fichas de balda). Arrastrando una ficha de tu atril a una casilla vacía se queda ahí; encima de otra ficha, se intercambian. Se puede hacer también durante el turno de los rivales, y no cuenta como jugada («Deshacer jugada» no cambia). «Ordenar» llena las casillas en orden: la balda de arriba primero, con una casilla vacía entre combinaciones (cada hueco es una casilla). Una combinación nunca se parte entre las dos baldas (v1.8; antes, a veces sí): si no cabe entera arriba, baja entera, y las fichas sueltas van abajo detrás de ella o, si no caben, llenan entero el final de la balda de arriba (por orden) y siguen abajo; si arriba quedan menos de 5 casillas libres, no se usan (v1.8: antes subían solo las que sobraban, y 3 o 4 sueltas junto a una serie parecían otra combinación). Si así no cabe todo, las baldas crecen las casillas que hagan falta (las vacías de separación también cuentan), y **lo mismo con «7 7 7» que con «7 8 9»**: el atril toma el tamaño del orden que más ocupa, para que no cambie de tamaño al pasar de un orden a otro (v1.8, a petición del usuario; antes, con 20 fichas, un orden daba 10 por balda y el otro 13). Mientras no cambien tus fichas, ese tamaño se mantiene: no se quitan las casillas vacías del final (v1.8; antes a veces se quitaban al pintar y en un 5–11 % de los atriles de 18 a 22 fichas el tamaño seguía cambiando). La ficha que robas, o la que vuelve de la mesa al atril, va detrás de la última ficha de la balda de arriba (si no cabe, de la de abajo; si no, a cualquier casilla vacía); arrastrándola de la mesa a una casilla concreta, va a esa casilla. Las casillas vacías se insinúan apenas (`#8A5428` al 35 %), y la casilla a la que apunta la ficha que arrastras lleva un contorno discontinuo blanco. Al empezar una partida, las fichas llegan en el orden en que se reparten, una detrás de otra desde la balda de arriba, sin agrupar (a petición del usuario: antes salían ya ordenadas con las series separadas, y se veía la jugada antes de mirar); durante el reparto, las casillas que esperan su ficha se ven marcadas como las vacías. Tu orden se guarda con la partida. Tocar sigue sirviendo para elegir una ficha y llevarla a la mesa (no para reordenar).
- Los turnos de los rivales se muestran despacio, al ritmo del ajuste «Velocidad de los rivales» (v1.7; 1,2 s por paso por defecto). En la tarjeta del rival, en lugar de sus fichas: «piensa…»; si va a cambiar combinaciones de la mesa, primero se enmarcan («juega…»), después se ve la mesa reorganizada («reorganiza», o «coloca» si solo añade fichas) y luego cada ficha que pone («pone» y la ficha dibujada en pequeño; el lector de pantalla oye «pone 7 roja»; el comodín, «pone comodín»); si roba, «roba». (v1.8, a petición del usuario: frases cortas para que quepan en la tarjeta con texto Grande; antes «pensando…», «va a cambiar la mesa», «va a añadir fichas», «reorganiza la mesa…», «coloca fichas…», «pone 7 roja», «roba una ficha», que se cortaban; lo demás ya se ve en la mesa.) (v1.8) Lo que no cambia se queda en su sitio: cada combinación nueva ocupa el lugar de la de antes con la que comparte más fichas, y las nuevas del todo, los huecos que queden o el final (antes la mesa salía en el orden del buscador y, al verse moverse las fichas, parecía que cambiaba todo). Si una combinación desaparece (sus fichas pasan a otras) y no hay una nueva para su sitio, lo ocupa la última de la mesa, en vez de correrse un puesto todas las que van detrás. Al acabar, vuelve a verse cuántas fichas tiene (v1.8: ya no se queda escrito lo que ha hecho, para que haya menos texto; lo que ha puesto sigue teñido en la mesa).

**Inteligencia de los rivales** (un nivel común, ajuste en Ajustes). Todos **pueden reorganizar la mesa**. Se calcula en un **Web Worker** para no bloquear la pantalla.
- Núcleo común: un buscador que, a partir de todas las fichas de la mesa más las del atril, encuentra una distribución en combinaciones válidas que coloque el máximo de fichas del atril (o el máximo de puntos), con límite de tiempo.
- **Principiante:** límite ~0,3 s; baja en cuanto puede; a veces (≈30 %) se queda con una jugada peor; no se guarda fichas.
- **Intermedio:** límite ~1 s; coloca el máximo posible en cada turno.
- **Experto:** límite ~2–3 s; además estrategia: se guarda fichas para bajar muchas de golpe cuando le conviene, usa el comodín solo cuando aporta mucho, vigila cuántas fichas les quedan a los demás y, si alguien va a cerrar, baja todo lo que pueda.
- Si el límite de tiempo se agota, usar la mejor solución encontrada hasta entonces.
- **La búsqueda parte de la mesa como está (v1.8):** prueba primero cada combinación de la mesa alargada con fichas del rival, luego tal como está, y solo después las que le quitan fichas a otra combinación; entre dos fichas iguales (o dos comodines), la que ya estaba en esa combinación, y si una está en el atril del rival, también la variante con ella. Antes, con más de 50 fichas en la mesa, la búsqueda a menudo se quedaba sin tiempo sin encontrar ni siquiera la mesa tal como estaba y el rival robaba pudiendo jugar (en 1.000 partidas simuladas, 1.568 robos así; ahora ninguno, salvo el experto que se guarda el comodín a propósito). Red de seguridad: si aun así no encuentra nada, antes de robar prueba lo sencillo (añadir fichas a la mesa o bajar solo con las suyas).
- **Reorganizar solo lo necesario (v1.8):** el buscador decide qué fichas pone el rival, pero devuelve la mesa rehecha a su manera aunque bastara con añadir fichas. Así que, con esas mismas fichas, primero se intenta colocarlas sin deshacer nada (alargando escaleras, completando series de 4 o con combinaciones nuevas solo con sus fichas); si no se puede, deshaciendo una sola combinación de la mesa, luego dos, luego tres (hasta 0,4 s más); y solo si así tampoco, la reorganización completa del buscador. Medido en partidas simuladas: las jugadas que tocan la mesa pasan del 95 % al 68 %, y las que la rehacen entera, a una de cada cinco; juega igual de bien (coloca las mismas fichas).

**Pantalla** (ver diseños `Rummy-Light`, `Rummy-H-Light` y oscuros): (v1.8) el tapete verde ocupa **toda la pantalla**, como una mesa de juego: la barra, los rivales, el atril y los botones van encima, y la mesa no lleva marco. La barra es la común (§3.3) pero sin el título «Rummy» a la vista (sigue para el lector de pantalla): en el centro no hay nada (v1.8: la pastilla de turno se quitó; el turno se ve en la fila de jugadores). Combinaciones en el tapete. **Jugadores (v1.8):** Tú, Kira, Toby y Milo, en el orden en que se juega (antes, solo los rivales, y en horizontal en una columna a la derecha); cada uno, una tarjeta con su **carita** (dibujo propio, no emoji), su nombre («Tú» para ti) y «14 fichas» o, mientras juega, lo que hace; alto fijo (si el texto no cabe, termina en «…»). En vertical, en una fila encima del tapete: tarjetas en forma de píldora, carita de 40 px a la izquierda y las dos líneas a su derecha. En horizontal, **dentro de la barra**, entre «Inicio» y «Deshacer jugada», con 32 px de aire a cada lado (v1.8: el cronómetro de la partida baja encima del botón único «Robar ficha», en 24 px, para dejar sitio a los jugadores; en vertical sigue en la barra): carita de 36 px arriba y las dos líneas debajo, centradas; la barra del Rummy pasa a unos 100 px de alto, pero el tapete gana unos 30 px de alto al no haber fila aparte (en vertical la barra no tiene sitio y sobra alto). Sin dorsos dibujados, sin «Le toca» ni «aún no ha bajado» (v1.8, para que haya menos texto). Debajo del tapete, el atril de madera (dos baldas de casillas) y los botones: «7 7 7» y «7 8 9» uno encima del otro y el botón único «Robar ficha» / «Terminar turno» con el alto de los dos — en vertical, debajo del atril y centrados, en **una sola fila de 72 px** (v2.1, a petición del usuario, para dar más alto al tapete: 48 px más en el iPad, de 555 a 603, sin cambiar el tamaño de las fichas; antes los «Ordenar» iban uno encima del otro y el botón único tenía el alto de los dos; se probó con 56 px y los botones quedaban demasiado pequeños): «7 7 7» y «7 8 9» pegados a la izquierda (fichitas de 30 × 40 px, como en horizontal) y el botón único a la derecha (20 rem de ancho como mínimo) con «Robar ficha · quedan 23» en una línea, a 24 y 20 px («Terminar turno», a 24 px); el alto es en px y no crece con texto Grande. El montón, en esa misma fila, con la pila más pequeña (40 px de ancho) y «quedan 23» a su lado. Se descartó poner los «Ordenar» a la izquierda del atril y el botón a la derecha también en vertical: las fichas del atril bajarían de 63 a unos 36 px; en horizontal (v1.8, a petición del usuario; antes los tres a la derecha), los «Ordenar» a la izquierda del atril y el botón único a su derecha, separados del atril 32 px, con el alto del atril y un ancho fijo (el botón único, 128 px; si la pantalla es más ancha, atril y botones van centrados en vez de estirarse los botones; las fichitas de «Ordenar», de 30 × 40 px). En el botón único, «Robar ficha» (o «Terminar turno») a 22 px y, en horizontal, debajo y separado 16 px, «quedan 23» a 18 px, centrados (en vertical, en la misma línea). «Deshacer jugada» arriba a la derecha: desde la v1.8, un círculo de 56 px solo con la flecha de deshacer, como el «?» (excepción pedida por el usuario a «botones con texto», para dejar sitio a los jugadores; para el lector de pantalla se llama «Deshacer jugada»). Entre jugadores, 12 px (en horizontal antes 24: solo la tarjeta de quien juega tiene fondo, así que no se tocan); la primera fila de fichas de la mesa, 24 px por debajo de los jugadores (14 de margen de la mesa y 10 de separación), lo mismo que de una fila a la siguiente (media ficha) (v1.8, a petición del usuario; antes 34).

**Turno y tiempo (v1.6):**
- **De quién es el turno (v1.8):** la tarjeta del jugador al que le toca se rellena con el color del Rummy (`--j-fondo`, contorno `--j-texto`) y su nombre va más grueso; en la tuya, debajo, «tu turno» (en el instante entre la última jugada de un rival y tu turno, «te toca…»). Al acabar la partida no se ilumina ninguna. Antes (v1.7) lo decía una pastilla en el centro de la barra («Tu turno», «Juega Paco…»), que se ha quitado.
- **Cronómetro** de la partida en la barra, a la derecha (en horizontal, encima del botón único; ver «Pantalla») (ajuste «Rummy: mostrar cronómetro»). Se para cuando la app pasa a segundo plano.
- **Tiempo por turno** (ajuste; por defecto sin límite): (v1.8) cuenta para todos: el **contorno de la tarjeta** del jugador al que le toca se va consumiendo de forma continua según se le acaba el tiempo, como la manecilla de un reloj (empieza arriba en el centro y avanza en el sentido de las agujas): 6 px en amarillo `#FFE066` (el de las jugadas de los rivales, que destaca sobre el tapete), sobre una pista `--j-texto` al 35 %; con 10 s o menos, en `--error`, y además (v2.1, a petición del usuario; antes con 5 s o menos) el fondo de la tarjeta late suavemente hacia un rojo muy claro (`--error` al 30 % sobre `--j-fondo`) y vuelve, un ciclo cada 2 s (excepción pedida por el usuario a «sin animaciones bruscas»: es un fundido lento, no un parpadeo, muy por debajo de 3 destellos por segundo; con «Reducir movimiento» no late). Sin sonidos. Al empezar cada turno el contorno aparece entero de golpe (v1.8: antes se rellenaba deprisa desde como quedó en el turno anterior, y a veces a medias). Sustituye al borde fijo de la tarjeta; con «Sin límite» la tarjeta lleva su borde fijo de siempre. En tu tarjeta, además, el tiempo escrito junto a tu nombre: «Tú · 0:45» (debajo, «tu turno»); en las de los rivales no cabe, solo el contorno. Los rivales deciden en pocos segundos; si a uno se le acaba el tiempo mientras se ve su jugada (puede pasar con «Muy despacio»), la termina igualmente y su contorno se queda vacío. Para ti: Al acabarse, ocurre lo mismo que con «Robar ficha» (lo puesto vuelve al atril; con el pozo vacío se pasa el turno) y se avisa «Se acabó tu tiempo: has robado una ficha.» (v1.8: el aviso se quita al tocar la pantalla o a los 8 s, y como tarde al empezar tu turno; los mensajes de los rivales no lo tapan. Antes se quedaba durante toda la ronda de los rivales). La cuenta se para con la app en segundo plano; al reanudar una partida guardada, el turno empieza de nuevo con todo su tiempo.
- **Botón único (v1.8; antes «Robar ficha» y «Terminar turno» por separado):** si no has cambiado nada en la mesa, dice «Robar ficha» y, debajo y separado 16 px, «quedan 23» (botón `--superficie` con texto `--texto`), o «Pasar turno» con el montón vacío; en cuanto pones una ficha o mueves la mesa, pasa a «Terminar turno» en `--j-texto` con texto `--j-fondo` (verde oscuro en el tema claro). Mientras juegan los demás (v1.8, a petición del usuario; antes se quedaba «Robar ficha» desactivado, que no tenía sentido), el botón se convierte en **el montón**: una pila de fichas boca abajo (`--dorso`, con un marco interior), ladeadas, y «quedan 44» debajo (en vertical, al lado; no sobre la ficha de arriba: parecería una ficha del 44); sin caja de botón; la pila tiene hasta 5 fichas revueltas (5 con 40 o más; 4, 3, 2 y 1 con menos de 40, 25, 12 y 5) y la de arriba muestra el canto de otras cuatro debajo, para que se vea un montón; vacío, un hueco discontinuo y «montón vacío». Para el lector de pantalla, «Montón, quedan 44». Para robar después de haber puesto fichas, primero «Deshacer jugada» (así no se roba sin querer perdiendo lo colocado); el aviso «Pon alguna ficha tuya en la mesa. Si prefieres robar, toca «Deshacer jugada».» lo explica. El nivel se ve en Inicio.
- **Colocación de las combinaciones en la mesa (v1.8, a petición del usuario; `disposicion.js`):** filas fijas. Antes iban una detrás de otra, como las palabras de un párrafo: si una crecía y ya no cabía en su fila, bajaba y empujaba a todas las de detrás. Ahora cada combinación se queda en su fila: la que crece y ya no cabe sale de ella (queda un hueco al final de esa fila) y va al **primer hueco donde quepa**, de arriba abajo, o, si no hay, al final. Las nuevas de los rivales, también al primer hueco; las tuyas, al final, donde está «Nueva combinación» (la ficha aparece donde la sueltas); si una tuya de este turno crece y no cabe, sigue al final. Durante la jugada de un rival, cada combinación cuenta ya con las fichas que va a tener, para no moverse dos veces. Si la mesa ya no cabe, primero se recoloca todo sin huecos (en el orden en que se leía) y, si aun así no cabe, las fichas se hacen más pequeñas. Se recoloca todo de cero al girar el iPad, al abrir una partida, si una combinación ya no cabe a lo ancho o si la mesa gana al menos una fila de alto teniendo las fichas encogidas; por unos píxeles (el atril encoge con más de 20 fichas) no. «Deshacer jugada» devuelve cada combinación a su sitio. Para el lector de pantalla, las combinaciones se numeran en el orden en que se leen. Comparado en 300 partidas simuladas por orientación (1.180 × 820 y 820 × 1.180) con lo de antes: las combinaciones que saltan de fila sin haber cambiado pasan de 1.374 a 299 en horizontal y de 2.416 a 599 en vertical; se probó también mandarlas siempre al final, y quedaba en 792 y 1.684 (la mesa se llena antes y hay que cerrar huecos más a menudo). **Al encoger, ya no se deja sitio de más (v2.0, a petición del usuario: «no me importa que sobre espacio siempre y cuando no se reduzca el tamaño de las fichas»): las fichas encogen solo lo justo para que quepa la mesa, aunque así cambien de tamaño más a menudo (con las medidas de abajo, unas 5,4 y 3,8 veces por partida en vez de 3,5 y 2,9).** Hasta la v2.0 se dejaba sitio detrás de «Nueva combinación» para dos combinaciones de 3 fichas más (v1.8, a petición del usuario tras simularlo): si no, la mesa vuelve a no caber enseguida y las fichas encogen otra vez. Antes se dejaba sitio para una fila entera más, y por cómo se reparten las combinaciones en filas, a menudo quedaba vacío más de una fila de tapete: con las fichas encogidas, más de 100 px vacíos abajo en una de cada ocho jugadas en horizontal y una de cada cinco en vertical. Si ese sitio de más no cabe ni con fichas de 34 px, el tamaño más grande con el que cabe todo sin él (antes se quedaban en 34 px sin necesidad, por ejemplo 34 en vez de 41); con la mesa del iPad no llega a pasar, es una protección para mesas más llenas o más bajas. Comparado en 300 partidas simuladas por orientación (las mismas partidas para cada opción, con las medidas de la mesa del iPad), con las fichas ya encogidas: con una fila de más, ficha al final de 44,8 px en horizontal y 45,6 en vertical, 2,4 y 2,5 cambios de tamaño por partida, 56 y 62 px vacíos abajo de media y más de 100 px vacíos en el 12 % y el 21 % de las jugadas; con sitio para dos combinaciones de 3, 46,8 y 46,4 px, 3,5 y 2,9 cambios, 32 y 42 px vacíos y más de 100 px en el 3 % y el 11 %; sin dejar sitio, 47,5 y 47,0 px pero 5,4 y 3,8 cambios. También se probaron una sola combinación de 3 (4,2 y 3,2 cambios), la fila de más solo si costaba 5 px o menos (4,1 y 2,8 cambios, pero más hueco) y dejar que las fichas vuelvan a crecer cuando sobra sitio (casi no cambia nada: el hueco se crea al encoger). (En esta simulación los rivales piensan con la décima parte de tiempo y las partidas son algo más cortas que en la de las filas fijas, por eso los cambios de tamaño con la fila de más salen 2,4 y 2,5 en vez de 1,6 y 2,0.)
- **Tamaños (v1.8):** margen inferior de 24 px; botones de abajo de 56 px de alto como mínimo. Las fichas del atril son **del mismo tamaño que las del tapete**: las que caben con 10 por balda (72 px de ancho como máximo): en un iPad de 1.180 × 820, 71 px en horizontal (con los botones a los lados, separados 32 px) y 64 en vertical (v1.8, a petición del usuario tras compararlas con las del juego de referencia, que medían unos 70 × 100; antes, con 12 por balda, 58–62 y 52). Las del tapete empiezan con el tamaño normal, el del atril con 10 por balda (v1.8: antes, el que tuvieran las del atril; con muchas fichas en el atril, estas encogían y arrastraban a las de la mesa aunque sobrara tapete), y solo se reducen si la mesa no cabe: hasta el tamaño más grande (al píxel) con el que todo cabe, sin pasar nunca de 34 px de ficha como mínimo (solo si ni así cabe, la mesa se desplaza). **Ninguna combinación es más ancha que la mesa** (v1.8): con una escalera larga (en vertical, de 11 fichas o más), las fichas se hacen lo justo más pequeñas para que quepa en una línea; antes se partía en dos líneas, parecían dos combinaciones y cambiaba de fila en cada turno. **Entre filas, siempre media ficha**, como entre las combinaciones de una fila; lo que sobra de alto queda abajo, donde crece la mesa (v1.8, a petición del usuario: antes ese sobrante se repartía entre las filas, hasta una ficha de separación, y con pocas filas o al encoger, en la mitad de las jugadas o más, las filas quedaban desproporcionadamente separadas). «Nueva combinación» ocupa siempre su sitio, también fuera de tu turno (invisible y sin poder tocarse), para que el tamaño de las fichas no cambie entre turnos y la mesa no se mueva (v1.8; antes aparecía y desaparecía y toda la mesa se desplazaba en cada cambio de turno) (v1.8: antes se reducían de 4 en 4 px y a veces quedaba abajo una franja vacía, como si faltara una fila). El atril tiene siempre sitio para 20 fichas (10 por balda) y su ancho no cambia entre turnos; con más fichas se ensancha (en horizontal, sin quitar sitio a los botones, que tienen un ancho fijo) y, si no cabe, las fichas se hacen más pequeñas. Texto de los botones ≥ 18 px.
- Cada ficha: número grande en su color + **símbolo del color debajo** (● ▲ ■ ◆) para distinguirlas aunque cueste ver los colores. Comodín: carita.

**Concreción (v1.5):**
- Una sola partida por vez (sin rondas). Orden de turno: Tú, Kira, Toby, Milo.
- **«Nueva combinación» (v1.8):** la zona mide lo mismo que una combinación de 3 fichas, y una combinación con 1 o 2 fichas reserva ese mismo hueco: así la ficha que pones en la zona aparece justo donde estaba (antes la zona medía 4 fichas; si no cabía al final de una fila bajaba a la siguiente, pero la ficha nueva sí cabía arriba y aparecía en otro sitio).
- **Zona para soltar (v1.7):** una ficha arrastrada cuenta como soltada en una combinación si queda encima de ella o en el tapete a menos de una ficha de distancia (la más cercana); se mira dónde queda la ficha que arrastras y, si no, la punta del dedo. Mientras arrastras, la combinación (o «Nueva combinación») que la recibirá lleva un contorno blanco. Con una ficha elegida, tocar el tapete junto a una combinación también la pone ahí. Dentro de la combinación las fichas se colocan solas en orden.
- Con una ficha elegida, tocar una ficha de una combinación la lleva a esa combinación; tocar el atril la devuelve (solo si era tuya y la pusiste en este turno). Si se acaba el «Tiempo por turno», lo puesto vuelve antes al atril y se roba (o se pasa con el pozo vacío).
- **Fichas que se mueven (v1.8):** en vez de aparecer de golpe, las fichas viajan de un sitio a otro con un movimiento suave (sin rebotes ni giros): la que mueves tú (0,4 s; al arrastrar, desde donde la sueltas), todas al ordenar o deshacer (0,6 s), la que robas, del botón del montón a su casilla (0,9 s), y las de los rivales: cada ficha que ponen sale de su tarjeta y va a su sitio, y al reorganizar las fichas de la mesa se desplazan a su nuevo lugar (0,75 del paso de «Velocidad de los rivales», 1 s como mucho); cuando roban, un dorso va del montón a su tarjeta. **Reparto** al empezar una partida nueva (no al reanudar): las 56 fichas salen del montón de una en una y por turnos (tú, Kira, Toby, Milo); a los rivales les llegan dorsos y su contador sube de 0 a 14, y las tuyas llegan boca abajo a su casilla y se dan la vuelta. Unos 3 s; tocar la pantalla lo termina. (Duraciones alargadas a petición del usuario: antes 0,25 / 0,4 / 0,6 / 0,7 s y reparto de 2 s.) Con «Reducir movimiento» activado en el iPad no se anima nada (no hay ajuste propio en la app).
- **Ver ya la jugada (v2.1, a petición del usuario):** mientras juega un rival, tocar su tarjeta termina su jugada al momento: lo que está volando llega, no hay más esperas ni vuelos, y las fichas quedan en la mesa teñidas como siempre (un solo «tac» al quedar todo puesto). Vale solo para ese rival: el siguiente juega a su ritmo. Nada en la tarjeta indica que se pueda tocar; se explica en la ayuda («Los botones»). Para el lector de pantalla, un botón aparte «Ver ya la jugada de Kira» (dentro de la tarjeta, que avisa de cada cambio, se anunciaría una y otra vez).
- La ficha que acabas de robar se resalta en el atril; lo que hacen los rivales (v1.7, revisado: antes era demasiado llamativo): las fichas que ponen llevan solo la cara teñida `#FFF4C2`, sin contorno; se acumulan durante la ronda y se quitan cuando mueves una ficha o al terminar tu turno. Mientras un rival juega, las combinaciones que está cambiando llevan un marco discontinuo `#FFE066` (4,5:1 sobre el tapete), que desaparece al acabar su jugada. Colores fijos del Rummy. Mientras se anima la jugada de un rival no se marca ninguna combinación como no válida.
- Al reanudar una partida guardada a mitad de tu turno, ese turno empieza de nuevo (como «Deshacer jugada»).
- Experto: se guarda fichas cuando solo podría poner 1 o 2 (con 12 o menos en el atril), usa sus comodines solo si colocan al menos 3 fichas más (o para cerrar), y deja de guardarse en cuanto alguien tiene 3 fichas o menos o se acaba el pozo.
- Estadísticas del Rummy: partidas jugadas y ganadas, racha, tiempo total, tabla «Por jugador» (ganadas y puntos acumulados de cada uno) y últimas partidas con su nivel y ganador.


### 5.6 Ayuda de cada juego (v1.7)
**Botón:** en la barra de cada juego, a la derecha del todo y siempre en el mismo sitio: un círculo de 56 px con un «?» grande, sin texto (excepción pedida por el usuario a «botones con texto»; para el lector de pantalla se llama «Ayuda»). Medido en los seis juegos, en las dos orientaciones y con texto Grande: cabe a la derecha en todos. En el Rummy, «Deshacer jugada» va también solo con su icono (v1.8). Los textos están en `js/juegos/<juego>/ayuda.js`.
**Ventana:** la misma de elegir partida (§3), pero un 50 % más ancha (900 px como máximo): barra con el color del juego, título «Cómo se juega al Sudoku» (al Rummy; a Palabras, a Parejas de números, a Cálculos cruzados) y la «✕» de cerrar; se cierra también al tocar fuera o con Escape. El texto se desplaza hacia abajo. Mientras está abierta, la partida queda en pausa (cronómetro y tiempo por turno parados; en el Rummy, los rivales terminan el paso que estaban enseñando y esperan a que se cierre —v1.8; antes seguían jugando detrás de la ventana—). No se abre sola.
**Textos** (frases cortas; mismos apartados en todos los juegos). (v2.0) Cada juego lleva, antes del *Consejo*, un apartado *Pesetas* con sus precios en unas frases y «Lo que llevas se ve en Inicio y en Estadísticas, en «Hucha».» (textos en `js/juegos/<juego>/ayuda.js`); Cálculos, además, *Límite de errores*.

**Sudoku**
- *Objetivo.* Rellenar todas las casillas con números del 1 al 9 sin que se repita ninguno en la misma fila, en la misma columna ni en el mismo cuadrado de 3 × 3.
- *Cómo se juega.* 1) Toca una casilla vacía. 2) Toca un número de abajo. 3) Si te equivocas, el número sale en rojo: elige esa casilla y toca «Borrar».
- *Los botones.* «Notas»: si está en «sí», los números se apuntan pequeños, como recordatorio. «Pista»: pone el número correcto en la casilla elegida. (v2.1) «Arriba, junto al reloj, el de las dos rayitas: pausa. Para el reloj y tapa el tablero.» (igual en Parejas y Cálculos).
- *Consejo.* Empieza por las filas, columnas o cuadrados a los que les faltan pocos números.

**Sudoku de sumas** (v1.9; a revisar con el boceto)
- *Objetivo.* Rellenar todas las casillas con números del 1 al 9 sin que se repita ninguno en la misma fila, en la misma columna ni en el mismo cuadrado de 3 × 3. Además, los números de cada grupo (las casillas rodeadas con una línea de puntos) tienen que sumar el número pequeño de su esquina, y dentro de un grupo no se repite ningún número.
- *Cómo se juega.* 1) Toca una casilla vacía. 2) Toca un número de abajo. 3) Si te equivocas, el número sale en rojo: elige esa casilla y toca «Borrar».
- *Los botones.* «Notas»: si está en «sí», los números se apuntan pequeños, como recordatorio. «Pista»: pone el número correcto en la casilla elegida. (v2.1) «Arriba, junto al reloj, el de las dos rayitas: pausa. Para el reloj y tapa el tablero.» (igual en Parejas y Cálculos).
- *Consejo.* Empieza por los grupos de dos casillas con sumas muy pequeñas o muy grandes: un 3 solo puede ser 1 y 2, y un 17, 8 y 9. Y recuerda que cada fila, cada columna y cada cuadrado suman 45.

**Palabras**
- *Objetivo.* Formar todas las palabras del nivel con las letras del círculo.
- *Cómo se juega.* 1) Desliza el dedo de una letra a otra sin levantarlo, o tócalas una a una. 2) Al soltar (o al tocar la palabra que se va formando) se comprueba. 3) Si es correcta, aparece en su sitio.
- *Los botones.* «Mezclar»: cambia las letras de sitio; a veces así se ven otras palabras. «Pista»: descubre una letra.
- *Consejo.* Las palabras que existen pero no son del nivel también cuentan: se guardan como «Palabras extra».

**Parejas de números**
- *Objetivo.* Quitar todos los números del tablero, de dos en dos.
- *Cómo se juega.* 1) Toca un número y después otro. 2) Se quitan si son iguales (5 y 5) o si suman 10 (3 y 7). 3) Tienen que estar juntos: al lado, encima, debajo o en diagonal. También valen si entre ellos solo hay casillas ya quitadas, o si uno está al final de una fila y el otro al principio de la siguiente.
- *Los botones.* «Añadir números»: copia al final los números que quedan (4 veces por partida). «Pista»: señala una pareja. «Deshacer»: vuelve atrás.
- *Consejo.* Antes de añadir números, busca bien: suele quedar alguna pareja.

**Cálculos cruzados**
- *Objetivo.* Completar las cuentas, que se cruzan como en un crucigrama, para que todas den bien.
- *Cómo se juega.* 1) Toca una casilla vacía. 2) Toca un número de abajo: solo están los que faltan. 3) Las multiplicaciones y divisiones se hacen antes que las sumas y restas.
- *Los botones.* «Borrar»: devuelve el número a su sitio. «Pista»: pone un número correcto.
- *Consejo.* Empieza por la cuenta a la que le falte un solo número.

**Rummy**
- *Objetivo.* Quedarte sin fichas antes que Kira, Toby y Milo.
- *Combinaciones.* Serie: 3 o 4 fichas del mismo número y de colores distintos (7 rojo, 7 azul, 7 negro). Escalera: 3 o más números seguidos del mismo color (4, 5 y 6 azules). El comodín (la carita) sirve por cualquier ficha.
- *Cómo se juega.* 1) En tu turno, toca una ficha de tu atril y después dónde ponerla: una combinación de la mesa o «Nueva combinación». También puedes arrastrarla. 2) Cuando todo esté bien, toca «Terminar turno». Si pones tu última ficha y todo está bien, ganas al momento, sin tocar nada más. 3) Si no puedes o no quieres poner nada, toca «Robar ficha» (es el mismo botón: dice una cosa u otra según hayas puesto fichas o no).
- *La primera vez.* Tus primeras fichas en la mesa tienen que sumar al menos 30 puntos, en combinaciones nuevas hechas solo con fichas tuyas: esa vez no puedes añadirlas a las combinaciones que ya hay en la mesa. Después ya puedes cambiar de sitio las fichas de la mesa, siempre que al terminar todo quede bien.
- *Los botones.* Los dos «Ordenar»: el de los tres sietes junta los números iguales y el del 7 8 9, las escaleras; separan lo que ya tienes formado. También puedes mover tú las fichas del atril arrastrándolas. «Deshacer jugada»: devuelve todo a como estaba al empezar tu turno; tócalo también si has puesto fichas y prefieres robar. (v2.1) «Mientras juega otro, si no quieres esperar, toca su nombre: su jugada se termina al momento y ves cómo queda la mesa.»
- *Consejo.* Las fichas que acaban de poner los rivales se ven con el fondo amarillo claro.

### 5.7 Sudoku de sumas (v1.9, fase 7)
Juego aparte, no un modo del Sudoku (decisión del usuario). Es un Sudoku «killer»: las reglas del Sudoku y, además, las casillas están repartidas en **grupos** (en los textos técnicos, «jaulas»), cada uno con la **suma** de sus números en la esquina; dentro de un grupo no se repite ningún número. Lleva **cifras de partida** que dependen de la dificultad, como el Sudoku.

**Barra:** título «Sudoku de sumas»; si no cabe en una línea (vertical con texto Grande), se reduce hasta que quepa, sin bajar de 22 px, para que la barra no crezca.

**Pantalla e interacción:** las del Sudoku (§5.1): tablero 9×9 de casillas de 76 px, teclado 1–9, Borrar, Notas, Pista, Pausa, cronómetro, resaltados, errores en rojo, números completos atenuados y las mismas reglas para la Pista y para borrar notas. Lo propio:
- Cada grupo se rodea con una **línea discontinua** de 2 px en `--borde`, a 3 px por dentro del borde de sus casillas, como en la app de referencia del usuario (decisión del usuario: solo línea, sin fondos de colores —el resaltado de fila, columna y bloque los tapaba—; antes de probarlo en el iPad era de 2,5 px en `--texto-2` y a 6 px, y parecía negra y pesada). Contraste ≥ 3:1 sobre `--superficie` y `--resaltado` en los dos temas; en la casilla seleccionada (`--j-fuerte`) se quedaba en 2,0:1 y 1,5:1, así que ahí va en `--texto-2`. Su suma va en la esquina superior izquierda de su primera casilla (la de más arriba y, si hay varias, la de más a la izquierda), en `--texto`, 18 px y 800, sobre el fondo de la casilla para que la línea no la cruce. Como las notas del Sudoku, en px: no cambia con texto Grande.
- El grupo de la casilla seleccionada **no** se resalta aparte (decisión del usuario): solo fila, columna y bloque, como en el Sudoku. Sin «Ayuda de sumas» con las combinaciones posibles (decisión del usuario).
- **Notas y suma no se pueden tapar:** las notas, como en el Sudoku; en la casilla que lleva la suma, la rejilla de notas empieza debajo de la suma y deja libre la línea de abajo, y las notas son de **15 px** (excepción a los 18 px decidida por el usuario: a 18 px no cabían las nueve; probado en `diseno/sumas-boceto.html`). Caben con casillas de 73 px o más (iPad en horizontal y vertical); con menos, la última fila roza la línea de abajo.
- Para el lector de pantalla, cada casilla dice también su grupo: «Fila 3, columna 5, vacía; grupo de 3 casillas que suman 15».

**Generación en el dispositivo**, en un **Web Worker** (mientras tanto, «Preparando el tablero…»; el iPad no se queda parado). Basado en el generador de KSudoku (KDE) y en el del Sudoku de la app:
1. Solución completa al azar.
2. **Grupos:** se hacen crecer desde una casilla, primero desde las que se han quedado encerradas (sin salida o en un callejón), luego al azar; cada uno con un tamaño al azar entre 2 y el máximo de su dificultad, añadiendo casillas vecinas (arriba, abajo, a los lados) sin repetir número. Si queda alguna casilla sola, se une a un grupo vecino que no tenga su número (aunque así pase del máximo en 1); si no se puede, se queda como grupo de 1.
3. **Cifras de partida:** se empieza con el tablero lleno y se quitan números en orden aleatorio; cada hueco se mantiene solo si el tablero se sigue pudiendo resolver **por deducción** con las técnicas permitidas en esa dificultad. Eso garantiza también que la solución es única, y además se comprueba en las pruebas con un resolutor por búsqueda que conoce los grupos.
4. Se comprueba que necesita la técnica mínima de su dificultad; si no, otra solución. Con un tiempo máximo y, si se acaba, el mejor tablero encontrado (como el Sudoku).

**Técnicas del resolutor «humano»** (por niveles, como en el Sudoku). v1.9, revisadas a petición del usuario («en general son demasiado difíciles»): la primera versión clasificaba como «fácil» repasar las combinaciones de cada grupo casilla a casilla, que obliga a apuntar notas y a saberse las combinaciones de memoria. Las guías coinciden en que un Sudoku de sumas fácil tiene **más cifras de partida, grupos pequeños** (de 2 casillas sobre todo) y **grupos a los que les falta una casilla** («un grupo de 10 con un 6 puesto: la otra es un 4»), y que la regla del 45 es ya de nivel medio o alto ([sudoku.com, fácil](https://sudoku.com/killer/easy) y [medio](https://sudoku.com/killer/medium); [SudoCue](https://sudocue.net/killerguide.php); [SudokuWiki](https://www.sudokuwiki.org/Killer_Combinations)). Los dos primeros niveles se hacen **sin notas**:
1. Casilla con un solo candidato, número que solo cabe en un sitio, y **última casilla vacía de un grupo** (lo que falta para la suma).
2. **Grupos con una sola combinación posible** (3 en dos casillas = 1 + 2; 17 = 8 + 9; 6 en tres = 1 + 2 + 3; 24 = 7 + 8 + 9).
3. **Tabla de combinaciones**: qué números caben en un grupo según la suma que le queda, aunque haya varias combinaciones; e intersecciones de bloque y línea.
4. Combinaciones casilla a casilla (con las notas), número obligado de un grupo que está entero en una fila, columna o bloque, y **regla del 45** en una fila, columna o bloque: lo que falta para 45 después de restar los grupos que caben enteros dentro es la suma de las casillas que quedan (hasta 4 casillas); y lo que sobresale, al revés.

**Dificultades** (v1.9, revisadas; medidas en un PC con 30 tableros por nivel):

| Dificultad | Cifras de partida | Tamaño de los grupos | Técnica que necesita | Tiempo de preparación (mediana / máximo) |
|---|---|---|---|---|
| Fácil | 36 | 2 a 3 | nivel 1 (sin notas ni combinaciones) | 1 ms / 12 ms |
| Medio | 26 | 2 a 3 | nivel 2 (combinaciones únicas) | 39 ms / 0,4 s |
| Difícil | 16 | 2 a 4 | nivel 3 (tabla de combinaciones) | 3 ms / 9 ms |
| Experto | 8 | 2 a 5 | nivel 4 (notas y regla del 45) | 25 ms / 0,15 s |

Cada dificultad **necesita** su técnica (con la anterior no se resuelve) y no usa ninguna más difícil. La primera versión (fácil: 30 cifras y grupos de 2 a 3, pero con combinaciones casilla a casilla; medio 15; difícil 8 y grupos hasta 5; experto 4 y grupos hasta 6 con la regla del 45 en varias filas) queda más o menos como el nuevo Experto y por encima. Medido: con solo las técnicas sin notas (nivel 1) se puede bajar a unas 14 cifras con grupos de 2 a 3, así que 36 deja muchos pasos evidentes. Los tableros comprobados con el resolutor por búsqueda tenían solución única.

**Datos:** partida en curso y resultados con `juego: 'sumas'`, como el Sudoku (pistas usadas y errores en `detalles`). Estadísticas: las del Sudoku (mejor tiempo por dificultad).

---

## 6. Fases de trabajo

Cada fase termina con la app publicada en GitHub Pages y probada en el iPad.

| Fase | Contenido | Se da por terminada cuando… |
|---|---|---|
| 1 | Plataforma (Inicio, Estadísticas, Ajustes, tema, tamaño de texto, IndexedDB, offline, instalación) + **Sudoku** | Se instala en el iPad, funciona sin conexión, se puede jugar un Sudoku completo de cada dificultad en vertical y horizontal, se guarda la partida al cerrar y las estadísticas se ven bien. |
| 2 | **Palabras** (ambos modos) + 1.000 niveles validados | Los 1.000 niveles pasan el validador y se pueden jugar en ambos modos, deslizando y tocando. |
| 3 | **Parejas de números** | Reglas de conexión cubiertas por pruebas; partida completa jugable. |
| 4 | **Cálculos cruzados** | El generador produce tableros con solución única en las 4 dificultades (pruebas); partida jugable. |
| 5 | **Rummy** | Reglas cubiertas por pruebas; partidas completas contra 3 rivales en los 3 niveles; el iPad no se bloquea mientras piensan. |
| 6 | **Rediseño visual** «Cada juego, su color» (v1.6, §3) | Letra nueva en `/fonts/`; tokens nuevos en `css/base.css`; Inicio, los cinco juegos (Palabras en sus dos modos), Estadísticas, Ajustes y las ventanas (elegir dificultad, pausa, enhorabuena) con el estilo nuevo, en vertical y horizontal, tema claro y oscuro, texto normal y grande; sin cambios en reglas ni datos guardados. |
| 7 | **Sudoku de sumas** (v1.9, §5.7) | El generador produce tableros con solución única en las 4 dificultades, comprobada en las pruebas con un resolutor por búsqueda que conoce los grupos; cada dificultad necesita su técnica; el tiempo de preparación medido en el iPad; partida jugable en vertical y horizontal, temas claro y oscuro, texto normal y Grande; Inicio, Estadísticas y Ajustes con el sexto juego; el Sudoku sigue funcionando igual tras mover su base común. |
| 8 | **La hucha** (v2.0, §4.5) | Precios ajustados con partidas simuladas (cuántas se ganan en Parejas y en el Rummy por nivel); reglas de pesetas cubiertas por pruebas; límite de errores en Cálculos; la hucha en Inicio, en la elección de dificultad, durante la partida, al terminar y en Estadísticas, en las dos orientaciones, temas claro y oscuro, texto normal y Grande; «Volver a 100 pesetas» funciona; las partidas a medias de antes siguen sin pesetas; probado en el iPad. |

---

## 7. Pruebas
- Lógica separada de la vista para poder probarla con `node --test`: generadores y resolutores (Sudoku, Sudoku de sumas, Cálculos; en el de sumas, la unicidad se comprueba con un resolutor por búsqueda distinto del que genera), validación de niveles (Palabras), reglas de conexión (Parejas), validación de combinaciones, primera bajada y búsqueda (Rummy).
- Revisión visual en Safari con tamaños 810×1080 y 1080×810 (y también 820×1180 y 1180×820), ambos temas y ambos tamaños de texto, comparando con `diseno/`.

---

## 8. Decisiones abiertas
Para confirmar con el usuario cuando llegue cada fase:
1. ~~Fuente de la lista de palabras en español (licencia).~~ **Decidido:** ver §5.2 y `data/palabras/FUENTES.md`.
2. ~~Palabras: comprobar la palabra al soltar el dedo o con un botón «Comprobar» en modo toque.~~ **Decidido:** al soltar el dedo (y, en modo toque, al tocar la palabra en curso), sin botón «Comprobar».
3. ~~Rummy: ¿jugar a una sola partida o a varias rondas con puntuación acumulada?~~ **Decidido:** una sola partida (por ahora).
4. ~~¿Sonidos opcionales (desactivados por defecto)?~~ **Decidido:** sin sonidos. (v1.8: cambiado a petición del usuario: sonidos activados por defecto y que se pueden quitar, §3.5.)
5. Rediseño (fase 6), pantallas sin maqueta resueltas aplicando §3 (pendientes de visto bueno): Palabras en modo crucigrama igual que el modo lista; la ventana de elegir partida lleva el título en una barra con el color del juego; las tarjetas de pausa y enhorabuena, una franja superior con el color del juego; Estadísticas y Ajustes, sobrias, con una muestra del color de cada juego en el selector de Estadísticas.
6. Sudoku de sumas (fase 7, v1.9), pendiente de decidir con el boceto:
   - ~~Cómo se marcan los grupos~~ **Decidido:** línea discontinua.
   - ~~Ayuda de sumas~~ **Decidido:** no.
   - ~~Color del juego~~ **Decidido:** «arena» (§3.2). Falta su dibujo para Inicio.
   - ~~Resaltar el grupo de la casilla seleccionada~~ **Decidido:** no.
   - ~~Experto: 4 o 2 cifras de partida~~ Decidido primero 4 cifras y grupos de 2 a 6; **después (v1.9) todos los niveles se revisaron por ser demasiado difíciles**: Experto con 8 cifras y grupos de 2 a 5 (§5.7).
   - ~~Título en la barra~~ **Decidido:** «Sudoku de sumas» completo. Si no cabe en una línea (en vertical con texto Grande), el título se hace más pequeño hasta que quepa (como mínimo 22 px); el subtítulo pasa debajo como en los demás juegos y la barra no crece.
   - ~~Notas en la casilla con la suma~~ **Decidido:** 15 px y línea de 2 px a 3 px del borde en `--borde` (§5.7).
   Boceto: `diseno/sumas-boceto.html` (con el servidor local), con todas estas opciones, en las dos orientaciones, los dos temas y los dos tamaños de texto. Visto en el boceto: con «Colores» solo, el gris de la fila, columna y bloque de la casilla elegida tapa los colores de los grupos y en esa cruz no se distinguen.
