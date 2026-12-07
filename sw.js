// Service worker de Pasatiempos (ESPECIFICACION.md §2.2).
// «Primero la caché»: la app funciona sin conexión desde la primera visita.
//
// AL PUBLICAR CUALQUIER CAMBIO: subir VERSION (y la de js/version.js; una prueba
// comprueba que coinciden). Así el iPad detecta que hay versión nueva.
// AL AÑADIR O QUITAR ARCHIVOS: actualizar ARCHIVOS (una prueba lo comprueba).

const VERSION = 34;
const CACHE = `pasatiempos-v${VERSION}`;

const ARCHIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'data/palabras/niveles.json',
  'css/base.css',
  'css/componentes.css',
  'css/pantallas.css',
  'fonts/AtkinsonHyperlegibleNext-Bold.woff2',
  'fonts/AtkinsonHyperlegibleNext-ExtraBold.woff2',
  'fonts/AtkinsonHyperlegibleNext-Regular.woff2',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'icons/icono-192.png',
  'icons/icono-512-maskable.png',
  'icons/icono-512.png',
  'js/app.js',
  'js/version.js',
  'js/core/actualizacion.js',
  'js/core/ajustes.js',
  'js/core/ayuda.js',
  'js/core/azar.js',
  'js/core/cerdito.js',
  'js/core/db.js',
  'js/core/estadisticas.js',
  'js/core/formato.js',
  'js/core/hucha.js',
  'js/core/final.js',
  'js/core/partidas.js',
  'js/core/reloj.js',
  'js/core/reto.js',
  'js/core/sonido.js',
  'js/core/sudoku-base.js',
  'js/core/tema.js',
  'js/core/ui.js',
  'js/juegos/calculos/calculos.css',
  'js/juegos/calculos/ayuda.js',
  'js/juegos/calculos/index.js',
  'js/juegos/calculos/reglas.js',
  'js/juegos/catalogo.js',
  'js/juegos/palabras/ayuda.js',
  'js/juegos/palabras/index.js',
  'js/juegos/palabras/palabras.css',
  'js/juegos/palabras/reglas.js',
  'js/juegos/parejas/ayuda.js',
  'js/juegos/parejas/index.js',
  'js/juegos/parejas/parejas.css',
  'js/juegos/parejas/reglas.js',
  'js/juegos/sumas/ayuda.js',
  'js/juegos/sumas/generador.js',
  'js/juegos/sumas/grupos.js',
  'js/juegos/sumas/index.js',
  'js/juegos/sumas/reglas.js',
  'js/juegos/sumas/sumas.css',
  'js/juegos/sumas/resolutor.js',
  'js/juegos/sumas/tecnicas.js',
  'js/juegos/sumas/worker.js',
  'js/juegos/sudoku/generador.js',
  'js/juegos/sudoku/ayuda.js',
  'js/juegos/sudoku/index.js',
  'js/juegos/sudoku/reglas.js',
  'js/juegos/sudoku/sudoku.css',
  'js/juegos/sudoku/tecnicas.js',
  'js/juegos/rummy/buscador.js',
  'js/juegos/rummy/ia.js',
  'js/juegos/rummy/ayuda.js',
  'js/juegos/rummy/index.js',
  'js/juegos/rummy/reglas.js',
  'js/juegos/rummy/rummy.css',
  'js/juegos/rummy/worker.js',
  'js/juegos/rummy/vuelo.js',
  'js/juegos/rummy/caritas.js',
  'js/juegos/rummy/disposicion.js',
  'js/pantallas/ajustes.js',
  'js/pantallas/elegir-partida.js',
  'js/pantallas/estadisticas.js',
  'js/pantallas/inicio.js',
];

self.addEventListener('install', (evento) => {
  // `cache: 'reload'` evita copiar versiones viejas de la caché HTTP del navegador.
  evento.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(ARCHIVOS.map((url) => new Request(url, { cache: 'reload' })))),
  );
  // No se activa solo: espera a que la persona toque «actualizar» (ver mensaje 'actualizar').
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    for (const nombre of await caches.keys()) {
      if (nombre.startsWith('pasatiempos-') && nombre !== CACHE) await caches.delete(nombre);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (evento) => {
  if (evento.data?.tipo === 'actualizar') self.skipWaiting();
});

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  evento.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Abrir la app (con cualquier #ruta) → siempre la página principal guardada.
    if (request.mode === 'navigate') {
      return (await cache.match('index.html')) || fetch(request);
    }
    const guardada = await cache.match(request, { ignoreSearch: true });
    if (guardada) return guardada;
    try {
      return await fetch(request);
    } catch {
      return new Response('', { status: 504, statusText: 'Sin conexión' });
    }
  })());
});
