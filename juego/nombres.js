// Cómo se llama cada personaje. Los nombres vienen cifrados con las canciones; sin la clave se ve el del color.
import { skin } from '../comun/skins.js';

let nombres = {};
export const ponerNombres = (n) => { nombres = n ?? {}; };
export const nombreDe = (id) => nombres[id] ?? skin(id).nombre;
/** «Ana», «Ana y Eva» o «Ana, Eva e Inés». */
export function enLista(ids) {
  const l = ids.map(nombreDe), u = l.pop();
  return l.length ? `${l.join(', ')} ${/^h?i(?!e)/i.test(u) ? 'e' : 'y'} ${u}` : u;
}
