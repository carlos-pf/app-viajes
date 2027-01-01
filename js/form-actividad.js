import {TIPOS_ACTIVIDAD,tipoActividad,claseRegistro,medioTransporte,nombreActividad,tituloAutomatico,usaTituloAutomatico} from './clasificacion-actividad.js';
import {icono} from './iconos.js';
import {$,esc} from './ui.js';

export function selectorVisual(opciones,valor='',nombre=''){
 return '<div class="selector-actividad" role="group" aria-label="'+esc(nombre)+'">'+opciones.map(o=>'<button type="button" class="selector-actividad-op" data-op="'+esc(o.id)+'" aria-pressed="'+(valor===o.id)+'">'+icono(o.icono)+'<span>'+esc(o.nombre)+'</span></button>').join('')+'</div>';
}
function selectorProgresivo(opciones,valor,nombre,abierto){
 const seleccionado=opciones.find(o=>o.id===valor);
 return seleccionado&&!abierto?'<div class="selector-actividad selector-actividad--resumen"><button class="selector-actividad-op" type="button" data-cambiar aria-label="Cambiar '+esc(nombre)+'" aria-expanded="false">'+icono(seleccionado.icono)+'<span>'+esc(seleccionado.nombre)+'</span><span class="selector-cambiar">Cambiar</span></button></div>':selectorVisual(opciones,valor,nombre);
}
export function htmlClasificacion(el,legado){
 return '<p id="actividadReferencia" class="suave" hidden></p><div id="actividadTipo"><fieldset><legend>Tipo de actividad</legend>'+selectorVisual(TIPOS_ACTIVIDAD, '', 'Tipo de actividad')+'</fieldset></div><div id="actividadSub" hidden></div><div id="actividadMod" hidden></div><div id="actividadEspecifica" hidden>'+
 '<div id="actividadRuta" hidden><label class="campo"><span>Desde</span><input name="origen" maxlength="200" value="'+esc(el.origen||'')+'"></label><label class="campo"><span>Hasta</span><input name="destino" maxlength="200" value="'+esc(el.destino||'')+'"></label></div>'+
 '<label class="campo" id="actividadLugar"><span>Nombre del lugar o actividad</span><input name="nombreLugar" maxlength="200" value="'+esc(el.nombreLugar||'')+'"></label></div>'+
 '<input type="hidden" name="claseActividad"><input type="hidden" name="subtipoActividad"><input type="hidden" name="modalidadActividad"><input type="hidden" name="tipo" value="'+esc(el.tipo)+'">';
}
export function montarClasificacion(form,el,{legado=false,existente=false}={}){
 const f=form.elements,tipos=$('#actividadTipo',form),sub=$('#actividadSub',form),mod=$('#actividadMod',form),esp=$('#actividadEspecifica',form),
  ruta=$('#actividadRuta',form),lugar=$('#actividadLugar',form),resto=$('#actividadResto',form),acciones=$('#actividadGuardar',form);
 let clase=existente?claseRegistro(el):'',s=existente?(el.subtipoActividad||(el.tipo==='transporte'?medioTransporte(el):'')||''):'',m=existente?(el.modalidadActividad||''):'';
 let desplegados={tipo:!clase,sub:!s,mod:!m};
 let manual=!!el.titulo&&el.titulo!==nombreActividad(el),seleccionada=!!el.claseActividad,permitirAntiguo=existente&&!el.claseActividad;
 const campoTitulo=f.titulo.closest('label'),referencia=$('#actividadReferencia',form);
 if(legado){tipos.hidden=true;resto.hidden=false;acciones.hidden=false;return {aplicar(){},datos:()=>({})};}
 const estado=()=>({claseActividad:clase,subtipoActividad:s||null,modalidadActividad:m||null,nombreLugar:f.nombreLugar.value.trim()||null,origen:f.origen.value.trim()||null,destino:f.destino.value.trim()||null});
 const autogenerar=()=>{
  const d=estado(),auto=usaTituloAutomatico(d);
  campoTitulo.hidden=auto;f.titulo.required=!auto;
  if(auto)f.titulo.value=tituloAutomatico(d);
  else if(!manual){const nombre=nombreActividad(d);if(nombre)f.titulo.value=nombre;else if(!existente)f.titulo.value='';}
  if(referencia){referencia.hidden=!(auto&&existente&&!tituloAutomatico(el)&&el.titulo);referencia.textContent=referencia.hidden?'':'Nombre anterior: '+el.titulo;}
 };
 const conectar=(n,on)=>n.querySelectorAll('button[data-op]').forEach(b=>b.onclick=()=>on(b.dataset.op));
 const dibujar=()=>{
  const c=tipoActividad(clase),tieneSub=!!c?.sub.length,tieneMod=!!c?.mod;
  f.claseActividad.value=clase;f.subtipoActividad.value=s;f.modalidadActividad.value=m;f.tipo.value=c?.tipo||el.tipo;
  tipos.innerHTML='<fieldset><legend>Tipo de actividad</legend>'+selectorProgresivo(TIPOS_ACTIVIDAD,clase,'tipo de actividad',desplegados.tipo)+'</fieldset>';
  conectar(tipos,v=>{if(v!==clase){if(usaTituloAutomatico({claseActividad:clase})){f.titulo.value='';manual=false;}clase=v;s='';m='';permitirAntiguo=false;seleccionada=true;if(!existente){f.reserva.value='';manual=false;}}desplegados={tipo:false,sub:!s,mod:!m};dibujar();});
  const cambiar=(panel,k)=>{const b=panel.querySelector('[data-cambiar]');if(b)b.onclick=()=>{desplegados[k]=true;dibujar();panel.querySelector('[aria-pressed=true]')?.focus();};};
  cambiar(tipos,'tipo');
  const exigir=usaTituloAutomatico({claseActividad:clase});
  const elegirSub=tieneSub&&!s&&(!permitirAntiguo||exigir), elegirMod=tieneMod&&!m&&(!permitirAntiguo||exigir);
  sub.hidden=!tieneSub;
  sub.innerHTML=tieneSub?'<fieldset><legend>'+({transporte:'Medio de transporte',comida:'Momento del día',visita:'Tipo de visita',deporte:'Deporte',experiencia:'Tipo de experiencia',compras:'Tipo de compra','tiempo-libre':'Tipo de tiempo libre'}[clase]||'Modalidad')+'</legend>'+selectorProgresivo(c.sub,s,'tipo específico',desplegados.sub)+'</fieldset>':'';
  mod.hidden=!tieneMod||elegirSub;
  mod.innerHTML=tieneMod?'<fieldset><legend>'+ (clase==='comida'?'Dónde comer':'Modalidad')+'</legend>'+selectorProgresivo(c.mod,m,'modalidad',desplegados.mod)+'</fieldset>':'';
  const listo=!!c&&!elegirSub&&!elegirMod;
  esp.hidden=!listo; ruta.hidden=clase!=='transporte';lugar.hidden=clase==='transporte'||clase==='otros';
  resto.hidden=!listo;acciones.hidden=!listo;
  f.origen.required=listo&&clase==='transporte';f.destino.required=listo&&clase==='transporte';
  if(clase==='comida'&&m==='casa')lugar.hidden=true;
  const etiqueta=lugar.querySelector('span');etiqueta.textContent=clase==='comida'?(m==='restaurante'?'Nombre del restaurante o bar (opcional)':'Nombre del lugar (opcional)'):'Nombre del lugar o actividad (opcional)';
  cambiar(sub,'sub');cambiar(mod,'mod');
  conectar(sub,v=>{s=v;desplegados.sub=false;seleccionada=true;if(!existente&&clase==='transporte')f.reserva.value=['avion','ferry','tren'].includes(v)?'por-reservar':'';dibujar();});
  conectar(mod,v=>{m=v;desplegados.mod=false;seleccionada=true;dibujar();});
  autogenerar();
 };
 f.titulo.addEventListener('input',()=>{manual=true;});
 for(const k of ['nombreLugar','origen','destino'])f[k].addEventListener('input',autogenerar);
 dibujar();
 return {datos:()=>{
  if(!seleccionada&&!el.claseActividad&&!usaTituloAutomatico({claseActividad:clase}))return {};
  const d=estado();
  if(clase!=='transporte'){delete d.origen;delete d.destino;if(clase==='comida'&&m==='casa')d.nombreLugar=null;}
  else{d.nombreLugar=null;d.medio=tipoActividad(clase).sub.find(x=>x.id===s)?.nombre||el.medio||null;}
  return d;
 },aplicar(d){
  if(d.claseActividad&&tipoActividad(d.claseActividad)){clase=d.claseActividad;s=d.subtipoActividad||'';m=d.modalidadActividad||'';seleccionada=true;permitirAntiguo=true;}
  else if(d.tipo){clase=claseRegistro(d);s=d.tipo==='transporte'?medioTransporte(d)||'':'';m='';permitirAntiguo=true;}
  for(const k of ['nombreLugar','origen','destino'])if(k in d)f[k].value=d[k]||'';
  if(d.titulo){f.titulo.value=d.titulo;manual=true;}
  desplegados={tipo:!clase,sub:!s,mod:!m};dibujar();
 }};
}
