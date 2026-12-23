// Cuando juegan dos o más, el detector busca a cada persona en su parte de la imagen: en la imagen entera pierde seguido a alguna.
// Los cortes no están fijos: siguen a las personas. Acá x va de 0 a 1 en la imagen de la cámara, sin espejar.
import { P } from './baile.js';

const limitar = (x, a, b) => Math.max(a, Math.min(b, x));
const PACIENCIA = 5;                           // análisis sin ver a alguien antes de buscarlo en otro lado
const HUECO = .08;                             // en un hueco más angosto que esto no entra nadie

export const medio = (p) => (p[P.hombroI].x + p[P.hombroD].x + p[P.caderaI].x + p[P.caderaD].x) / 4;
const ancho = (p) => Math.abs(p[P.hombroI].x - p[P.hombroD].x);

export class Ventanas {
  constructor(cuantos = 2) { this.reiniciar(cuantos); }

  /** cuantos: las personas que juegan. */
  reiniciar(cuantos = this.cuantos) {
    this.cuantos = cuantos;
    this.faltas = 0;
    this.vuelta = 0;
    this.forma = '';
    this.lista = this.#iguales();
  }

  #iguales() {
    const n = this.cuantos, solape = .2 / n;
    return Array.from({ length: n }, (_, i) => [i ? i / n - solape : 0, i < n - 1 ? (i + 1) / n + solape : 1]);
  }

  /** Las partes a analizar, una por persona y de izquierda a derecha de la imagen: [{ x, w }, …]. Se pisan un poco para no cortar los brazos. */
  partes() { return this.lista.map(([a, b]) => ({ x: a, w: b - a })); }

  /** porParte: el cuerpo que se vio en cada parte (o null). Devuelve los cuerpos en la imagen entera, sin repetidos, y acomoda las partes. */
  recibir(porParte, partes) {
    const vistos = porParte.map((c, i) => c && { c: c.map((p) => ({ ...p, x: partes[i].x + p.x * partes[i].w })), centro: partes[i].x + partes[i].w / 2 }).filter(Boolean)
      .sort((a, b) => medio(a.c) - medio(b.c));
    // Si dos partes vieron a la misma persona, cuenta una sola vez: queda la que la tiene más al medio.
    const lista = [];
    for (const v of vistos) {
      const u = lista.at(-1);
      if (u && medio(v.c) - medio(u.c) < Math.max(this.cuantos > 2 ? .035 : .05, Math.min(ancho(u.c), ancho(v.c)) * .6)) {
        if (Math.abs(medio(v.c) - v.centro) < Math.abs(medio(u.c) - u.centro)) lista[lista.length - 1] = v;
      } else lista.push(v);
    }
    const cuerpos = lista.map((v) => v.c);
    this.#acomodar(cuerpos);
    return cuerpos;
  }

  /** gente: los cuerpos que se ven, de izquierda a derecha de la imagen. */
  #acomodar(gente) {
    const n = this.cuantos, faltan = n - gente.length, m = gente.map(medio);
    let forma = 'P'.repeat(n), cortes = [];              // cortes: [dónde, cuánto se pisan las dos partes ahí], uno menos que las partes
    if (faltan <= 0) {
      cortes = m.slice(1).map((x, i) => [(x + m[i]) / 2, limitar((x - m[i]) * .3, .03, .1)]);
      this.faltas = this.vuelta = 0;
    } else if (!gente.length) {
      forma = '';
      this.faltas = this.vuelta = 0;
    } else {
      // A quien falta se lo busca en los huecos entre las personas: primero en el más ancho y, si no aparece, en los otros.
      if (++this.faltas > PACIENCIA) { this.faltas = 0; this.vuelta++; }
      const margen = gente.map((g) => (n > 2 ? ancho(g) * .6 + .03 : ancho(g) * .75 + .05));          // de a tres o más están más apretadas
      const huecos = Array.from({ length: gente.length + 1 }, (_, i) => ({ i, a: i ? m[i - 1] + margen[i - 1] : 0, b: i < gente.length ? m[i] - margen[i] : 1 })).sort((x, y) => (y.b - y.a) - (x.b - x.a));
      const sirven = huecos.filter((h) => h.b - h.a > HUECO), donde = sirven.length ? sirven : huecos.slice(0, 1), buscan = new Array(gente.length + 1).fill(0);
      for (let k = 0; k < faltan; k++) buscan[donde[(this.vuelta + k) % donde.length].i]++;
      forma = '';
      for (let i = 0; i <= gente.length; i++) {
        if (buscan[i]) {
          const h = huecos.find((x) => x.i === i), a = limitar(Math.min(h.a, h.b), 0, 1 - HUECO), b = Math.max(h.b, a + HUECO);
          if (i) cortes.push([a, .04]);
          for (let k = 1; k < buscan[i]; k++) cortes.push([a + (b - a) * k / buscan[i], .05]);
          if (i < gente.length) cortes.push([b, .04]);
        } else if (i && i < gente.length) cortes.push([(m[i - 1] + m[i]) / 2, limitar((m[i] - m[i - 1]) * .3, .03, .1)]);
        forma += 'b'.repeat(buscan[i]) + (i < gente.length ? 'P' : '');
      }
    }
    const nueva = forma ? Array.from({ length: n }, (_, i) => [i ? limitar(cortes[i - 1][0] - cortes[i - 1][1], 0, .9) : 0, i < n - 1 ? limitar(cortes[i][0] + cortes[i][1], .1, 1) : 1]) : this.#iguales();
    // Mover las partes le hace perder el hilo al detector: solo si hace falta.
    const corrida = nueva.some(([a, b], i) => Math.max(Math.abs(a - this.lista[i][0]), Math.abs(b - this.lista[i][1])) > .12 / n + .02);
    if (corrida || (faltan > 0 && forma !== this.forma)) this.lista = nueva;
    this.forma = forma;
  }
}
