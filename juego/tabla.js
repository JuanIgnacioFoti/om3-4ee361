// Las tablas, como las de los fichines. Solo dibujan: las cuentas están en records.js.
//   pintarTabla    la de una canción, chica (menú y resultado). Si el equipo que acaba de jugar no entra, va abajo con su puesto.
//   pintarRanking  el leaderboard, pantalla entera. Arriba se elige cuántas (general, individual, de a 2, 3 o 4) y el modo (todo, show,
//                  karaoke o baile); se ve esa tabla, con podio para las tres primeras filas, y abajo cada canción con su récord para ganarle.
import { colorDe } from '../comun/skins.js';
import { idsDe, mejores, empatan, leaderboard } from './records.js';
import { retrato } from './elegir-skins.js';

const formato = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 });       // uno solo: toLocaleString arma uno nuevo cada vez
const numero = (n) => formato.format(Math.round(n));
const unir = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);
const nuevo = (tag, clase, texto) => { const e = document.createElement(tag); if (clase) e.className = clase; if (texto != null) e.textContent = texto; return e; };
const CORONA = '<svg class="tb-corona" viewBox="0 0 24 18" aria-hidden="true"><path d="M2 16 1 4l6 5 5-8 5 8 6-5-1 12z"/></svg>';
// Lo que se repite mucho se arma una vez y se copia (con 60 canciones y 35 equipos, leer el SVG cada vez se nota en el celu).
let molde = null;
const corona = () => (molde ??= Object.assign(document.createElement('template'), { innerHTML: CORONA }).content.firstChild).cloneNode(true);
const moldes = new Map();
function cara(id) {
  if (!moldes.has(id)) moldes.set(id, retrato(id, 'tb-cara'));
  const m = moldes.get(id), c = m.cloneNode(true), img = c.querySelector('img');
  // Si el retrato todavía no bajó, la copia se entera sola cuando llega (o se queda con la silueta).
  if (img && !m.classList.contains('con-foto')) { img.onload = () => c.classList.add('con-foto'); img.onerror = () => img.remove(); }
  return c;
}
export const MODOS = [['show', 'Show'], ['canto', 'Karaoke'], ['baile', 'Baile']];
/** Los dos selectores de arriba: null = sin filtrar (la general, o los tres modos juntos). */
export const FILTRO_CUANTOS = [[null, 'General'], [1, 'Individual'], [2, 'De a 2'], [3, 'De a 3'], [4, 'De a 4']];
export const FILTRO_MODOS = [[null, 'Todo'], ...MODOS];
const nombreModo = (m) => MODOS.find(([x]) => x === m)?.[1] ?? 'Todo';

/** El puesto de cada fila (ya ordenadas de mayor a menor): con empate comparten el puesto (1, 2, 2, 4). */
export const puestos = (filas, iguales = (a, b) => a.puntos === b.puntos) => filas.map((r) => filas.findIndex((q) => iguales(q, r)) + 1);

/** Los nombres de un equipo: «Rosa», «Rosa y Verde», «Rosa, Verde y Celeste». */
export const nombresDe = (equipo, nombreDe) => unir(idsDe(equipo).map(nombreDe));

/** Cómo se dice una tabla: «Show de a 2», «Karaoke individual», «General», «De a 3 · todo». */
export function nombreTabla({ modo = null, cuantos = null }) {
  const c = cuantos === null ? 'General' : cuantos === 1 ? 'Individual' : `De a ${cuantos}`;
  if (modo === null) return cuantos === null ? 'General' : `${c} · todos los modos`;
  return cuantos === null ? `${nombreModo(modo)} · general` : `${nombreModo(modo)} ${cuantos === 1 ? 'individual' : `de a ${cuantos}`}`;
}

/** La frase de una tabla vacía: que den ganas de estrenarla. */
export function fraseVacia({ modo = null, cuantos = null }) {
  if (modo === null && cuantos === null) return 'Nadie jugó todavía: el primer récord es de quien se anime.';
  const como = [cuantos === 1 ? 'individual' : cuantos ? `de a ${cuantos}` : '', modo ? `en ${nombreModo(modo).toLowerCase()}` : ''].filter(Boolean).join(' ');
  return `Nadie jugó ${como} todavía: ¡a estrenar la tabla!`;
}

/** Los récords agrupados por canción, para no recorrerlos todos por cada una (con 60 canciones y miles de récords). */
export function porCancion(records) {
  const m = new Map();
  for (const r of records) (m.get(r.cancion) ?? m.set(r.cancion, []).get(r.cancion)).push(r);
  return m;
}

