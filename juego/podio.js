// El resultado de cada una: quién ganó, con cuánto cantó y cuánto bailó.
// De a varias, un podio (la primera en el medio, la segunda a la izquierda, la tercera a la derecha y la cuarta al costado); con empate,
// las empatadas comparten el lugar y el escalón. De a una, una tarjeta con su retrato. Si hubo récord, cinta y papelitos.
import { retrato } from './elegir-skins.js';

const numero = (n) => Math.round(n).toLocaleString('es-UY');
const unir = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);

/** El lugar de cada una, de la mejor a la peor. Con empate comparten el lugar y la que sigue salta (1, 1, 3). Iguales, como en la pantalla. */
export function lugares(por) {
  const orden = por.map((p, pantalla) => ({ ...p, pantalla })).sort((a, b) => b.puntos - a.puntos || a.pantalla - b.pantalla);
  return orden.map((p) => ({ ...p, lugar: orden.findIndex((q) => q.puntos === p.puntos) + 1 }));
}

/** En qué columna del podio va la k-ésima (0 = la mejor): de a tres o cuatro, la mejor al medio. */
export const columnaDe = (k, n) => (n < 3 ? k : [1, 0, 2, 3][k]);

/** El título de arriba del podio. */
export function titularDe(por, nombreDe = (p) => p.nombre) {
  if (por.length < 2) return '';
  const l = lugares(por), primeras = l.filter((p) => p.lugar === 1);
  if (primeras.length === 1) return `¡Ganó ${nombreDe(primeras[0])}!`;
  if (primeras.length === l.length) return l.length === 2 ? '¡Empate! Ganaron las dos' : '¡Empate! Ganaron todas';
  return `¡Empate entre ${unir(primeras.map(nombreDe))}!`;
}

/**
 *   por      [{ id, nombre, color, puntos, canto, baile }] en el orden de la pantalla; canto y baile de 0 a 1, o undefined si no le tocó.
 *   records  los ids de las que hicieron récord (puede venir vacío).
 */
export function pintarPodio(donde, { por, records = [] }) {
  const nuevo = (tag, clase, texto) => { const e = document.createElement(tag); e.className = clase; if (texto != null) e.textContent = texto; return e; };
  const sola = por.length === 1, l = lugares(por), hubo = l.some((p) => records.includes(p.id));
  const tipos = [['canto', 'Canto'], ['baile', 'Baile']].filter(([k]) => por.some((p) => p[k] !== undefined && p[k] !== null));
  const raiz = nuevo('div', `po${sola ? ' po-sola' : ''}${hubo ? ' con-record' : ''}`);
  raiz.dataset.n = por.length;

  const titulo = titularDe(por);
  if (titulo) raiz.append(nuevo('p', 'po-titulo', titulo));
  // Si el récord es del equipo entero, una sola cinta para todas en vez de una en cada una.
  const deTodas = por.length > 1 && por.every((p) => records.includes(p.id));
  if (deTodas) raiz.append(nuevo('span', 'po-cinta po-todas', por.length === 2 ? '¡Récord de las dos!' : '¡Récord de todas!'));

  const lista = nuevo('ol', 'po-escalones');
  lista.setAttribute('aria-label', sola ? 'Resultado' : 'Podio');
  l.forEach((p, k) => {
    const li = nuevo('li', 'po-puesto');
    li.style.setProperty('--c', p.color);
    li.style.order = columnaDe(k, l.length);
    li.style.setProperty('--demora', `${(l.length - k) * .18}s`);   // sube primero la última y al final la que ganó
    li.dataset.lugar = Math.min(p.lugar, 4);
    const record = records.includes(p.id);
    if (record) li.classList.add('record');
    const cinta = record && !deTodas;
    const notas = nuevo('div', 'po-notas');
    for (const [k2, nombre] of tipos) {
      const v = p[k2], fila = nuevo('span', 'po-nota');
      fila.append(nuevo('small', '', nombre), nuevo('i', ''), nuevo('b', '', v == null ? '—' : `${Math.round(v * 100)} %`));
      fila.querySelector('i').append(nuevo('em', ''));
      fila.style.setProperty('--v', v == null ? 0 : Math.max(0, Math.min(1, v)));
      notas.append(fila);
    }
    const quien = nuevo('div', 'po-quien');
    quien.append(nuevo('b', 'po-nombre', p.nombre), nuevo('span', 'po-puntos', numero(p.puntos)));
    if (sola) quien.lastChild.append(nuevo('small', '', ' puntos'));
    li.append(...(cinta ? [nuevo('span', 'po-cinta', '¡Récord!')] : []), retrato(p.id, 'po-cara'), quien);
    if (!sola) li.append(nuevo('span', 'po-escalon', `${p.lugar}°`));
    if (tipos.length) li.append(notas);
    li.setAttribute('aria-label', [sola ? p.nombre : `${p.lugar}° lugar: ${p.nombre}`, `${numero(p.puntos)} puntos`,
      ...tipos.map(([k2, nombre]) => (p[k2] == null ? '' : `${nombre.toLowerCase()} ${Math.round(p[k2] * 100)} %`)).filter(Boolean), record ? '¡récord!' : ''].filter(Boolean).join(', '));
    lista.append(li);
  });
  raiz.append(lista);

  if (hubo) {                                      // papelitos de los colores de las que hicieron récord
    const colores = l.filter((p) => records.includes(p.id)).map((p) => p.color), papeles = nuevo('div', 'po-papeles');
    papeles.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 18; i++) {
      const e = nuevo('i', '');
      e.style.cssText = `--x:${(i * 37) % 100}%;--d:${((i * 7) % 10) / 10}s;--g:${(i % 2 ? 1 : -1) * (200 + (i * 53) % 260)}deg;background:${i % 3 ? colores[i % colores.length] : '#fff6e6'}`;
      papeles.append(e);
    }
    raiz.append(papeles);
  }
  donde.replaceChildren(raiz);
}
