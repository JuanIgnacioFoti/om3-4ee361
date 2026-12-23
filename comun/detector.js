// Corre en segundo plano: recibe imágenes de la cámara y devuelve los puntos del cuerpo.
// Con varias personas llega un pedazo de la imagen por cada una y cada pedazo tiene su propio detector (ver ventanas.js).
import { PoseLandmarker } from './lib/vision_bundle.js';

// MediaPipe lo usa para cargar su parte en un worker de tipo módulo. Después de cada detector borra ModuleFactory, y un módulo corre una sola vez.
self.import = async (u) => { self.ModuleFactory = (await import(u)).default ?? self.ModuleFactory; };
let detectores = [], opciones = null, foto = null, poses = 1;
const texto = (e) => String(e?.message || e);

async function sumarUno() {
  const base = new URL('./lib/wasm/', import.meta.url).href;
  const d = await PoseLandmarker.createFromOptions({ wasmLoaderPath: base + 'vision_wasm_module_internal.js', wasmBinaryPath: base + 'vision_wasm_module_internal.wasm' }, opciones);
  // La primera vez tarda varios segundos en prepararse: mejor ahora, con una foto de los muñecos, que en pleno show.
  foto ??= await createImageBitmap(await (await fetch(new URL('./modelos/calentar.jpg', import.meta.url))).blob());
  d.detectForVideo(foto, performance.now());
  detectores.push(d);
}

/** Deja un detector por persona. Jugando sola, el único que hay busca a dos: si alguien mira de atrás, el juego sabe a quién seguir. Si el aparato no se banca tantos, los que haya se reparten las partes (mirando cada imagen de cero, más lento). */
async function preparar(cuantos) {
  let nota;
  while (detectores.length < cuantos) try { await sumarUno(); } catch (e) { if (!detectores.length) throw e; nota = texto(e); break; }
  const modo = detectores.length < cuantos ? 'IMAGE' : 'VIDEO';
  if (modo !== opciones.runningMode) {
    opciones = { ...opciones, runningMode: modo };
    for (const d of detectores) await d.setOptions({ runningMode: modo });
  }
  if (poses !== (cuantos === 1 ? 2 : 1)) await detectores[0].setOptions({ numPoses: poses = cuantos === 1 ? 2 : 1 });
  self.postMessage({ preparados: detectores.length, nota });
}

self.onmessage = async ({ data }) => {
  if (data.modelo) {
    for (const delegate of ['GPU', 'CPU']) {
      opciones = {
        baseOptions: { modelAssetPath: new URL(`./modelos/pose_${data.modelo}.task`, import.meta.url).href, delegate },
        runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5,
      };
      try { await sumarUno(); self.postMessage({ listo: delegate }); return; } catch (e) { if (delegate === 'CPU') self.postMessage({ error: texto(e) }); }
    }
    return;
  }
  if (data.cuantos) { try { await preparar(data.cuantos); } catch (e) { self.postMessage({ preparados: detectores.length, nota: texto(e) }); } return; }
  const antes = performance.now(), n = detectores.length;
  let cuerpos = [];
  try {
    const vistos = data.imagenes.map((imagen, i) => {
      const d = detectores[i % n];
      return (opciones.runningMode === 'IMAGE' ? d.detect(imagen) : d.detectForVideo(imagen, data.t)).landmarks;
    });
    cuerpos = vistos.length === 1 ? vistos[0] : vistos.map((v) => v[0] ?? null);      // una imagen sola: todos los que haya
  } catch (e) { self.postMessage({ aviso: texto(e) }); }
  data.imagenes.forEach((i) => i.close());
  self.postMessage({ cuerpos, demora: performance.now() - antes });
};
