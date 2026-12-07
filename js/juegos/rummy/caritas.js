// Rummy — caritas de los jugadores (v1.8, ESPECIFICACION.md §3.2 y §5.5). Dibujos sencillos y
// propios (no emojis), con colores fijos iguales en los dos temas. Son decorativas: el nombre
// de cada jugador va siempre escrito al lado.
// v2.1 (a petición del usuario): los rivales son Kira (podenco), Toby (border collie) y Milo
// (gato atigrado naranja), los personajes ilustrados de su propuesta de diseño; antes, Lola,
// Paco y Carmen. Cada uno, en un círculo de su color, con la cabeza entera.

const PIEL = '#F1C7A1';
const TRAZO = '#3A2A20';      // ojos, boca

const ojosYBoca = (y = 25) => `
  <circle cx="19" cy="${y}" r="2" fill="${TRAZO}"/>
  <circle cx="29" cy="${y}" r="2" fill="${TRAZO}"/>
  <path d="M18.5 ${y + 7}c1.6 2.2 3.4 3.2 5.5 3.2s3.9-1 5.5-3.2" fill="none" stroke="${TRAZO}" stroke-width="2" stroke-linecap="round"/>`;

// Tú: pelo castaño claro ondulado, fondo amarillo (en el sistema de 48 × 48)
const TU = `
  <circle cx="24" cy="24" r="24" fill="#FBE3A6"/>
  <path d="M11 30c-2.5-9 1-18 7-20.5 2.5-2 9.5-2 12 0 6 2.5 9.5 11.5 7 20.5-1-3-2-5-3.5-6.5H14.5C13 25 12 27 11 30z" fill="#B07A4A"/>
  <ellipse cx="24" cy="26.5" rx="11.5" ry="12.5" fill="${PIEL}"/>
  <path d="M12.5 23c1-4 3-6.5 5-7.5 1.5 1.5 3.5 2 5 1.5 2 1.5 5 1.5 7-.5 2.5 1.5 4.5 3.5 6 6.5-3-1.5-5-1.5-7-.5-2-1.5-4.5-2-6.5-1-2.5-1-6-.5-9.5 1.5z" fill="#B07A4A"/>
  ${ojosYBoca(26)}`;

