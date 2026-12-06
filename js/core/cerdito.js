// La hucha de cerdito (v2.1, ESPECIFICACION.md §4.5). Dibujos propios, sacados del lienzo de diseño
// «Hucha de pesetas», con colores fijos iguales en los dos temas. Son decorativos (aria-hidden): lo
// que dicen va siempre escrito al lado. Las animaciones (escenas «gana» y «pierde») están en
// componentes.css; sin animación (o con «Reducir movimiento») se ve directamente la imagen final.
// Aquí solo se montan cadenas SVG: sin DOM, para poder probarlo con node.

const C = {
  cuerpo: '#F7A99A',
  oscuro: '#E98A7A',      // patas, oreja, rabo
  hocico: '#FFC9B4',
  mejilla: '#F08877',
  rasgos: '#3D2B12',      // ojos, ranura, boca
  grieta: '#D9705F',
  polvo: '#B9B4C2',
  moneda: '#F2C14E',
  monedaBorde: '#C98F12',
  monedaCentro: '#FFF6DA',
  lagrima: '#6FB6F0',
};

/** Ojo normal, contento (arco hacia arriba) y triste (arco hacia abajo), con su lágrima. */
const OJO = {
  normal: (g) => `<circle class="cer-ojo" cx="84" cy="47" r="${g ? 4.5 : 3.6}" fill="${C.rasgos}"/>`,
  contento: () => `<path class="cer-ojo-contento" d="M80 48 q4 -6 8 0" fill="none" stroke="${C.rasgos}" stroke-width="3" stroke-linecap="round"/>`,
  triste: () => `<path class="cer-ojo-triste" d="M80 45 q4 5 8 0" fill="none" stroke="${C.rasgos}" stroke-width="3" stroke-linecap="round"/>`,
  lagrima: () => `<path class="cer-lagrima" d="M88 51 q3 5 0 7 q-3 -2 0 -7 Z" fill="${C.lagrima}"/>`,
};

/** El cerdito de perfil, mirando a la derecha, en una caja de 120 × 100. `grueso`: rasgos más
 *  gruesos para los tamaños pequeños (Inicio). `ojos`: lo que va en el sitio del ojo. */
function cuerpo({ grueso = false, ojos = OJO.normal(grueso) } = {}) {
  return `
    <path d="M19 54 c-8 1 -12 -6 -8 -10 c4 -3 9 1 4 5" fill="none" stroke="${C.oscuro}" stroke-width="${grueso ? 5 : 3.5}" stroke-linecap="round"/>
    <rect x="30" y="72" width="13" height="20" rx="5" fill="${C.oscuro}"/>
    <rect x="72" y="72" width="13" height="20" rx="5" fill="${C.oscuro}"/>
    <ellipse cx="60" cy="56" rx="42" ry="32" fill="${C.cuerpo}"/>
    <path d="M70 30 L78 14 L88 31 Z" fill="${C.oscuro}" stroke="${C.oscuro}" stroke-width="4" stroke-linejoin="round"/>
    ${grueso ? '' : '<path d="M30 46 q5 -12 17 -16" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity=".45"/>'}
    <ellipse cx="101" cy="58" rx="11" ry="13" fill="${C.hocico}"/>
    <ellipse cx="97.5" cy="58" rx="${grueso ? 2.5 : 2}" ry="${grueso ? 3.6 : 3.2}" fill="${C.rasgos}"/>
    <ellipse cx="104.5" cy="58" rx="${grueso ? 2.5 : 2}" ry="${grueso ? 3.6 : 3.2}" fill="${C.rasgos}"/>
    ${grueso ? '' : `<ellipse cx="85" cy="62" rx="5" ry="3.5" fill="${C.mejilla}" opacity=".55"/>`}
    <rect x="42" y="${grueso ? 27 : 27.5}" width="20" height="${grueso ? 6 : 5}" rx="${grueso ? 3 : 2.5}" fill="${C.rasgos}"/>
    ${ojos}`;
}

/** Una moneda de radio 11 centrada en (0, 0). */
function moneda(conAro = true) {
  return `
    <circle r="11" fill="${C.moneda}" stroke="${C.monedaBorde}" stroke-width="1.5"/>
    ${conAro ? `<circle r="7" fill="none" stroke="${C.monedaBorde}" stroke-width="1.2" opacity=".7"/>` : ''}
    <circle r="2.6" fill="${C.monedaCentro}" stroke="${C.monedaBorde}" stroke-width="1"/>`;
}

const destello = (x, y, r) => `<g transform="translate(${x} ${y})"><path class="cer-destello" d="M0 ${-r} l${r * 0.3} ${r * 0.7} l${r * 0.7} ${r * 0.3} l${-r * 0.7} ${r * 0.3} l${-r * 0.3} ${r * 0.7} l${-r * 0.3} ${-r * 0.7} l${-r * 0.7} ${-r * 0.3} l${r * 0.7} ${-r * 0.3} Z" fill="${C.moneda}"/></g>`;

