// La cámara y quién es quién: entrega un cuerpo por persona, de izquierda a derecha de la pantalla (en espejo).
import { PoseLandmarker } from './lib/vision_bundle.js';
import { P } from './baile.js';
import { Ventanas, medio } from './ventanas.js';
import { MAXIMO } from './skins.js';

export const ES_CELU = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
const esperar = (s) => new Promise((ok) => setTimeout(ok, s * 1000));

export class Camara {
  constructor() {
    this.video = Object.assign(document.createElement('video'), { playsInline: true, muted: true, autoplay: true });
    this.video.setAttribute('playsinline', '');
    this.reiniciar(1);
    this.porSegundo = 0;
    this.marcas = [];
    this.donde = '';
    this.fallas = 0;
    this.exposicionManual = false;
    this.detectores = 0;                           // uno por persona, si el aparato puede
    this.vistos = { total: 0, todos: 0 };          // en cuántos análisis estaban todos los que juegan
    addEventListener('pagehide', () => this.soltarExposicion());
  }

  get ancho() { return this.video.videoWidth || 16; }
  get alto() { return this.video.videoHeight || 9; }

  async abrir() {
    const flujo = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    });
    this.video.srcObject = flujo;
    this.pista = flujo.getVideoTracks()[0];
    await this.video.play();
    this.#avisar();
  }

  /** Antes de cada show: se olvida de los de antes. */
  reiniciar(jugadores) {
    this.jugadores = jugadores;
    this.cuerpos = new Array(jugadores).fill(null);
    this.ultimos = [...this.cuerpos];              // la última vez que se vio a cada una, aunque ahora no se vea
    this.ventanas = new Ventanas(jugadores);
  }

  #avisar() {
    if (!('requestVideoFrameCallback' in this.video)) { this.sinAviso = true; return; }
    this.video.requestVideoFrameCallback(() => { this.nueva = true; this.imagenes = (this.imagenes || 0) + 1; this.#avisar(); });
  }

  /** Se puede llamar varias veces: carga una sola. */
  cargarDetector() { return this.cargando ??= this.#cargar().catch((e) => { this.cargando = null; throw e; }); }

  async #cargar() {
    const modelo = ES_CELU ? 'lite' : 'full';
    try {
      const w = new Worker(new URL('./detector.js', import.meta.url), { type: 'module' });
      this.donde = await new Promise((ok, mal) => {
        const reloj = setTimeout(() => mal(new Error('tardó demasiado')), 45000);
        w.onmessage = ({ data }) => { clearTimeout(reloj); data.listo ? ok(`segundo plano ${data.listo}`) : mal(new Error(data.error)); };
        w.onerror = (e) => { clearTimeout(reloj); mal(new Error(e.message || 'no cargó')); };
        w.postMessage({ modelo });
      });
      this.detectores = 1;
      w.onmessage = ({ data }) => {
        if (data.preparados) {
          if (data.nota) console.warn('Van menos detectores que personas:', data.nota);
          this.detectores = data.preparados;
          this.ocupado = false;
          this.alPreparar?.();
          return;
        }
        if (data.aviso) {
          console.warn(data.aviso);
          if (++this.fallas === 4) { w.terminate(); this.ocupado = false; this.#enPrimerPlano(modelo); }
          return;
        }
        this.ocupado = false;
        if (this.partes.length === this.jugadores) this.#recibir(this.jugadores > 1 ? this.ventanas.recibir(data.cuerpos, this.partes) : data.cuerpos, data.demora);
      };
      this.preparar = (cuantos) => new Promise((ok) => {
        this.ocupado = true;                       // no se le mandan imágenes hasta que termine
        const reloj = setTimeout(ok, 45000);
        this.alPreparar = () => { clearTimeout(reloj); ok(); };
        w.postMessage({ cuantos });
      });
      this.detectar = async () => {
        this.ocupado = true;
        try {
          const v = this.video, W = v.videoWidth, partes = this.ventanas.partes();
          const imagenes = await Promise.all(partes.map(({ x, w: ancho }) => createImageBitmap(v, Math.round(x * W), 0, Math.round(ancho * W), v.videoHeight)));
          this.partes = partes;
          w.postMessage({ imagenes, t: performance.now() }, imagenes);
        } catch { this.ocupado = false; }
      };
    } catch (e) {
      console.warn('El detector va en primer plano:', e.message);
      await this.#enPrimerPlano(modelo);
    }
  }

  async #enPrimerPlano(modelo) {
    this.detectar = this.preparar = null;
    this.detectores = 1;
    const base = new URL('./lib/wasm/', import.meta.url).href;
    let d = null;
    for (const delegate of ['GPU', 'CPU']) {
      try {
        d = await PoseLandmarker.createFromOptions(
          { wasmLoaderPath: base + 'vision_wasm_internal.js', wasmBinaryPath: base + 'vision_wasm_internal.wasm' },
          { baseOptions: { modelAssetPath: new URL(`./modelos/pose_${modelo}.task`, import.meta.url).href, delegate }, runningMode: 'VIDEO', numPoses: MAXIMO });
        this.donde = `primer plano ${delegate}`;
        break;
      } catch (x) { if (delegate === 'CPU') throw x; }
    }
    this.detectar = () => {
      const t = performance.now();
      this.#recibir(d.detectForVideo(this.video, t).landmarks, performance.now() - t);
    };
  }

  /** Un detector por persona. Cada uno nuevo tarda unos 5 segundos la primera vez, así que conviene pedirlos apenas se sabe cuántas juegan. */
  prepararPara(cuantos) {
    const antes = this.cola ?? Promise.resolve();
    return this.cola = antes.catch(() => {}).then(async () => {
      await this.cargarDetector();
      if (this.pedidos !== cuantos) await this.preparar?.(cuantos);
      this.pedidos = cuantos;
    });
  }

  /** Espera a que termine lo que se esté preparando: mientras tanto la placa de video está ocupada y el show va a los tirones. */
  quieta() { return Promise.race([Promise.allSettled([this.cargando, this.cola]), esperar(45)]); }

  /** Con poca luz la cámara baja a 10 cuadros: se le pide una exposición más corta. */
  async ajustarLuz() {
    if (this.sinAviso) return;
    const medir = async (s) => { const a = this.imagenes || 0; await esperar(s); return ((this.imagenes || 0) - a) / s; };
    const puede = this.pista.getCapabilities?.() ?? {};
    if (await medir(1) >= 20 || !puede.exposureMode?.includes('manual') || !puede.exposureTime) return;
    for (const ms of [30, 15]) {
      const exposureTime = Math.max(puede.exposureTime.min, Math.min(puede.exposureTime.max, ms * 10));
      try { await this.pista.applyConstraints({ advanced: [{ exposureMode: 'manual', exposureTime }] }); } catch { return; }
      this.exposicionManual = true;
      await esperar(.4);
      if (await medir(1) >= 20) return;
    }
  }

  soltarExposicion() {
    if (!this.exposicionManual) return;
    this.exposicionManual = false;
    this.pista?.applyConstraints({ advanced: [{ exposureMode: 'continuous' }] }).catch(() => {});
  }

  /** Se llama en cada cuadro del juego. Analiza a lo sumo unas 24 imágenes por segundo. */
  mirar(ahora) {
    if (!this.detectar || this.ocupado || this.video.readyState < 2) return;
    if (this.sinAviso ? this.video.currentTime === this.ultimo : !this.nueva) return;
    if (ahora - (this.anterior || 0) < (ES_CELU ? 45 : 30)) return;
    this.anterior = ahora;
    this.nueva = false;
    this.ultimo = this.video.currentTime;
    this.detectar();
  }

  #recibir(crudos, demora) {
    const ahora = performance.now();
    this.demora = demora;
    this.marcas.push(ahora);
    while (ahora - this.marcas[0] > 1000) this.marcas.shift();
    this.porSegundo = this.marcas.length;
    this.cuerpos = elegir(crudos, this.jugadores, this.ultimos);
    this.ultimos = this.ultimos.map((u, i) => this.cuerpos[i] ?? u);
    this.vistos.total++;
    if (this.cuerpos.filter(Boolean).length >= this.jugadores) this.vistos.todos++;
    this.alDetectar?.(this.cuerpos);
  }
}

