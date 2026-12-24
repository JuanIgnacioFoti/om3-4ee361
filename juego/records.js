// Las cuentas de los récords. Un récord es { cancion, modo, cuantos, equipo, puntos, canto, baile, fecha }:
//   modo 'show' | 'canto' | 'baile'; cuantos 1 a 4; equipo = los ids de las skins, en orden alfabético y unidos con «_» ('dorado_rosa');
//   puntos 0 a 10000; canto y baile de 0 a 1 (o null si no hubo); fecha en milisegundos. De cada equipo se guarda solo el mejor de cada tabla.
export const equipoDe = (ids) => [...ids].sort().join('_');
export const idsDe = (equipo) => equipo.split('_');
export const tablaDe = (r) => `${r.cancion}|${r.modo}|${r.cuantos}`;

/** La tabla de una canción, de mayor a menor. */
export const mejores = (records, { cancion, modo, cuantos }) =>
  records.filter((r) => r.cancion === cancion && r.modo === modo && r.cuantos === cuantos).sort((a, b) => b.puntos - a.puntos || a.fecha - b.fecha);

/** Si dos de la general comparten el puesto. */
export const empatan = (a, b) => a.coronas === b.coronas && a.puntos === b.puntos;

/**
 * El leaderboard: [{ equipo, coronas, puntos, canciones }], de mayor a menor. Manda quien tiene más «coronas»: una por cada tabla (canción, modo y
 * cantidad) donde va primero. Si empatan, decide «puntos», que suma su mejor show de cada canción. «canciones» es cuántas tocó.
 *   modo      'show' | 'canto' | 'baile', o null para los tres juntos.
 *   cuantos   null = la general: por persona, con todo lo que hizo (en equipo, la corona es una para cada una).
 *             1 = la individual: por persona, solo con lo suyo.   2, 3 o 4 = por equipo: parejas, tríos y cuartetos.
 * «equipo» es un solo id cuando es por persona, así que siempre sirven idsDe(equipo) y nombresDe(equipo).
 */
export function leaderboard(records, { modo = null, cuantos = null } = {}) {
  const por = new Map(), de = (k) => por.get(k) ?? por.set(k, { equipo: k, mejor: new Map(), coronas: 0 }).get(k), primeros = new Map();
  const quienes = (r) => (cuantos === null ? idsDe(r.equipo) : [r.equipo]);
  for (const r of records) {
    if ((modo !== null && r.modo !== modo) || (cuantos !== null && r.cuantos !== cuantos)) continue;
    const k = tablaDe(r), p = primeros.get(k);
    if (!p || r.puntos > p.puntos || (r.puntos === p.puntos && r.fecha < p.fecha)) primeros.set(k, r);
    for (const x of quienes(r)) { const m = de(x).mejor; m.set(r.cancion, Math.max(m.get(r.cancion) ?? 0, r.puntos)); }
  }
  for (const r of primeros.values()) for (const x of quienes(r)) de(x).coronas++;
  return [...por.values()].map(({ equipo, mejor, coronas }) => ({ equipo, coronas, canciones: mejor.size, puntos: [...mejor.values()].reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.coronas - a.coronas || b.puntos - a.puntos);
}

/** La general, por persona: [{ id, puntos, coronas, canciones }]. */
export const general = (records) => leaderboard(records).map(({ equipo, ...x }) => ({ id: equipo, ...x }));
