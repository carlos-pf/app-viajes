import {$,$$,esc,abrirHoja,cerrarHoja,aviso} from '../ui.js';
import {extraerJsonDeTexto} from '../importar.js';

function descargar(nombre,obj){
  const u=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=u;a.download=nombre;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
export function hojaIntercambio(ctx,ambitoInicial={tipo:'viaje',id:ctx.viaje.id}){
  const {viaje,elementos=[],jornadas=[],datos}=ctx;
  const opciones=[{tipo:'viaje',id:viaje.id,nombre:'Viaje completo'},
    ...viaje.etapas.map(e=>({tipo:'etapa',id:e.id,nombre:'Etapa · '+e.nombre})),
    ...jornadas.map((j,i)=>({tipo:'jornada',id:j.id,nombre:'Día · '+(j.nombre||i+1)})),
    ...elementos.filter(e=>!e.entidad||e.entidad==='actividad').map(e=>({tipo:'actividad',id:e.id,nombre:'Actividad · '+e.titulo}))];
  const alcance=opciones.find(o=>o.tipo===ambitoInicial.tipo&&o.id===ambitoInicial.id);
  if(!alcance)return aviso('El registro no está disponible.');
  const ambito={tipo:alcance.tipo,id:alcance.id};
  const c=abrirHoja(`
    <h2 class="hoja-titulo">Intercambiar con ChatGPT</h2>
    <section class="bloque">
      <h3>1. Exportar contexto</h3>
      <p class="suave">Contexto: <strong>${esc(alcance.nombre)}</strong></p>
      <label class="check"><input type="checkbox" id="detalle"> Incluir descripciones y ubicaciones (pueden contener información privada)</label>
      <p class="suave">El archivo incluye títulos, fechas y estructura del ámbito. No incluye notas privadas, localizadores, documentos, enlaces ni datos de pago. Revisa antes de compartirlo.</p>
      <button class="btn" type="button" id="exportarIA">Preparar archivo</button><div id="exportacionIA"></div>
    </section>
    <section class="bloque">
      <h3>2. Importar propuesta</h3>
      <label class="campo"><span>Archivo JSON</span><input type="file" id="archivoIA" accept=".json,.txt,application/json,text/plain"></label>
      <label class="campo"><span>O pega el texto devuelto</span><textarea rows="6" id="textoIA"></textarea></label>
      <button class="btn btn--fantasma" type="button" id="revisarIA">Revisar cambios</button>
      <div id="previaIA" aria-live="polite"></div>
    </section>
    <section class="bloque"><h3>Historial de intercambios</h3><div id="historialIA" aria-live="polite">Cargando…</div></section>
    <p id="errorIA" role="alert" class="suave"></p>
    <div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cerrar</button></div>`);
  const error=$('#errorIA',c),previa=$('#previaIA',c),texto=$('#textoIA',c);
  let propuesta=null, cambios=null;
  const fallo=e=>error.textContent=e.message||'No se pudo completar.';
  const limpiar=()=>{propuesta=null;cambios=null;previa.innerHTML='';};
  const cargarHistorial=async()=>{
    const destino=$('#historialIA',c);
    try{
      const historial=await datos.listarIntercambios(viaje.id);
      destino.innerHTML=historial.filter(t=>t.ambito?.tipo===ambito.tipo&&t.ambito?.id===ambito.id).map(t=>`<div class="mini"><span class="mini-texto"><strong>${esc(t.ambito?.tipo||'Viaje')} · ${esc(t.estado)}</strong><small>${esc(t.actualizado||'')} · ${t.historial?.length||0} cambios</small></span>${t.estado==='aplicado'?`<button class="btn btn--fantasma btn--sm" type="button" data-recuperar="${esc(t.intercambioId)}">Recuperar</button>`:''}</div>`).join('')||'<p class="suave">Aún no hay intercambios.</p>';
      $$('[data-recuperar]',destino).forEach(b=>b.onclick=async()=>{
        if(!confirm('Se restaurarán los campos del intercambio si no hay cambios posteriores. Las altas se retirarán del plan, no se borrarán. ¿Continuar?'))return;
        b.disabled=true;error.textContent='';
        try{await datos.recuperarIntercambio(viaje.id,b.dataset.recuperar,ambito);aviso('Intercambio recuperado');await cargarHistorial();}catch(e){fallo(e);}finally{b.disabled=false;}
      });
    }catch(e){destino.textContent='No se pudo leer el historial.';fallo(e);}
  };
  $('#exportarIA',c).onclick=async()=>{
    const b=$('#exportarIA',c);b.disabled=true;error.textContent='';

    try{
      const doc=await datos.exportarIntercambio(viaje.id,ambito,$('#detalle',c).checked);
      const destino=$('#exportacionIA',c);
      destino.innerHTML=`<label class="campo"><span>Revisa el JSON antes de compartir</span><textarea rows="5" readonly>${esc(JSON.stringify(doc,null,2))}</textarea></label><button class="btn btn--sm" type="button" id="descargarIA">Descargar JSON</button>`;
      $('#descargarIA',destino).onclick=()=>descargar('viaje-contexto-'+doc.intercambioId+'.json',doc);
      await cargarHistorial();
    }catch(e){fallo(e);}finally{b.disabled=false;}
  };
  $('#archivoIA',c).onchange=async e=>{
    error.textContent='';limpiar();
    const f=e.target.files[0];if(!f)return;if(f.size>1000000){error.textContent='Archivo demasiado grande (máximo 1 MB).';return;}
    try{texto.value=await f.text();}catch(e){fallo(e);}
  };
  texto.oninput=limpiar;
  $('#revisarIA',c).onclick=async()=>{
    limpiar();error.textContent='';const b=$('#revisarIA',c);b.disabled=true;
    try{
      if(texto.value.length>1000000)throw Error('Texto demasiado largo.');
      propuesta=extraerJsonDeTexto(texto.value);
      cambios=await datos.revisarIntercambio(viaje.id,propuesta,ambito);
      previa.innerHTML=`<h4>Vista previa</h4><p>Selecciona las operaciones independientes. Se guardarán juntas, únicamente si las versiones siguen vigentes.</p>
        ${cambios.map((x,i)=>`<details class="bloque" open><summary>${esc(x.alta?'Alta':x.tipo+' · '+x.id)}</summary><label class="check"><input type="checkbox" data-ia-op="${i}" checked> Aplicar cambio</label>
        ${Object.keys(x.despues).map(k=>`<p><strong>${esc(k)}</strong>: ${esc(JSON.stringify(x.antes[k]??null))} → ${esc(JSON.stringify(x.despues[k]))}</p>`).join('')}${(x.avisos||[]).map(a=>`<p role="status">${esc(a)}</p>`).join('')}</details>`).join('')}
        <button type="button" class="btn" id="aplicarIA">Confirmar selección</button>`;
      $('#aplicarIA',previa).onclick=async()=>{
        const seleccion=$$('[data-ia-op]:checked',previa).map(x=>Number(x.dataset.iaOp));
        if(!seleccion.length){error.textContent='Selecciona al menos un cambio.';return;}
        const btn=$('#aplicarIA',previa);btn.disabled=true;error.textContent='';
        try{
          const sub={...propuesta,operaciones:seleccion.map(i=>propuesta.operaciones[i])};
          const esperados=seleccion.map(i=>cambios[i]);
          const res=await datos.aplicarIntercambio(viaje.id,sub,esperados,ambito);
          previa.textContent=res.repetido?'Este intercambio ya estaba aplicado.':'Cambios confirmados.';
          propuesta=null;cambios=null;await cargarHistorial();aviso('Intercambio guardado');
        }catch(e){fallo(e);btn.disabled=false;}
      };
    }catch(e){limpiar();fallo(e);}finally{b.disabled=false;}
  };
  cargarHistorial();
}
