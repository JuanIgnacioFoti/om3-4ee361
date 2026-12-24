import { Escenario } from '../comun/escenario.js';
import { Camara, ES_CELU } from '../comun/camara.js';
import { Microfono } from '../comun/microfono.js';
import { Musica } from '../comun/musica.js';
import { armarCoreo } from '../comun/coreo.js';
import { SKINS, MAXIMO, TODAS, colorDe } from '../comun/skins.js';
import { DECORADOS } from '../comun/decorados/todos.js';
import { PuntajeCanto, PuntajeBaile, estrellas } from '../comun/puntaje.js';
import { P, POSES, POSES_CUERPO, POSES_COMBINADAS, pose, puntosPose, seguirReferencia, medirCuerpo, vePies, gestoDe, brazos, palabra } from '../comun/baile.js';
import { CamaraSimulada, vozSimulada } from './simulador.js';
import { Hud } from './hud.js';
import { Marcador } from './marcador.js';
import { TEMAS } from './temas/todos.js';
import { listaDeCanciones, bajarCancion, completarCancion, deCasa } from './canciones.js';
import { pintarCanciones, cancionesDePrueba } from './menu-canciones.js';
import { pintarSkins, retrato } from './elegir-skins.js';
import { pintarTabla, pintarRanking } from './tabla.js';
import { pintarPodio } from './podio.js';
import { equipoDe, idsDe, mejores, general, empatan } from './records.js';
import { turnosDe } from './turnos.js';
import { ponerNombres, nombreDe, enLista } from './nombres.js';
import * as nube from './nube.js';
import { leer, guardar } from './guardado.js';
import { mantenerDespierto } from './despierto.js';

const $ = (id) => document.getElementById(id);
const url = new URLSearchParams(location.search);
const AUTO = url.has('auto') ? Number(url.get('auto') || .9) : null;
const CANCIONES = [...TEMAS];                    // las de ellos se suman adelante si el link trae la clave
const cancionDe = (id) => CANCIONES.find((x) => x.id === id) ?? CANCIONES[0];
const limitar = (x, a, b) => Math.max(a, Math.min(b, x));
const esperar = (s) => new Promise((ok) => setTimeout(ok, s * 1000));
const uno = (l) => l[Math.floor(Math.random() * l.length)];
const numero = (n) => n.toLocaleString('es-UY');

const BIEN = ['¡Es el mejor show de mi vida!', '¡Otra, otra!', '¡Cantan mejor que en el disco!', 'Estoy llorando', 'Le voy a contar a mis nietos', '¡Vale cada peso de la entrada!', '¡Quiero esa coreo en mi casamiento!', '¡Firmame la remera!'];
const MAL = ['¡Buuu!', 'Quiero que me devuelvan la plata', 'Mi tía canta mejor en Navidad', '¿Esto es a propósito?', '¡Que vuelva el telonero!', 'Yo vine por el pancho', '¿Ensayaron en el ascensor?', 'Justin, ¿qué hacés?'];
const TITULARES = ['Ok mañana: los sacaron a las risas', 'Desafinaron con el corazón', 'La señora de la fila 3 aplaudió igual', '¡Se ganaron al público!', '¡La rompieron toda!', '¡Un show para contarles a los nietos!'];

// ---------- Lo que queda guardado en el aparato ----------

// gente: los personajes elegidos, de izquierda a derecha. reparto: 'turnos', TODAS (cantan a la vez) o, solo en el show, un id (canta siempre y el resto baila).
const op = { gente: [SKINS[0].id, SKINS[1].id], cuantos: 2, modo: 'show', reparto: 'turnos', auriculares: false, cancion: CANCIONES[0].id, decorado: 'estadio', ...leer('opciones', {}) };
op.cuantos = limitar(Math.round(op.cuantos) || 2, 1, MAXIMO);
op.gente = [...new Set(op.gente)].filter((id) => SKINS.some((s) => s.id === id)).slice(0, op.cuantos);
const repartoDe = () => {
  if (op.gente.length < 2 || op.modo === 'baile') return 'turnos';
  return op.reparto === TODAS || (op.modo === 'show' && op.gente.includes(op.reparto)) ? op.reparto : 'turnos';
};
/** Quién canta toda la canción (un id o TODAS), o null si se van turnando. */
const cantaSiempre = () => (repartoDe() === 'turnos' ? null : repartoDe());
const canta = (quien, g) => quien === g || quien === TODAS;
const tablaActual = (cancion = op.cancion) => ({ cancion, modo: op.modo, cuantos: op.cuantos });

// ---------- Piezas ----------

const esc = new Escenario({ liviano: ES_CELU || url.has('liviano') });
$('mundo').append(esc.render.domElement);
const hud = new Hud($('hud'));
const marcador = new Marcador($('marcador'));
const cam = AUTO === null ? new Camara() : new CamaraSimulada(AUTO);
let audio = null, musica = null, mic = null;
esc.conectarCamara(cam.video);
let show = null, etapa = 'titulo', transmite = false, conDetector = false;
let bases = [], refs = [];

const PANTALLAS = ['girar', 'titulo', 'quienes', 'elegir', 'records', 'final'];

/** Corre el escenario para que la letra o las poses no tapen a los personajes. */
let encuadre = '';
function encuadrarShow(x, y) {
  const k = `${Math.round(x)}|${Math.round(y)}`;
  if (k !== encuadre) { encuadre = k; esc.encuadrar(Math.round(x), Math.round(y)); }
}
addEventListener('resize', () => { if (etapa !== 'show') encuadrarShow(0, 0); });

function pantalla(id) {
  for (const x of PANTALLAS) $(x).hidden = x !== id;
  if (id) encuadrarShow(0, 0); else encuadre = '';
  marcador.mostrar(id === null && !!show);
  $('salir').hidden = id !== null;
  if (id) { etapa = id; pintarTurno(null); }
}
const cartel = (t, color = '') => { if ($('cartel').textContent !== t) { $('cartel').textContent = t; $('cartel').style.color = color; } };