// Los rivales: [fondo del círculo, dibujo en un lienzo de 240 × 260]
const RIVALES = {
  // Kira: podenco canela con lista y hocico blancos, orejas grandes y collar gris y rojo
  Kira: ['#F2B880', `
  <path d="M70 210 Q60 250 64 260 L176 260 Q180 250 170 210 Z" fill="#D49A5C"/>
  <path d="M104 214 Q120 250 136 214 Z" fill="#FFF6EC"/>
  <path d="M78 206 Q120 226 162 206 L160 222 Q120 242 80 222 Z" fill="#5B6068"/>
  <path d="M88 218 Q120 234 152 218 L151 226 Q120 242 89 226 Z" fill="#C8463D"/>
  <circle cx="120" cy="238" r="6" fill="none" stroke="#B9BEC6" stroke-width="3"/>
  <path d="M80 74 Q52 10 20 40 Q6 56 22 70 Q40 58 60 74 Q66 90 76 102 Z" fill="#C98A4B"/>
  <path d="M76 80 Q56 36 34 50 Q50 56 62 80 Q68 92 74 98 Z" fill="#E8B88A"/>
  <path d="M160 74 Q188 10 220 40 Q234 56 218 70 Q200 58 180 74 Q174 90 164 102 Z" fill="#C98A4B"/>
  <path d="M164 80 Q184 36 206 50 Q190 56 178 80 Q172 92 166 98 Z" fill="#E8B88A"/>
  <path d="M120 40 Q170 40 172 100 Q172 150 150 186 Q136 208 120 208 Q104 208 90 186 Q68 150 68 100 Q70 40 120 40 Z" fill="#D9A066"/>
  <path d="M92 120 Q100 104 112 112 Q118 104 120 104 Q122 104 128 112 Q140 104 148 120 Q152 160 140 190 Q130 206 120 206 Q110 206 100 190 Q88 160 92 120 Z" fill="#FFF6EC"/>
  <path d="M116 46 Q120 44 124 46 L123 104 Q120 108 117 104 Z" fill="#FFF6EC"/>
  <ellipse cx="96" cy="112" rx="16" ry="12" fill="#F4E2CC"/>
  <ellipse cx="144" cy="112" rx="16" ry="12" fill="#F4E2CC"/>
  <circle cx="97" cy="112" r="9" fill="#5A3720"/>
  <circle cx="143" cy="112" r="9" fill="#5A3720"/>
  <circle cx="100" cy="109" r="3" fill="#fff"/>
  <circle cx="146" cy="109" r="3" fill="#fff"/>
  <path d="M104 170 Q120 160 136 170 Q138 184 120 188 Q102 184 104 170 Z" fill="#8A5A4E"/>
  <ellipse cx="114" cy="170" rx="5" ry="3" fill="#B98577"/>
  <path d="M120 188 L120 196 M110 198 Q120 204 130 198" stroke="#8A5A4E" stroke-width="3" fill="none" stroke-linecap="round"/>`],
  // Toby: border collie negro con lista y pecho blancos, ojos color miel y collar rojo con placa
  Toby: ['#9FB3D6', `
  <path d="M52 200 Q40 250 46 260 L194 260 Q200 250 188 200 Z" fill="#1F1F24"/>
  <path d="M82 196 Q120 270 158 196 Q150 240 120 260 Q90 240 82 196 Z" fill="#FFFFFF"/>
  <path d="M78 204 Q120 224 162 204 L161 214 Q120 234 79 214 Z" fill="#C8463D"/>
  <g fill="#C9CED6"><rect x="140" y="226" width="22" height="8" rx="3"/><circle cx="140" cy="226" r="5"/><circle cx="140" cy="234" r="5"/><circle cx="162" cy="226" r="5"/><circle cx="162" cy="234" r="5"/></g>
  <line x1="150" y1="214" x2="151" y2="224" stroke="#C9CED6" stroke-width="2.5"/>
  <path d="M70 66 Q34 70 28 124 Q26 160 44 168 Q62 160 70 120 Z" fill="#141418"/>
  <path d="M170 66 Q206 70 212 124 Q214 160 196 168 Q178 160 170 120 Z" fill="#141418"/>
  <path d="M120 36 Q176 36 180 100 Q182 150 160 184 Q142 210 120 210 Q98 210 80 184 Q58 150 60 100 Q64 36 120 36 Z" fill="#1F1F24"/>
  <path d="M114 40 Q120 38 126 40 L130 120 Q148 132 150 160 Q146 196 120 204 Q94 196 90 160 Q92 132 110 120 Z" fill="#FFFFFF"/>
  <path d="M98 176 Q120 196 142 176 Q140 200 120 206 Q100 200 98 176 Z" fill="#E9E9EC"/>
  <circle cx="94" cy="108" r="10" fill="#B07A3C"/>
  <circle cx="146" cy="108" r="10" fill="#B07A3C"/>
  <circle cx="94" cy="108" r="5" fill="#1A1208"/>
  <circle cx="146" cy="108" r="5" fill="#1A1208"/>
  <circle cx="97" cy="105" r="2.6" fill="#fff"/>
  <circle cx="149" cy="105" r="2.6" fill="#fff"/>
  <path d="M104 152 Q120 142 136 152 Q138 168 120 172 Q102 168 104 152 Z" fill="#141418"/>
  <ellipse cx="114" cy="152" rx="5" ry="3" fill="#4A4A52"/>
  <path d="M120 172 L120 180 M108 182 Q120 190 132 182" stroke="#141418" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M114 186 Q120 204 128 186 Z" fill="#E8798A"/>`],
  // Milo: gato atigrado naranja con hocico y pecho blancos y ojos dorados
  Milo: ['#BFE3CF', `
  <path d="M58 206 Q46 250 52 260 L188 260 Q194 250 182 206 Z" fill="#E08A3C"/>
  <path d="M84 196 Q120 214 156 196 Q164 236 150 260 L90 260 Q76 236 84 196 Z" fill="#FFFFFF"/>
  <path d="M150 222 Q166 226 176 218 M154 238 Q170 242 182 234" stroke="#C46E26" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M52 108 L60 30 Q64 24 70 28 L116 70 Z" fill="#E08A3C"/>
  <path d="M188 108 L180 30 Q176 24 170 28 L124 70 Z" fill="#E08A3C"/>
  <path d="M62 92 L66 42 L102 72 Z" fill="#E9B8A8"/>
  <path d="M178 92 L174 42 L138 72 Z" fill="#E9B8A8"/>
  <path d="M120 56 Q186 56 192 122 Q196 176 156 198 Q138 208 120 208 Q102 208 84 198 Q44 176 48 122 Q54 56 120 56 Z" fill="#E08A3C"/>
  <path d="M104 66 Q112 82 106 92 M120 60 L120 80 M136 66 Q128 82 134 92" stroke="#C46E26" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M54 120 Q66 122 74 130 M52 138 Q64 138 72 144 M186 120 Q174 122 166 130 M188 138 Q176 138 168 144" stroke="#C46E26" stroke-width="4.5" fill="none" stroke-linecap="round"/>
  <path d="M120 96 Q130 120 140 142 Q170 150 172 176 Q150 206 120 206 Q90 206 68 176 Q70 150 100 142 Q110 120 120 96 Z" fill="#FFFFFF"/>
  <ellipse cx="92" cy="128" rx="14" ry="15" fill="#D9A93E"/>
  <ellipse cx="148" cy="128" rx="14" ry="15" fill="#D9A93E"/>
  <ellipse cx="92" cy="129" rx="7" ry="10" fill="#1A1208"/>
  <ellipse cx="148" cy="129" rx="7" ry="10" fill="#1A1208"/>
  <circle cx="95" cy="124" r="3" fill="#fff"/>
  <circle cx="151" cy="124" r="3" fill="#fff"/>
  <path d="M110 156 Q120 152 130 156 Q128 166 120 170 Q112 166 110 156 Z" fill="#F2A7AE"/>
  <path d="M120 170 L120 178 M110 182 Q115 186 120 180 Q125 186 130 182" stroke="#C98A90" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <path d="M98 168 L58 160 M98 174 L56 178 M142 168 L182 160 M142 174 L184 178" stroke="#D8D8DC" stroke-width="2" stroke-linecap="round"/>`],
};

let recortes = 0;   // cada carita, su propio recorte circular (los id no pueden repetirse)

/** Carita del jugador como elemento SVG (decorativa: aria-hidden). */
export function carita(nombre) {
  let dibujo = nombre === 'Tú' ? TU : '';
  const rival = RIVALES[nombre];
  if (rival) {
    // El dibujo entero dentro del círculo (las orejas grandes de Kira, sin cortar), apoyado
    // abajo: el cuello llega al borde
    const id = `carita-recorte-${++recortes}`;
    dibujo = `
  <defs><clipPath id="${id}"><circle cx="24" cy="24" r="24"/></clipPath></defs>
  <circle cx="24" cy="24" r="24" fill="${rival[0]}"/>
  <g clip-path="url(#${id})"><svg x="2" y="0.3" width="44" height="47.7" viewBox="0 0 240 260">${rival[1]}</svg></g>`;
  }
  const plantilla = document.createElement('template');
  plantilla.innerHTML = `<svg class="carita" aria-hidden="true" focusable="false" viewBox="0 0 48 48">${dibujo}</svg>`;
  return plantilla.content.firstElementChild;
}
