// Las cuentas de los récords. Un récord es { cancion, modo, cuantos, equipo, puntos, canto, baile, fecha }:
//   modo 'show' | 'canto' | 'baile'; cuantos 1 a 4; equipo = los ids de las skins, en orden alfabético y unidos con «_» ('dorado_rosa');
//   puntos 0 a 10000; canto y baile de 0 a 1 (o null si no hubo); fecha en milisegundos. De cada equipo se guarda solo el mejor de cada tabla.
export const equipoDe = (ids) => [...ids].sort().join('_');
export const idsDe = (equipo) => equipo.split('_');
export const tablaDe = (r) => `${r.cancion}|${r.modo}|${r.cuantos}`;

/** La tabla de una canción, de mayor a menor. */
export const mejores = (records, { cancion, modo, cuantos }) =>
  records.filter((r) => r.cancion === cancion && r.modo === modo && r.cuantos === cuantos).sort((a, b) => b.puntos - a.puntos || a.fecha - b.fecha);

/**
 * La tabla general, por skin: [{ id, puntos, coronas, canciones }], de mayor a menor. «puntos» suma su mejor show de cada canción (en cualquier
 * modo, sola o en equipo), «coronas» es en cuántas tablas va primera y «canciones», cuántas tocó.
 */
export function general(records) {
  const por = new Map(), de = (id) => por.get(id) ?? por.set(id, { id, mejor: new Map(), coronas: 0 }).get(id), primeros = new Map();
  for (const r of records) {
    const k = tablaDe(r), p = primeros.get(k);
    if (!p || r.puntos > p.puntos || (r.puntos === p.puntos && r.fecha < p.fecha)) primeros.set(k, r);
    for (const id of idsDe(r.equipo)) { const m = de(id).mejor; m.set(r.cancion, Math.max(m.get(r.cancion) ?? 0, r.puntos)); }
  }
  for (const r of primeros.values()) for (const id of idsDe(r.equipo)) de(id).coronas++;
  return [...por.values()].map(({ id, mejor, coronas }) => ({ id, coronas, canciones: mejor.size, puntos: [...mejor.values()].reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.puntos - a.puntos || b.coronas - a.coronas);
}
