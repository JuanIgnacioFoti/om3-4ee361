// El récord global: una base de Firebase que se lee y se escribe con fetch. La dirección y la sala vienen cifradas con las canciones, así que solo
// entra quien tiene el link. Las reglas de la base (privado/reglas-firebase.json) solo dejan anotar si se supera lo que había.
// Sin internet no se pierde nada: queda en el aparato y se manda la próxima vez.
import { tablaDe, mejores } from './records.js';
import { leer, guardar } from './guardado.js';

let casa = null, records = leer('records', []), pendientes = leer('pendientes', []), estado = 'cargando';

const clave = (r) => `${tablaDe(r)}|${r.equipo}`;
const redondo = (x) => (typeof x === 'number' ? Math.round(x * 1000) / 1000 : null);
const direccion = (ruta = '') => `${casa.base.replace(/\/+$/, '')}/${casa.sala}${ruta}.json`;

/** Junta dos listas de récords: de cada equipo, en cada tabla, queda el mejor. */
export function juntar(a, b) {
  const m = new Map();
  for (const r of [...a, ...b]) { const q = m.get(clave(r)); if (!q || r.puntos > q.puntos) m.set(clave(r), r); }
  return [...m.values()];
}

/** De { cancion: { modo: { n2: { equipo: { p, f, c, b } } } } }, como está en la base, a una lista de récords (menos «prueba», la de probar-base.mjs). */
export const aLista = (arbol) => Object.entries(arbol ?? {}).filter(([cancion]) => cancion !== 'prueba').flatMap(([cancion, x]) => Object.entries(x).flatMap(([modo, y]) => Object.entries(y).flatMap(([n, z]) =>
  Object.entries(z).map(([equipo, r]) => ({ cancion, modo, cuantos: Number(n.slice(1)), equipo, puntos: r.p, fecha: r.f, canto: r.c ?? null, baile: r.b ?? null })))));

const pedir = (url, op) => fetch(url, { ...op, signal: AbortSignal.timeout(8000) });
const quedan = () => { guardar('records', records); guardar('pendientes', pendientes); };

/** Manda uno. Devuelve true si ya está (o si no hacía falta: alguien lo superó antes). */
async function mandar(r) {
  const que = { p: r.puntos, f: { '.sv': 'timestamp' } };
  if (r.canto !== null) que.c = r.canto;
  if (r.baile !== null) que.b = r.baile;
  const x = await pedir(direccion(`/${r.cancion}/${r.modo}/n${r.cuantos}/${r.equipo}`), { method: 'PUT', body: JSON.stringify(que) });
  if (!x.ok && x.status !== 401 && x.status !== 400) throw new Error(`La base contestó ${x.status}`);
  return x.ok;
}

async function mandarPendientes() {
  while (pendientes.length) { const r = pendientes[0]; await mandar(r); pendientes = pendientes.filter((x) => x !== r); quedan(); }
}
let enVuelo = null;                                // al terminar en grupo se anotan varios seguidos: salen todos en una misma vuelta
const mandarYa = () => { enVuelo ??= Promise.resolve().then(mandarPendientes).then(traer).catch(() => { estado = 'aparato'; }).finally(() => { enVuelo = null; }); };

/** Dónde está la base: { base, sala }. Sin eso, los récords son los del aparato. */
export const conectar = (c) => { casa = c?.base && c.sala ? c : null; if (!casa) estado = 'solo'; };
export const todos = () => records;
export const comoEstan = () => estado;             // 'global', 'cargando', 'aparato' (hay base pero no contesta) o 'solo' (no hay base)

/** Trae los de todas. Se puede llamar cuando quieras; si falla, quedan los que había. */
export async function traer() {
  if (!casa) return records;
  try {
    await mandarPendientes();
    const r = await pedir(direccion());
    if (!r.ok) throw new Error(`La base contestó ${r.status}`);
    records = juntar(aLista(await r.json()), pendientes);
    estado = 'global';
    quedan();
  } catch (e) { console.warn('Récords de este aparato:', e.message); estado = 'aparato'; }
  return records;
}

/**
 * Anota lo que acaban de hacer: { cancion, modo, cuantos, equipo, puntos, canto, baile }. Contesta enseguida { record, mejora, puesto, le }: si quedó
 * primero en su tabla, si superó lo que ese equipo tenía, en qué puesto quedó y a quién le ganó (el récord anterior, o null). Se manda solo.
 */
export function anotar(r) {
  r = { ...r, puntos: Math.round(r.puntos), canto: redondo(r.canto), baile: redondo(r.baile), fecha: Date.now() };
  const tabla = mejores(records, r), suyo = tabla.find((x) => x.equipo === r.equipo), otras = tabla.filter((x) => x.equipo !== r.equipo);
  const mejora = r.puntos > (suyo?.puntos ?? 0);
  if (mejora) {
    records = juntar(records, [r]);
    if (casa) pendientes = juntar(pendientes, [r]);
    quedan();
    if (casa) mandarYa();
  }
  return { mejora, record: mejora && r.puntos > (tabla[0]?.puntos ?? 0), puesto: otras.filter((x) => x.puntos >= r.puntos).length + 1, le: tabla[0] ?? null };
}
