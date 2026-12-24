// La playa de Brasil al atardecer, yéndose a la noche: el morro con forma de pan de azúcar y su teleférico, la sierra con lucecitas,
// el mar, la vereda de ondas blancas y negras, cocoteros, un kiosco de cocos, sombrillas, reposeras y una red de fútbol-vóley.
// Guirnaldas y banderines verdes, amarillos y azules. Con la música se mueven los banderines, las olas, los focos que barren el cielo,
// el teleférico y la pelota. En las partes fuertes caen papelitos verdes y amarillos a los costados; cuando deliran, fuegos sobre el mar.
// Todo hecho acá, sin imágenes de afuera.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mate, brilla, pieza, cielo, aplanar, gajos, juntar, sorteo, puntitos, titilar, letrero } from './piezas.js';

let v = null;          // lo que se mueve (se arma de nuevo cada vez que se pone el lugar)

const VERDE = '#1fa65a', AMARILLO = '#ffd23f', AZUL = '#2f6bff', BLANCO = '#f6f1e6';
const COLORES = [VERDE, AMARILLO, AZUL, '#ffffff', AMARILLO];
const Z_MORRO = -12.4;

/** Una hoja de cocotero: larga, caída y con el borde serruchado (los folíolos). */
function hoja(largo, ancho) {
  const g = new THREE.PlaneGeometry(largo, ancho, 12, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + largo / 2, y = p.getY(i), k = x / largo, borde = Math.abs(y) > .01 ? (i % 2 ? .45 : 1) : 1;
    const w = y * (1 - k * .75) * Math.min(1, k / .1) * borde;
    p.setXYZ(i, x, .15 * k - k * k * .95 + Math.abs(w) * .25, w);
  }
  g.computeVertexNormals();
  return g;
}