/** El color de quien canta, en todos lados: las luces y el borde de la pantalla. null = nadie en especial. */
function pintarTurno(quien) {
  esc.tenir(quien, quien && colorDe(quien));
  if (pintado === quien) return;
  pintado = quien;
  $('borde').className = quien ? 'prendido' : '';
  if (quien) $('borde').style.color = colorDe(quien);
}
let pintado = null;

let ladoGlobo = false;
function globo(texto, mal) {
  const g = Object.assign(document.createElement('div'), { className: mal ? 'globo mal' : 'globo', textContent: texto });
  ladoGlobo = !ladoGlobo;                         // uno arriba y otro abajo, para que no se pisen
  // Siempre a la izquierda: a la derecha van las poses. Y en Nochebuena, arriba del cartel de la fila 1.
  g.style.left = `${3 + Math.random() * 8}vw`;
  g.style.bottom = `${(show?.letraAlto ?? 120) + ((ladoGlobo ? .15 : .02) + Math.random() * .04 + (op.decorado === 'nochebuena' ? .12 : 0)) * innerHeight}px`;
  $('globos').append(g);
  setTimeout(() => g.remove(), 3000);
}

// ---------- Menús ----------

const tranquilos = () => esc.elenco.forEach((m) => { m.corrida = 0; m.viento = 0; m.conPeluca(true); m.animo(1); m.sonreir(); });
const subirElenco = () => { if (op.gente.length) esc.ponerElenco(op.gente).then(tranquilos).catch((e) => console.warn('No bajó un personaje:', e)); };

function alMenu(id, ...renglones) {
  show = null;
  transmite = false;
  esc.cartel(...renglones);
  esc.animo = .65;
  esc.parteFuerte = null;
  tranquilos();
  pantalla(id);
}

const coronasDe = (n) => `${n} corona${n === 1 ? '' : 's'}`;

/** En el inicio, quién va primera en la general. */
function pintarPrimera() {
  const g = general(nube.todos()), primeras = g.filter((x) => empatan(x, g[0]));
  $('sub-records').textContent = g.length ? `Va${primeras.length > 1 ? 'n' : ''} ganando ${enLista(primeras.map((x) => x.id))}, con ${coronasDe(g[0].coronas)}` : 'Todavía no jugó nadie';
}

function inicio() {
  pintarPrimera();
  alMenu('titulo', 'TOUR EN', 'PROBLEMAS');
}

/** El primer toque habilita el sonido y va preparando el detector mientras eligen. */
function prender() {
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    musica = new Musica(audio);
    if (AUTO === null) cam.cargarDetector().catch((e) => console.warn(e));
  }
  audio.resume();
}

/** Quiénes juegan y con qué personaje. */
function quienes() {
  alMenu('quienes', '¿QUIÉNES', 'JUEGAN?');
  pintarQuienes();
}

function pintarQuienes() {
  const listo = op.gente.length === op.cuantos;
  pintarSkins($('selector'), {
    cuantos: op.cuantos, elegidas: op.gente, nombreDe,
    alCambiar: ({ cuantos, elegidas }) => {
      Object.assign(op, { cuantos, gente: elegidas.slice(0, cuantos) });
      guardar('opciones', op);
      musica?.tic(true);
      subirElenco();
      pintarQuienes();
    },
  });
  $('a-cancion').disabled = !listo;
  $('a-cancion').textContent = listo ? 'Elegir canción' : `Falta${op.cuantos - op.gente.length > 1 ? 'n' : ''} ${op.cuantos - op.gente.length}`;
}

/** El detector se va preparando mientras eligen. Para el karaoke no hace falta. */
function calentar() { if (AUTO === null && op.modo !== 'canto') cam.prepararPara(op.cuantos).catch((e) => console.warn(e)); }

/** Qué tocan, cómo y dónde. */
function menu() {
  if (op.gente.length !== op.cuantos) { quienes(); return; }
  alMenu('elegir', op.cuantos > 1 ? 'ELIJAN' : 'ELEGÍ', 'CANCIÓN');
  calentar();
  nube.traer().then(() => { if (etapa === 'elegir') pintarMenu(); });
  pintarMenu();
}

function pintarMenu() {
  const n = op.gente.length, fila = (r) => r && { de: enLista(idsDe(r.equipo)), puntos: numero(r.puntos) };
  pintarCanciones($('cancion'), CANCIONES, {
    elegida: op.cancion,
    recordDe: (id) => fila(mejores(nube.todos(), tablaActual(id))[0]) ?? null,
    alElegir: (id) => { op.cancion = id; musica?.tic(true); pintarMenu(); },
  });
  const reparto = [['turnos', 'Se turnan'], [TODAS, 'Cantan a la vez'], ...(op.modo === 'show' ? op.gente.map((id) => [id, `Canta ${nombreDe(id)}`]) : [])];
  $('reparto').hidden = op.modo === 'baile' || n === 1;
  $('reparto').replaceChildren(...reparto.map(([v, t]) => { const b = Object.assign(document.createElement('button'), { textContent: t }); b.dataset.v = v; return b; }));
  $('modo').querySelector('[data-v="show"] small').textContent = n === 1 ? 'Cantar y bailar a la vez' : 'Alguien canta, el resto baila, y rotan';
  $('modo').querySelector('[data-v="canto"] small').textContent = n === 1 ? 'Toda la canción' : 'Por turnos o a la vez';
  $('modo').querySelector('[data-v="baile"] small').textContent = n === 1 ? 'Sin micrófono' : 'Bailan todos a la vez';
  for (const g of ['modo', 'reparto', 'decorado']) {
    [...$(g).children].forEach((b) => { const si = b.dataset.v === (g === 'reparto' ? repartoDe() : op[g]); b.classList.toggle('elegido', si); b.setAttribute('aria-pressed', si); });
  }
  $('caras').replaceChildren(...op.gente.map((id) => retrato(id)));
  $('lados').textContent = n > 1 ? `De izquierda a derecha: ${op.gente.map(nombreDe).join(' · ')}` : `Juega ${nombreDe(op.gente[0])}`;
  $('con-auriculares').hidden = op.modo === 'baile';
  $('auriculares').checked = op.auriculares;
  $('de-cual').textContent = cancionDe(op.cancion).titulo;
  pintarTabla($('tabla'), { filas: mejores(nube.todos(), tablaActual()), resaltar: equipoDe(op.gente), nombreDe });
  esc.ponerDecorado(op.decorado);
  guardar('opciones', op);
}

