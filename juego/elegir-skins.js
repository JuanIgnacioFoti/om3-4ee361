// El selector: cuántos juegan (1 a 4) y con qué personaje cada quien. Solo dibuja y avisa; lo elegido lo guarda el juego.
// Arriba van los lugares, de izquierda a derecha como se paran frente a la cámara, y abajo los retratos (siete, en dos filas o en una). Le toca elegir al primer lugar
// vacío; tocar un lugar (o un personaje ya elegido) lo marca para cambiarlo, y tocar otro lugar después los cambia de lado.
import { SKINS, MAXIMO, colorDe, archivoDe } from '../comun/skins.js';

// ---------- Las cuentas (sin pantalla, para poder probarlas) ----------

/**
 * Qué pasa al tocar algo. estado: { cuantos, elegidas, cursor } (cursor = el lugar marcado para cambiar, o null).
 * toque: { cuantos: n } | { lugar: k } | { id }. Devuelve el estado nuevo, sin tocar el de antes. Nunca deja repetidos ni huecos.
 */
export function tocar({ cuantos, elegidas, cursor = null }, toque) {
  let l = elegidas.slice(0, cuantos), c = cursor !== null && cursor < l.length ? cursor : null;
  const cambiar = (a, b) => { [l[a], l[b]] = [l[b], l[a]]; };
  if ('cuantos' in toque) {
    const n = Math.max(1, Math.min(MAXIMO, toque.cuantos));
    return { cuantos: n, elegidas: l.slice(0, n), cursor: c !== null && c < n ? c : null };
  }
  if ('lugar' in toque) {
    const k = toque.lugar;
    if (k >= l.length || c === k) c = null;                       // un lugar vacío o el mismo: se desmarca
    else if (c !== null) { cambiar(c, k); c = null; }              // otro lugar marcado: se cambian de lado
    else c = k;
    return { cuantos, elegidas: l, cursor: c };
  }
  const j = l.indexOf(toque.id);
  if (j >= 0) {                                                    // ya está elegido
    if (c !== null && c !== j) cambiar(c, j);                      // con un lugar marcado, va a ese lugar
    c = c === null ? j : null;
    return { cuantos, elegidas: l, cursor: c };
  }
  if (c !== null) l[c] = toque.id;                                 // reemplaza al del lugar marcado
  else if (l.length < cuantos) l = [...l, toque.id];               // el primer lugar vacío
  else l[cuantos - 1] = toque.id;                                  // todo lleno y nada marcado: cambia el último
  return { cuantos, elegidas: l, cursor: null };
}

/** A qué lugar le toca elegir ahora: el marcado, el primero vacío o null si están todas. */
export const turnoDe = ({ cuantos, elegidas, cursor = null }) => cursor ?? (elegidas.length < cuantos ? elegidas.length : null);

/** Cómo se dice cada lugar, de izquierda a derecha de la pantalla («el lugar de la izquierda»: puede jugar cualquiera). */
export function ladoDe(k, cuantos) {
  return [[''], ['el de la izquierda', 'el de la derecha'], ['el de la izquierda', 'el del medio', 'el de la derecha'],
    ['el de la izquierda', 'el segundo', 'el tercero', 'el de la derecha']][cuantos - 1]?.[k] ?? '';
}

// ---------- El retrato ----------

// Una silueta de cantante con su color, para cuando todavía no está el retrato (o no bajó).
const SILUETA = '<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path class="rt-pelo" d="M50 13c-19 0-29 14-29 31 0 13-4 22-9 29 9 3 20 2 27-3h22c7 5 18 6 27 3-5-7-9-16-9-29 0-17-10-31-29-31z"/>'
  + '<path class="rt-cuerpo" d="M14 100c1-17 13-27 27-30l9 6 9-6c14 3 26 13 27 30z"/><circle class="rt-cara" cx="50" cy="45" r="19"/>'
  + '<path class="rt-flequillo" d="M30 41c4-12 13-17 22-17 9 0 16 5 19 15-9-1-18-5-23-11-3 6-10 11-18 13z"/>'
  + '<path class="rt-estrella" d="M84 10l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/></svg>';
const fotos = new Map();                         // id → 'sí' | 'no': así no se vuelve a pedir una imagen que no está

