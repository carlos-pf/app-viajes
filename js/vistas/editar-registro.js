import {esSurf} from '../iconos.js';
import {hojaElemento,hojaAnadirAlViaje} from '../hojas.js';
import {hojaLogistica} from './logistica-form.js';
import {aviso,abrirHoja,esc,$,enlacesHtml,distintivoReserva, cerrarHoja} from '../ui.js';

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


import {icono,iconoElemento,iconoMapa} from '../iconos.js';
import {formatoFecha,formatoEuros,franjaDesdeHora} from '../calculos.js';
export function verRegistro(ctx,registro){
 const e=resolverRegistroEditable(ctx.elementos||[],registro);
 if(!e)return aviso('Este registro ya no está disponible.');
 const vista=registro.entidad==='evento-reserva'?{...e,...registro}:e;
 const dato=(etiqueta,valor)=>valor?`<div><dt>${esc(etiqueta)}</dt><dd>${esc(valor)}</dd></div>`:'';
 const c=abrirHoja(`<div class="ficha-registro-icono">${icono(iconoMapa(e))}</div><h2 class="hoja-titulo">${esc(e.titulo)}</h2>${distintivoReserva(e)}
 <dl class="ficha-registro">${dato('Fecha',[vista.fecha?formatoFecha(vista.fecha):'',vista.fechaFin?formatoFecha(vista.fechaFin):''].filter(Boolean).join(' → '))}${dato('Hora',[vista.hora,vista.horaFin].filter(Boolean).join(' – ')||vista.franja)}${dato('Lugar',vista.ubicacion||e.ubicacion)}${dato('Etapa',ctx.viaje.etapas?.find(x=>x.id===e.etapaId)?.nombre)}${dato('Proveedor',e.proveedor)}${dato('Localizador',e.localizador)}${dato('Coste real',e.costeReal!=null&&e.costeReal!==''?formatoEuros(e.costeReal,ctx.viaje.moneda)+(e.unidadCoste==='pp'?' por persona':' total'):'Sin indicar')}${dato('Recomendado por',e.recomendadoPor)}${dato('Descripción',e.descripcion?.trim()===vista.hora?'':e.descripcion)}${dato('Notas prácticas',e.notas)}</dl>
 <div class="act-acciones">${enlacesHtml(e,ctx.viaje)}</div>
 ${esSurf(e)&&(vista.fecha||ctx.jornadas?.find(j=>j.id===e.jornadaId)?.fecha)?'<button class="btn btn--fantasma btn--sm" type="button" id="fichaOleaje">Consultar oleaje</button>':''}
 <div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cerrar</button>${e.estado==='idea'?'<button type="button" class="btn btn--fantasma" id="fichaAnadir">Añadir al plan</button>':''}<button type="button" class="btn" id="fichaEditar">${icono('editar')}Editar</button></div>`);
 $('#fichaOleaje',c)?.addEventListener('click',async()=>{const {hojaTiempoViaje}=await import('./tiempo-viaje.js');const j=ctx.jornadas?.find(x=>x.id===e.jornadaId);hojaTiempoViaje(ctx,{clave:j?'j:'+j.id:'f:'+vista.fecha,fecha:vista.fecha||j?.fecha},{actividadId:e.id,marInicial:true});});
 $('#fichaEditar',c).onclick=()=>editarRegistro(ctx,e);$('#fichaAnadir',c)?.addEventListener('click',()=>hojaAnadirAlViaje(ctx,e));
}
