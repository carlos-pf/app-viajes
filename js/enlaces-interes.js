// Enlaces generales del viaje, independientes de las actividades y documentos.
import {urlSegura} from './biblioteca.js';
export function prepararEnlacesInteres(filas){
 if(!Array.isArray(filas)||filas.length>50)throw Error('Puedes guardar hasta 50 enlaces de interés.');
 const porUrl=new Map();
 for(const fila of filas){
  const etiqueta=String(fila?.etiqueta||'').trim(),raw=String(fila?.url||'').trim();
  if(!etiqueta&&!raw)continue;
  const url=urlSegura(raw);
  if(!url||!/^https?:\/\//i.test(raw))throw Error('Introduce un enlace válido que empiece por https:// o http://.');
  if(raw.length>2000||etiqueta.length>120)throw Error('El nombre o la dirección son demasiado largos.');
  if(!porUrl.has(url))porUrl.set(url,{etiqueta:etiqueta||new URL(url).hostname,url});
 }
 return [...porUrl.values()];
}
export function enlacesInteresLegibles(viaje){
 const filas=Array.isArray(viaje?.enlacesInteres)?viaje.enlacesInteres:[];
 return filas.flatMap(f=>{try{return prepararEnlacesInteres([f]);}catch{return [];}}).filter((f,i,arr)=>arr.findIndex(x=>x.url===f.url)===i);
}