function verRecords() {
  alMenu('records', 'LEADER', 'BOARD');
  pintarRecords();
  nube.traer().then(pintarRecords);
}
const pintarRecords = () => {
  if (etapa !== 'records') return;
  pintarRanking($('ranking'), {
    records: nube.todos(), canciones: CANCIONES.map(({ id, titulo, de }) => ({ id, titulo, de })), nombreDe, estado: nube.comoEstan(),
    alElegir: (id, { modo, cuantos }) => {                 // a ganarle en la misma tabla: el mismo modo y la misma cantidad
      const iguales = cuantos === op.cuantos;
      Object.assign(op, { cancion: id, modo, cuantos, gente: op.gente.slice(0, cuantos) });
      prender(); musica.tic(true);
      if (iguales) menu(); else { subirElenco(); quienes(); }
    },
  });
};

function sumarCanciones(suyas) {
  // ?canciones=prueba suma 44 inventadas (suenan como las de Navidad) para probar el menú sin las de ellos.
  if (url.get('canciones') === 'prueba') {
    suyas = [...suyas, ...cancionesDePrueba().map((c, i) => ({ ...TEMAS[i % TEMAS.length], ...c }))].sort((a, b) => a.titulo.localeCompare(b.titulo));
  }
  CANCIONES.unshift(...suyas);
  if (suyas.length && !leer('opciones', {}).cancion) op.cancion = suyas[0].id;
  if (!CANCIONES.some((c) => c.id === op.cancion)) op.cancion = CANCIONES[0].id;
}

let enMemoria = { id: null, audio: null };         // una sola: cada una ocupa unos 40 MB
/** Las canciones de ellos son un archivo: se baja y se descifra justo antes de tocarla. */
async function traerAudio(c) {
  if (!c.audio || enMemoria.id === c.id) return;
  enMemoria = { id: null, audio: null };
  enMemoria = { audio: await audio.decodeAudioData(await bajarCancion(c.audio)), id: c.id };
}
for (const g of ['modo', 'reparto', 'decorado']) {
  $(g).addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    op[g] = b.dataset.v;
    if (g === 'modo') calentar();
    musica.tic(true);
    pintarMenu();
  });
}
$('auriculares').onchange = (ev) => { op.auriculares = ev.target.checked; guardar('opciones', op); };

// ---------- Subir al escenario ----------

let parado = false;                                // eligieron jugar con el celu parado
/** Con el celu parado la letra queda chica y no entran todas: pide acostarlo. En Android gira solo; en iPhone lo tienen que girar. */
async function acostarCelu() {
  const acostado = matchMedia('(orientation: landscape)');
  if (!ES_CELU || parado || acostado.matches) return;
  try {
    await document.documentElement.requestFullscreen();
    await screen.orientation.lock('landscape');
    await esperar(.4);
  } catch { /* iPhone, o no dejó */ }
  if (acostado.matches) return;
  const antes = PANTALLAS.find((x) => !$(x).hidden);
  pantalla('girar');
  await new Promise((ok) => {
    acostado.addEventListener('change', ok, { once: true });
    $('seguir-parado').onclick = () => { parado = true; ok(); };
  });
  await esperar(.3);
  if (antes) pantalla(antes);
}

async function preparar() {
  const botones = ['alescenario', 'otra', 'menu', 'cambiar'].map($), volver = etapa === 'final' ? 'final' : 'elegir';
  const avisar = (t) => { $('estado').textContent = $('estado-final').textContent = t; };
  botones.forEach((b) => { b.disabled = true; });
  try {
    await acostarCelu();
    const conVoz = op.modo !== 'baile', baila = op.modo !== 'canto', c = cancionDe(op.cancion);
    const bajando = Promise.all([completarCancion(c).then(traerAudio), esc.ponerElenco(op.gente)]).then(() => null, (e) => e);
    if (AUTO === null) {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('este navegador no deja usar la cámara. Abrilo en Safari o en Chrome');
      if (conVoz) {
        avisar('Pidiendo permiso para el micrófono…');
        mic ??= new Microfono(audio);
        mic.auriculares = op.auriculares;
        await mic.abrir();
      }
      if (!cam.pista) {
        avisar('Pidiendo permiso para la cámara…');
        // Para cantar solo no hace falta: si no dan permiso, sigue sin pantalla gigante.
        try { await cam.abrir(); } catch (e) { if (baila) throw e; }
      }
      if (baila) {
        avisar('Preparando al público (la primera vez tarda un poco)…');
        await cam.prepararPara(op.gente.length);
        if (!conDetector) await cam.ajustarLuz();
        conDetector = true;
      } else {
        avisar('Un segundito, que se acomoda el público…');
        await cam.quieta();
      }
    }
    if (c.audio && enMemoria.id !== c.id) avisar('Bajando la canción…');
    if (await bajando) throw new Error('no se pudo bajar la canción. Fijate que haya internet y probá de nuevo');
    transmite = AUTO !== null || !!cam.pista;
    await audio.resume();
    avisar(PRIVADO);
    await ubicarse(baila);
  } catch (e) {
    console.error(e);
    pantalla(volver);
    avisar(e.name === 'NotAllowedError' ? 'Falta el permiso de la cámara o del micrófono. Habilitalo en el navegador y probá de nuevo.'
      : e.name === 'NotFoundError' ? 'No encontré una cámara o un micrófono conectados.' : `No arrancó: ${e.message || e}.`);
  } finally {
    botones.forEach((b) => { b.disabled = false; });
  }
}
const PRIVADO = 'La cámara y el micrófono se usan solo acá: no se graba ni se manda nada. Lo único que se comparte son los puntos.';

const brazosArriba = (c) => c && Math.max(puntosPose(c, pose('Manos arriba'), cam.ancho, cam.alto), puntosPose(c, pose('Festejo'), cam.ancho, cam.alto)) > .62;

