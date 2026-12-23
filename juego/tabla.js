// Las tablas de récords, como las de los fichines. Solo dibuja: las cuentas están en records.js.
//   pintarTabla    la de una canción, chica (menú y resultado). Si el equipo que acaba de jugar no entra, va abajo con su puesto.
//   pintarRanking  la pantalla entera: la general (puntos y coronas) y los mejores de cada canción, con filtro por modo y cantidad.
import { colorDe } from '../comun/skins.js';
import { idsDe, general, mejores } from './records.js';
import { retrato } from './elegir-skins.js';

const numero = (n) => Math.round(n).toLocaleString('es-UY');
const unir = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);
const nuevo = (tag, clase, texto) => { const e = document.createElement(tag); if (clase) e.className = clase; if (texto != null) e.textContent = texto; return e; };
const CORONA = '<svg class="tb-corona" viewBox="0 0 24 18" aria-hidden="true"><path d="M2 16 1 4l6 5 5-8 5 8 6-5-1 12z"/></svg>';
export const MODOS = [['show', 'Show'], ['canto', 'Karaoke'], ['baile', 'Baile']];
const CUANTOS = [[1, 'Sola'], [2, 'De a 2'], [3, 'De a 3'], [4, 'De a 4']];

/** El puesto de cada fila (ya ordenadas de mayor a menor): con empate comparten el puesto (1, 2, 2, 4). */
export const puestos = (filas) => filas.map((r) => filas.findIndex((q) => q.puntos === r.puntos) + 1);

/** Los nombres de un equipo: «Rosa», «Rosa y Verde», «Rosa, Verde y Celeste». */
export const nombresDe = (equipo, nombreDe) => unir(idsDe(equipo).map(nombreDe));

/** Con qué tabla abre el ranking: la que tiene más récords (si no hay ninguno, show de a una). */
export function tablaInicial(records) {
  const cuenta = new Map();
  for (const r of records) cuenta.set(`${r.modo}|${r.cuantos}`, (cuenta.get(`${r.modo}|${r.cuantos}`) ?? 0) + 1);
  const [k] = [...cuenta].sort((a, b) => b[1] - a[1])[0] ?? ['show|1'];
  const [modo, cuantos] = k.split('|');
  return { modo, cuantos: +cuantos };
}

/** Los puntitos del color de cada una del equipo. */
function puntitos(equipo) {
  const e = nuevo('span', 'tb-puntitos');
  for (const id of idsDe(equipo)) { const p = nuevo('i'); p.style.background = colorDe(id); e.append(p); }
  return e;
}

/** Una fila: puesto, colores, nombres y puntos. */
function fila(r, puesto, nombreDe, { suya = false, tag = 'li' } = {}) {
  const li = nuevo(tag, `tb-fila${suya ? ' suya' : ''}`);
  li.style.setProperty('--c', colorDe(idsDe(r.equipo)[0]));
  li.dataset.puesto = Math.min(puesto, 4);
  const p = nuevo('span', 'tb-puesto');
  if (puesto === 1) p.innerHTML = CORONA; else p.textContent = `${puesto}°`;
  li.append(p, puntitos(r.equipo), nuevo('span', 'tb-quien', nombresDe(r.equipo, nombreDe)), nuevo('b', 'tb-puntos', numero(r.puntos)));
  if (suya) li.append(nuevo('span', 'tb-ustedes', idsDe(r.equipo).length > 1 ? '¡Ustedes!' : '¡Vos!'));
  li.setAttribute('aria-label', `${puesto}° ${nombresDe(r.equipo, nombreDe)}, ${numero(r.puntos)} puntos${suya ? ', recién jugado' : ''}`);
  return li;
}

