// Lo que se ve arriba durante el show: los puntos de cada jugadora (1 a 4), cómo está el público y las palabras («¡Perfecto!»).
// Entra en la franja que deja libre hud.lugar (48 px en el celu, 72 en la compu): no tapa caras, letra ni poses. Acostado, la mitad de
// las jugadoras a cada lado y el público en el medio; parado, todas en fila y el público, una barrita abajo. Quien canta tiene la caja
// pintada de su color y un micrófono; quien va ganando, una corona al lado del nombre. Las palabras salen encima de la caja de cada una, un segundo.
// En cada cuadro solo se toca la página si un valor cambió, y lo que se mueve es transform y opacity.
import { retrato } from './elegir-skins.js';

const CORONA = '<svg class="mq-corona" viewBox="0 0 24 18" aria-hidden="true"><path d="M2 16 1 4l6 5 5-8 5 8 6-5-1 12z"/></svg>';
const MICROFONO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="2" width="8" height="13" rx="4"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const NOTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v11.3A3.5 3.5 0 1 0 11 18V8.5l8-2v7.3A3.5 3.5 0 1 0 21 17V2z"/></svg>';
const ANIMO = [[.34, 'frio', 'Se aburre'], [.6, 'tibio', 'Aplaude'], [Infinity, 'fuego', '¡Delira!']];

/** Quiénes van ganando: los índices con más puntos (todas las empatadas), o ninguno si nadie sumó o juega una sola. */
export function punteras(puntos) {
  const max = Math.max(...puntos);
  return puntos.length < 2 || !(max > 0) ? [] : puntos.flatMap((p, i) => (p === max ? [i] : []));
}

/** Cuántas van a la izquierda del público (acostado): la mitad, y si son impares, una más a la izquierda. */
export const aLaIzquierda = (n) => Math.ceil(n / 2);

/** Para leer bien sobre un color: tinta oscura sobre los claros y crema sobre los oscuros. */
export function tintaSobre(color) {
  const m = /^#?([0-9a-f]{6})/i.exec(color ?? '');
  if (!m) return '#1a1436';
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16) / 255).map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4));
  return .2126 * r + .7152 * g + .0722 * b > .18 ? '#1a1436' : '#fff6e6';
}

export class Marcador {
  #cajas = []; #puntos = []; #hace = []; #lideres = ''; #publico = -1; #animo = ''; #anims = [];
  #quieto = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  /** donde: un <div> vacío que ocupa toda la pantalla y no recibe toques. */
  constructor(donde) {
    this.donde = donde;
    donde.classList.add('mq-donde');
    donde.setAttribute('aria-hidden', 'true');
    Object.assign(donde.style, { position: 'fixed', inset: '0', pointerEvents: 'none' });
    donde.innerHTML = '<div class="mq"><div class="mq-lado mq-izq"></div>'
      + '<div class="mq-publico"><span>Público</span><b></b><i><em></em></i></div><div class="mq-lado mq-der"></div></div>';
    this.raiz = donde.firstChild;
    const pub = this.raiz.querySelector('.mq-publico');
    this.pub = { caja: pub, texto: pub.querySelector('b'), barra: pub.querySelector('em') };
  }