/** Espera a que se acomoden y levanten los brazos. También se arranca tocando la pantalla. */
async function ubicarse(baila) {
  const n = op.gente.length, orden = n > 1 ? `\n${op.gente.map(nombreDe).join(' · ')}` : '';
  pantalla(null);
  etapa = 'ubicarse';
  cam.reiniciar(n);
  cam.guia = null;
  bases = new Array(n).fill(null); refs = new Array(n).fill(null);
  let toco = false;
  const tocar = () => { toco = true; };
  if (baila) {
    $('mundo').addEventListener('pointerdown', tocar);
    let firme = 0, tiempo = 0;
    while (etapa === 'ubicarse' && !toco && firme < .7) {
      await esperar(.1);
      tiempo += .1;
      const vistos = cam.cuerpos.filter(Boolean);
      if (vistos.length < n) {
        firme = 0;
        cartel(n === 1 ? (tiempo > 20 ? 'No te veo bien. ¿Más luz, más lejos?' : 'Alejate hasta verte en la pantalla')
          : tiempo > 6 && vistos.length ? `Veo a ${vistos.length} de ${n}. Más lejos y más separados${orden}` : `Aléjense hasta entrar en la pantalla${orden}`);
      } else {
        firme = vistos.every(brazosArriba) ? firme + .1 : 0;
        const pies = vistos.every(vePies) ? '' : n > 1 ? '\n(un poco más lejos, así se ven los pies)' : '\n(un poco más lejos, así se te ven los pies)';
        cartel((n > 1 ? `¡Los veo! Levanten los brazos${orden}` : '¡Te veo! Levantá los brazos') + pies);
      }
    }
    $('mundo').removeEventListener('pointerdown', tocar);
    if (etapa !== 'ubicarse') return;
  }
  musica.logro();
  empezarShow();
}

// ---------- El show ----------

const TODAS_LAS_POSES = [...POSES_CUERPO, ...POSES_COMBINADAS, ...POSES];       // ?todas: pasan todas en orden, para probarlas
const AVISO = 3.2;                                 // segundos antes del cambio: empiezan a alternarse los colores

/** Quién canta en el segundo t (un id o TODAS). */
const turno = (s, t) => {
  if (s.siempre) return s.siempre;
  const r = s.c.renglones.findIndex((x) => t < x.fin);
  return s.quien[r < 0 ? s.quien.length - 1 : r];
};

function empezarShow() {
  const c = { ...cancionDe(op.cancion) }, gente = [...op.gente], solo = gente.length === 1, conVoz = op.modo !== 'baile', baila = op.modo !== 'canto';
  if (url.has('todas')) c.pasos = c.pasos.map((p, i) => ({ ...p, pose: TODAS_LAS_POSES[i % TODAS_LAS_POSES.length] }));
  else if (c.eventos) c.pasos = armarCoreo(c);         // las libres; las de ellos ya la traen armada (completarCancion)
  const s = show = {
    c, gente, solo, siempre: cantaSiempre(), quien: turnosDe(c, gente.length).map((i) => gente[i]), publico: .62, proxima: 0, pulso: -1, canto: {}, baile: {}, renglon: {},
    fotos: [], letraAlto: 120, ultimoTurno: null, cambios: [],
  };
  // Los cambios de turno: «t» es cuando termina de cantar la persona anterior.
  if (!solo && conVoz && !s.siempre) s.cambios = c.renglones.flatMap((r, i) => (i && s.quien[i] !== s.quien[i - 1] ? [{ t: c.renglones[i - 1].fin, de: s.quien[i] }] : []));
  for (const g of gente) {
    if (conVoz && (!s.siempre || canta(s.siempre, g))) s.canto[g] = new PuntajeCanto(c.notas.filter((n) => solo || canta(turno(s, n.inicio), g)));
    if (baila && s.siempre !== g) s.baile[g] = new PuntajeBaile(c.pasos.filter((p) => solo || !conVoz || turno(s, p.t) !== g));
  }
  marcador.empezar(gente.map((id) => ({ id, nombre: nombreDe(id), color: colorDe(id) })));
  if (AUTO !== null) {
    cam.guia = (i) => {
      const suyos = show?.baile[gente[i]]?.pasos, t = musica.t;
      const k = suyos ? suyos.findIndex((p, j) => p.t + aguante(suyos, j) > t) : -1;
      return k >= 0 && suyos[k].t < t + 1.2 ? { pose: suyos[k].pose, k, falta: suyos[k].t - t } : { pose: { izq: null, der: null }, k: 0 };
    };
  }
  esc.ponerDecorado(op.decorado);
  esc.agachadoMeta = baila ? .42 : 0;      // si se baila, que el público no tape las piernas
  etapa = 'show';
  hud.traza = [];
  hud.clave = pintado = null;
  s.medida = [cuadros, performance.now()];
  cam.vistos = { total: 0, todos: 0 };
  pantalla(null);
  cartel('');
  musica.empezar(c.audio ? { ...c, audio: enMemoria.audio } : c, .5);
  mic?.empezarMedicion();
  s.midiendo = true;
}

const puntosDe = (g) => {
  const x = [show.canto[g]?.promedio, show.baile[g]?.promedio].filter((v) => v !== undefined);
  return Math.round(10000 * x.reduce((a, b) => a + b, 0) / x.length);
};
/** En pantalla los puntos van sumando a lo largo del show. */
const puntosHasta = (g) => {
  let s = 0, n = 0;
  for (const p of [show.canto[g], show.baile[g]]) if (p) { n++; s += p.promedio * p.desde / Math.max(1, (p.notas ?? p.pasos).length); }
  return Math.round(10000 * s / n);
};

const frases = (bien) => (bien ? BIEN : MAL).filter((x) => op.modo !== 'baile' || !/cant[ae]n?\b/i.test(x));      // si solo bailan, nada de cómo cantan