/** La tabla de una canción, chica: va en el menú y en el resultado. filas = mejores(…); resaltar = el equipo que acaba de jugar (o null). */
export function pintarTabla(donde, { filas, resaltar = null, nombreDe, maximo = 5 }) {
  if (!filas.length) { donde.replaceChildren(nuevo('p', 'tb-vacia', 'Todavía no hay récord: pueden ser las primeras.')); return; }
  const ol = nuevo('ol', 'tb-tabla'), p = puestos(filas), k = resaltar ? filas.findIndex((r) => r.equipo === resaltar) : -1;
  ol.append(...filas.slice(0, maximo).map((r, i) => fila(r, p[i], nombreDe, { suya: i === k })));
  if (k >= maximo) ol.append(nuevo('li', 'tb-salto', '…'), fila(filas[k], p[k], nombreDe, { suya: true }));
  donde.replaceChildren(ol);
}

// ---------- El ranking ----------

const armados = new WeakMap();                   // donde → lo armado y el filtro elegido

/**
 * La pantalla entera de récords: la tabla general y la de cada canción (con modo y cantidad de jugadoras).
 *   records    todos, como los describe records.js.   canciones  [{ id, titulo, de }].
 *   estado     'global' (al día), 'cargando', 'aparato' (sin internet: solo los de este aparato) o 'solo' (no hay base).
 *   alElegir   (idCancion) => void: ir a tocar esa canción para ganarle.
 */
export function pintarRanking(donde, { records, canciones, nombreDe, estado, alElegir }) {
  let a = armados.get(donde);
  if (!a || !donde.contains(a.raiz)) { a = armarRanking(donde); armados.set(donde, a); }
  Object.assign(a, { records, canciones, nombreDe, estado, alElegir });
  if (!a.tocado) Object.assign(a.filtro, tablaInicial(records));    // hasta que elijan algo, abre en la tabla con más récords
  pintarEstado(a);
  pintarGeneral(a);
  pintarFiltros(a);
  pintarCanciones(a);
}

function armarRanking(donde) {
  const raiz = nuevo('div', 'tb-ranking');
  raiz.innerHTML = '<header class="tb-cabeza"><h2>Récords</h2><p class="tb-estado" role="status"></p></header>'
    + '<section class="tb-general"><h3>La general</h3><p class="tb-explica">Suma el mejor puntaje de cada canción. La corona es por ir primera en una tabla.</p><ol class="tb-lista"></ol></section>'
    + '<section class="tb-canciones"><h3>Cada canción</h3><div class="tb-filtros"><div class="tb-modos" role="group" aria-label="Modo"></div>'
    + '<div class="tb-cuantos" role="group" aria-label="Cuántas jugaron"></div></div><div class="tb-temas"></div></section>';
  const a = { raiz, filtro: { modo: 'show', cuantos: 1 }, tocado: false, $: (s) => raiz.querySelector(s) };
  for (const [donde, lista, clave] of [['.tb-modos', MODOS, 'modo'], ['.tb-cuantos', CUANTOS, 'cuantos']]) {
    for (const [v, texto] of lista) {
      const b = nuevo('button', 'tb-filtro', texto);
      b.type = 'button';
      b.dataset[clave] = v;
      b.onclick = () => { a.filtro[clave] = v; a.tocado = true; pintarFiltros(a); pintarCanciones(a); };
      a.$(donde).append(b);
    }
  }
  donde.replaceChildren(raiz);
  return a;
}

function pintarEstado(a) {
  const e = a.$('.tb-estado');
  e.className = `tb-estado ${a.estado}`;
  e.textContent = { global: 'Récord global, al día', cargando: 'Buscando los récords…', aparato: 'Sin internet: se ven solo los de este aparato', solo: 'Los de este aparato' }[a.estado] ?? '';
  a.raiz.classList.toggle('cargando', a.estado === 'cargando' && !a.records.length);
}

