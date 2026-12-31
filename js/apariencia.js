// Identidad única aprobada. Las preferencias antiguas no alteran la paleta.
export const CLAVE_PALETA='viajes-paleta-v1';
export const COLORES_VISUALES=Object.freeze({tinta:'#14243A',acento:'#28617D',fondo:'#FAF9F6',suave:'#536171',linea:'#DCE0DF',superficie:'#FFFFFF',gris:'#6D7B89',grisClaro:'#ADB7BF'});
export const PALETAS={A:{primario:COLORES_VISUALES.acento,tinta:COLORES_VISUALES.tinta,fondo:COLORES_VISUALES.fondo}};
export function preferenciaPaleta(){return 'A';}
export function aplicarPaleta(){document.documentElement.dataset.paleta='A';}
export function guardarPaleta(_paleta,storage=localStorage){aplicarPaleta();try{storage.setItem(CLAVE_PALETA,'A');return true;}catch{return false;}}
