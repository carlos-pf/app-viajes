import {TIPOS_ACTIVIDAD,tipoActividad,claseRegistro,medioTransporte,nombreActividad,tituloAutomatico,usaTituloAutomatico} from './clasificacion-actividad.js';
import {filtrarCatalogo,referenciaCatalogo,textoFuentes,normalCatalogo} from './catalogo.js';
import {coordenadas} from './geo.js';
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
 '<div id="actividadRestaurante" hidden></div><div id="actividadCatalogo" hidden></div>'+
 '<label class="campo" id="actividadLugar"><span>Nombre del lugar o actividad</span><input name="nombreLugar" maxlength="200" value="'+esc(el.nombreLugar||'')+'"></label>'+
 '<label class="campo" id="actividadLocalidad" hidden><span>Localidad o zona</span><input name="localidad" maxlength="200" value="'+esc(el.localidad||'')+'"></label></div>'+
 '<input type="hidden" name="claseActividad"><input type="hidden" name="subtipoActividad"><input type="hidden" name="modalidadActividad"><input type="hidden" name="tipo" value="'+esc(el.tipo)+'">';
}
const opcionesRestaurante=[{id:'recomendado',nombre:'De recomendaciones',icono:'libro'},{id:'nuevo',nombre:'Restaurante nuevo',icono:'mas'},{id:'pendiente',nombre:'Decidir más adelante',icono:'reloj'}];
export function tarjetaCatalogo(r){
 const meta=[r.localidad||r.destino||r.ubicacion,r.cocina,r.precioOrientativo,r.reservaRecomendada==='si'?'Conviene reservar':'',r.horarios].filter(Boolean).join(' · ');
 return '<span class="fila-icono">'+icono('cubiertos')+'</span><span class="catalogo-texto"><strong>'+esc(r.nombre)+'</strong>'+(meta?'<small>'+esc(meta)+'</small>':'')+(textoFuentes(r)?'<small class="catalogo-fuente">'+esc(textoFuentes(r))+'</small>':'')+(r.visitado?'<small>Ya visitado</small>':'')+(r.descripcion?'<small class="catalogo-desc">'+esc(r.descripcion.slice(0,320))+'</small>':'')+'</span>'+icono('adelante');
}
export function montarClasificacion(form,el,{legado=false,existente=false,ctx=null,abrirCatalogo=false}={}){
 const f=form.elements,tipos=$('#actividadTipo',form),sub=$('#actividadSub',form),mod=$('#actividadMod',form),esp=$('#actividadEspecifica',form),
 ruta=$('#actividadRuta',form),lugar=$('#actividadLugar',form),resto=$('#actividadResto',form),acciones=$('#actividadGuardar',form),
 restaurante=$('#actividadRestaurante',form),catalogo=$('#actividadCatalogo',form),localidad=$('#actividadLocalidad',form);
 const idea=el.estado==='idea';
 let clase=existente?claseRegistro(el):'',s=existente?(el.subtipoActividad||(el.tipo==='transporte'?medioTransporte(el):'')||''):'',m=existente?(el.modalidadActividad||''):'';
 let desplegados={tipo:!clase,sub:!s,mod:!m};
 let manual=!!el.titulo&&el.titulo!==nombreActividad(el),seleccionada=!!el.claseActividad,permitirAntiguo=existente&&!el.claseActividad;
 let decision=abrirCatalogo&&m==='restaurante'?'recomendado':el.nombreLugar&&m==='restaurante'?'nuevo':el.localidad&&m==='restaurante'?'pendiente':'',referenciaRest=null,referenciaModificada=false,datosRestaurante=null,fichas=null,carga=null;
 const campoTitulo=f.titulo.closest('label'),referencia=$('#actividadReferencia',form);
 if(legado){tipos.hidden=true;resto.hidden=false;acciones.hidden=false;return {aplicar(){},datos:()=>({})};}
 const estado=()=>({estado:el.estado,claseActividad:clase,subtipoActividad:s||null,modalidadActividad:m||null,nombreLugar:f.nombreLugar.value.trim()||null,origen:f.origen.value.trim()||null,destino:f.destino.value.trim()||null,localidad:f.localidad.value.trim()||null});
 const autogenerar=()=>{
  const d=estado(),auto=usaTituloAutomatico(d);
  campoTitulo.hidden=auto;f.titulo.required=!auto;
  if(auto)f.titulo.value=tituloAutomatico(d);
  else if(!manual){const nombre=nombreActividad(d);if(nombre)f.titulo.value=nombre;else if(!existente)f.titulo.value='';}
  if(referencia){referencia.hidden=!(auto&&existente&&!tituloAutomatico(el)&&el.titulo);referencia.textContent=referencia.hidden?'':'Nombre anterior: '+el.titulo;}
  const inicio=f.hora?.closest('label')?.querySelector('span'),fin=f.horaFin?.closest('label')?.querySelector('span');
  if(inicio)inicio.textContent=clase==='transporte'?'Hora de salida':'Hora inicial';if(fin)fin.textContent=clase==='transporte'?'Hora de llegada (opcional)':'Hora final (opcional)';
 };
 const conectar=(n,on)=>n.querySelectorAll('button[data-op]').forEach(b=>b.onclick=()=>on(b.dataset.op));
 const etapa=()=>ctx?.viaje?.etapas?.find(e=>e.id===(f.etapaId.value||el.etapaId))||ctx?.viaje?.etapas?.find(e=>el.fecha&&e.fechaInicio<=el.fecha&&el.fecha<=e.fechaFin);
 function pintarCatalogo(){
  catalogo.hidden=false;
  catalogo.innerHTML='<div class="bloque catalogo-selector"><div class="buscador"><input type="search" aria-label="Buscar restaurante" placeholder="Buscar restaurante o localidad"></div><label class="check"><input type="checkbox" data-zona '+(etapa()?'checked':'')+'> Priorizar etapa actual</label><div data-resultados role="status">Cargando recomendaciones…</div></div>';
  const bus=catalogo.querySelector('input[type=search]'),zona=catalogo.querySelector('[data-zona]'),target=catalogo.querySelector('[data-resultados]');
  if(abrirCatalogo&&el.localidad)bus.value=el.localidad;
  const render=()=>{
   if(!fichas)return;
   const {fichas:lista,errores}=fichas;
   let rs=filtrarCatalogo(lista,{categoria:'restaurante',pais:bus.value?'':etapa()?.pais||el.pais||'',busqueda:bus.value});
   if(zona.checked&&!bus.value&&etapa()){
     const et=etapa(),nombre=normalCatalogo(et.nombre);
     const local=rs.filter(r=>r.viajeOrigenId===ctx.viaje.id&&r.etapaId===et.id||[r.localidad,r.zona,r.destino].some(l=>l&&nombre.includes(normalCatalogo(l))));
     if(local.length)rs=local;else target.dataset.ampliado='true';
   }
   target.innerHTML=(errores.length?'<p class="suave">'+esc(errores.join(' '))+' <button type="button" class="btn-texto" data-reintentar>Reintentar</button></p>':'')+
    (target.dataset.ampliado==='true'&&zona.checked?'<p class="suave">Sin coincidencias en la etapa; se muestran alternativas del país.</p>':'')+
    (rs.length?rs.map((r,i)=>'<button type="button" class="registro-fila catalogo-fila" data-elegir="'+i+'">'+tarjetaCatalogo(r)+'</button>').join(''):'<p class="fila-vacia">No hay restaurantes que coincidan. Amplía la búsqueda o añade uno nuevo.</p>');
   target.querySelector('[data-reintentar]')?.addEventListener('click',()=>{fichas=null;carga=null;pintarCatalogo();});
   target.querySelectorAll('[data-elegir]').forEach(b=>b.onclick=()=>{
    const r=rs[Number(b.dataset.elegir)];referenciaRest=referenciaCatalogo(r);referenciaModificada=true;datosRestaurante=r;
    f.nombreLugar.value=r.nombre;f.localidad.value=r.localidad||r.destino||'';f.ubicacion.value=r.ubicacion||r.localidad||r.destino||'';if(r.pais)f.pais.value=r.pais;
    decision='seleccionado';dibujar();
   });
  };
  bus.oninput=render;zona.onchange=()=>{delete target.dataset.ampliado;render();};
  if(fichas)render();
  else{
   carga??=ctx?.datos?.listarCatalogo(ctx.viaje.id,etapa()?.pais||el.pais||null);
   if(!carga){target.textContent='Catálogo no disponible.';return;}
   carga.then(r=>{fichas=r;if(decision==='recomendado'&&target.isConnected)render();}).catch(()=>{target.innerHTML='<p>No se pudo cargar el catálogo.</p><button type="button" class="btn btn--fantasma" data-reintentar>Reintentar</button>';target.querySelector('button').onclick=()=>{carga=null;pintarCatalogo();};});
  }
 }
 const dibujar=()=>{
  const c=tipoActividad(clase),tieneSub=!!c?.sub.length&&!(idea&&clase==='comida'),tieneMod=!!c?.mod;
  f.claseActividad.value=clase;f.subtipoActividad.value=s;f.modalidadActividad.value=m;f.tipo.value=c?.tipo||el.tipo;
  tipos.innerHTML='<fieldset><legend>Tipo de actividad</legend>'+selectorProgresivo(TIPOS_ACTIVIDAD,clase,'tipo de actividad',desplegados.tipo)+'</fieldset>';
  conectar(tipos,v=>{if(v!==clase){if(usaTituloAutomatico({claseActividad:clase})){f.titulo.value='';manual=false;}clase=v;s='';m='';decision='';referenciaModificada=true;referenciaRest=null;datosRestaurante=null;permitirAntiguo=false;seleccionada=true;if(!existente){f.reserva.value='';manual=false;}}desplegados={tipo:false,sub:!s,mod:!m};dibujar();});
  const cambiar=(panel,k)=>{const b=panel.querySelector('[data-cambiar]');if(b)b.onclick=()=>{desplegados[k]=true;dibujar();panel.querySelector('[aria-pressed=true]')?.focus();};};
  cambiar(tipos,'tipo');
  const exigir=usaTituloAutomatico({claseActividad:clase});
  const elegirSub=tieneSub&&!s&&(!permitirAntiguo||exigir), elegirMod=tieneMod&&!m&&(!permitirAntiguo||exigir);
  sub.hidden=!tieneSub;
  sub.innerHTML=tieneSub?'<fieldset><legend>'+({transporte:'Medio de transporte',comida:'Momento del día',visita:'Tipo de visita',deporte:'Deporte',experiencia:'Tipo de experiencia',compras:'Tipo de compra','tiempo-libre':'Tipo de tiempo libre'}[clase]||'Modalidad')+'</legend>'+selectorProgresivo(c.sub,s,'tipo específico',desplegados.sub)+'</fieldset>':'';
  mod.hidden=!tieneMod||elegirSub;
  mod.innerHTML=tieneMod?'<fieldset><legend>'+ (clase==='comida'?'Dónde comer':'Modalidad')+'</legend>'+selectorProgresivo(c.mod,m,'modalidad',desplegados.mod)+'</fieldset>':'';
  const listo=!!c&&!elegirSub&&!elegirMod,rest=clase==='comida'&&m==='restaurante';
  const elegir=rest&&!idea&&!decision,consultando=rest&&!idea&&decision==='recomendado';
  esp.hidden=!listo; ruta.hidden=clase!=='transporte';lugar.hidden=clase==='transporte'||clase==='otros'||clase==='comida'&&m==='casa'||rest&&!idea&&decision!=='nuevo';
  restaurante.hidden=!listo||!rest||idea;catalogo.hidden=!consultando;localidad.hidden=!listo||!rest||elegir||consultando||decision==='seleccionado';
  if(rest&&!idea&&listo){
   restaurante.innerHTML='<fieldset><legend>Restaurante</legend>'+(decision==='seleccionado'?'<div class="registro-fila">'+icono('cubiertos')+'<span><strong>'+esc(f.nombreLugar.value)+'</strong><small>'+esc(f.localidad.value)+'</small></span><button type="button" class="btn-texto" data-cambiar-rest>Cambiar</button></div>':decision&&decision!=='recomendado'?selectorProgresivo(opcionesRestaurante,decision,'restaurante',false):selectorVisual(opcionesRestaurante,decision,'Restaurante'))+'</fieldset>';
   restaurante.querySelector('[data-cambiar-rest], [data-cambiar]')?.addEventListener('click',()=>{decision='';dibujar();});
   conectar(restaurante,v=>{
    decision=v;if(v!=='recomendado'){if(f.nombreLugar.value)f.ubicacion.value='';referenciaRest=null;referenciaModificada=true;datosRestaurante=null;f.nombreLugar.value='';if(v==='pendiente'&&!f.localidad.value&&el.localidad)f.localidad.value=el.localidad;}
    if(v==='pendiente'&&f.reserva.value==='reservado'&&!existente)f.reserva.value='';dibujar();
   });
   if(consultando)pintarCatalogo();
  }
  resto.hidden=!listo||elegir||consultando;acciones.hidden=resto.hidden;
  f.origen.required=listo&&clase==='transporte';f.destino.required=listo&&clase==='transporte';f.nombreLugar.required=listo&&rest&&(idea||decision==='nuevo');
  const etiqueta=lugar.querySelector('span');etiqueta.textContent=clase==='comida'?(m==='restaurante'?'Nombre del restaurante o bar':'Nombre del lugar (opcional)'):'Nombre del lugar o actividad (opcional)';
  cambiar(sub,'sub');cambiar(mod,'mod');
  conectar(sub,v=>{s=v;desplegados.sub=false;seleccionada=true;if(!existente&&clase==='transporte')f.reserva.value=['avion','ferry','tren'].includes(v)?'por-reservar':'';dibujar();});
  conectar(mod,v=>{if(m!==v){decision='';if(idea&&clase==='comida')s='';}m=v;desplegados.mod=false;seleccionada=true;dibujar();});
  autogenerar();
 };
 f.titulo.addEventListener('input',()=>{manual=true;});
 for(const k of ['nombreLugar','origen','destino','localidad'])f[k].addEventListener('input',autogenerar);
 dibujar();
 return {datos:()=>{
  if(!seleccionada&&!el.claseActividad&&!usaTituloAutomatico({claseActividad:clase}))return {};
  const d=estado();delete d.estado;
  if(clase!=='transporte'){delete d.origen;delete d.destino;if(clase==='comida'&&m==='casa')d.nombreLugar=null;}
  else{d.nombreLugar=null;d.medio=tipoActividad(clase).sub.find(x=>x.id===s)?.nombre||el.medio||null;}
  if(clase==='comida'&&m==='restaurante'&&decision==='pendiente')d.nombreLugar=null;
  if(referenciaModificada)Object.assign(d,referenciaRest||referenciaCatalogo(null));
  if(referenciaModificada&&!datosRestaurante&&clase==='comida'&&m==='restaurante')Object.assign(d,{lat:null,lng:null});
  if(datosRestaurante){Object.assign(d,coordenadas(datosRestaurante)||{lat:null,lng:null});d.recomendadoPor=textoFuentes(datosRestaurante)||null;}
  return d;
 },restaurante:()=>({decision,seleccion:datosRestaurante,nuevo:clase==='comida'&&m==='restaurante'&&decision==='nuevo'&&!idea&&(!el.nombreLugar||el.nombreLugar!==f.nombreLugar.value)}),aplicar(d){
  if(d.claseActividad&&tipoActividad(d.claseActividad)){clase=d.claseActividad;s=d.subtipoActividad||'';m=d.modalidadActividad||'';seleccionada=true;permitirAntiguo=true;}
  else if(d.tipo){clase=claseRegistro(d);s=d.tipo==='transporte'?medioTransporte(d)||'':'';m='';permitirAntiguo=true;}
  for(const k of ['nombreLugar','origen','destino','localidad'])if(k in d)f[k].value=d[k]||'';
  if(clase==='comida'&&m==='restaurante')decision=d.nombreLugar?'nuevo':d.localidad?'pendiente':'';
  if(d.titulo){f.titulo.value=d.titulo;manual=true;}
  desplegados={tipo:!clase,sub:!s,mod:!m};dibujar();
 }};
}