/** La copa de un cocotero (hojas y cocos, pintados en la geometría): todas las copas van en un solo InstancedMesh. */
function copa() {
  const pintar = (g, color) => { const c = new Float32Array(g.attributes.position.count * 3), k = new THREE.Color(color); for (let i = 0; i < c.length; i += 3) k.toArray(c, i); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const hojas = juntar(...Array.from({ length: 9 }, (_, k) => [hoja(1.35 + (k % 3) * .14, .34), 0, 0, 0, 0, k / 9 * Math.PI * 2, .32 + (k % 2) * .14]));
  const coco = () => new THREE.SphereGeometry(.075, 8, 6);
  const cocos = juntar([coco(), .07, -.09, 0], [coco(), -.06, -.1, .06], [coco(), -.01, -.11, -.08], [coco(), .03, -.16, .03]);
  return mergeGeometries([pintar(hojas, '#2c8f50'), pintar(cocos, '#5d7a2a')]);
}

/** El tronco de un cocotero, finito y un poco curvo. Devuelve también dónde y de qué tamaño va su copa. */
function cocotero(x, z, e, inclina, fase) {
  const g = new THREE.Group(), tronco = mate('#8f6a45', { flatShading: true }), anillo = mate('#73543a', { flatShading: true });
  const n = 10;
  let px = 0;
  for (let k = 0; k < n; k++) {
    const u = k / n, nx = inclina * u * u * 1.1;
    const c = pieza(new THREE.CylinderGeometry(.058 - u * .016, .072 - u * .016, .33, 7), k % 2 ? anillo : tronco, nx, .18 + k * .31);
    c.rotation.z = -inclina * u * .32;
    g.add(c);
    px = nx;
  }
  g.position.set(x, -.5, z);
  g.scale.setScalar(e);
  return { g, cima: new THREE.Vector3(x + (px + inclina * .1) * e, -.5 + (.18 + n * .31) * e, z), e, fase };
}

function sombrilla(colores, x, z, e) {
  const g = new THREE.Group();
  g.add(pieza(gajos(new THREE.ConeGeometry(.8, .3, 12, 1, true), colores, 12), mate('#fff', { vertexColors: true, side: THREE.DoubleSide, roughness: .7 }), 0, 1.33),
    pieza(new THREE.CylinderGeometry(.022, .022, 1.42, 6), mate('#f4f1ea'), 0, .71), pieza(new THREE.SphereGeometry(.04, 8, 6), mate('#f4f1ea'), 0, 1.5));
  g.position.set(x, -.5, z);
  g.scale.setScalar(e);
  return g;
}

/** Reposera de tela a rayas (las rayas, en la geometría: queda quieta y se junta con el resto). */
function reposera(a, b, x, z, giro) {
  const g = new THREE.Group(), palo = mate('#f2efe6');
  const tela = new THREE.BoxGeometry(.44, .02, .92, 1, 1, 6).toNonIndexed(), p = tela.attributes.position, c = new Float32Array(p.count * 3), ca = new THREE.Color(a), cb = new THREE.Color(b);
  for (let i = 0; i < p.count; i += 3) { const zz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; for (let j = 0; j < 3; j++) (Math.floor((zz + .46) / .92 * 6) % 2 ? ca : cb).toArray(c, (i + j) * 3); }
  tela.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const t = pieza(tela, mate('#fff', { vertexColors: true }), 0, .25, 0);
  t.rotation.x = -.35;
  g.add(t);
  for (const s of [-1, 1]) g.add(pieza(new THREE.BoxGeometry(.03, .03, .97), palo, s * .22, .22, 0), pieza(new THREE.BoxGeometry(.03, .3, .03), palo, s * .22, .1, .36), pieza(new THREE.BoxGeometry(.03, .5, .03), palo, s * .22, .2, -.39));
  g.position.set(x, -.5, z);
  g.rotation.y = giro;
  return g;
}

/** El kiosco de cocos: mostrador verde y amarillo, techo de paja, cocos verdes apilados y su cartel. */
function kiosco(x, z, giro) {
  const g = new THREE.Group(), madera = mate('#9a6b40', { flatShading: true });
  g.add(pieza(new THREE.BoxGeometry(1.2, .62, .55), mate(VERDE), 0, .31, 0), pieza(new THREE.BoxGeometry(1.22, .12, .57), mate(AMARILLO), 0, .48, 0),
    pieza(new THREE.BoxGeometry(1.32, .05, .66), mate(BLANCO), 0, .645, 0));
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(pieza(new THREE.CylinderGeometry(.03, .035, 1.3, 6), madera, a * .58, .65, b * .26));
  const techo = pieza(new THREE.ConeGeometry(1.02, .5, 8), mate('#d2a85a', { flatShading: true }), 0, 1.5, 0);
  techo.rotation.y = Math.PI / 8;
  techo.scale.z = .72;
  g.add(techo);
  const coco = () => new THREE.SphereGeometry(.09, 10, 8);
  const arriba = Array.from({ length: 7 }, (_, i) => [coco(), -.42 + (i % 4) * .12 + (i > 3 ? .06 : 0), .75 + (i > 3 ? .1 : 0), .02 + (i % 2) * .07, 0, 0, 0, [1, 1.12, 1]]);
  const pila = Array.from({ length: 9 }, (_, i) => [coco(), .75 + (i % 3) * .15 + (i > 5 ? .07 : 0), .07 + Math.floor(i / 3) * .12, .35 + (i % 2) * .05, 0, 0, 0, [1, 1.12, 1]]);
  g.add(new THREE.Mesh(juntar(...arriba, ...pila), mate('#5d9a35', { roughness: .6 })));
  // Un coco abierto con su pajita, para que se entienda qué venden.
  g.add(pieza(new THREE.CylinderGeometry(.006, .006, .2, 4), mate('#ff5fa8'), .3, .86, .12));
  const cartel = pieza(new THREE.PlaneGeometry(.86, .3), new THREE.MeshStandardMaterial({ map: letrero('COCO', { fondo: AMARILLO, tinta: '#145c33', borde: VERDE, ancho: 384, alto: 134 }), roughness: .8 }), 0, 1.3, .36);
  g.add(cartel);
  g.position.set(x, -.5, z);
  g.rotation.y = giro;
  return g;
}

/** La red de fútbol-vóley: dos postes, la red (una textura de cuadraditos) y una cinta blanca arriba. */
function red() {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 32 }), x = c.getContext('2d');
  x.strokeStyle = '#f4f4f4'; x.lineWidth = 2;
  for (let i = 0; i <= 128; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 32); x.stroke(); }
  for (let j = 0; j <= 32; j += 8) { x.beginPath(); x.moveTo(0, j); x.lineTo(128, j); x.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(), poste = mate('#e9e4da');
  for (const s of [-1, 1]) g.add(pieza(new THREE.CylinderGeometry(.03, .03, 1.65, 6), poste, s * 1.25, .825, 0));
  const malla = pieza(new THREE.PlaneGeometry(2.5, .6), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, color: '#dcd6ee' }), 0, 1.25, 0);
  g.add(malla, pieza(new THREE.BoxGeometry(2.5, .05, .02), mate('#ffffff'), 0, 1.56, 0));
  return g;
}

