import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearBDMemoria } from '../js/core/db.js';
import {
  SALDO_INICIAL, pesetas, conSigno, pesetasDificultad, pesetasParejas, pesetasPalabras, premioPalabras,
  pagarAyuda, cobroAlGanar, pesetasRummy, resumenHucha, crearHucha, notaDificultad, textoConcepto,
  pagarEntrada, pagarAyudaEnPartida, cobrarPartida, lineasPerdida, avisoEntrada, lineasRummy, textoLinea, escenaPesetas, datosMarcador, costeAbandono,
} from '../js/core/hucha.js';

test('se escribe con letras y punto de millar', () => {
  assert.equal(pesetas(1), '1 peseta');
  assert.equal(pesetas(0), '0 pesetas');
  assert.equal(pesetas(1250), '1.250 pesetas');
  assert.equal(conSigno(40), '+40');
  assert.equal(conSigno(-20), '−20');
});

test('sin límite: premio pequeño, sin entrada', () => {
  const p = pesetasDificultad('medio', 0, 0);
  assert.deepEqual(p, { apuesta: false, premio: 4, precioPista: 5, limite: 0 });
});

test('con límite: entrada y cobro según el límite', () => {
  assert.deepEqual(pesetasDificultad('facil', 3, 100), { apuesta: true, entrada: 10, cobro: 20, precioPista: 2, limite: 3 });
  assert.equal(pesetasDificultad('experto', 5, 100).cobro, 120);
  assert.equal(pesetasDificultad('dificil', 3, 40).apuesta, true);
});

test('con límite y sin pesetas para la entrada: sin apuesta, pero con su límite de errores', () => {
  const p = pesetasDificultad('dificil', 3, 39);
  assert.equal(p.apuesta, false);
  assert.equal(p.limite, 3);
  assert.equal(p.sinPesetas, true);
  assert.equal(p.entradaQueFalta, 40);
  assert.equal(p.premio, 8);
});

test('Parejas: siempre apuesta si llega; si no, sin pesetas y ayudas gratis', () => {
  assert.equal(pesetasParejas(20).apuesta, true);
  const sin = pesetasParejas(19);
  assert.equal(sin.apuesta, false);
  assert.equal(sin.sinPesetas, true);
  assert.equal(pagarAyuda(sin, 19, 'añadir'), 0);
  assert.equal(cobroAlGanar(sin), 0);
});

test('Palabras: según letras y modo', () => {
  assert.equal(premioPalabras(4, 'crucigrama'), 1);
  assert.equal(premioPalabras(5, 'crucigrama'), 2);
  assert.equal(premioPalabras(7, 'crucigrama'), 4);
  assert.equal(premioPalabras(7, 'lista'), 5);
  const p = pesetasPalabras(5, 'crucigrama');
  assert.equal(pagarAyuda(p, 0), 0);
  assert.equal(p.premio, 1);
  pagarAyuda(p, 0); pagarAyuda(p, 0);
  assert.equal(p.premio, 0, 'el premio no baja de 0');
});

test('pistas: con apuesta se pagan de la hucha (lo que haya); sin apuesta bajan el premio', () => {
  const con = pesetasDificultad('medio', 3, 100);
  assert.equal(pagarAyuda(con, 100), 5);
  assert.equal(pagarAyuda(con, 3), 3, 'si no llega, se paga lo que hay');
  assert.equal(pagarAyuda(con, 0), 0);
  assert.equal(cobroAlGanar(con), 40, 'las pistas no cambian el cobro');
  const sin = pesetasDificultad('experto', 0, 0);
  assert.equal(pagarAyuda(sin, 500), 0);
  assert.equal(cobroAlGanar(sin), 0, '16 − 20 → 0');
  assert.equal(pagarAyuda(undefined, 100), 0, 'partidas de antes, sin pesetas');
  assert.equal(cobroAlGanar(undefined), 0);
});

test('Parejas: «Añadir números» cuesta con apuesta', () => {
  const p = pesetasParejas(100);
  assert.equal(pagarAyuda(p, 100, 'añadir'), 2);
  assert.equal(cobroAlGanar(p), 50);
});