const svg = (viewBox, clase, contenido) =>
  `<svg viewBox="${viewBox}" class="cerdito ${clase}" aria-hidden="true" focusable="false">${contenido}</svg>`;

let rotas = 0;   // los recortes de la hucha rota necesitan ids únicos en la página

/** El cerdito normal, quieto. `grueso` para tamaños pequeños. */
export function cerditoNormal({ grueso = false } = {}) {
  return svg('0 10 120 86', 'cerdito-normal', cuerpo({ grueso }));
}

/** La hucha rota y vacía: partida en dos, con trocitos y polvo (0 pesetas). */
export function cerditoRoto() {
  const n = ++rotas;
  const izq = `cer-roto-izq-${n}`;
  const der = `cer-roto-der-${n}`;
  const raja = '<polyline points="57 24 52 30 62 44 54 58 64 72 59 86" fill="none" stroke="' + C.grieta + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>';
  return svg('-8 0 140 104', 'cerdito-roto', `
    <defs>
      <clipPath id="${izq}"><polygon points="-10 0 60 0 52 30 62 44 54 58 64 72 56 100 -10 100"/></clipPath>
      <clipPath id="${der}"><polygon points="60 0 130 0 130 100 56 100 64 72 54 58 62 44 52 30"/></clipPath>
    </defs>
    <ellipse cx="60" cy="98" rx="52" ry="4" fill="${C.rasgos}" opacity=".08"/>
    <g transform="translate(-7 4) rotate(-9 40 92)">
      <g clip-path="url(#${izq})">${cuerpo({ ojos: '' })}</g>${raja}
    </g>
    <g transform="translate(9 3) rotate(8 82 92)">
      <g clip-path="url(#${der})">${cuerpo({ ojos: `<path d="M80 44 l8 6 M88 44 l-8 6" fill="none" stroke="${C.rasgos}" stroke-width="2.8" stroke-linecap="round"/>` })}</g>${raja}
    </g>
    <polygon points="56 92 63 88 66 96" fill="${C.cuerpo}"/>
    <polygon points="68 97 73 91 77 98" fill="${C.oscuro}"/>
    <polygon points="47 98 51 94 53 99" fill="${C.oscuro}"/>
    <circle cx="58" cy="12" r="3" fill="${C.polvo}"/>
    <circle cx="66" cy="6" r="4" fill="${C.polvo}"/>
    <circle cx="73" cy="13" r="2.5" fill="${C.polvo}"/>`);
}

/**
 * Escena de la tarjeta del final. `tipo`: 'gana' (cae una moneda, saltito, ojos contentos y
 * destellos), 'pierde' (se inclina, sale una moneda, ojos tristes y lágrima), 'rota' o 'normal'
 * (quietos). La caja deja sitio arriba y a la derecha para la moneda.
 */
export function escenaCerdito(tipo) {
  if (tipo === 'rota') return cerditoRoto();
  const caja = '-14 -16 156 112';
  if (tipo === 'gana') {
    return svg(caja, 'cerdito-escena escena-gana', `
      <g class="cer-cuerpo">${cuerpo({ ojos: OJO.normal() + OJO.contento() })}</g>
      <g transform="translate(52 20)"><g class="cer-moneda">${moneda()}</g></g>
      ${destello(18, 8, 8)}${destello(124, 18, 6)}`);
  }
  if (tipo === 'pierde') {
    return svg(caja, 'cerdito-escena escena-pierde', `
      <g class="cer-cuerpo">${cuerpo({ ojos: OJO.normal() + OJO.triste() + OJO.lagrima() })}</g>
      <g transform="translate(52 22)"><g class="cer-moneda">${moneda()}</g></g>`);
  }
  return svg(caja, 'cerdito-escena', cuerpo());
}

/** v2.1: el cerdito de la línea de la partida, con los ojos tristes y la lágrima escondidos (se
 *  ven un momento al pagar: clase `hucha-triste` en la línea, componentes.css). */
export function cerditoLinea() {
  const triste = `<path class="cer-ojo-triste" d="M79 44 q5 6 10 0" fill="none" stroke="${C.rasgos}" stroke-width="4" stroke-linecap="round"/>`;
  const lagrima = `<path class="cer-lagrima" d="M89 50 q5 8 0 11 q-5 -3 0 -11 Z" fill="${C.lagrima}"/>`;
  return svg('0 10 120 86', 'cerdito-linea', cuerpo({ grueso: true, ojos: OJO.normal(true) + triste + lagrima }));
}

/** La monedita de las pastillas («Has ganado 40 pesetas»). */
export function monedita() {
  return svg('-12 -12 24 24', 'monedita', moneda(false));
}