  /** gente: [{ id, nombre, color }], de izquierda a derecha de la pantalla. */
  empezar(gente) {
    const n = gente.length, corte = aLaIzquierda(n);
    this.#anims.forEach((a) => a?.cancel());
    this.#cajas = gente.map((g) => {
      const e = Object.assign(document.createElement('div'), { className: 'mq-caja' });
      e.style.setProperty('--c', g.color);
      e.innerHTML = `<span class="mq-texto"><b class="mq-nombre">${CORONA}<span></span></b><span class="mq-puntos">0</span></span>`
        + `<span class="mq-hace"><span class="mq-icono"></span><span class="mq-que"></span><i class="mq-eq"><i></i><i></i><i></i></i></span><span class="mq-palabra"></span>`;
      e.prepend(retrato(g.id, 'mq-cara'));
      e.querySelector('.mq-nombre span').textContent = g.nombre;
      return { e, puntos: e.querySelector('.mq-puntos'), icono: e.querySelector('.mq-icono'), que: e.querySelector('.mq-que'), palabra: e.querySelector('.mq-palabra') };
    });
    this.raiz.dataset.n = n;
    this.raiz.querySelector('.mq-izq').replaceChildren(...this.#cajas.slice(0, corte).map((c) => c.e));
    this.raiz.querySelector('.mq-der').replaceChildren(...this.#cajas.slice(corte).map((c) => c.e));
    this.#puntos = gente.map(() => 0);
    this.#hace = gente.map(() => '');
    this.#anims = gente.map(() => null);
    this.#lideres = '';
    this.#publico = -1;
    this.#animo = '';
    this.publico(.5);
  }

  /** Los puntos de la jugadora i (0 a 10000). Se llama en cada cuadro. */
  puntos(i, n) {
    n = Math.round(n);
    if (this.#puntos[i] === n || !this.#cajas[i]) return;
    this.#puntos[i] = n;
    this.#cajas[i].puntos.textContent = n.toLocaleString('es-UY');
    const l = punteras(this.#puntos).join();
    if (l === this.#lideres) return;
    this.#lideres = l;
    const si = new Set(punteras(this.#puntos));
    this.#cajas.forEach((c, k) => c.e.classList.toggle('gana', si.has(k)));
  }

  /** Qué hace ahora: 'canta', 'baila' o ''. «canta» se tiene que notar de lejos. */
  hace(i, que) {
    const c = this.#cajas[i];
    if (!c || this.#hace[i] === que) return;
    this.#hace[i] = que;
    c.e.classList.toggle('canta', que === 'canta');
    c.e.classList.toggle('baila', que === 'baila');
    c.icono.innerHTML = que === 'canta' ? MICROFONO : que === 'baila' ? NOTA : '';
    c.que.textContent = que === 'canta' ? 'Canta' : que === 'baila' ? 'Baila' : '';
  }

  /** Una palabra que aparece un segundo del lado de la jugadora i. color es opcional (si no, el suyo). */
  decir(i, texto, color) {
    const c = this.#cajas[i];
    if (!c) return;
    const fondo = color ?? (this.#hace[i] === 'canta' ? '#fff6e6' : c.e.style.getPropertyValue('--c'));
    c.palabra.textContent = texto;
    c.palabra.style.background = fondo;
    c.palabra.style.color = tintaSobre(fondo);
    this.#anims[i]?.cancel();
    const pasos = this.#quieto.matches
      ? [{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 1, offset: .8 }, { opacity: 0 }]
      : [{ opacity: 0, transform: 'scale(.55)' }, { opacity: 1, transform: 'scale(1.06)', offset: .14 }, { opacity: 1, transform: 'scale(1)', offset: .26 },
        { opacity: 1, transform: 'scale(1)', offset: .8 }, { opacity: 0, transform: 'scale(.92)' }];
    this.#anims[i] = c.palabra.animate?.(pasos, { duration: 1100, easing: 'ease-out' }) ?? null;
  }

  /** El público, de 0 (se aburre) a 1 (delira). Se llama en cada cuadro. */
  publico(x) {
    const q = Math.round(Math.max(0, Math.min(1, x)) * 200);
    if (q === this.#publico) return;
    this.#publico = q;
    this.pub.barra.style.transform = `scaleX(${q / 200})`;
    const [, animo, texto] = ANIMO.find(([hasta]) => q / 200 < hasta);
    if (animo === this.#animo) return;
    if (this.#animo) this.pub.caja.classList.remove(this.#animo);
    this.pub.caja.classList.add(animo);
    this.pub.texto.textContent = texto;
    this.#animo = animo;
  }

  mostrar(si) { this.donde.hidden = !si; }
}
