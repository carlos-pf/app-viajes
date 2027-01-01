import {$,$$,esc,abrirHoja,cerrarHoja,aviso} from '../ui.js';
import {extraerJsonDeTexto,validarBoceto,convertirGomeraJson,prepararAltasBoceto} from '../importar.js';
import {FORMATO} from '../intercambio.js';
import {CATEGORIAS_ENLACE} from '../categorias-enlaces.js';
import {revisionDe,mismaRevision} from '../modelo.js';

function descargar(nombre,obj){
  const u=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=u;a.download=nombre;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
const nombresCampos={claseActividad:'Categoría',subtipoActividad:'Subtipo',modalidadActividad:'Modalidad',nombreLugar:'Nombre del lugar',localidad:'Localidad',zona:'Zona',region:'Región',fuentes:'Fuentes',cocina:'Tipo de cocina',precioOrientativo:'Precio orientativo',reservaRecomendada:'Reserva recomendada',reserva:'Reserva',descripcion:'Descripción',ubicacion:'Ubicación',lat:'Latitud',lng:'Longitud',notas:'Notas',recomendadoPor:'Recomendado por',enlaces:'Enlaces',titulo:'Título',fecha:'Fecha',fechaFin:'Fecha final',hora:'Hora',horaFin:'Hora final'};
function valorPrevia(valor,k){
 if(k==='enlaces'&&Array.isArray(valor))return valor.length?'<ul>'+valor.map(l=>`<li><strong>${esc(l?.etiqueta||'Enlace')}</strong> ${esc(CATEGORIAS_ENLACE.find(([id])=>id===l?.categoria)?.[1]||'')}<small class="ia-url">${esc(l?.url)}</small></li>`).join('')+'</ul>':'Sin enlaces';
 return '<span class="ia-texto">'+esc(valor==null||valor===''?'—':typeof valor==='object'?JSON.stringify(valor):valor)+'</span>';
}
/** Identificar el formato antes de cualquier operación: los ámbitos parciales nunca importan bocetos. */
export function interpretarRespuestaIA(texto,ambito){
  if(texto.length>1000000)throw Error('Texto demasiado largo.');
  const raw=extraerJsonDeTexto(texto);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Formato no reconocido.');
  if(raw.formato===FORMATO)return {tipo:'cambios',raw};
  if(ambito.tipo!=='viaje')throw Error('Para añadir un boceto, abre Editar con ChatGPT en el viaje completo.');
  if(raw.formato==='boceto-viaje'||(!raw.formato&&raw.viaje&&Array.isArray(raw.elementos)))return {tipo:'boceto',previa:validarBoceto(raw)};
  if(!raw.formato&&raw.viaje&&Array.isArray(raw.items))return {tipo:'boceto',previa:convertirGomeraJson(raw)};
  throw Error('Formato no reconocido. Usa una propuesta de cambios o un boceto de viaje.');
}

export function hojaIntercambio(ctx,ambitoInicial={tipo:'viaje',id:ctx.viaje.id}){
  const {viaje,elementos=[],jornadas=[],datos}=ctx;
  const opciones=[{tipo:'viaje',id:viaje.id,nombre:'Viaje completo'},
    ...viaje.etapas.map(e=>({tipo:'etapa',id:e.id,nombre:'Etapa · '+e.nombre})),
    ...jornadas.map((j,i)=>({tipo:'jornada',id:j.id,nombre:'Día · '+(j.nombre||i+1)})),
    ...(ambitoInicial.tipo==='dia'?[{tipo:'dia',id:ambitoInicial.id,nombre:'Día · '+ambitoInicial.id}]:[]),
    ...elementos.filter(e=>!e.entidad||e.entidad==='actividad'||e.entidad==='reserva').map(e=>({tipo:'actividad',id:e.id,nombre:'Actividad · '+e.titulo}))];
  const alcance=opciones.find(o=>o.tipo===ambitoInicial.tipo&&o.id===ambitoInicial.id);
  if(!alcance)return aviso('El registro no está disponible.');
  const ambito={tipo:alcance.tipo,id:alcance.id};
  const c=abrirHoja(`
    <h2 class="hoja-titulo">Editar con ChatGPT</h2>
    <section class="bloque">
      <h3>1. Exportar contexto</h3>
      <p class="suave">Contexto: <strong>${esc(alcance.nombre)}</strong></p>
      <label class="check"><input type="checkbox" data-detalle="descripcion"> Descripciones</label>
      <label class="check"><input type="checkbox" data-detalle="ubicacion"> Ubicaciones y coordenadas (si existen)</label>
      <label class="check"><input type="checkbox" data-detalle="enlaces"> Enlaces actuales</label>
      <label class="check"><input type="checkbox" data-detalle="notas"> Notas y recomendaciones</label>
      <label class="check"><input type="checkbox" data-detalle="reservas"> Incluir datos sensibles de reservas (solo consulta)</label>
      <p class="suave">Exporta solo si necesitas compartir el contexto actualizado. Puedes volver a utilizarlo en ChatGPT y generar nuevas propuestas. Marca el detalle que quieras compartir. La última opción incluye localizadores, proveedor e importes; déjala desmarcada si no los necesitas. No se incluyen documentos. Revisa siempre el contexto antes de compartirlo.</p>
      <button class="btn" type="button" id="exportarIA">Preparar contexto e instrucciones</button><div id="exportacionIA"></div>
      ${ambito.tipo==='viaje'?'<p class="suave">Si solo quieres incorporar ideas nuevas, puedes pedir a ChatGPT un boceto sin exportar tus datos.</p><button class="btn btn--fantasma btn--sm" type="button" id="instruccionesIdeas">Copiar instrucciones para añadir ideas</button>':''}
    </section>
    <section class="bloque">
      <h3>2. Importar propuesta</h3>
      <p class="suave">${ambito.tipo==='viaje'?'Pega o adjunta una propuesta de cambios o un boceto con nuevas ideas. No necesitas exportar antes.':'Pega o adjunta cualquier propuesta de cambios de este viaje, aunque la hayas generado desde otro día o actividad. No necesitas exportar antes.'}</p>
      <label class="campo"><span>Archivo JSON</span><input type="file" id="archivoIA" accept=".json,.txt,application/json,text/plain"></label>
      <label class="campo"><span>O pega el texto devuelto</span><textarea rows="6" id="textoIA"></textarea></label>
      <button class="btn btn--fantasma" type="button" id="revisarIA">Revisar cambios</button>
      <p id="errorIA" role="alert" class="suave ia-error"></p>
      <div id="previaIA" aria-live="polite"></div>
    </section>
    <section class="bloque"><h3>Historial de cambios</h3><div id="historialIA" aria-live="polite">Cargando…</div></section>
    <div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cerrar</button></div>`);
  const error=$('#errorIA',c),previa=$('#previaIA',c),texto=$('#textoIA',c);
  let propuesta=null, cambios=null, generacion=0, guardando=false;
  const fallo=e=>{error.textContent=e.message||'No se pudo completar.';error.scrollIntoView?.({block:'nearest'});};
  const limpiar=()=>{generacion++;propuesta=null;cambios=null;previa.innerHTML='';};
  const cargarHistorial=async()=>{
    const destino=$('#historialIA',c);
    try{
      const historial=await datos.listarIntercambios(viaje.id);
      const efectivos=historial.filter(t=>['aplicado','recuperado'].includes(t.estado));
      const etiqueta=t=>{
        const a=t.origenAmbito||t.ambito;
        if(a?.tipo==='dia')return 'Día '+a.id;
        return opciones.find(o=>o.tipo===a?.tipo&&o.id===a?.id)?.nombre||'Cambios del viaje';
      };
      destino.innerHTML=efectivos.map(t=>`<div class="mini"><span class="mini-texto"><strong>${esc(etiqueta(t))} · ${esc(t.estado==='aplicado'?'Aplicado':'Deshecho')}</strong><small>${esc(t.actualizado?new Date(t.actualizado).toLocaleString('es-ES'):'')} · ${t.historial?.length||0} cambios</small></span>${t.estado==='aplicado'?`<button class="btn btn--fantasma btn--sm" type="button" data-recuperar="${esc(t.intercambioId)}">Deshacer</button>`:''}</div>`).join('')||'<p class="suave">Aún no hay cambios aplicados.</p>';
      $$('[data-recuperar]',destino).forEach(b=>b.onclick=async()=>{
        if(!confirm('Se restaurarán los campos del intercambio si no hay cambios posteriores, incluidas reservas modificadas. El proveedor no recibirá cambios. Las altas se retirarán del plan, no se borrarán. ¿Continuar?'))return;
        b.disabled=true;error.textContent='';
        try{await datos.recuperarIntercambio(viaje.id,b.dataset.recuperar);aviso('Intercambio recuperado');await cargarHistorial();}catch(e){fallo(e);}finally{b.disabled=false;}
      });
    }catch(e){destino.textContent='No se pudo leer el historial.';fallo(e);}
  };
  $('#exportarIA',c).onclick=async()=>{
    const b=$('#exportarIA',c);b.disabled=true;error.textContent='';

    try{
      if($('[data-detalle=reservas]',c).checked&&!confirm('El contexto incluirá datos sensibles de reservas, como localizadores e importes. Compártelo solo donde confíes. ¿Continuar?'))return;
      const doc=await datos.exportarIntercambio(viaje.id,ambito,Object.fromEntries($$('[data-detalle]',c).map(x=>[x.dataset.detalle,x.checked])),false);
      const destino=$('#exportacionIA',c);
      destino.innerHTML=`<label class="campo"><span>Revisa el JSON antes de compartir</span><textarea rows="5" readonly>${esc(JSON.stringify(doc,null,2))}</textarea></label><div class="hoja-botones"><button class="btn btn--sm" type="button" id="descargarIA">Descargar JSON</button>${ambito.tipo!=='viaje'?'<button class="btn btn--fantasma btn--sm" type="button" id="copiarIA">Copiar instrucciones y contexto</button>':''}</div>${ambito.tipo==='viaje'?'<p class="suave">Para el viaje completo recomendamos descargar el archivo. Para copiar texto, abre un día o actividad.</p>':''}`;
      const copiar=$('#copiarIA',destino);
      if(copiar)copiar.onclick=async()=>{
        const campo=$('textarea',destino);
        try{await navigator.clipboard.writeText(campo.value);aviso('Instrucciones y contexto copiados');}
        catch{campo.focus();campo.select();aviso('Selecciona y copia el texto manualmente.');}
      };
      $('#descargarIA',destino).onclick=()=>descargar('viaje-contexto-'+doc.intercambioId+'.json',doc);
    }catch(e){fallo(e);}finally{b.disabled=false;}
  };
  const instrucciones=$('#instruccionesIdeas',c);
  if(instrucciones)instrucciones.onclick=async()=>{
    error.textContent='';
    try{
      const res=await fetch('plantillas/instrucciones-copilot.md');
      if(!res.ok)throw Error('No se pudieron cargar las instrucciones.');
      const txt=await res.text();
      await navigator.clipboard.writeText(txt+'\nPara un viaje ya creado: devuelve solamente las nuevas actividades o ideas, no repitas las existentes. Los datos del viaje y las etapas son contexto; no se modificarán.');
      aviso('Instrucciones copiadas');
    }catch(e){fallo(e);}
  };

  $('#archivoIA',c).onchange=async e=>{
    error.textContent='';limpiar();const n=generacion;
    const f=e.target.files[0];if(!f)return;if(f.size>1000000){error.textContent='Archivo demasiado grande (máximo 1 MB).';return;}
    try{const t=await f.text();if(n===generacion)texto.value=t;}catch(e){fallo(e);}
  };
  texto.oninput=limpiar;

  async function revisarAltas(boceto,n){
    const [actual,existentes]=await Promise.all([datos.getViaje(viaje.id),datos.getElementos(viaje.id)]);
    if(n!==generacion)return;
    const errores=boceto.avisos.filter(a=>a.tipo==='error');
    if(errores.length){previa.innerHTML=`<h4>Corrige el boceto</h4>${errores.map(a=>`<p role="alert">${esc(a.msg)}</p>`).join('')}`;return;}
    const {filas,omitidos,avisos}=prepararAltasBoceto(boceto,actual,existentes);
    const revision=revisionDe(actual);
    previa.innerHTML=`<h4>Vista previa · nuevas ideas y actividades</h4>
      <p class="suave">Se añadirán únicamente registros nuevos. No se modificarán las fechas, etapas ni actividades existentes del viaje.</p>
      ${omitidos?`<p class="suave">Duplicados omitidos: ${omitidos}.</p>`:''}
      ${[...boceto.avisos.map(a=>a.msg),...avisos].map(a=>`<p role="status">${esc(a)}</p>`).join('')}
      ${filas.map((x,i)=>`<label class="check ia-alta"><input type="checkbox" data-alta="${i}" checked><span><strong>${esc(x.titulo)}</strong><small>${esc([x.fecha||'Idea sin fecha',x.hora,actual.etapas.find(e=>e.id===x.etapaId)?.nombre].filter(Boolean).join(' · '))}</small></span></label>`).join('')||'<p class="suave">No hay elementos nuevos para añadir.</p>'}
      ${filas.length?'<button type="button" class="btn" id="aplicarAltas">Añadir selección</button>':''}`;
    const aplicar=$('#aplicarAltas',previa);
    if(!aplicar)return;
    aplicar.onclick=async()=>{
      if(n!==generacion)return;
      const seleccion=$$('[data-alta]:checked',previa).map(x=>filas[Number(x.dataset.alta)]);
      if(!seleccion.length){error.textContent='Selecciona al menos un registro.';return;}
      aplicar.disabled=true;error.textContent='';
      try{
        const [v,els]=await Promise.all([datos.getViaje(viaje.id),datos.getElementos(viaje.id)]);
        if(n!==generacion)return;
        if(!v||!mismaRevision(v,revision))throw Error('El viaje ha cambiado. Revisa de nuevo el boceto.');
        // Volver a comprobar duplicados sin reinterpretar las filas ya revisadas.
        const claves=new Set(els.map(e=>JSON.stringify([e.titulo,e.fecha||null])));
        const nuevas=seleccion.filter(e=>!claves.has(JSON.stringify([e.titulo,e.fecha||null])));
        if(nuevas.length!==seleccion.length)throw Error('Han aparecido duplicados. Revisa de nuevo el boceto.');
        await datos.saveElementosBatch(viaje.id,nuevas);
        if(n===generacion){limpiar();previa.textContent=nuevas.length+' elementos añadidos.';}
        aviso(nuevas.length+' elementos añadidos');
      }catch(e){fallo(e);aplicar.disabled=false;}
    };
  }
  $('#revisarIA',c).onclick=async()=>{
    if(guardando)return;limpiar();error.textContent='';const b=$('#revisarIA',c),n=generacion;b.disabled=true;
    try{
      const respuesta=interpretarRespuestaIA(texto.value,ambito);
      if(respuesta.tipo==='boceto'){await revisarAltas(respuesta.previa,n);return;}
      const raw=respuesta.raw;
      const revision=await datos.revisarImportacionIA(viaje.id,raw,ambito);
      if(n!==generacion)return;
      if(revision.repetido){previa.textContent='Esta propuesta ya está aplicada. No se repetirán los cambios.';return;}
      propuesta=revision;cambios=revision.cambios;
      previa.innerHTML=`<h4>Vista previa · ${cambios.length} cambios</h4><p>Estos cambios se comparan con los datos actuales del viaje. Revisa todos los registros, aunque sean de otros días. Se guardarán juntos al confirmar.</p>
        ${revision.exportacionAnterior?'<p class="suave">La propuesta procede de una exportación anterior. Revisa los valores actuales, especialmente los enlaces que puedan sustituirse.</p>':''}
        <div class="hoja-botones"><button type="button" class="btn btn--fantasma btn--sm" id="iaTodos">Seleccionar todos</button><button type="button" class="btn btn--fantasma btn--sm" id="iaNinguno">Quitar selección</button></div>
        ${cambios.map((x,i)=>`<div class="bloque ia-fila"><label class="check"><input type="checkbox" data-ia-op="${i}" checked><strong>${esc(x.alta?'Añadir · '+(x.titulo||x.id):x.despues.titulo||x.titulo||x.tipo+' · '+x.id)}</strong></label><details ${cambios.length<=5?'open':''}><summary>Ver ${Object.keys(x.despues).length} campos${x.reserva?' · reserva confirmada':''}</summary>
        ${Object.keys(x.despues).map(k=>`<div class="ia-cambio"><strong>${esc(nombresCampos[k]||k)}</strong><small>Antes</small>${valorPrevia(x.antes[k],k)}<small>Propuesta</small>${valorPrevia(x.despues[k],k)}</div>`).join('')}${(x.avisos||[]).map(a=>`<p role="status">${esc(a)}</p>`).join('')}</details></div>`).join('')}
        <button type="button" class="btn" id="aplicarIA">Confirmar selección</button>`;
      $('#iaTodos',previa).onclick=()=>$$('[data-ia-op]',previa).forEach(b=>b.checked=true);
      $('#iaNinguno',previa).onclick=()=>$$('[data-ia-op]',previa).forEach(b=>b.checked=false);
      $('#aplicarIA',previa).onclick=async()=>{
        if(guardando||n!==generacion||!propuesta||!cambios)return;
        const seleccion=$$('[data-ia-op]:checked',previa).map(x=>Number(x.dataset.iaOp));
        if(!seleccion.length){error.textContent='Selecciona al menos un cambio.';return;}
        if(seleccion.some(i=>cambios[i].reserva)&&!confirm('La selección incluye reservas confirmadas o compromisos fijos. Solo se modificará la información de la agenda. ¿Continuar?'))return;
        const btn=$('#aplicarIA',previa),revisar=$('#revisarIA',c),archivo=$('#archivoIA',c);
        guardando=true;btn.disabled=revisar.disabled=texto.disabled=archivo.disabled=true;error.textContent='';
        btn.textContent='Guardando…';
        try{
          const res=await datos.aplicarImportacionIA(viaje.id,propuesta,seleccion);
          const mensaje=res.repetido?'Esta propuesta ya estaba aplicada.':seleccion.length===1?'Cambio guardado correctamente':seleccion.length+' cambios guardados correctamente';
          // No cerrar otra ficha si el usuario salió mientras se guardaba.
          if(n===generacion&&$('#textoIA',c)===texto){limpiar();texto.value='';cerrarHoja();}
          aviso(mensaje);
        }catch(e){fallo(e);btn.textContent='Confirmar selección';}
        finally{guardando=false;btn.disabled=revisar.disabled=texto.disabled=archivo.disabled=false;}
      };
    }catch(e){if(n===generacion){limpiar();fallo(e);}}finally{b.disabled=false;}
  };
  cargarHistorial();
}