/** El retrato de un personaje: su imagen (comun/glb/skins/<id>.webp) sobre una silueta de su color, que queda si la imagen no está. */
export function retrato(id, clase = '') {
  const e = document.createElement('span');
  e.className = `rt ${clase}`;
  e.style.setProperty('--c', colorDe(id));
  e.innerHTML = SILUETA;
  if (fotos.get(id) === 'no') return e;
  const img = Object.assign(new Image(), { alt: '', decoding: 'async', draggable: false });
  img.onload = () => { fotos.set(id, 'sí'); e.classList.add('con-foto'); };
  img.onerror = () => { fotos.set(id, 'no'); img.remove(); };
  img.src = archivoDe(id, 'webp');
  if (img.complete && img.naturalWidth) e.classList.add('con-foto');
  e.append(img);
  return e;
}

// ---------- El selector ----------

const armados = new WeakMap();                   // donde → lo armado y el lugar marcado

/**
 * Se llama cada vez que cambia algo: la primera vez arma todo y después actualiza, sin perder el foco ni el scroll.
 *   cuantos    1 a 4.
 *   elegidas   ids en orden, de la izquierda a la derecha de la pantalla. Puede traer menos que «cuantos» (falta elegir). No se repiten.
 *   nombreDe   (id) => el nombre que se muestra.
 *   alCambiar  ({ cuantos, elegidas }) => void.
 * El probador toca button[data-cuantos="3"] y button[data-v="<id>"]: tienen que estar siempre.
 */
export function pintarSkins(donde, { cuantos, elegidas, nombreDe, alCambiar }) {
  let a = armados.get(donde);
  if (!a || !donde.contains(a.raiz)) { a = armar(donde); armados.set(donde, a); }
  a.datos = { cuantos, elegidas: elegidas.filter((id, i) => elegidas.indexOf(id) === i).slice(0, cuantos), nombreDe, alCambiar };
  actualizar(a);
}

function armar(donde) {
  const nuevo = (tag, clase, extra = {}) => Object.assign(document.createElement(tag), { className: clase, ...extra });
  const raiz = nuevo('div', 'sk');
  const cuantas = nuevo('div', 'sk-cuantas', { role: 'group' });
  cuantas.setAttribute('aria-label', '¿Cuántos juegan?');
  cuantas.append(nuevo('span', 'sk-titulo', { textContent: '¿Cuántos?' }));
  const a = { raiz, cursor: null, botonesCuantos: [], lugares: [], cartas: new Map() };
  for (let n = 1; n <= MAXIMO; n++) {
    const b = nuevo('button', 'sk-cuantos', { type: 'button', textContent: n === 1 ? 'Individual' : `De a ${n}` });
    b.dataset.cuantos = n;
    b.onclick = () => tocarYAvisar(a, { cuantos: n });
    a.botonesCuantos.push(b);
    cuantas.append(b);
  }
  const lugares = nuevo('div', 'sk-lugares');
  for (let k = 0; k < MAXIMO; k++) {
    const b = nuevo('button', 'sk-lugar', { type: 'button' });
    b.dataset.lugar = k;
    b.innerHTML = '<span class="sk-hueco"></span><span class="sk-quien"><small></small><b></b></span>';
    b.onclick = () => tocarYAvisar(a, { lugar: k });
    a.lugares.push(b);
    lugares.append(b);
  }
  const ayuda = nuevo('p', 'sk-ayuda', { role: 'status' });
  const grilla = nuevo('div', 'sk-grilla');
  for (const s of SKINS) {
    const b = nuevo('button', 'sk-carta', { type: 'button' });
    b.dataset.v = s.id;
    b.style.setProperty('--c', s.color);
    b.append(retrato(s.id, 'sk-foto'), nuevo('span', 'sk-nombre'), nuevo('i', 'sk-numero', { ariaHidden: 'true' }));
    b.onclick = () => tocarYAvisar(a, { id: s.id });
    a.cartas.set(s.id, b);
    grilla.append(b);
  }
  // Con el teclado: Tab pasa de una fila a la otra y las flechas se mueven dentro de cada una (en los retratos, arriba y abajo según cuántos
  // entran por fila, que lo dice el CSS en --por-fila).
  const flechas = (fila, cuantasPorFila) => fila.addEventListener('keydown', (ev) => {
    const lista = [...fila.querySelectorAll('button:not([hidden])')], i = lista.indexOf(document.activeElement);
    const salto = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cuantasPorFila(), ArrowDown: cuantasPorFila() }[ev.key];
    if (i < 0 || !salto || !lista[i + salto]) return;
    ev.preventDefault();
    lista[i + salto].focus();
  });
  flechas(cuantas, () => MAXIMO);
  flechas(lugares, () => MAXIMO);
  flechas(grilla, () => Math.max(1, Number.parseInt(getComputedStyle(grilla).getPropertyValue('--por-fila'), 10) || SKINS.length));
  raiz.append(cuantas, lugares, ayuda, grilla);
  Object.assign(a, { ayuda, grilla });
  donde.replaceChildren(raiz);
  return a;
}