test('Rummy: a peseta el punto, pagando 50 como mucho', () => {
  assert.equal(pesetasRummy(87), 87);
  assert.equal(pesetasRummy(-34), -34);
  assert.equal(pesetasRummy(-120), -50);
  assert.equal(pesetasRummy(0), 0);
});

test('resumen por juego y últimos movimientos', () => {
  const movs = [
    { id: 1, fecha: 1, juego: 'sudoku', concepto: 'entrada', importe: -20 },
    { id: 2, fecha: 2, juego: 'sudoku', concepto: 'premio', importe: 40 },
    { id: 3, fecha: 3, juego: 'rummy', concepto: 'rummy', importe: -34 },
  ];
  const r = resumenHucha(movs, ['sudoku', 'rummy', 'parejas']);
  assert.equal(r.saldo, SALDO_INICIAL - 20 + 40 - 34);
  assert.equal(r.maximo, SALDO_INICIAL + 20);
  assert.equal(r.ganado, 40);
  assert.equal(r.perdido, 54);
  assert.deepEqual(r.porJuego.sudoku, { ganado: 40, perdido: 20, total: 20 });
  assert.deepEqual(r.porJuego.parejas, { ganado: 0, perdido: 0, total: 0 });
  assert.deepEqual(r.ultimos.map((m) => m.concepto), ['rummy', 'premio', 'entrada']);
});

test('los movimientos seguidos iguales se juntan', () => {
  const dia = new Date(2026, 11, 5, 10).getTime();
  const movs = [
    { id: 1, fecha: dia, juego: 'parejas', concepto: 'entrada', importe: -20 },
    { id: 2, fecha: dia + 1, juego: 'parejas', concepto: 'pista', importe: -5 },
    { id: 3, fecha: dia + 2, juego: 'parejas', concepto: 'pista', importe: -5 },
    { id: 4, fecha: dia + 3, juego: 'parejas', concepto: 'añadir', importe: -2 },
    { id: 5, fecha: dia + 4, juego: 'parejas', concepto: 'pista', importe: -3 },
  ];
  const { ultimos } = resumenHucha(movs, ['parejas']);
  assert.deepEqual(ultimos.map((m) => [m.concepto, m.veces, m.importe]),
    [['pista', 1, -3], ['añadir', 1, -2], ['pista', 2, -10], ['entrada', 1, -20]]);
  assert.equal(textoConcepto('pista', 2), '2 pistas');
  assert.equal(textoConcepto('premio', 3), 'Premio (3 veces)');
  assert.equal(textoConcepto('añadir'), 'Añadir números');
});

test('hucha guardada: nunca baja de 0, y empezar de cero', async () => {
  let t = 1000;
  const hucha = crearHucha(crearBDMemoria(), () => t++);
  assert.equal(await hucha.saldo(), 100);
  const desde = await hucha.desde();
  assert.equal(await hucha.desde(), desde, 'la fecha se fija una vez');
  assert.deepEqual(await hucha.mover('sudoku', 'entrada', -80), { importe: -80, saldo: 20 });
  assert.deepEqual(await hucha.mover('rummy', 'rummy', -50), { importe: -20, saldo: 0 });
  assert.deepEqual(await hucha.mover('sudoku', 'pista', -5), { importe: 0, saldo: 0 });
  assert.equal((await hucha.movimientos()).length, 2, 'un pago de 0 no se apunta');
  assert.deepEqual(await hucha.mover('palabras', 'premio', 3), { importe: 3, saldo: 3 });
  await hucha.empezarDeCero();
  assert.equal(await hucha.saldo(), 100);
  assert.equal((await hucha.movimientos()).length, 0);
  assert.ok(await hucha.desde() > desde);
});

