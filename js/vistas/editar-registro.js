import {hojaElemento} from '../hojas.js';
import {hojaLogistica} from './logistica-form.js';
import {aviso} from '../ui.js';

// Los eventos derivados no son documentos editables: abrir su reserva original.
export function resolverRegistroEditable(elementos,registro){
 if(!registro)return null;
 if(registro.entidad==='evento-reserva')return elementos.find(e=>e.id===registro.reservaOrigenId&&e.entidad==='reserva')||null;
 return elementos.find(e=>e.id===registro.id)||null;
}
export function editarRegistro(ctx,registro){
 const e=resolverRegistroEditable(ctx.elementos||[],registro);
 if(!e)return aviso('Este registro ya no está disponible.');
 if(e.entidad==='reserva')return hojaLogistica(ctx,e);
 return hojaElemento(ctx,e);
}