/** Lo que hizo cada una mueve al público (con más gente, cada una mueve menos). */
function sumar(puntos, peso) {
  const antes = show.publico;
  show.publico = limitar(antes + (puntos - .5) * peso, .04, 1);
  if (antes >= .34 && show.publico < .34) { musica.abuchear(1); globo(uno(frases(false)), true); }
  if (antes < .8 && show.publico >= .8) { musica.festejar(1); esc.tirarConfeti(); globo(uno(frases(true))); }
}

/** Cómo está parada cada una, para que el muñeco se hamaque, se incline, salte y se agache. */
function postura(c, i) {
  const m = (a, b) => ({ x: 1 - (c[a].x + c[b].x) / 2, y: (c[a].y + c[b].y) / 2 });
  const h = m(P.hombroI, P.hombroD), k = m(P.caderaI, P.caderaD), torso = Math.hypot((h.x - k.x) * cam.ancho, (h.y - k.y) * cam.alto) / cam.alto || .2;
  const b = bases[i] ??= { x: k.x, y: h.y, torso };
  b.x += (k.x - b.x) * .02; b.y += (h.y - b.y) * .012; b.torso += (torso - b.torso) * .02;
  const q = medirCuerpo(c, cam.ancho, cam.alto, refs[i]) ?? {}, rodilla = (x) => limitar(((x ?? 0) - .06) / .4, 0, 1), salto = q.salto ?? 0;
  const pie = (x, alza) => { const va = limitar(((x ?? 0) - .1) / .5, 0, 1), aire = limitar((alza ?? 0) / .2, 0, 1); return [va * aire, va * (1 - aire)]; };      // en el aire es patada; apoyado, punta
  const [patadaI, puntaI] = pie(q.patadaI, q.alza), [patadaD, puntaD] = pie(q.patadaD, -(q.alza ?? 0));
  return {
    cadera: limitar((q.cadera ?? 0) / .22, -1, 1), rodillaI: rodilla(q.rodillaI), rodillaD: rodilla(q.rodillaD),
    lado: limitar((k.x - b.x) * cam.ancho / cam.alto / b.torso * .22, -.16, .16),
    inclina: limitar(-Math.atan2((h.x - k.x) * cam.ancho, (k.y - h.y) * cam.alto) * .55, -.4, .4),
    alto: salto > .06 ? Math.min(.25, .07 + salto * .8) : limitar((b.y - h.y) / b.torso * .30, -.22, .25),
    patadaI, patadaD, puntaI, puntaD, abrir: limitar(((q.abre ?? 0) - .5) / .6, 0, 1),
  };
}

/** Cuánto se queda en una pose antes de salir para la que sigue: con los pasos rápidos, menos. */
const aguante = (pasos, i) => Math.min(.45, ((pasos[i + 1]?.t ?? 1e9) - pasos[i].t) * .4);

function pasoActual(pasos, t) {
  const p = pasos.find((x, i) => x.t + aguante(pasos, i) > t);
  return p && p.t < t + 1.2 ? p : null;
}

function moverMunecos(t, cantante, voz) {
  esc.elenco.forEach((m, i) => {
    const cuerpo = cam.cuerpos[i];
    m.conMicrofono(canta(cantante, m.id));
    if (cuerpo && op.modo !== 'canto') {
      const b = brazos(cuerpo, cam.ancho, cam.alto);
      if (b.izq) m.brazo('izq', b.izq);
      if (b.der) m.brazo('der', b.der);
      Object.assign(m.cuerpoMeta, postura(cuerpo, i));
      m.energia = .45; m.rapidez = 18;
    } else {
      const p = pasoActual(show.c.pasos, t);
      if (p) m.pose(p.pose); else m.descansar();
      Object.assign(m.cuerpoMeta, gestoDe(p?.pose.cuerpo, p ? p.t - t : 0));
      m.energia = 1; m.rapidez = 11;
    }
    if (canta(cantante, m.id)) { m.cantar(); m.voz(voz); } else m.sonreir();
    m.animo(Math.max(.45, show.publico));
  });
}

function sacarFoto(t) {
  if (!transmite) return null;
  const c = document.createElement('canvas');
  c.width = 420; c.height = 420;
  const x = c.getContext('2d'), e = Math.max(420 / cam.ancho, 420 / cam.alto);
  x.translate(420, 0); x.scale(-1, 1);
  x.drawImage(cam.video, (420 - cam.ancho * e) / 2, (420 - cam.alto * e) / 2, cam.ancho * e, cam.alto * e);
  return { c, t };
}

