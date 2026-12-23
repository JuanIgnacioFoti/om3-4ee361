// Lo que queda guardado en el aparato. Todo con «amigas.» adelante: el otro juego vive en la misma dirección y no se tienen que mezclar.
export const leer = (k, x) => { try { return JSON.parse(localStorage.getItem(`amigas.${k}`)) ?? x; } catch { return x; } };
export const guardar = (k, v) => { try { localStorage.setItem(`amigas.${k}`, JSON.stringify(v)); } catch { /* modo privado */ } };
