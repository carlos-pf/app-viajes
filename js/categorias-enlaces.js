// La categoría describe el uso; clase conserva el tipo histórico de enlace.
export const CATEGORIAS_ENLACE = [
  ['como-llegar','Cómo llegar','pin'],
  ['ruta-andando','Ruta andando','ruta'],
  ['informacion','Información general','info'],
  ['otros','Otros','enlace']
];
export const categoriaEnlaceValida = v => CATEGORIAS_ENLACE.some(([id])=>id===v);
export const iconoEnlace = l => CATEGORIAS_ENLACE.find(([id])=>id===l.categoria)?.[2];