test('textos de la ventana de elegir partida', () => {
  assert.equal(notaDificultad('sudoku', 'medio', 3), 'Entrada: 20 pesetas');
  assert.equal(notaDificultad('calculos', 'experto', 0), 'Premio: 16 pesetas');
  assert.equal(notaDificultad('parejas', null, 0), 'Entrada: 20 pesetas');
  assert.equal(notaDificultad('rummy', null, 0), 'A peseta el punto');
  assert.equal(notaDificultad('palabras', null, 0), '');
});

test('dos pagos a la vez no leen el mismo saldo', async () => {
  const hucha = crearHucha(crearBDMemoria());
  const [a, b] = await Promise.all([hucha.mover('sudoku', 'entrada', -80), hucha.mover('sumas', 'entrada', -80)]);
  assert.deepEqual([a.importe, b.importe], [-80, -20]);
  assert.equal(await hucha.saldo(), 0);
});

test('una partida con apuesta de principio a fin', async () => {
  const hucha = crearHucha(crearBDMemoria());
  const pes = pesetasDificultad('medio', 3, await hucha.saldo());
  await pagarEntrada(hucha, 'sudoku', pes);
  assert.equal(await hucha.saldo(), 80);
  assert.equal(await pagarAyudaEnPartida(hucha, 'sudoku', pes), 5);
  assert.equal(await hucha.saldo(), 75);
  const cobro = await cobrarPartida(hucha, 'sudoku', pes);
  assert.deepEqual(cobro.map(textoLinea), ['Has ganado 40 pesetas', 'En la hucha: 115 pesetas']);
  assert.equal(escenaPesetas(cobro), 'gana');
  const perdida = await lineasPerdida(hucha, pes);
  assert.deepEqual(perdida.map(textoLinea), ['Has perdido la entrada: 20 pesetas', 'En la hucha: 115 pesetas']);
  assert.equal(escenaPesetas(perdida), 'pierde');
});

test('sin apuesta, la pista baja el premio y la hucha no se toca', async () => {
  const hucha = crearHucha(crearBDMemoria());
  const pes = pesetasDificultad('dificil', 0, 0);
  assert.equal(await pagarAyudaEnPartida(hucha, 'calculos', pes), 0);
  assert.equal(pes.premio, 0, '8 − 10 → 0');
  const lineas = await cobrarPartida(hucha, 'calculos', pes);
  assert.deepEqual(lineas.map(textoLinea), ['Esta vez, sin premio', 'En la hucha: 100 pesetas']);
  assert.equal(escenaPesetas(lineas), 'normal', 'sin premio: el cerdito quieto');
  assert.equal((await hucha.movimientos()).length, 0);
});


test('aviso al empezar: entrada pagada o sin apuesta', () => {
  assert.deepEqual(avisoEntrada(pesetasDificultad('medio', 3, 100)), {
    titulo: 'Entrada: 20 pesetas',
    pastilla: { texto: '−20 pesetas', tipo: 'pierde' },
    texto: ['Has pagado 20 pesetas por entrar.', 'Si la terminas, cobras 40 pesetas.'],
  });
  assert.deepEqual(avisoEntrada(pesetasParejas(100), 'Si dejas el tablero vacío').texto,
    ['Has pagado 20 pesetas por entrar.', 'Si dejas el tablero vacío, cobras 50 pesetas.']);
  assert.equal(avisoEntrada(pesetasDificultad('dificil', 3, 5)).titulo, 'Sin apuesta');
  assert.equal(avisoEntrada(pesetasDificultad('dificil', 3, 5)).dibujo, 'rota', 'sin pesetas: la hucha rota');
  assert.equal(avisoEntrada(pesetasDificultad('facil', 0, 0)), null);
});

test('Rummy: la tarjeta explica si la hucha no llegaba', () => {
  const textos = (...a) => lineasRummy(...a).map(textoLinea);
  assert.deepEqual(textos(-21, -11, 0), ['Has pagado 11 pesetas', 'Te tocaba pagar 21 pesetas, pero solo tenías 11 pesetas.', 'En la hucha: 0 pesetas']);
  assert.deepEqual(textos(-21, -21, 79), ['Has pagado 21 pesetas', 'En la hucha: 79 pesetas']);
  assert.deepEqual(textos(-21, 0, 0), ['No has pagado nada', 'Te tocaba pagar 21 pesetas, pero la hucha estaba vacía.', 'En la hucha: 0 pesetas']);
  assert.deepEqual(textos(73, 73, 173), ['Has ganado 73 pesetas', 'En la hucha: 173 pesetas']);
  assert.deepEqual(textos(0, 0, 100), ['Esta vez, sin pesetas', 'En la hucha: 100 pesetas']);
});

