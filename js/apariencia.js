// Preferencias individuales: no sincronizar ni almacenar en Firebase.
export const CLAVE_PALETA='viajes-paleta-v1';
export const PALETAS={A:{primario:'#165AD5',secundario:'#007D82'},C:{primario:'#C53645',secundario:'#165AD5'}};
export function preferenciaPaleta(storage=localStorage){try{return storage.getItem(CLAVE_PALETA)==='C'?'C':'A';}catch{return 'A';}}
export function aplicarPaleta(paleta){document.documentElement.dataset.paleta=paleta==='C'?'C':'A';}
export function guardarPaleta(paleta,storage=localStorage){
 const valor=paleta==='C'?'C':'A';aplicarPaleta(valor);
 try{storage.setItem(CLAVE_PALETA,valor);return true;}catch{return false;}
}
