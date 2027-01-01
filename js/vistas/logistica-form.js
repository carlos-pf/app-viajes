import {TIPOS_ALOJAMIENTO,tipoActividad,medioTransporte,grupoLogistica,tituloAutomatico,descripcionUnificada,tituloVisible} from '../clasificacion-actividad.js';
import {selectorVisual} from '../form-actividad.js';
import {bloqueEnlacesInteres,editarEnlacesInteres} from './enlaces-interes.js';
import {$,$$,esc,abrirHoja,cerrarHoja,aviso,distintivoReserva,enlacesHtml} from '../ui.js';
import {icono,iconoElemento} from '../iconos.js';
import {revisionDe} from '../modelo.js';
import {extraerJsonDeTexto} from '../importar.js';
import {prepararLogistica,cambioReservaProtegido,validarImportacionLogistica} from '../logistica.js';
import {urlSegura} from '../biblioteca.js';
import {formatoFecha,formatoEuros} from '../calculos.js';
import {verRegistro} from './editar-registro.js';
import {editorEnlacesHtml,montarEditorEnlaces,leerEditorEnlaces} from '../enlaces-form.js';
import {hojaElemento,vincularRango} from '../hojas.js';

 const tipos=[['transporte','Transportes'],['alojamiento','Alojamientos'],['coche','Vehículos de alquiler'],['comida','Restaurantes'],['entrada','Entradas y reservas'],['otro','Otras reservas']];
 const opts=(arr,s)=>arr.map(([k,t])=>`<option value="${esc(k)}" ${k===s?'selected':''}>${esc(t)}</option>`).join('');
 const checks=(name,arr,seleccion=[])=>arr.map(([id,n])=>`<label class="check"><input type="checkbox" name="${name}" value="${esc(id)}" ${seleccion.includes(id)?'checked':''}> ${esc(n)}</label>`).join('')||'<p class="suave">Sin registros disponibles.</p>';
 function hojaLogistica(ctx,raw={entidad:'reserva',tipo:'transporte'}){
  const {viaje,elementos=[],jornadas=[],logistica=[]}=ctx;
  const previo=raw.id?[...elementos,...logistica].find(e=>e.id===raw.id)||raw:null;
  const tipo=raw.entidad,res=tipo==='reserva',doc=tipo==='documento';
  const actividad=elementos.filter(e=>!e.entidad||e.entidad==='actividad').map(e=>[e.id,e.titulo]);
  const reservas=elementos.filter(e=>e.entidad==='reserva'||((!e.entidad||e.entidad==='actividad')&&(['transporte','coche','alojamiento'].includes(e.tipo)||!!e.reserva))).map(e=>[e.id,e.titulo]);
  const c=abrirHoja(`<h2 class="hoja-titulo">${previo?'Editar':'Nuevo'} ${res?'reserva':doc?'documento':'preparativo'}</h2><form id="formLog" class="form form-logistica">
   <label class="campo" id="logNombre"><span>Nombre ${doc?'(opcional)':''}</span><input name="titulo" ${doc?'':'required'} value="${esc(raw.titulo||'')}"></label>
   ${res?`<div class="fila2"><label class="campo"><span>Tipo</span><select name="tipo">${opts(tipos,raw.tipo)}</select></label><label class="campo"><span>Contratación</span><select name="contratacion">${opts([['pendiente','Pendiente'],['contratada','Contratada'],['cancelada','Cancelada']],raw.contratacion)}</select></label></div>
   <div id="logTipoAlojamiento" ${raw.tipo==='alojamiento'?'':'hidden'}><fieldset><legend>Tipo de alojamiento</legend>${selectorVisual(TIPOS_ALOJAMIENTO,raw.tipoAlojamiento||'','Tipo de alojamiento')}</fieldset><input type="hidden" name="tipoAlojamiento" value="${esc(raw.tipoAlojamiento||'')}"></div>
   <div id="logMedio" ${raw.tipo==='transporte'?'':'hidden'}><fieldset class="grupo-form"><legend>Medio de transporte</legend>${selectorVisual(tipoActividad('transporte').sub.filter(x=>x.id!=='coche'),medioTransporte(raw)||'','Medio de transporte')}</fieldset><input type="hidden" name="medio" value="${esc(medioTransporte(raw)||raw.medio||'')}"><label class="campo"><span>Desde</span><input name="origen" value="${esc(raw.origen||'')}"></label><label class="campo"><span>Hasta</span><input name="destino" value="${esc(raw.destino||'')}"></label></div>
   <div id="logComida" ${raw.tipo==='comida'?'':'hidden'}><fieldset class="grupo-form"><legend>Momento del día</legend>${selectorVisual(tipoActividad('comida').sub,raw.subtipoActividad||'','Momento del día')}</fieldset><fieldset class="grupo-form"><legend>Dónde comer</legend>${selectorVisual(tipoActividad('comida').mod,raw.modalidadActividad||'','Dónde comer')}</fieldset><input type="hidden" name="subtipoActividad" value="${esc(raw.subtipoActividad||'')}"><input type="hidden" name="modalidadActividad" value="${esc(raw.modalidadActividad||'')}"><label class="campo" id="logLugarComida"><span>Nombre del restaurante o lugar (opcional)</span><input name="nombreLugar" maxlength="200" value="${esc(raw.nombreLugar||'')}"></label></div>
   <div class="fila2"><label class="campo"><span>Pago (opcional)</span><select name="pago">${opts([['','Sin indicar'],['pendiente','Pendiente'],['pagado','Pagado']],raw.pago||'')}</select></label></div>
   <div class="fila2"><label class="campo"><span>Proveedor</span><input name="proveedor" value="${esc(raw.proveedor||'')}"></label><label class="campo"><span>Localizador privado</span><input name="localizador" value="${esc(raw.localizador||'')}"></label></div>
   <div class="fila2"><label class="campo"><span>Fecha inicial</span><input type="date" name="fecha" value="${esc(raw.fecha||'')}"></label><label class="campo"><span>Fecha final</span><input type="date" name="fechaFin" value="${esc(raw.fechaFin||'')}"></label></div>
   <div class="fila2"><label class="campo"><span>Hora inicial</span><input type="time" name="hora" value="${esc(raw.hora||'')}"></label><label class="campo"><span>Hora final</span><input type="time" name="horaFin" value="${esc(raw.horaFin||'')}"></label></div>
   <label class="campo"><span>Ubicación</span><input name="ubicacion" value="${esc(raw.ubicacion||'')}"></label>
   <div class="fila2"><label class="campo"><span>Coste real (${esc(viaje.moneda||'EUR')}, opcional)</span><input type="number" step=".01" min="0" name="costeReal" value="${esc(raw.costeReal??'')}"></label><label class="campo"><span>Por</span><select name="unidadCoste">${opts([['total','Grupo'],['pp','Persona']],raw.unidadCoste||'total')}</select></label></div>
   <label class="check"><input type="checkbox" name="cubrirCoste" ${raw.cubrirCoste?'checked':''}> El coste de esta reserva cubre el de las actividades vinculadas</label>
   ${editorEnlacesHtml(raw.enlaces)}`:doc?`<label class="campo"><span>Enlace privado</span><input name="url" type="url" value="${esc(raw.url||'')}"></label><label class="campo"><span>Contenido o referencia</span><textarea name="contenido" rows="5">${esc(raw.contenido||'')}</textarea></label><p class="suave">No se suben archivos binarios. Los enlaces requieren el permiso correspondiente del proveedor.</p>`:`<div class="fila2"><label class="campo"><span>Fecha límite</span><input type="date" name="fechaLimite" value="${esc(raw.fechaLimite||'')}"></label><label class="campo"><span>Responsable</span><input name="responsable" value="${esc(raw.responsable||'')}"></label></div><label class="check"><input name="completado" type="checkbox" ${raw.estado==='completado'?'checked':''}> Completado</label>`}
   ${doc?'':`<label class="campo"><span>Descripción</span><textarea name="descripcion" rows="4">${esc(descripcionUnificada(raw))}</textarea></label>`}
   <details><summary>Vincular actividades, días y etapas</summary><fieldset><legend>Actividades</legend>${checks('actividadIds',actividad,raw.actividadIds)}</fieldset><fieldset><legend>Días</legend>${checks('jornadaIds',jornadas.map((j,i)=>[j.id,j.nombre||'Día '+(i+1)]),raw.jornadaIds)}</fieldset><fieldset><legend>Etapas</legend>${checks('etapaIds',(viaje.etapas||[]).map(e=>[e.id,e.nombre]),raw.etapaIds)}</fieldset>${res?'':`<fieldset><legend>Reservas</legend>${checks('reservaIds',reservas,raw.reservaIds)}</fieldset>`}</details>
   ${res?'<p class="suave">Editar aquí no contrata, modifica ni cancela nada con el proveedor.</p>':''}<p role="alert" id="logError"></p><div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button>${res&&previo?'<button type="button" class="btn btn--fantasma" id="logIA">ChatGPT</button>':''}<button type="submit" class="btn">Guardar</button></div></form>`);
  const ia=$('#logIA',c);if(ia)ia.onclick=async()=>{const {hojaIntercambio}=await import('./viaje-intercambio.js');hojaIntercambio(ctx,{tipo:'actividad',id:raw.id});};
  const form=$('#formLog',c);const editor=res?montarEditorEnlaces(form):null;if(res){
   vincularRango(form.elements.fecha,form.elements.fechaFin);
   const tipo=form.elements.tipo,a=$('#logTipoAlojamiento',c),m=$('#logMedio',c),comida=$('#logComida',c),nombre=$('#logNombre',c),lugar=$('#logLugarComida',c),f=form.elements;
   const actualizar=()=>{
    a.hidden=tipo.value!=='alojamiento';m.hidden=tipo.value!=='transporte';comida.hidden=tipo.value!=='comida';
    const automatico=['transporte','comida'].includes(tipo.value);nombre.hidden=automatico;f.titulo.required=!automatico;
    f.origen.required=f.destino.required=tipo.value==='transporte';lugar.hidden=f.modalidadActividad.value==='casa';
    if(automatico)f.titulo.value=tituloAutomatico({tipo:tipo.value,medio:f.medio.value,origen:f.origen.value,destino:f.destino.value,subtipoActividad:f.subtipoActividad.value,modalidadActividad:f.modalidadActividad.value,nombreLugar:f.nombreLugar.value});
   };
   tipo.onchange=()=>{f.titulo.value='';actualizar();};actualizar();
   for(const campo of ['origen','destino','nombreLugar'])f[campo].oninput=actualizar;
   for(const [panel,campo] of [[a,'tipoAlojamiento'],[m,'medio']])$$('[data-op]',panel).forEach(b=>b.onclick=()=>{f[campo].value=b.dataset.op;$$('[data-op]',panel).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));actualizar();});
   for(const [i,campo] of ['subtipoActividad','modalidadActividad'].entries()){const panel=comida.querySelectorAll('fieldset')[i];$$('[data-op]',panel).forEach(b=>b.onclick=()=>{f[campo].value=b.dataset.op;$$('[data-op]',panel).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));actualizar();});}

  }
  form.onsubmit=async ev=>{ev.preventDefault();const f=new FormData(form),btn=form.querySelector('[type=submit]');btn.disabled=true;const error=$('#logError',c);error.textContent='';
   try{
    const row={...raw,...Object.fromEntries(f),actividadIds:f.getAll('actividadIds'),jornadaIds:f.getAll('jornadaIds'),etapaIds:f.getAll('etapaIds'),reservaIds:f.getAll('reservaIds')};
    if(res){if(row.tipo==='transporte'&&!medioTransporte({medio:row.medio}))throw Error('Selecciona el medio de transporte.');
     if(['transporte','comida'].includes(row.tipo)){row.claseActividad=row.tipo;if(row.tipo==='transporte'){row.subtipoActividad=medioTransporte({medio:row.medio});row.modalidadActividad=null;row.nombreLugar=null;}else if(row.modalidadActividad==='casa')row.nombreLugar=null;row.titulo=tituloAutomatico(row);if(!row.titulo)throw Error('Completa los datos de la actividad.');if(row.titulo.length>200)throw Error('Acorta los nombres de los lugares.');}
     if(!['transporte','comida'].includes(row.tipo)){row.claseActividad=null;row.subtipoActividad=null;row.modalidadActividad=null;row.nombreLugar=null;}row.notas=null;row.fijo=!!raw.fijo;row.cubrirCoste=!!f.get('cubrirCoste');row.enlaces=leerEditorEnlaces(editor);if(!row.enlaces)return;}
    if(!res&&!doc)row.estado=f.get('completado')?'completado':'pendiente';
    const normal=prepararLogistica(row);
    const cambio=cambioReservaProtegido(previo,normal);
    if(previo&&(previo.fijo||previo.reserva==='reservado'||previo.contratacion==='contratada')&&!confirm('Esta reserva fija cambia. No se realizará ninguna acción con el proveedor. ¿Guardar la modificación de la agenda?'))return;
    await ctx.datos.guardarLogistica(viaje.id,{...normal,id:raw.id},previo?revisionDe(previo):null,cambio);
    cerrarHoja();aviso('Guardado');
   }catch(e){error.textContent=e.message;}finally{btn.disabled=false;}
  };
 }
 function tarjetaReserva(r,viaje){
  const fecha=r.fecha?formatoFecha(r.fecha,{day:'numeric',month:'short'}):'Sin fecha';
  const fin=r.fechaFin?' → '+formatoFecha(r.fechaFin,{day:'numeric',month:'short'}):'';
  const precio=r.costeReal==null?'Coste sin indicar':formatoEuros(r.costeReal,viaje.moneda)+(r.unidadCoste==='pp'?' por persona':' grupo');
  return `<article class="logi"><button class="registro-fila" type="button" data-ver-res="${esc(r.id)}"><span class="fila-icono">${icono(iconoElemento(r))}</span><span class="registro-texto"><strong class="logi-fecha">${esc(fecha+fin+(r.hora?' · '+r.hora:''))}</strong><strong>${esc(tituloVisible(r))}</strong>${distintivoReserva(r)}</span><span class="registro-precio">${r.costeReal==null?'':esc(precio)}</span>${icono('adelante')}</button></article>`;
 }
 function pintarLogistica(cont,ctx,tarjetaLegada){
  const {viaje,elementos,logistica=[]}=ctx;
  const cronologico=(a,b)=>((a.fecha||a.fechaLimite||'9999-12-31')+' '+(a.hora||'99:99')).localeCompare((b.fecha||b.fechaLimite||'9999-12-31')+' '+(b.hora||'99:99'));
  const activas=elementos.filter(e=>grupoLogistica(e));
  const canceladas=elementos.filter(e=>e.entidad==='reserva'&&e.contratacion==='cancelada');
  const docs=logistica.filter(e=>e.entidad==='documento'),preps=logistica.filter(e=>e.entidad==='preparativo');
  const bloque=(titulo,entidad,registros)=>`<section class="bloque"><h2 class="bloque-titulo">${icono(entidad==='documento'?'documento':'check')}${titulo}<button class="btn-texto" type="button" data-nuevo-log="${entidad}">Añadir</button></h2>${registros.length?registros.slice().sort(cronologico).map(r=>`<article class="bloque bloque--plano"><h3>${esc(r.titulo)}</h3>${r.entidad==='documento'?`${r.url&&urlSegura(r.url)?`<a class="chip-enlace" href="${esc(urlSegura(r.url))}" target="_blank" rel="noopener noreferrer">Abrir documento</a>`:''}${r.contenido?`<p>${esc(r.contenido)}</p>`:''}`:`<p>${r.estado==='completado'?'Completado':'Pendiente'} ${r.fechaLimite?'· '+esc(r.fechaLimite):''} ${esc(r.responsable||'')}</p><p>${esc(r.descripcion||'')}</p>`}<div class="hoja-botones"><button type="button" class="btn btn--fantasma btn--sm" data-edit-log="${esc(r.id)}">Editar</button>${r.entidad==='preparativo'&&r.estado!=='archivado'?`<button type="button" class="btn btn--sm" data-toggle-log="${esc(r.id)}">${r.estado==='completado'?'Reabrir':'Completar'}</button>`:''}<button type="button" class="btn btn--fantasma btn--sm" data-arch-log="${esc(r.id)}">${r.estado==='archivado'?'Restaurar':'Archivar'}</button></div></article>`).join(''):'<p class="fila-vacia">Sin registros. Usa Añadir para crear uno.</p>'}</section>`;
  const tarjetas=rs=>rs.slice().sort(cronologico).map(e=>e.entidad==='reserva'?tarjetaReserva(e,viaje):tarjetaLegada(e,viaje)).join('');
  const gruposTransporte=rs=>[...tipoActividad('transporte').sub.filter(x=>x.id!=='coche'),{id:'sin-clasificar',nombre:'Sin clasificar',icono:'ruta'}].map(t=>{
   const lista=rs.filter(e=>(medioTransporte(e)||'sin-clasificar')===t.id);
   return lista.length?'<h3 class="logistica-subtipo">'+icono(t.icono)+' '+esc(t.nombre)+'</h3>'+tarjetas(lista):'';
  }).join('')+tarjetas(rs.filter(e=>medioTransporte(e)==='coche'));
  // Mantener los preparativos existentes accesibles, pero sin bloque ni alta permanente.
  cont.innerHTML='<button class="btn btn--fantasma" id="logImportar" type="button">Importar propuestas de ChatGPT</button>'+tipos.map(([tipo,n])=>{
   const r=activas.filter(e=>grupoLogistica(e)===tipo);
   return '<section class="bloque"><h2 class="bloque-titulo">'+icono(iconoElemento({tipo}))+n+'<button class="btn-texto" type="button" data-new-res="'+tipo+'">Añadir</button></h2>'+(r.length?(tipo==='transporte'?gruposTransporte(r):tarjetas(r)):'<p class="fila-vacia">Sin registros. Usa Añadir para crear uno.</p>')+'</section>';
  }).join('')+bloque('Documentación','documento',docs.filter(x=>x.estado!=='archivado'))+bloqueEnlacesInteres(viaje)+
   '<details class="bloque"><summary>Cancelados y archivados'+(preps.length?' · Registros antiguos':'')+'</summary>'+tarjetas(canceladas)+bloque('Documentos archivados','documento',docs.filter(e=>e.estado==='archivado'))+(preps.length?bloque('Preparativos anteriores','preparativo',preps).replace(/<button[^>]*data-nuevo-log="preparativo"[^>]*>Añadir<\/button>/,''):'')+'</details>';
  const editarInteres=$('#editarEnlacesInteres',cont);if(editarInteres)editarInteres.onclick=()=>editarEnlacesInteres(ctx);
  $('#logImportar',cont).onclick=()=>hojaImportarLogistica(ctx);
  $$('[data-new-res]',cont).forEach(b=>b.onclick=()=>hojaLogistica(ctx,{entidad:'reserva',tipo:b.dataset.newRes}));
  $$('[data-ver-res]',cont).forEach(b=>b.onclick=()=>verRegistro(ctx,elementos.find(e=>e.id===b.dataset.verRes)));
  $$('[data-edit-res]',cont).forEach(b=>b.onclick=()=>hojaLogistica(ctx,elementos.find(e=>e.id===b.dataset.editRes)));
  $$('.logi[data-id]',cont).forEach(card=>{const b=$('[data-accion="editar"]',card);if(b)b.onclick=()=>hojaElemento(ctx,elementos.find(e=>e.id===card.dataset.id));const ver=$('[data-accion="ver"]',card);if(ver)ver.onclick=()=>verRegistro(ctx,elementos.find(e=>e.id===card.dataset.id));});
  $$('[data-nuevo-log]',cont).forEach(b=>b.onclick=()=>hojaLogistica(ctx,{entidad:b.dataset.nuevoLog}));
  $$('[data-edit-log]',cont).forEach(b=>b.onclick=()=>hojaLogistica(ctx,logistica.find(e=>e.id===b.dataset.editLog)));
  const cambiar=async(b,r,estado)=>{b.disabled=true;try{await ctx.datos.guardarLogistica(viaje.id,{...r,estado},revisionDe(r));aviso('Guardado');}catch(e){aviso(e.message);}finally{b.disabled=false;}};
  $$('[data-toggle-log]',cont).forEach(b=>b.onclick=()=>{const r=logistica.find(e=>e.id===b.dataset.toggleLog);cambiar(b,r,r.estado==='completado'?'pendiente':'completado');});
  $$('[data-arch-log]',cont).forEach(b=>b.onclick=()=>{const r=logistica.find(e=>e.id===b.dataset.archLog);cambiar(b,r,r.estado==='archivado'?(r.entidad==='documento'?'activo':'pendiente'):'archivado');});
 }