function pintarGeneral(a) {
  const g = general(a.records), ol = a.$('.tb-general .tb-lista'), p = puestos(g);
  if (!g.length) {
    ol.replaceChildren(nuevo('li', 'tb-vacia', a.estado === 'cargando' ? 'Un segundito…' : 'Nadie jugó todavía: el primer récord es de la que se anime.'));
    return;
  }
  ol.replaceChildren(...g.map((x, i) => {
    const li = nuevo('li', 'tb-persona');
    li.style.setProperty('--c', colorDe(x.id));
    li.dataset.puesto = Math.min(p[i], 4);
    const coronas = nuevo('span', 'tb-coronas');
    coronas.innerHTML = `${CORONA}<b>${x.coronas}</b>`;
    coronas.classList.toggle('ninguna', !x.coronas);
    const cuantas = `${x.canciones} ${x.canciones === 1 ? 'canción' : 'canciones'}`, detalle = nuevo('small', 'tb-detalle');
    detalle.append(coronas, cuantas);
    const quien = nuevo('span', 'tb-quien');
    quien.append(nuevo('b', '', a.nombreDe(x.id)), detalle);
    li.append(nuevo('span', 'tb-puesto', `${p[i]}°`), retrato(x.id, 'tb-cara'), quien, nuevo('b', 'tb-puntos', numero(x.puntos)));
    li.setAttribute('aria-label', `${p[i]}° ${a.nombreDe(x.id)}: ${numero(x.puntos)} puntos, ${x.coronas} ${x.coronas === 1 ? 'corona' : 'coronas'}, ${cuantas}`);
    return li;
  }));
}

function pintarFiltros(a) {
  for (const b of a.raiz.querySelectorAll('.tb-filtro')) {
    const si = b.dataset.modo ? b.dataset.modo === a.filtro.modo : +b.dataset.cuantos === a.filtro.cuantos;
    b.classList.toggle('elegido', si);
    b.setAttribute('aria-pressed', si);
  }
}

function pintarCanciones(a) {
  const { modo, cuantos } = a.filtro, nombreModo = MODOS.find(([m]) => m === modo)[1];
  const temas = a.canciones.map((c) => {
    const filas = mejores(a.records, { cancion: c.id, modo, cuantos }), b = nuevo('button', `tb-tema${filas.length ? '' : ' sin'}`);
    b.type = 'button';
    b.dataset.v = c.id;
    b.onclick = () => a.alElegir(c.id);
    const cabeza = nuevo('span', 'tb-titulo');
    cabeza.append(nuevo('b', '', c.titulo), nuevo('small', '', c.de ?? ''));
    b.append(cabeza);
    if (filas.length) {
      const ol = nuevo('span', 'tb-tabla chica'), p = puestos(filas);           // (adentro de un botón no puede ir una lista)
      ol.append(...filas.slice(0, 3).map((r, i) => fila(r, p[i], a.nombreDe, { tag: 'span' })));
      b.append(ol);
    } else b.append(nuevo('span', 'tb-estrenala', a.estado === 'cargando' ? '…' : '¡Estrenala!'));
    b.append(nuevo('span', 'tb-jugar', filas.length ? 'Ganarle ›' : 'Jugar ›'));
    b.setAttribute('aria-label', `${c.titulo}${c.de ? `, de ${c.de}` : ''}: ${filas.length ? `récord de ${nombresDe(filas[0].equipo, a.nombreDe)} con ${numero(filas[0].puntos)}` : 'sin récord todavía'}. Tocá para jugarla.`);
    return [b, filas.length];
  });
  const hay = temas.filter(([, n]) => n).length;
  const aviso = nuevo('p', 'tb-cuenta', a.estado === 'cargando' && !a.records.length ? 'Buscando los récords…' : a.canciones.length ? `${nombreModo}, ${CUANTOS[cuantos - 1][1].toLowerCase()}: ${hay ? `${hay} de ${a.canciones.length} canciones con récord` : 'ninguna canción tiene récord todavía'}` : 'No hay canciones.');
  // Primero las que tienen récord, para ver a quién ganarle; después las que esperan estreno.
  a.$('.tb-temas').replaceChildren(aviso, ...temas.filter(([, n]) => n).map(([b]) => b), ...temas.filter(([, n]) => !n).map(([b]) => b));
}
