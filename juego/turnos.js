// Quién canta cada renglón.

/**
 * Devuelve, por cada renglón de la canción, a quién le toca: 0 a n - 1. De a dos valen los turnos de la canción (en los dúos, las voces del disco).
 * De a tres o más se va pasando el micrófono en ronda, y si los turnos no alcanzan para que canten al menos dos veces cada una, se parten los más
 * largos donde haya una pausa.
 */
export function turnosDe({ renglones: R, notas, turnos = 2 }, n) {
  const suyo = (i) => R[i].turno ?? Math.floor(i / turnos);
  if (n < 3) return R.map((_, i) => (n === 2 ? suyo(i) % 2 : 0));
  const tramos = [];                               // [primer renglón, el que sigue al último]
  R.forEach((_, i) => { if (i && suyo(i) === suyo(i - 1)) tramos.at(-1)[1] = i + 1; else tramos.push([i, i + 1]); });
  const dura = ([a, b]) => R[b - 1].fin - R[a].inicio, pausa = (i) => Math.max(0, R[i].inicio - notas[R[i].desde - 1].fin);
  while (tramos.length < n * 2) {
    const largos = tramos.filter(([a, b]) => b - a > 1);
    if (!largos.length) break;
    const t = largos.reduce((x, y) => (dura(y) > dura(x) ? y : x)), [a, b] = t;
    let mejor = -Infinity, donde = a + 1;
    for (let i = a + 1; i < b; i++) {
      const v = Math.min(pausa(i), 1.5) * 2.2 - ((dura([a, i]) - dura([i, b])) / 6) ** 2;
      if (v > mejor) { mejor = v; donde = i; }
    }
    tramos.splice(tramos.indexOf(t), 1, [a, donde], [donde, b]);
  }
  return tramos.flatMap(([a, b], k) => new Array(b - a).fill(k % n));
}