function cuadroShow(dt) {
  const s = show, c = s.c, t = musica.t, n = s.gente.length, baile = op.modo === 'baile', cantante = baile ? null : s.solo ? s.gente[0] : turno(s, t);
  s.pulso = (t - (c.pulso0 ?? 0)) / (60 / c.bpm);
  if (s.midiendo && t > c.intro - .4) { s.midiendo = false; mic?.terminarMedicion(); }
  const juntas = cantante === TODAS;               // cantan y bailan todas a la vez, con un solo micrófono
  const nota = cantante === null ? null : AUTO === null ? mic.nota : vozSimulada(AUTO, c.notas, t);

  // Puntajes
  s.gente.forEach((g, i) => {
    for (const x of s.canto[g]?.cuadro(t, dt, nota?.midi ?? null) ?? []) {
      const notas = s.canto[g].notas, este = notas[x.i], suyas = s.renglon[g] ??= [];
      if (!este.libre) { sumar(x.puntos, juntas ? .034 / n : .034); suyas.push(x.puntos); }
      if (notas[x.i + 1]?.renglon !== este.renglon) {        // fin del renglón: una palabra
        if (!suyas.length) continue;
        const p = suyas.reduce((a, b) => a + b, 0) / suyas.length;
        suyas.length = 0;
        if (!juntas || op.modo === 'canto') marcador.decir(i, palabra(p));      // si además bailan, las palabras son de cada baile
        if (p > .8 && (i === 0 || !juntas) && Math.random() < .5) musica.festejar(.45);
      }
    }
    const cuerpo = cam.cuerpos[i];
    refs[i] = seguirReferencia(refs[i], cuerpo, cam.ancho, cam.alto, dt);
    for (const x of s.baile[g]?.cuadro(t, cuerpo && ((q) => puntosPose(cuerpo, q, cam.ancho, cam.alto, refs[i]))) ?? []) {
      sumar(x.puntos, .17 / Math.max(2, n) * Math.min(1, 50 / c.pasos.length));       // con más pasos, cada uno mueve menos al público
      if (op.modo !== 'show' || !s.solo) marcador.decir(i, palabra(x.puntos));
      if (x.puntos < .12 && t > (s.justin ?? 0) && Math.random() < .3) { s.justin = t + 16; globo('Justin, ¿qué hacés?', true); }
      const f = s.foto;
      if (f && cuerpo) {                                    // se guarda la mejor de cada tercio del show (aunque sea un desastre)
        const k = limitar(Math.floor((t - c.intro) / (c.dura - c.intro) * 3), 0, 2);
        if (!s.fotos[k] || x.puntos > s.fotos[k].puntos) s.fotos[k] = { ...f, puntos: x.puntos };
      }
    }
  });
  const paso = c.pasos.findIndex((p) => Math.abs(p.t + .08 - t) < .05);
  if (paso >= 0 && paso !== s.pasoFoto) {
    s.pasoFoto = paso;
    if (!s.foto || t - s.foto.t > .8) s.foto = sacarFoto(t);
    if (op.modo === 'canto' && paso % 10 === 5 && s.foto) s.fotos[Math.min(2, Math.floor(paso / c.pasos.length * 3))] ??= { ...s.foto, puntos: 1 };
  }

  // Público
  if (t > s.proxima && t > c.intro) {
    s.proxima = t + 4 + Math.random() * 4;
    if (s.publico < .42) { globo(uno(frases(false)), true); if (s.publico < .3) musica.abuchear(.6); } else if (s.publico > .6) globo(uno(frases(true)));
  }
  esc.animo += (s.publico - esc.animo) * Math.min(1, dt * 2);
  esc.parteFuerte = !!c.pasos.findLast((p) => p.t <= t)?.fuerte && s.publico > .5;      // algunos lugares festejan en el estribillo (si va bien)

  // Carteles de turno
  const viene = s.cambios.find((x) => x.t > t && x.t - t < AVISO);
  const bailan = op.modo !== 'show' ? '' : n > 2 ? '\nEl resto baila' : `\nBaila ${nombreDe(s.gente.find((g) => g !== cantante) ?? s.gente[0])}`;
  if (t < c.intro) {
    const faltan = (c.intro - t) / (60 / c.bpm);
    const quien = baile ? '¡A bailar!' : s.solo ? (op.modo === 'show' ? '¡A cantar y bailar!' : '¡A cantar!') : juntas ? `¡Cantan ${op.modo === 'show' ? 'y bailan ' : ''}a la vez!` : `Canta ${nombreDe(cantante)}${bailan}`;
    cartel(faltan > 4 ? quien : faltan > .2 ? String(Math.ceil(faltan)) : '', s.solo || baile ? '' : colorDe(cantante));
    s.ultimoTurno = cantante;
  } else if (cantante !== s.ultimoTurno) {
    s.ultimoTurno = cantante;
    s.hastaCartel = t + 1.5;
    cartel(`¡Canta ${nombreDe(cantante)}!${bailan}`, colorDe(cantante));
    musica.festejar(.35);
  } else if (viene && (!s.hastaCartel || t > s.hastaCartel)) cartel(`${nombreDe(viene.de)}, te toca en ${Math.ceil(viene.t - t)}`, colorDe(viene.de));
  else if (!s.hastaCartel || t > s.hastaCartel) cartel('');

  // Los colores: todo del color de quien canta. Antes del cambio se van alternando con los de quien viene, cada vez más seguido.
  const termino = t > c.renglones.at(-1).fin;
  if (cantante === null || s.solo) pintarTurno(null);
  else {
    const resta = viene ? viene.t - t : 0, alterna = viene && Math.floor(resta / (resta > 1.4 ? .42 : .22)) % 2 === 0;
    pintarTurno(termino ? null : alterna ? viene.de : cantante);
    const hace = termino ? '' : cantante;
    if (s.hace !== hace) {
      s.hace = hace;
      s.gente.forEach((g, i) => marcador.hace(i, !hace ? '' : canta(hace, g) ? 'canta' : op.modo === 'show' ? 'baila' : ''));
    }
  }

  moverMunecos(t, termino ? null : cantante, nota?.midi != null ? 1 : 0);
  s.gente.forEach((g, i) => marcador.puntos(i, puntosHasta(g)));
  marcador.publico(s.publico);

  // Letra y coreo
  const conLetra = cantante !== null, { abajo, corre, sube } = hud.lugar({ letra: conLetra, poses: op.modo !== 'canto', grande: baile });
  if (conLetra) hud.letra(c, t, { nota: nota?.midi ?? null, de: (r) => (s.solo ? s.gente[0] : s.siempre ?? s.quien[r]), nombre: (g) => (s.solo || g === TODAS ? null : nombreDe(g)) });
  s.letraAlto = Math.max(90, abajo);
  if (op.modo !== 'canto') {
    // De quién es cada paso: de la única que baila en ese momento o, si son varias, de todas.
    const quien = (x) => { const q = n === 2 && !baile ? turno(s, x) : null; return s.solo ? s.gente[0] : q && q !== TODAS ? s.gente.find((g) => g !== q) : TODAS; };
    hud.coreo(c.pasos, t, { de: quien, grande: baile, abajo });
  }
  document.body.classList.toggle('con-poses', op.modo !== 'canto');
  document.body.classList.toggle('con-letra', conLetra);
  // Los personajes, en el lugar que queda libre.
  encuadrarShow(corre, sube);
  if (t > (url.has('corto') ? c.intro + 12 : c.dura)) terminar();
}

// ---------- Resultado ----------

