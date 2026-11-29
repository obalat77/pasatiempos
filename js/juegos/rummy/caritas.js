// Rummy — caritas de los jugadores (v1.8, ESPECIFICACION.md §3.2 y §5.5). Dibujos sencillos y
// propios (no emojis), con colores fijos iguales en los dos temas. Son decorativas: el nombre
// de cada jugador va siempre escrito al lado.

const PIEL = '#F1C7A1';
const TRAZO = '#3A2A20';      // ojos, boca, contorno de gafas

const ojosYBoca = (y = 25) => `
  <circle cx="19" cy="${y}" r="2" fill="${TRAZO}"/>
  <circle cx="29" cy="${y}" r="2" fill="${TRAZO}"/>
  <path d="M18.5 ${y + 7}c1.6 2.2 3.4 3.2 5.5 3.2s3.9-1 5.5-3.2" fill="none" stroke="${TRAZO}" stroke-width="2" stroke-linecap="round"/>`;

const CARITAS = {
  // Tú: pelo castaño claro ondulado, fondo amarillo
  Tú: `
  <circle cx="24" cy="24" r="24" fill="#FBE3A6"/>
  <path d="M11 30c-2.5-9 1-18 7-20.5 2.5-2 9.5-2 12 0 6 2.5 9.5 11.5 7 20.5-1-3-2-5-3.5-6.5H14.5C13 25 12 27 11 30z" fill="#B07A4A"/>
  <ellipse cx="24" cy="26.5" rx="11.5" ry="12.5" fill="${PIEL}"/>
  <path d="M12.5 23c1-4 3-6.5 5-7.5 1.5 1.5 3.5 2 5 1.5 2 1.5 5 1.5 7-.5 2.5 1.5 4.5 3.5 6 6.5-3-1.5-5-1.5-7-.5-2-1.5-4.5-2-6.5-1-2.5-1-6-.5-9.5 1.5z" fill="#B07A4A"/>
  ${ojosYBoca(26)}`,
  // Lola: melena castaña con flequillo, fondo rosado
  Lola: `
  <circle cx="24" cy="24" r="24" fill="#F7D6D0"/>
  <path d="M9 44V24C9 13 15.5 7 24 7s15 6 15 17v20z" fill="#7A4A2A"/>
  <ellipse cx="24" cy="26" rx="11.5" ry="13" fill="${PIEL}"/>
  <path d="M12.5 22c2-7 7-10.5 11.5-10.5S33.5 15 35.5 22c-5-1-9-3.5-11.5-6.5-2.5 3-6.5 5.5-11.5 6.5z" fill="#7A4A2A"/>
  ${ojosYBoca(26)}`,
  // Paco: calvo con pelo gris a los lados y bigote, fondo azulado
  Paco: `
  <circle cx="24" cy="24" r="24" fill="#D3E3F1"/>
  <ellipse cx="24" cy="25" rx="13" ry="15" fill="${PIEL}"/>
  <path d="M10.5 26c0-6 1.5-9 3.5-10.5v10zM37.5 26c0-6-1.5-9-3.5-10.5v10z" fill="#9C9C9C"/>
  <circle cx="19" cy="24" r="2" fill="${TRAZO}"/>
  <circle cx="29" cy="24" r="2" fill="${TRAZO}"/>
  <path d="M17 31.5c2.5-2 4.8-2.2 7-1 2.2-1.2 4.5-1 7 1-2.3 1.3-4.6 1.6-7 .6-2.4 1-4.7.7-7-.6z" fill="#6B6B6B"/>
  <path d="M20.5 35.5c1.2 1 2.3 1.4 3.5 1.4s2.3-.4 3.5-1.4" fill="none" stroke="${TRAZO}" stroke-width="2" stroke-linecap="round"/>`,
  // Carmen: pelo corto canoso y gafas, fondo lila
  Carmen: `
  <circle cx="24" cy="24" r="24" fill="#E4DCF2"/>
  <path d="M10.5 30C9 17 15 9.5 24 9.5S39 17 37.5 30c-1-6-3-9-4.5-10.5-4 2-12 2-18 0C13.5 21 11.5 24 10.5 30z" fill="#D8D8D8" stroke="#A8A8A8" stroke-width="1"/>
  <ellipse cx="24" cy="27" rx="11.5" ry="12.5" fill="${PIEL}"/>
  <path d="M13 22.5c3-4.5 7-6.5 11-6.5s8 2 11 6.5c-4-1.2-7.5-2.8-11-5-3.5 2.2-7 3.8-11 5z" fill="#D8D8D8"/>
  <circle cx="19" cy="26" r="4.2" fill="none" stroke="${TRAZO}" stroke-width="1.6"/>
  <circle cx="29" cy="26" r="4.2" fill="none" stroke="${TRAZO}" stroke-width="1.6"/>
  <path d="M23.2 26h1.6" stroke="${TRAZO}" stroke-width="1.6"/>
  <circle cx="19" cy="26" r="1.7" fill="${TRAZO}"/>
  <circle cx="29" cy="26" r="1.7" fill="${TRAZO}"/>
  <path d="M19.5 33c1.5 2 3 2.8 4.5 2.8s3-.8 4.5-2.8" fill="none" stroke="${TRAZO}" stroke-width="2" stroke-linecap="round"/>`,
};

/** Carita del rival como elemento SVG (decorativa: aria-hidden). */
export function carita(nombre) {
  const plantilla = document.createElement('template');
  plantilla.innerHTML = `<svg class="carita" aria-hidden="true" focusable="false" viewBox="0 0 48 48">${CARITAS[nombre] || ''}</svg>`;
  return plantilla.content.firstElementChild;
}
