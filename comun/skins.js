// Los personajes que se pueden elegir. El id es también su color en todos lados (luces, letra, marcador, récords).
// Acá no va el nombre de nadie: los nombres viajan cifrados con las canciones (juego/nombres.js). «nombre» es el que se ve sin la clave.
export const SKINS = [
  { id: 'dorado', color: '#ffcf5a', nombre: 'Dorado' },
  { id: 'rosa', color: '#ff7eb6', nombre: 'Rosa' },
  { id: 'celeste', color: '#6cc4ff', nombre: 'Celeste' },
  { id: 'violeta', color: '#c39bff', nombre: 'Violeta' },
  { id: 'naranja', color: '#ff9a4d', nombre: 'Naranja' },
  { id: 'verde', color: '#5fd49a', nombre: 'Verde' },
  { id: 'lima', color: '#c8f050', nombre: 'Lima' },
];
export const MAXIMO = 4;                          // cuántas personas juegan a la vez, como mucho
export const TODAS = 'todas';                     // cuando cantan o bailan todas juntas
export const COLOR_TODAS = '#fff1d0';
export const skin = (id) => SKINS.find((s) => s.id === id) ?? SKINS[0];
export const colorDe = (id) => (id === TODAS ? COLOR_TODAS : skin(id).color);
/** comun/glb/skins/<id>.glb (el muñeco) y <id>.webp (el retrato para los menús, 320x320 con fondo transparente). */
export const archivoDe = (id, ext) => new URL(`./glb/skins/${id}.${ext}`, import.meta.url).href;