/** Alguien jugando: cuerpo y cabeza, como el público. */
function jugador(ropa, piel) {
  const g = new THREE.Group();
  g.add(pieza(new THREE.CapsuleGeometry(.1, .46, 3, 8), mate(ropa), 0, .36, 0), pieza(new THREE.SphereGeometry(.1, 10, 8), mate(piel), 0, .78, 0));
  return g;
}

/** La vereda de ondas: franjas negras onduladas sobre blanco, a lo largo de la playa. */
function ondas() {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 128 }), x = c.getContext('2d');
  x.fillStyle = '#efe9de'; x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#1c1a22';
  for (let k = 0; k < 4; k++) {
    x.beginPath();
    for (let i = 0; i <= 256; i += 4) x.lineTo(i, k * 32 + 7 + Math.sin(i / 256 * Math.PI * 2) * 9);
    for (let i = 256; i >= 0; i -= 4) x.lineTo(i, k * 32 + 23 + Math.sin(i / 256 * Math.PI * 2) * 9);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Un cerro de perfil: puntos (radio, alto) que se hacen girar. Oscuro, con el lado del sol que se fue (+x) apenas iluminado. */
function cerro(perfil, lados = 22) {
  const g = new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), lados), n = g.attributes.normal, p = g.attributes.position, c = new Float32Array(p.count * 3);
  const base = new THREE.Color('#170f30'), borde = new THREE.Color('#6b3a6e'), k = new THREE.Color(), alto = Math.max(...perfil.map(([, y]) => y));
  for (let i = 0; i < p.count; i++) k.copy(base).lerp(borde, Math.max(0, n.getX(i)) * .55 + p.getY(i) / alto * .15).toArray(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/** La sierra del fondo: una silueta con picos, de un solo color (la niebla la aclara). */
function sierra(z, alto, color, semilla, desde = -24, hasta = 24) {
  const r = sorteo(semilla), forma = new THREE.Shape();
  forma.moveTo(desde, -.6);
  for (let x = desde; x <= hasta; x += .8) forma.lineTo(x, -.5 + alto * (.35 + .4 * Math.abs(Math.sin(x * .23 + semilla)) + .25 * Math.sin(x * .61 + semilla * 2)) + r.entre(-.08, .08));
  forma.lineTo(hasta, -.6);
  return pieza(new THREE.ShapeGeometry(forma), brilla(color), 0, 0, z);
}

/** Una línea que cuelga un poco entre dos puntos. */
const colgar = (a, b, n, cae) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return a.clone().lerp(b, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * cae, 0)); });