/** El mejor récord entre estos, con lo elegido arriba (modo o cuantos en null = cualquiera). Con empate, el más viejo. */
export function mejorDe(lista = [], { modo = null, cuantos = null }) {
  let mejor = null;
  for (const r of lista) {
    if ((modo !== null && r.modo !== modo) || (cuantos !== null && r.cuantos !== cuantos)) continue;
    if (!mejor || r.puntos > mejor.puntos || (r.puntos === mejor.puntos && r.fecha < mejor.fecha)) mejor = r;
  }
  return mejor;
}

/** Con qué ir a jugar una canción desde el leaderboard: siempre un modo y una cantidad. Lo elegido arriba manda; si no, lo del récord a ganar. */
export const pedidoDe = ({ modo = null, cuantos = null }, mejor = null) => ({ modo: modo ?? mejor?.modo ?? 'show', cuantos: cuantos ?? mejor?.cuantos ?? 1 });

/** Los puntitos del color de cada una del equipo. */
function puntitos(equipo) {
  const e = nuevo('span', 'tb-puntitos');
  for (const id of idsDe(equipo)) { const p = nuevo('i'); p.style.background = colorDe(id); e.append(p); }
  return e;
}

/** Los retratos del equipo, juntitos. */
function caras(equipo, clase = '') {
  const e = nuevo('span', `tb-caras ${clase}`);
  e.dataset.n = idsDe(equipo).length;
  for (const id of idsDe(equipo)) e.append(cara(id));
  return e;
}

/** El color del equipo: una franja con los de cada una. */
const franja = (equipo) => {
  const c = idsDe(equipo).map(colorDe);
  return c.length < 2 ? c[0] : `linear-gradient(90deg, ${c.map((x, i) => `${x} ${(i / c.length) * 100}% ${((i + 1) / c.length) * 100}%`).join(', ')})`;
};

/** Una fila: puesto, colores, nombres y puntos. */
function fila(r, puesto, nombreDe, { suya = false, tag = 'li' } = {}) {
  const li = nuevo(tag, `tb-fila${suya ? ' suya' : ''}`);
  li.style.setProperty('--c', colorDe(idsDe(r.equipo)[0]));
  li.dataset.puesto = Math.min(puesto, 4);
  const p = nuevo('span', 'tb-puesto');
  if (puesto === 1) p.append(corona()); else p.textContent = `${puesto}°`;
  li.append(p, puntitos(r.equipo), nuevo('span', 'tb-quien', nombresDe(r.equipo, nombreDe)), nuevo('b', 'tb-puntos', numero(r.puntos)));
  if (suya) li.append(nuevo('span', 'tb-ustedes', idsDe(r.equipo).length > 1 ? '¡Ustedes!' : '¡Vos!'));
  li.setAttribute('aria-label', `${puesto}° ${nombresDe(r.equipo, nombreDe)}, ${numero(r.puntos)} puntos${suya ? ', recién jugado' : ''}`);
  return li;
}

/** La tabla de una canción, chica: va en el menú y en el resultado. filas = mejores(…); resaltar = el equipo que acaba de jugar (o null). */
export function pintarTabla(donde, { filas, resaltar = null, nombreDe, maximo = 5 }) {
  if (!filas.length) { donde.replaceChildren(nuevo('p', 'tb-vacia', 'Todavía no hay récord: ¡a estrenarlo!')); return; }
  const ol = nuevo('ol', 'tb-tabla'), p = puestos(filas), k = resaltar ? filas.findIndex((r) => r.equipo === resaltar) : -1;
  ol.append(...filas.slice(0, maximo).map((r, i) => fila(r, p[i], nombreDe, { suya: i === k })));
  if (k >= maximo) ol.append(nuevo('li', 'tb-salto', '…'), fila(filas[k], p[k], nombreDe, { suya: true }));
  donde.replaceChildren(ol);
}

// ---------- El leaderboard ----------

const armados = new WeakMap();                   // donde → lo armado y lo elegido arriba (queda mientras dure la página)

/**
 * El leaderboard, pantalla entera: la tabla que se elige arriba (cuántas y modo) y la lista de canciones para ganarle a cada récord.
 *   records    todos, como los describe records.js.   canciones  [{ id, titulo, de }].
 *   estado     'global' (al día), 'cargando', 'aparato' (sin internet: solo los de este aparato) o 'solo' (no hay base).
 *   alElegir   (idCancion, { modo, cuantos }) => void: ir a tocar esa canción para ganarle. Siempre llega un modo y una cantidad concretos.
 */