/** Qué pasó con el récord, en una frase. r es lo que contesta nube.anotar. */
function contarRecord(r, equipo, total, solo) {
  if (!r.le) return r.record ? 'Es el primer récord de esta canción.' : '';
  const ids = idsDe(r.le.equipo), son = ids.length > 1, quienes = enLista(ids), suyos = r.le.equipo === equipo;
  if (r.record) return suyos ? `Supera${solo ? 'ste tu' : 'ron su'} propio récord.` : `Le${son ? 's' : ''} gana${solo ? 'ste' : 'ron'} el récord a ${quienes}, que tenía${son ? 'n' : ''} ${numero(r.le.puntos)}.`;
  const faltan = Math.max(1, r.le.puntos - total + 1);
  return `El récord ${suyos ? (solo ? 'es tuyo' : 'es de ustedes') : `es de ${quienes}`}: ${numero(r.le.puntos)}. Falta${faltan > 1 ? 'n' : ''} ${numero(faltan)} para superarlo.`;
}

/** La corona que se acaban de ganar (superar el propio récord no suma otra). */
const coronaNueva = (r, equipo) => r.record && r.le?.equipo !== equipo;
function contarCoronas(id) {
  const g = general(nube.todos()), yo = g.find((x) => x.id === id);
  return `Ya tenés ${coronasDe(yo.coronas)} y vas en el puesto ${g.findIndex((x) => empatan(x, yo)) + 1} de la general.`;
}

/**
 * En grupo, además, lo que hizo cada quien va a su tabla individual, para que puedan competir aunque jueguen siempre juntos. Solo si el puntaje es
 * todo suyo y se puede comparar: cantando a la vez hay un solo micrófono, y en el show hay que haber cantado y bailado. Devuelve quién quedó con el
 * récord individual ({ id, puntos }) o null.
 */
function anotarPropios(s, por) {
  if (s.solo || (s.siempre === TODAS && op.modo !== 'baile')) return null;
  const tabla = { ...tablaActual(s.c.id), cuantos: 1 }, primera = () => mejores(nube.todos(), tabla)[0], antes = primera();
  for (const p of por) {
    if (op.modo === 'show' && (p.canto === undefined || p.baile === undefined)) continue;
    nube.anotar({ ...tabla, equipo: p.id, puntos: p.puntos, canto: p.canto ?? null, baile: p.baile ?? null });
  }
  const ahora = primera();
  return ahora && ahora.puntos > (antes?.puntos ?? 0) ? { id: ahora.equipo, puntos: ahora.puntos } : null;
}

const promedio = (l) => { const x = l.filter((v) => v !== undefined); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };

/** La línea técnica del final, para saber cómo anduvo en cada aparato. Si algo falla queda vacía: nunca puede frenar el resultado. */
function datosDe(s) {
  try {
    return `Datos: ${Math.round((cuadros - s.medida[0]) / (performance.now() - s.medida[1]) * 1000)} cuadros · detector ${op.modo === 'canto' ? 'apagado' : `${cam.porSegundo}/s, ${Math.round(cam.demora ?? 0)} ms, ${cam.donde} x${cam.detectores ?? 1}${s.solo || !cam.vistos.total ? '' : `, vio a todos el ${Math.round(cam.vistos.todos / cam.vistos.total * 100)} %`}`}${mic && op.modo !== 'baile' ? ` · voz mínima ${mic.volumenMin.toFixed(4)} ${mic.cancelando ? 'con' : 'sin'} cancelación` : ''} · pantalla prendida: ${despierta()}`;
  } catch (e) { console.warn(e); return ''; }
}

function terminar() {
  const s = show, c = s.c, por = s.gente.map((g) => ({ id: g, nombre: nombreDe(g), color: colorDe(g), puntos: puntosDe(g), canto: s.canto[g]?.promedio, baile: s.baile[g]?.promedio }));
  const total = Math.round(por.reduce((a, b) => a + b.puntos, 0) / por.length), n = estrellas(total), equipo = equipoDe(s.gente);
  const r = nube.anotar({ ...tablaActual(), equipo, puntos: total, canto: promedio(por.map((p) => p.canto)), baile: promedio(por.map((p) => p.baile)) });
  const propio = anotarPropios(s, por);
  musica.parar(.8);
  esc.agachadoMeta = 0;
  hud.limpiar();
  $('globos').replaceChildren();
  cartel('');
  $('titular').textContent = TITULARES[n];
  $('estrellas').innerHTML = '★'.repeat(n) + (n < 5 ? `<span>${'★'.repeat(5 - n)}</span>` : '');
  $('total').innerHTML = `${numero(total)} puntos${r.record ? ` <mark>¡Récord!${coronaNueva(r, equipo) ? ' +1 corona' : ''}</mark>` : ''}`;
  $('cuenta').textContent = `${contarRecord(r, equipo, total, s.solo)}${s.solo && coronaNueva(r, equipo) ? ` ${contarCoronas(s.gente[0])}` : ''}${propio ? ` Y el récord individual ahora es de ${nombreDe(propio.id)}, con ${numero(propio.puntos)}.` : ''}`;
  s.gana = por.reduce((a, b) => (b.puntos > a.puntos ? b : a)).id;
  s.fin = performance.now();
  s.firme = 0;
  pantalla('final');                              // primero que se vea: si algo de lo que sigue falla, el resultado ya está
  pintarPodio($('detalle'), { por, records: r.record ? s.gente : propio ? [propio.id] : [] });
  const tabla = () => { if (etapa === 'final' && show === s) pintarTabla($('top'), { filas: mejores(nube.todos(), tablaActual(c.id)), resaltar: equipo, nombreDe }); };
  s.fotos = s.fotos.filter(Boolean);
  $('fotos').replaceChildren(...s.fotos.map((f) => f.c));
  $('guardar').hidden = !s.fotos.length;
  $('datos').textContent = datosDe(s);
  esc.cartel(numero(total), '★'.repeat(n) || '…');
  transmite = false;
  esc.animo = n / 5;
  esc.parteFuerte = null;
  if (n >= 3 || r.record || propio) { esc.tirarConfeti(); musica.festejar(1); } else if (n < 2) musica.abuchear(.8);
  window.__resultado = { total, estrellas: n, por, record: r, propio, detector: cam.donde, porSegundo: cam.porSegundo, demora: cam.demora };
  $('estado-final').textContent = '';
  $('con-brazos').hidden = op.modo === 'canto';
  $('con-brazos').textContent = `También ${s.solo ? 'podés' : 'pueden'} levantar los brazos dos segundos para ir de nuevo.`;
  tabla();
  setTimeout(() => nube.traer().then(tabla), 1500);
}