export const brasil = {
  id: 'brasil', nombre: 'Playa de Brasil',
  cielo: '#2a1f5c', niebla: [12, 34, '#5a3a74'], suelo: '#d6ad76', sueloRugoso: .95, tarima: '#147a43', luz: '#ffe8cf', nieve: false, aire: null,
  colores: COLORES, pantalla: ['#16924f', '#2340a8'], marco: '#103d2a',
  luces: { frente: '#ffe8cf', fuerza: 15, relleno: '#ff9e7a', fuerzaRelleno: .95, costados: ['#22c96e', '#ffc83a'], fuerzaCostados: 27,
    haces: ['#2ee88a', '#ffd23f', '#4d8dff', '#ffffff'], hacesFuerza: .8, ambiente: .42, exposicion: 1.02 },
  fuegos: { tipo: 'cielo', z: -10 },
  camara: { vaiven: .3, ritmo: 1.1 },
  // Público de verano, con collares de flores y tocados de plumas de carnaval.
  publico: {
    ropa: [AMARILLO, VERDE, AZUL, '#ffffff', '#ff7a59', '#ff5fa8', '#3ec1d3', '#f7a072'], brazos: 'piel',
    peinados: { corto: 3, largo: 3, rodete: 1, pelado: 1, afro: 2 }, cabeza: { sombrero: 2, gorra: 2, plumas: 2, nada: 4 },
    colorCabeza: ['#f2d79b', '#ffffff', AMARILLO, VERDE, AZUL], colorPlumas: ['#ff5fa8', '#ffd23f', '#2ad18c', '#3f8dff', '#ff8a3d'],
    extras: { lentes: .45, cuello: .55 }, colorExtras: { lentes: ['#141418', '#1f5c3a', '#2f3f9a'], cuello: ['#ff5fa8', AMARILLO, '#ff8a3d', '#ffffff', '#c86bff', '#2ad18c'] },
    mano: { cual: 'celu', cuanto: .22 }, festejo: 'salta', semilla: 33,
  },

  armar(g, { focos, liviano, punto }) {
    const q = new THREE.Group(), r = sorteo(9);
    // El cielo: de noche arriba al naranja del sol que ya se metió; unas estrellitas y la luna.
    g.add(cielo(['#0d1038', '#1f1d63', '#47297f', '#93408d', '#df5f7a', '#ff9a5e', '#ffc27a']));
    const halo = (color, x, y, e, o) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: punto, color, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.position.set(x, y, -13.9); s.scale.setScalar(e); return s; };
    g.add(halo('#ff8a4d', 1.5, -.6, 11, .75), halo('#ffd0a0', 6.2, 5.4, 1.6, .6), pieza(new THREE.CircleGeometry(.32, 32), brilla('#fff3d6', { fog: false }), 6.2, 5.4, -13.85));
    const pe = [];
    for (let i = 0; i < (liviano ? 30 : 60); i++) pe.push(r.entre(-16, 16), r.entre(4.2, 12), -13.8);
    const estrellas = puntitos(pe, ['#ffffff', '#ffe9c4', '#cfd8ff'], { tam: .09, punto });
    g.add(estrellas);
    // La sierra, en dos capas, y las lucecitas de la ciudad en la de adelante y en la orilla de la bahía.
    q.add(sierra(-13.6, 3, '#5a3d7c', 4), sierra(-13, 1.7, '#3c2a66', 11));
    const pl = [];
    for (let i = 0; i < (liviano ? 90 : 170); i++) { const x = r.entre(-20, 20), alto = Math.max(0, 1.1 - Math.abs(Math.sin(x * .3)) * .5); pl.push(x, r.entre(-.42, -.42 + alto * r() * 1.4), -12.95); }
    for (let x = -20; x < 20; x += liviano ? .7 : .45) pl.push(x, -.38 + Math.sin(x * .4) * .03, -12.3);
    const luces = puntitos(pl, ['#ffd58a', '#fff3d0', '#ffb36b', '#ffe9a8'], { tam: .12, punto });
    g.add(luces);
    // El morro con forma de pan de azúcar, el morrito de al lado y el teleférico (en cuadro se corre según lo que muestra la cámara).
    const morro = new THREE.Group(), roca = brilla('#ffffff', { vertexColors: true });
    morro.add(pieza(cerro([[1.3, 0], [1.24, .45], [1.12, 1.25], [.98, 2.05], [.8, 2.65], [.56, 3.05], [.3, 3.27], [0, 3.34]]), roca),
      pieza(cerro([[1.8, 0], [1.66, .5], [1.32, 1.12], [.84, 1.46], [0, 1.56]]), roca, 2.75, 0, .7),
      pieza(cerro([[1.2, 0], [.9, .5], [0, .75]]), roca, -1.7, 0, .5));
    morro.children[0].scale.x = .82;
    morro.children[0].rotation.z = -.07;
    const abajo = new THREE.Vector3(5.6, .35, 1.5), urca = new THREE.Vector3(2.65, 1.6, .7), cima = new THREE.Vector3(.12, 3.3, .05);
    const cables = [colgar(abajo, urca, 10, .22), colgar(urca, cima, 10, .25)];
    const lg = new THREE.BufferGeometry().setFromPoints(cables.flatMap((l) => l.slice(1).flatMap((p, i) => [l[i], p])));
    morro.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#d9d2ff', transparent: true, opacity: .75, fog: false })));
    const cabinas = new THREE.InstancedMesh(new THREE.BoxGeometry(.2, .15, .17), brilla('#ffe7a8', { fog: false }), 2);
    cabinas.frustumCulled = false;
    const baliza = puntitos([cima.x, cima.y + .1, cima.z, urca.x, urca.y + .08, urca.z], ['#ff4d4d'], { tam: .3, punto });
    morro.add(cabinas, baliza);
    morro.position.set(-7, -.5, Z_MORRO);
    morro.scale.setScalar(1.25);
    g.add(morro);
    // El mar: una malla que se mueve con la música, más clara cerca de la orilla, y el reflejo del sol que se fue.
    const mar = new THREE.PlaneGeometry(44, 8, liviano ? 30 : 48, 10).rotateX(-Math.PI / 2), pm = mar.attributes.position, cm = new Float32Array(pm.count * 3);
    const hondo = new THREE.Color('#1b2160'), orilla = new THREE.Color('#2f6f9a'), k = new THREE.Color();
    for (let i = 0; i < pm.count; i++) k.copy(hondo).lerp(orilla, (pm.getZ(i) + 4) / 8).toArray(cm, i * 3);
    mar.setAttribute('color', new THREE.BufferAttribute(cm, 3));
    const agua = pieza(mar, mate('#ffffff', { vertexColors: true, roughness: .25, metalness: .15, flatShading: true }), 0, -.46, -8.5);
    agua.userData.vivo = true;
    g.add(agua);
    const pr = [];
    for (let i = 0; i < (liviano ? 36 : 70); i++) { const u = r(); pr.push(1.5 + r.entre(-.5, .5) * (.4 + u), -.4, -12.4 + u * 7.6); }
    const reflejo = puntitos(pr, ['#ffb27a', '#ff8a6b', '#ffd59a'], { tam: .13, punto });
    g.add(reflejo);
    const espumas = [0, 1, 2].map((i) => { const m = pieza(new THREE.PlaneGeometry(32, .14).rotateX(-Math.PI / 2), brilla('#ffffff', { transparent: true, opacity: .5, depthWrite: false }), 0, -.44, -5); m.userData.fase = i / 3; g.add(m); return m; });
    q.add(pieza(new THREE.PlaneGeometry(40, .8).rotateX(-Math.PI / 2), mate('#b89462'), 0, -.497, -4.3));       // arena mojada
    // La vereda de ondas, a lo largo de la playa: la tarima y el público están arriba de ella (parado se ve adelante del público).
    const tv = ondas();
    tv.repeat.set(24, 4);
    g.add(pieza(new THREE.PlaneGeometry(34, 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tv, roughness: .9 }), 0, -.494, 3));
    // La tarima con los colores: un faldón a rayas verdes, amarillas y azules y un borde amarillo.
    q.add(pieza(gajos(new THREE.CylinderGeometry(2.27, 2.27, .42, 48, 1, true), [VERDE, AMARILLO, AZUL, AMARILLO], 48), mate('#fff', { vertexColors: true, roughness: .5 }), 0, -.29, 0),
      pieza(new THREE.TorusGeometry(2.255, .032, 6, 72).rotateX(Math.PI / 2), mate(AMARILLO, { roughness: .4 }), 0, -.075, 0));
    // Cocoteros: dos a cada lado de la vereda y más atrás, en la arena.
    const palmeras = [cocotero(-3.55, -.55, 1.2, -.35, .2), cocotero(3.65, -.45, 1.25, .38, 1.1), cocotero(-5.7, -2.7, 1.45, -.45, 2.3), cocotero(6, -2.95, 1.4, .5, .7)];
    if (!liviano) palmeras.push(cocotero(-8, -4.8, 1.65, -.25, 1.7), cocotero(8.3, -5, 1.6, .3, 2.9));
    for (const p of palmeras) q.add(p.g);
    const copas = new THREE.InstancedMesh(copa(), mate('#ffffff', { vertexColors: true, side: THREE.DoubleSide, flatShading: true }), palmeras.length);
    copas.frustumCulled = false;
    g.add(copas);
    // Sombrillas y reposeras en la arena.
    for (const [cols, x, z, e] of [[[VERDE, AMARILLO], -2.85, -2.55, 1], [[AZUL, '#ffffff'], 2.75, -2.35, 1.05], [[AMARILLO, AZUL], -5.1, -.85, 1.05], [[VERDE, '#ffffff'], 5.05, -1.15, 1.05],
      [['#ff8a3d', '#ffffff'], -6.6, -3.7, 1.1], [[AMARILLO, VERDE], 6.8, -3.95, 1.1]]) q.add(sombrilla(cols, x, z, e));
    q.add(reposera(AZUL, '#ffffff', -2.35, -1.75, .45), reposera(VERDE, AMARILLO, 3.3, -1.5, -.55), reposera(AMARILLO, '#ffffff', -5.6, .2, .25));
    q.add(kiosco(-4.3, -1.95, .38));
    // La red de fútbol-vóley, con dos que juegan y la pelota que va y viene al ritmo.
    const cancha = new THREE.Group();
    cancha.add(red());
    const jugadores = [jugador(AMARILLO, '#c98e66'), jugador(AZUL, '#7a4a2f')];
    jugadores.forEach((j, i) => { j.position.set(i ? .35 : -.3, 0, i ? 1.55 : -1.55); cancha.add(j); });
    const pelota = new THREE.Mesh(gajos(new THREE.SphereGeometry(.085, 14, 10), [AMARILLO, AZUL, '#ffffff'], 6), mate('#fff', { vertexColors: true, roughness: .4 }));
    cancha.add(pelota);
    cancha.position.set(4.55, -.5, -3.1);
    cancha.rotation.y = -.95;
    cancha.userData.vivo = true;
    g.add(cancha);
    // Guirnaldas de foquitos: de los cocoteros de adelante al kiosco, a la red y a los de atrás, y una arriba de la pantalla.
    const tiras = [
      focos(colgar(new THREE.Vector3(-3.6, 2.9, -.55), new THREE.Vector3(-4.3, 1.35, -1.85), 8, .25), .04),
      focos(colgar(new THREE.Vector3(-3.75, 3.05, -.6), new THREE.Vector3(-6.2, 3.55, -2.75), 9, .35), .04),
      focos(colgar(new THREE.Vector3(3.75, 3.05, -.5), new THREE.Vector3(4.2, 1.6, -2.55), 8, .25), .04),
      focos(colgar(new THREE.Vector3(3.9, 3.1, -.5), new THREE.Vector3(6.6, 3.45, -3), 9, .35), .04),
      focos(colgar(new THREE.Vector3(-2.3, 3.12, -1.95), new THREE.Vector3(2.3, 3.12, -1.95), 13, .16), .038),
    ];
    // Banderines verdes, amarillos y azules: una tira arriba de la pantalla y una a cada lado.
    const puestos = [...colgar(new THREE.Vector3(-3.5, 3.45, -2.05), new THREE.Vector3(3.5, 3.45, -2.05), 25, .28),
      ...colgar(new THREE.Vector3(-3.7, 2.75, -.6), new THREE.Vector3(-5.85, 3.2, -2.75), 9, .3), ...colgar(new THREE.Vector3(3.8, 2.75, -.5), new THREE.Vector3(6.2, 3.1, -3), 9, .3)];
    const banderines = new THREE.InstancedMesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-.08, 0), new THREE.Vector2(.08, 0), new THREE.Vector2(0, -.19)])),
      mate('#ffffff', { side: THREE.DoubleSide, roughness: .6 }), puestos.length);
    puestos.forEach((_, i) => banderines.setColorAt(i, new THREE.Color([VERDE, AMARILLO, AZUL, '#ffffff'][i % 4])));
    banderines.frustumCulled = false;
    g.add(banderines);
    // Dos focos en la arena que barren el cielo con la música.
    const haz = new THREE.ConeGeometry(.38, 7.5, 16, 5, true), y = haz.attributes.position, tono = new Float32Array(y.count * 3);
    for (let i = 0; i < y.count; i++) tono.fill(Math.max(0, .5 - y.getY(i) / 7.5) ** 1.4, i * 3, i * 3 + 3);
    haz.setAttribute('color', new THREE.BufferAttribute(tono, 3));
    haz.translate(0, 3.75, 0);
    const barren = [[-5.2, VERDE], [5.4, AMARILLO]].map(([x, color]) => {
      const m = pieza(haz, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), x, -.4, -5.5);
      m.userData.lado = Math.sign(x);
      g.add(m);
      return m;
    });
    aplanar(q);
    g.add(q);
    // Papelitos para las partes fuertes: caen a los costados, para no tapar la pantalla ni a quienes cantan.
    const np = liviano ? 70 : 140, papelitos = new THREE.InstancedMesh(new THREE.PlaneGeometry(.06, .04), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), np);
    papelitos.frustumCulled = false;
    papelitos.visible = false;
    const datosPapel = Array.from({ length: np }, (_, i) => {
      papelitos.setColorAt(i, new THREE.Color(i % 7 === 6 ? AZUL : i % 7 === 5 ? '#ffffff' : i % 2 ? VERDE : AMARILLO));
      return { x: 0, y: -9, z: 0, vy: 0, f: r.entre(0, 6), lado: i % 2 ? 1 : -1 };
    });
    g.add(papelitos);
    v = { agua, base: mar.attributes.position.array.slice(), espumas, reflejo, luces, estrellas, palmeras, copas, tiras, banderines, puestos, barren, morro, cabinas, cables,
      cancha, pelota, jugadores, papelitos, datosPapel, ganas: 0, clave: '', cuadros: 0, p: new THREE.Vector3(), o: new THREE.Object3D() };
  },

  cuadro({ t, dt, pulso, animo, beat, aspecto, escenario }) {
    if (!v) return;
    const o = v.o, loco = Math.max(0, (animo - .6) / .4);
    // El morro, siempre a la vista: a la izquierda de la pantalla gigante, según lo que muestra la cámara (cerca en el show, corrida
    // por el panel de las poses, lejos en los menús). Parado asoma por arriba de la pantalla, más grande. Se recalcula si cambia el encuadre.
    const c = escenario.camara, clave = `${aspecto.toFixed(3)}|${c.position.z.toFixed(2)}|${c.projectionMatrix.elements[8].toFixed(3)}`;
    if (v.clave !== clave || v.cuadros++ < 5) {
      v.clave = clave;
      const p = v.p.set(-.74, 0, .5).unproject(c), k = (Z_MORRO - c.position.z) / (p.z - c.position.z);
      v.morro.position.x = Math.max(-9, k * (p.x - c.position.x));           // sin el vaivén de la cámara: así el fondo no la sigue
      v.morro.scale.setScalar(aspecto < 1 ? 1.7 : 1.25);
    }
    // Olas: siguen el pulso de la canción y crecen cuando el público se prende.
    const alto = .03 + .05 * beat + .07 * loco, p = v.agua.geometry.attributes.position.array, b = v.base;
    for (let i = 0; i < p.length; i += 3) {
      const x = b[i], z = b[i + 2], cerca = Math.max(0, Math.min(1, (z + 4) / 8));
      p[i + 1] = (Math.sin(z * 2 + t * 2 + Math.sin(x * .3) * .8) * (.5 + cerca) + Math.sin(x * 1.2 - t * 1.3) * .35) * alto;
    }
    v.agua.geometry.attributes.position.needsUpdate = true;
    v.espumas.forEach((e) => {
      const c = (t * .2 * (1 + loco * .5) + e.userData.fase) % 1;
      e.position.z = -5.6 + c * 1.55;
      e.scale.set(1, 1, 1 + c * 2);
      e.material.opacity = Math.sin(c * Math.PI) * (.45 + .3 * loco);
    });
    titilar(v.reflejo, t, 3, .8);
    titilar(v.luces, t, .9, .45);
    titilar(v.estrellas, t, 1.4, .7);
    // Cocoteros: una brisa suave, y un cabeceo con cada golpe.
    v.palmeras.forEach(({ cima, e, fase }, i) => {
      o.position.copy(cima); o.rotation.set(Math.sin(t * .7 + fase * 2) * .04, fase, Math.sin(t * .9 + fase) * .05 + beat * .025); o.scale.setScalar(e); o.updateMatrix();
      v.copas.setMatrixAt(i, o.matrix);
    });
    v.copas.instanceMatrix.needsUpdate = true;
    v.tiras.forEach((tira, i) => { const d = Math.sin(t * 1.8 + i) * .02; tira.focos.position.set(0, d, 0); tira.brillo.position.copy(tira.focos.position); });
    // Banderines: flamean y saltan con la música.
    v.puestos.forEach((q, i) => {
      o.position.copy(q); o.rotation.set(Math.sin(t * 5 + i * .7) * .25 - beat * .35, Math.sin(t * 3 + i) * .2, Math.sin(t * 4 + i * 1.3) * .12); o.scale.setScalar(1); o.updateMatrix();
      v.banderines.setMatrixAt(i, o.matrix);
    });
    v.banderines.instanceMatrix.needsUpdate = true;
    // Los focos de la arena barren el cielo a contratiempo.
    for (const h of v.barren) {
      h.rotation.z = h.userData.lado * (.18 + Math.sin(pulso * Math.PI / 4 + h.userData.lado) * .32);
      h.material.opacity = .08 + .1 * beat + .06 * loco;
    }
    // El teleférico: cada cabina va y viene por su cable.
    v.cables.forEach((l, k) => {
      const u = .5 - .5 * Math.cos(t * (k ? .19 : .23) + k * 2), f = u * (l.length - 1), i = Math.min(l.length - 2, Math.floor(f));
      o.position.copy(l[i]).lerp(l[i + 1], f - i); o.position.y -= .1; o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix();
      v.cabinas.setMatrixAt(k, o.matrix);
    });
    v.cabinas.instanceMatrix.needsUpdate = true;
    // Fútbol-vóley: la pelota cruza la red cada dos golpes y salta el que la toca.
    const u = (pulso / 2) % 2, s = u < 1 ? u : 2 - u;
    v.pelota.position.set(-.3 + s * .65, .9 + 4 * s * (1 - s) * 1.25, -1.45 + s * 2.9);
    v.pelota.rotation.set(t * 4, t * 3, 0);
    v.jugadores.forEach((j, i) => { const cerca = Math.max(0, 1 - Math.abs(s - i) * 5); j.position.y = cerca * .16; j.rotation.x = (i ? -1 : 1) * cerca * .25; });
    // Papelitos en las partes fuertes (si el juego avisa cuáles son); si no, cuando el público está en su punto más alto.
    const fuerte = escenario.parteFuerte ?? animo > .9;
    v.ganas += ((fuerte ? 1 : 0) - v.ganas) * Math.min(1, dt * 2);
    if (!v.papelitos.visible && v.ganas < .05) return;           // nada cayendo: ni se recorren
    let quedan = false;
    v.datosPapel.forEach((d, i) => {
      if (d.y < -.6 && v.ganas > .05 && (i / v.datosPapel.length) < v.ganas) {
        d.x = d.lado * (1.9 + Math.random() * 2.9); d.y = 3.6 + Math.random() * 1.4; d.z = -1.3 + Math.random() * 2.6; d.vy = .5 + Math.random() * .5;
      }
      if (d.y < -.6) { o.scale.setScalar(0); } else {
        quedan = true;
        d.y -= d.vy * dt;
        o.position.set(d.x + Math.sin(t * 2 + d.f) * .2, d.y, d.z); o.rotation.set(t * 4 + d.f, t * 3 + d.f, 0); o.scale.setScalar(1);
      }
      o.updateMatrix();
      v.papelitos.setMatrixAt(i, o.matrix);
    });
    v.papelitos.visible = quedan;
    if (quedan) v.papelitos.instanceMatrix.needsUpdate = true;
  },
};