export function pintarRanking(donde, { records, canciones, nombreDe, estado, alElegir }) {
  let a = armados.get(donde);
  if (!a || !donde.contains(a.raiz)) { a = armarRanking(donde); armados.set(donde, a); }
  if (a.records !== records) { a.porCancion = porCancion(records); a.tablas = new Map(); }
  Object.assign(a, { records, canciones, nombreDe, estado, alElegir });
  pintarEstado(a);
  pintarTodo(a);
}

function armarRanking(donde) {
  const raiz = nuevo('div', 'tb-ranking');
  raiz.innerHTML = '<div class="tb-cabeza"><div class="tb-filtros"><div class="tb-cuantos" role="group" aria-label="Cuántas jugaron"></div>'
    + '<div class="tb-modos" role="group" aria-label="Modo"></div></div>'
    + '<p class="tb-explica">Cada récord vale una corona<span class="tb-empate"> (con empate, deciden los puntos)</span>.'
    + ' En grupo cuenta para el equipo y también para cada quien en la individual.</p></div>'
    + '<section class="tb-tablon"><div class="tb-sobre"><h3 aria-live="polite"></h3><span class="tb-estado" role="status"></span></div>'
    + '<ol class="tb-podio"></ol><ol class="tb-lista"></ol></section>'
    + '<section class="tb-canciones"><div class="tb-sobre"><h3>Cada canción</h3><p class="tb-cuenta"></p></div><div class="tb-temas"></div></section>';
  const a = { raiz, filtro: { modo: null, cuantos: null }, $: (s) => raiz.querySelector(s) };
  for (const [donde2, lista, clave] of [['.tb-cuantos', FILTRO_CUANTOS, 'cuantos'], ['.tb-modos', FILTRO_MODOS, 'modo']]) {
    for (const [v, texto] of lista) {
      const b = nuevo('button', 'tb-filtro', texto);
      b.type = 'button';
      b.dataset[clave] = v ?? '';
      b.onclick = () => { if (a.filtro[clave] === v) return; a.filtro[clave] = v; pintarTodo(a); };
      a.$(donde2).append(b);
    }
  }
  // Con el teclado: las flechas se mueven dentro de cada selector.
  for (const fila2 of raiz.querySelectorAll('.tb-cuantos, .tb-modos')) {
    fila2.addEventListener('keydown', (ev) => {
      const l = [...fila2.children], i = l.indexOf(document.activeElement), s = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
      if (i >= 0 && s && l[i + s]) { ev.preventDefault(); l[i + s].focus(); }
    });
  }
  donde.replaceChildren(raiz);
  return a;
}

function pintarEstado(a) {
  const e = a.$('.tb-estado');
  e.className = `tb-estado ${a.estado}`;
  e.textContent = { global: 'Global, al día', cargando: 'Buscando los récords…', aparato: 'Sin internet: se ven solo los de este aparato', solo: 'Los de este aparato' }[a.estado] ?? '';
  a.raiz.classList.toggle('cargando', a.estado === 'cargando' && !a.records.length);
}

function pintarTodo(a) {
  for (const b of a.raiz.querySelectorAll('.tb-filtro')) {
    const esModo = 'modo' in b.dataset, v = esModo ? b.dataset.modo || null : b.dataset.cuantos ? +b.dataset.cuantos : null;
    const si = v === (esModo ? a.filtro.modo : a.filtro.cuantos);
    b.classList.toggle('elegido', si);
    b.setAttribute('aria-pressed', si);
  }
  pintarTablon(a);
  pintarCanciones(a);
}