async function guardarFotos() {
  const f = show?.fotos ?? [];
  if (!f.length) return;
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 560;
  const x = c.getContext('2d');
  x.fillStyle = '#2a1f5c'; x.fillRect(0, 0, 1080, 560);
  f.forEach((q, i) => {
    x.save();
    x.translate(190 + i * 350, 250); x.rotate([-.05, .03, .06][i]);
    x.fillStyle = '#fff'; x.fillRect(-165, -175, 330, 380);
    x.drawImage(q.c, -150, -160, 300, 300);
    x.restore();
  });
  x.fillStyle = '#ffcf5a'; x.font = '700 40px Fredoka'; x.textAlign = 'center';
  x.fillText(`Tour en problemas · ${$('total').textContent.split(' puntos')[0]} puntos`, 540, 530);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', .92)), archivo = new File([blob], 'tour-en-problemas.jpg', { type: 'image/jpeg' });
  if (ES_CELU && navigator.canShare?.({ files: [archivo] })) { navigator.share({ files: [archivo] }).catch(() => {}); return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: archivo.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

$('ir-jugar').onclick = () => { prender(); musica.logro(); quienes(); };
$('ir-records').onclick = () => { prender(); musica.logro(); verRecords(); };
document.querySelectorAll('.volver').forEach((b) => { b.onclick = () => { musica.tic(); inicio(); }; });
$('a-cancion').onclick = () => { musica.logro(); menu(); };
$('a-quienes').onclick = $('cambiar').onclick = () => { musica.tic(true); quienes(); };
$('records-jugar').onclick = () => { musica.logro(); quienes(); };
$('alescenario').onclick = $('otra').onclick = preparar;
$('menu').onclick = () => { musica.tic(true); menu(); };
$('guardar').onclick = guardarFotos;
$('salir').onclick = () => { musica.parar(.3); esc.agachadoMeta = 0; hud.limpiar(); $('globos').replaceChildren(); cartel(''); menu(); };
const despierta = mantenerDespierto(() => etapa === 'show' || etapa === 'ubicarse');
document.addEventListener('visibilitychange', () => { if (document.hidden && etapa === 'show') $('salir').click(); });

// ---------- Ciclo ----------

let antes = performance.now(), cuadros = 0, lentos = 0;
function ciclo(ahora) {
  requestAnimationFrame(ciclo);
  if (ahora - antes < 13) return;                 // en pantallas rápidas alcanza con 60 cuadros: lo demás es para el detector
  const dt = Math.min(.06, (ahora - antes) / 1000);
  antes = ahora;
  cuadros++;
  const activo = etapa === 'show' || etapa === 'ubicarse' || etapa === 'final';
  if (activo && (conDetector || AUTO !== null) && op.modo !== 'canto') cam.mirar(ahora);
  if (etapa === 'show' && mic) mic.escuchar();
  esc.mostrarCamara(transmite);
  if (transmite) esc.dibujarCuerpos(op.modo === 'canto' ? [] : cam.cuerpos, op.gente.map(colorDe), cam.ancho, cam.alto);
  let pulso = ahora / 1000 * 1.8;
  if (etapa === 'show' && show) {
    hud.limpiar();
    cuadroShow(dt);
    if (show) pulso = show.pulso;
  } else {
    const p = POSES[Math.floor(pulso / 4) % POSES.length];
    for (const m of esc.elenco) {
      m.conMicrofono(false);
      m.energia = 1; m.rapidez = 11;
      Object.assign(m.cuerpoMeta, gestoDe(null));
      m.pose(etapa === 'final' && show?.gana === m.id ? pose('Festejo') : p);      // en el resultado, festeja la que ganó
    }
    // En el resultado, los brazos en alto arrancan de nuevo.
    if (etapa === 'final' && op.modo !== 'canto' && AUTO === null && ahora - show.fin > 4000) {
      const v = cam.cuerpos.filter(Boolean);
      show.firme = v.length === op.gente.length && v.every(brazosArriba) ? show.firme + dt : 0;
      if (show.firme > 2) { show.firme = -99; preparar(); }
    }
  }
  esc.cuadro(dt, pulso);
  // Si el aparato no da abasto, baja la nitidez.
  if (dt > .04) lentos++; else lentos = Math.max(0, lentos - .5);
  if (lentos > 60 && esc.render.getPixelRatio() > .8) { esc.render.setPixelRatio(esc.render.getPixelRatio() * .8); lentos = 0; }
  window.__cuadros = cuadros;
}

try {
  const elenco = op.gente.length ? op.gente : SKINS.slice(0, 2).map((s) => s.id);
  const [suyas] = await Promise.all([listaDeCanciones(new URL('../canciones/', import.meta.url)), esc.ponerElenco(elenco), document.fonts.load('700 40px Fredoka')]);
  sumarCanciones(suyas);
  ponerNombres(deCasa()?.nombres);
  nube.conectar(AUTO !== null && !url.has('base') ? null : deCasa());       // jugando solo no se anota nada en los récords de verdad
  $('decorado').replaceChildren(...Object.values(DECORADOS).map((d) => { const b = Object.assign(document.createElement('button'), { textContent: d.nombre }); b.dataset.v = d.id; return b; }));
  esc.ponerDecorado(op.decorado);
  inicio();
  nube.traer().then(() => { if (etapa === 'titulo') inicio(); });
  $('ir-jugar').disabled = $('ir-records').disabled = false;
  requestAnimationFrame(ciclo);
  SKINS.forEach((s) => esc.traer(s.id).catch(() => {}));       // las demás se van bajando mientras miran el menú
} catch (e) {
  console.error(e);
  $('lema').textContent = 'No cargó. Recargá la página.';
}
window.__juego = { esc, cam, op, nube, get show() { return show; }, get musica() { return musica; }, get etapa() { return etapa; } };