const tamano = (p) => Math.hypot((p[P.hombroI].x + p[P.hombroD].x - p[P.caderaI].x - p[P.caderaD].x) / 2,
  (p[P.hombroI].y + p[P.hombroD].y - p[P.caderaI].y - p[P.caderaD].y) / 2);

/**
 * Decide quién es cada una y devuelve un lugar por persona, de izquierda a derecha de la pantalla (null = no se la ve). Descarta cuerpos muy chicos
 * (gente de fondo, un póster). Si falta alguien, las demás conservan su lugar según dónde estaban («antes»: la última vez que se vio a cada una).
 */
export function elegir(crudos, jugadores, antes) {
  const grande = Math.max(0, ...crudos.map(tamano));
  let lista = crudos.filter((c) => c && tamano(c) > grande * .35);
  if (jugadores === 1) {
    if (!lista.length) return [null];
    const ref = antes[0] ? medio(antes[0]) : .5;
    return [lista.sort((a, b) => (Math.abs(medio(a) - ref) - tamano(a)) - (Math.abs(medio(b) - ref) - tamano(b)))[0]];
  }
  // La izquierda de la pantalla es la derecha de la imagen. El detector a veces marca dos veces a la misma persona.
  lista.sort((a, b) => medio(b) - medio(a));
  lista = lista.filter((c, i) => !i || medio(lista[i - 1]) - medio(c) > .03);
  if (lista.length > jugadores) lista = [...lista].sort((a, b) => tamano(b) - tamano(a)).slice(0, jugadores).sort((a, b) => medio(b) - medio(a));
  if (lista.length === jugadores) return lista;
  const donde = Array.from({ length: jugadores }, (_, i) => (antes[i] ? medio(antes[i]) : 1 - (i + .5) / jugadores));
  // Se prueban todas las formas de ubicarlas sin cambiar el orden y gana la que menos las mueve.
  let mejor = { costo: Infinity, lugares: [] };
  const probar = (k, desde, costo, lugares) => {
    if (costo >= mejor.costo) return;
    if (k === lista.length) { mejor = { costo, lugares }; return; }
    for (let i = desde; i <= jugadores - (lista.length - k); i++) probar(k + 1, i + 1, costo + Math.abs(donde[i] - medio(lista[k])), [...lugares, i]);
  };
  probar(0, 0, 0, []);
  const r = new Array(jugadores).fill(null);
  mejor.lugares.forEach((i, k) => { r[i] = lista[k]; });
  return r;
}