/** La tabla elegida: las tres primeras filas en un podio y el resto abajo. */
function pintarTablon(a) {
  const { filtro, nombreDe } = a, k = `${filtro.modo}|${filtro.cuantos}`;
  if (!a.tablas.has(k)) a.tablas.set(k, leaderboard(a.records, filtro));          // la general recorre todo: se hace una vez por filtro
  const filas = a.tablas.get(k), p = puestos(filas, empatan);
  a.$('.tb-tablon h3').textContent = nombreTabla(filtro);
  a.raiz.dataset.equipos = filtro.cuantos > 1 ? 'si' : 'no';
  if (!filas.length) {
    a.$('.tb-podio').replaceChildren();
    a.$('.tb-lista').replaceChildren(nuevo('li', 'tb-vacia', a.estado === 'cargando' ? 'Un segundito…' : fraseVacia(filtro)));
    return;
  }
  const detalle = (x) => `${numero(x.puntos)} puntos · ${x.canciones} ${x.canciones === 1 ? 'canción' : 'canciones'}`;
  const etiqueta = (x, i) => `${p[i]}° ${nombresDe(x.equipo, nombreDe)}: ${x.coronas} ${x.coronas === 1 ? 'corona' : 'coronas'}, ${detalle(x)}`;
  const coronas = (x) => { const e = nuevo('b', `tb-coronas${x.coronas ? '' : ' ninguna'}`); e.append(corona(), x.coronas); return e; };
  // El podio: la primera al medio, la segunda a la izquierda y la tercera a la derecha.
  a.$('.tb-podio').replaceChildren(...filas.slice(0, 3).map((x, i) => {
    const li = nuevo('li', 'tb-escalon');
    li.dataset.puesto = p[i];
    li.style.order = [1, 0, 2][i];
    li.style.setProperty('--franja', franja(x.equipo));
    const quien = nuevo('span', 'tb-quien', nombresDe(x.equipo, nombreDe));
    li.append(nuevo('span', 'tb-puesto', `${p[i]}°`), caras(x.equipo, 'grandes'), quien, coronas(x), nuevo('small', 'tb-detalle', detalle(x)));
    li.setAttribute('aria-label', etiqueta(x, i));
    return li;
  }));
  a.$('.tb-lista').replaceChildren(...filas.slice(3).map((x, j) => {
    const i = j + 3, li = nuevo('li', 'tb-persona');
    li.style.setProperty('--c', colorDe(idsDe(x.equipo)[0]));
    li.style.setProperty('--franja', franja(x.equipo));
    const quien = nuevo('span', 'tb-quien');
    quien.append(nuevo('b', '', nombresDe(x.equipo, nombreDe)), nuevo('small', 'tb-detalle', detalle(x)));
    li.append(nuevo('span', 'tb-puesto', `${p[i]}°`), caras(x.equipo), quien, coronas(x));
    li.setAttribute('aria-label', etiqueta(x, i));
    return li;
  }));
}

/** Cada canción con su récord a ganar, según lo elegido arriba. Con «General» o «Todo», el mejor de todos y de qué tabla es. */
function pintarCanciones(a) {
  const { filtro } = a, exacta = filtro.modo !== null && filtro.cuantos !== null;
  const temas = a.canciones.map((c) => {
    const suyos = a.porCancion.get(c.id) ?? [], mejor = mejorDe(suyos, filtro);
    const filas = !mejor ? [] : exacta ? mejores(suyos, { cancion: c.id, ...filtro }).slice(0, 3) : [mejor];
    const b = nuevo('button', `tb-tema${mejor ? '' : ' sin'}`);
    b.type = 'button';
    b.dataset.v = c.id;
    const pedido = pedidoDe(filtro, mejor);
    b.onclick = () => a.alElegir(c.id, pedido);
    const cabeza = nuevo('span', 'tb-titulo');
    cabeza.append(nuevo('b', '', c.titulo), nuevo('small', '', c.de ?? ''));
    if (mejor && !exacta) cabeza.append(nuevo('span', 'tb-de-tabla', nombreTabla(mejor)));     // de qué tabla es el récord (y lo que se va a jugar)
    b.append(cabeza);
    if (mejor) {
      const t = nuevo('span', 'tb-tabla chica'), p = puestos(filas);         // (adentro de un botón no puede ir una lista)
      t.append(...filas.map((r, i) => fila(r, p[i], a.nombreDe, { tag: 'span' })));
      b.append(t);
    } else b.append(nuevo('span', 'tb-estrenala', a.estado === 'cargando' ? '…' : '¡Estrenala!'));
    b.append(nuevo('span', 'tb-jugar', mejor ? 'Ganarle ›' : 'Jugar ›'));
    b.setAttribute('aria-label', `${c.titulo}${c.de ? `, de ${c.de}` : ''}: ${mejor ? `récord de ${nombresDe(mejor.equipo, a.nombreDe)} con ${numero(mejor.puntos)}, ${nombreTabla(mejor)}` : 'sin récord todavía'}. Tocá para jugarla: ${nombreTabla(pedido)}.`);
    return [b, !!mejor];
  });
  const hay = temas.filter(([, si]) => si).length;
  a.$('.tb-cuenta').textContent = a.estado === 'cargando' && !a.records.length ? 'Buscando los récords…'
    : !a.canciones.length ? 'No hay canciones.' : hay ? `${hay} de ${a.canciones.length} con récord. Tocá una para ganarle.` : 'Ninguna tiene récord todavía: la primera que toquen lo estrena.';
  // Primero las que tienen récord, para ver a quién ganarle; después las que esperan estreno.
  a.$('.tb-temas').replaceChildren(...temas.filter(([, si]) => si).map(([b]) => b), ...temas.filter(([, si]) => !si).map(([b]) => b));
}