export {hojaLogistica,pintarLogistica};


 function hojaImportarLogistica(ctx){
  const instrucciones='Extrae reservas y documentos de un material que yo aporte. No inventes datos ni incluyas localizadores, billetes, QR, credenciales, datos de pago ni información personal. Devuelve únicamente JSON con formato: '+JSON.stringify({formato:'logistica-propuestas-v1',registros:[{entidad:'reserva',titulo:'Nombre',tipo:'transporte',fecha:null,fechaFin:null,proveedor:'',costeReal:null}]},null,2)+'. Tipos de reserva: transporte, alojamiento, coche (alquiler), comida (restaurante que requiera reserva), entrada u otro. Las reservas se crearán como pendientes y se revisarán manualmente.';
  const c=abrirHoja(`<h2 class="hoja-titulo">Extraer información con ChatGPT</h2><label class="campo"><span>Instrucciones para usar con el material que decidas compartir</span><textarea rows="7" readonly>${esc(instrucciones)}</textarea></label><p class="suave">Copia las instrucciones y añade tu propio material. No se envían automáticamente datos del viaje.</p><label class="campo"><span>Respuesta JSON o texto</span><textarea id="logJson" rows="7"></textarea></label><label class="campo"><span>O archivo JSON</span><input id="logArchivo" type="file" accept=".json,.txt"></label><button class="btn" type="button" id="logVista">Revisar</button><div id="logPrevia"></div><p role="alert" id="logImpError"></p>`);
  const entrada=$('#logJson',c),previa=$('#logPrevia',c),err=$('#logImpError',c);let rows=[];
  entrada.oninput=()=>{rows=[];previa.innerHTML='';};
  $('#logArchivo',c).onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>1000000){err.textContent='Archivo demasiado grande.';return;}try{entrada.value=await f.text();entrada.oninput();}catch(e){err.textContent=e.message;}};
  $('#logVista',c).onclick=()=>{try{err.textContent='';previa.innerHTML='';if(entrada.value.length>1000000)throw Error('Texto demasiado largo.');rows=validarImportacionLogistica(extraerJsonDeTexto(entrada.value));previa.innerHTML=rows.map((r,i)=>`<section class="bloque"><label class="check"><input type="checkbox" data-log-import="${i}" checked><strong>${esc(r.titulo)}</strong></label><pre>${esc(JSON.stringify(r,null,2))}</pre></section>`).join('')+'<button type="button" class="btn" id="logAplicar">Confirmar altas</button>';
    $('#logAplicar',previa).onclick=async()=>{const b=$('#logAplicar',previa);b.disabled=true;try{const sel=$$('[data-log-import]:checked',previa).map(x=>rows[Number(x.dataset.logImport)]);const res=await ctx.datos.importarLogistica(ctx.viaje.id,sel);cerrarHoja();aviso(res.repetido?'Importación ya realizada':'Registros guardados');}catch(e){err.textContent=e.message;b.disabled=false;}};
   }catch(e){err.textContent=e.message;}};
 }