function tocarYAvisar(a, toque) {
  const { cuantos, elegidas, alCambiar } = a.datos, nuevo = tocar({ cuantos, elegidas, cursor: a.cursor }, toque);
  a.cursor = nuevo.cursor;
  const cambio = nuevo.cuantos !== cuantos || nuevo.elegidas.join() !== elegidas.join();
  a.datos = { ...a.datos, cuantos: nuevo.cuantos, elegidas: nuevo.elegidas };
  actualizar(a);                                 // ya, aunque el juego tarde en volver a llamar
  if (cambio) alCambiar({ cuantos: nuevo.cuantos, elegidas: nuevo.elegidas });
}

/** Pone cada cosa como dice el estado, tocando solo lo que cambió. */
function actualizar(a) {
  const { cuantos, elegidas, nombreDe } = a.datos;
  if (a.cursor !== null && a.cursor >= elegidas.length) a.cursor = null;
  const turno = turnoDe({ cuantos, elegidas, cursor: a.cursor });
  const pon = (e, k, v) => { if (e[k] !== v) e[k] = v; };
  const atributo = (e, k, v) => { if (e.getAttribute(k) !== String(v)) e.setAttribute(k, v); };
  const clase = (e, k, si) => { if (e.classList.contains(k) !== si) e.classList.toggle(k, si); };

  a.botonesCuantos.forEach((b, i) => { clase(b, 'elegido', i + 1 === cuantos); atributo(b, 'aria-pressed', i + 1 === cuantos); });
  if (a.raiz.dataset.cuantos !== String(cuantos)) a.raiz.dataset.cuantos = cuantos;
  a.lugares.forEach((b, k) => {
    const id = elegidas[k], hueco = b.firstChild;
    pon(b, 'hidden', k >= cuantos);
    clase(b, 'lleno', !!id); clase(b, 'toca', turno === k); clase(b, 'marcado', a.cursor === k);
    if (b.dataset.id !== (id ?? '')) {
      b.dataset.id = id ?? '';
      hueco.replaceChildren(id ? retrato(id, 'sk-mini') : '?');
      if (id) b.style.setProperty('--c', colorDe(id)); else b.style.removeProperty('--c');
    }
    pon(b.querySelector('small'), 'textContent', cuantos > 1 ? String(k + 1) : '');
    pon(b.querySelector('b'), 'textContent', id ? nombreDe(id) : turno === k ? 'Elegí' : 'Falta');
    atributo(b, 'aria-label', `Lugar ${k + 1}${cuantos > 1 ? `, ${ladoDe(k, cuantos)}` : ''}: ${id ? nombreDe(id) : 'sin elegir'}${a.cursor === k ? ', marcado para cambiar' : ''}`);
  });
  for (const [id, b] of a.cartas) {
    const k = elegidas.indexOf(id);
    clase(b, 'elegido', k >= 0); clase(b, 'marcado', k >= 0 && k === a.cursor);
    atributo(b, 'aria-pressed', k >= 0);
    pon(b.querySelector('.sk-nombre'), 'textContent', nombreDe(id));
    pon(b.querySelector('.sk-numero'), 'textContent', k >= 0 && cuantos > 1 ? String(k + 1) : k >= 0 ? '✓' : '');
    atributo(b, 'aria-label', `${nombreDe(id)}${k >= 0 ? (cuantos > 1 ? `, en el lugar ${k + 1}` : ', elegido') : ''}`);
  }
  clase(a.grilla, 'con-turno', turno !== null);
  pon(a.ayuda, 'textContent', ayudaDe({ cuantos, elegidas, cursor: a.cursor }, nombreDe));
}

/** El cartelito de arriba de los retratos: a quién le toca o qué se puede hacer. */
export function ayudaDe({ cuantos, elegidas, cursor = null }, nombreDe) {
  if (cursor !== null) return cuantos > 1 ? `Tocá otro personaje para ponerlo en lugar de ${nombreDe(elegidas[cursor])}, o tocá otro lugar para cambiarlos de lado.` : 'Tocá otro personaje para cambiarlo.';
  const t = turnoDe({ cuantos, elegidas });
  if (t === null) return cuantos > 1 ? '¡Listo! Tocá un lugar si quieren cambiar algo.' : '¡Listo! Si querés otro, tocalo.';
  if (cuantos === 1) return 'Elegí tu personaje.';
  return `Le toca elegir al lugar ${t + 1}: ${ladoDe(t, cuantos)}.`;
}