test('v2.1: el cerdito de la tarjeta del final', () => {
  assert.equal(escenaPesetas(lineasRummy(73, 73, 173)), 'gana');
  assert.equal(escenaPesetas(lineasRummy(-21, -11, 0)), 'pierde', 'pagar hasta dejarla a 0 sigue siendo perder');
  assert.equal(escenaPesetas(lineasRummy(-21, 0, 0)), 'rota', 'no ha pagado porque estaba vacía');
  assert.equal(escenaPesetas(lineasRummy(0, 0, 100)), 'normal');
  assert.deepEqual(lineasRummy(73, 73, 173)[0], { texto: 'Has ganado 73 pesetas', tipo: 'gana' });
  assert.deepEqual(lineasRummy(-21, -21, 79)[0], { texto: 'Has pagado 21 pesetas', tipo: 'pierde' });
});

test('v2.1: lo que se ve durante la partida', () => {
  assert.deepEqual(datosMarcador(pesetasDificultad('medio', 3, 100), 80, { errores: 1, limite: 3 }), {
    cantidad: '80 pesetas',
    premio: { texto: '+40 si la terminas', aria: 'Si la terminas, ganas 40 pesetas', gana: true },
    errores: { hechos: 1, limite: 3 },
  });
  // Sin apuesta: el premio que queda (baja con las pistas) y la hucha igualmente
  const sin = pesetasDificultad('medio', 0, 100);
  assert.equal(datosMarcador(sin, 100).premio.texto, '+4 si la terminas');
  assert.equal(datosMarcador(sin, 100).cantidad, '100 pesetas');
  assert.equal(datosMarcador(sin, 100).errores, null);
  sin.premio = 0;
  assert.deepEqual(datosMarcador(sin, 100).premio, { texto: 'Sin premio', aria: 'Sin premio', gana: false });
  // Parejas y Palabras
  assert.equal(datosMarcador(pesetasParejas(100), 80, { ganar: 'si dejas el tablero vacío' }).premio.aria, 'Si dejas el tablero vacío, ganas 50 pesetas');
  assert.equal(datosMarcador(pesetasParejas(5), 5).premio.texto, 'Sin premio');
  const palabras = datosMarcador(pesetasPalabras(5, 'rueda'), 100, { ganar: 'al acabar el nivel', conHucha: false });
  assert.equal(palabras.cantidad, null);
  assert.deepEqual(palabras.premio, { texto: '+2 al acabar el nivel', aria: 'Al acabar el nivel, ganas 2 pesetas', gana: true });
  // Partidas de antes de la hucha o sin poder leerla
  assert.deepEqual(datosMarcador(undefined, 100, { errores: 5, limite: 3 }), { cantidad: null, premio: null, errores: { hechos: 3, limite: 3 } });
  assert.equal(datosMarcador(sin, null).cantidad, null);
});

test('lo que cuesta dejar una partida a medias (se pregunta antes)', () => {
  assert.deepEqual(costeAbandono({ abandono: -34 }), ['Si empiezas otra, pagas los puntos de tu atril.', 'Son 34 pesetas.']);
  assert.deepEqual(costeAbandono({ estado: { pesetas: { apuesta: true, entrada: 20 } } }), ['Si empiezas otra, pierdes la entrada de esta partida.', 'Son 20 pesetas.']);
  assert.equal(costeAbandono({ estado: { pesetas: { apuesta: false, premio: 4 } } }), '');
  assert.equal(costeAbandono({ estado: {} }), '');
  assert.equal(costeAbandono(null), '');
});
