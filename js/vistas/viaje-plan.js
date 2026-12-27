import {editarRegistro} from './editar-registro.js';
// Tres vistas del mismo plan: distribución, jornadas y una jornada detallada.
import { elementosAgenda } from '../logistica.js';
import { FRANJAS } from '../config.js';
import { $, $$, esc, tarjetaElemento, abrirHoja, cerrarHoja, aviso } from '../ui.js';
import { icono } from '../iconos.js';
import { hojaIntercambio } from './viaje-intercambio.js';
import { hojaElemento, hojaHueco } from '../hojas.js';
import { diasEntre, formatoFecha, etapasEnDia, alojamientoDeNoche, hoyIso, franjaDesdeHora, normalizarFranja, uuid } from '../calculos.js';
import {revisionDe,mismaRevision} from '../modelo.js';
import { actividadesJornada, conflictosJornada, perteneceJornada, jornadasPlan, sinAsignar, validarCambioJornada,sePuedeMover,MAX_MOVIMIENTO } from '../planificador.js';

const ICONO_FRANJA={mañana:'sol',mediodía:'cubiertos',tarde:'camara',noche:'estrella'};
const nombreJornada=(j,i)=>j.nombre||'Jornada '+(i+1);
const fechaTexto=j=>j.fecha?formatoFecha(j.fecha,{weekday:'short',day:'numeric',month:'short'}):'Sin fecha';
const actividadHtml=(els,v)=>els.map(e=>tarjetaElemento(e,v)).join('');

function editarJornada(ctx,j={},fechaInicial=null) {
  const {viaje,jornadas,elementos}=ctx;
  const anterior=j.id?j:null;
  const orden=j.orden ?? Math.max(-1,...jornadas.map(x=>x.orden??0))+1;
  const c=abrirHoja(`
    <h2 class="hoja-titulo">${anterior?'Editar jornada':'Nueva jornada'}</h2>
    <form class="form" id="formJornada">
      <label class="campo"><span>Nombre (opcional)</span><input name="nombre" value="${esc(j.nombre||'')}"></label>
      <div class="fila2"><label class="campo"><span>Fecha (opcional)</span><input type="date" name="fecha" value="${esc(j.fecha||fechaInicial||'')}"></label>
      <label class="campo"><span>Orden relativo</span><input name="orden" type="number" required min="1" step="1" value="${orden+1}"></label></div>
      <fieldset><legend>Etapas vinculadas (opcional)</legend>${viaje.etapas.map(e=>`<label class="check"><input type="checkbox" name="etapaIds" value="${esc(e.id)}" ${j.etapaIds?.includes(e.id)?'checked':''}>${esc(e.nombre)}</label>`).join('')||'<p class="suave">Sin etapas.</p>'}</fieldset>
      <label class="campo"><span>Notas</span><textarea name="notas" rows="3">${esc(j.notas||'')}</textarea></label>
      <p role="alert" id="errorJornada" class="suave"></p>
      <div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button><button class="btn" type="submit">Guardar</button></div>
    </form>`);
  const form=$('#formJornada',c), error=$('#errorJornada',c);
  form.onsubmit=async ev=>{
    ev.preventDefault(); error.textContent='';
    const f=new FormData(form);
    const row={id:j.id||uuid(),nombre:f.get('nombre').trim()||null,fecha:f.get('fecha')||null,orden:Number(f.get('orden'))-1,etapaIds:f.getAll('etapaIds'),notas:f.get('notas').trim()||null};
    const btn=form.querySelector('[type=submit]');
    try {
      // Lectura fresca para no confirmar usando una pantalla desactualizada.
      const [actuales,els]=await Promise.all([ctx.datos.getJornadas(viaje.id),ctx.datos.getElementos(viaje.id)]);
      const actual=actuales.find(x=>x.id===row.id);
      if(anterior && (!actual || !mismaRevision(actual,revisionDe(anterior)))) throw Error('La jornada ha cambiado. Abre la edición de nuevo.');
      validarCambioJornada(actual,row,actuales,els);
      const cambio=actual&&(actual.orden!==row.orden||actual.fecha!==row.fecha||JSON.stringify(actual.etapaIds)!==JSON.stringify(row.etapaIds));
      if(cambio && !confirm('Revisar cambios: orden '+(actual.orden+1)+' → '+(row.orden+1)+', fecha '+(actual.fecha||'sin fecha')+' → '+(row.fecha||'sin fecha')+'. No se desplazarán actividades fechadas ni se modificarán reservas. ¿Guardar?')) return;
      btn.disabled=true;
      await ctx.datos.saveJornada(viaje.id,row,anterior?revisionDe(anterior):null);
      cerrarHoja(); aviso('Jornada guardada');
    } catch(e){error.textContent=e.message||'No se pudo guardar.';} finally {btn.disabled=false;}
  };
}

// Selección explícita, orden de la selección y vista previa antes de una escritura atómica.
function moverActividades(ctx,todas){
 const {viaje,elementos}=ctx,lista=elementos.filter(e=>sePuedeMover(e,elementos));
 const porId=new Map(lista.map(e=>[e.id,e])),seleccion=[];
 const nombre=id=>{const i=todas.findIndex(j=>j.id===id);return i>=0?nombreJornada(todas[i],i):'Sin jornada';};
 const ubicacion=(x)=>[x.jornadaId?nombre(x.jornadaId):'',x.fecha||'',x.orden!=null?'orden '+x.orden:''].filter(Boolean).join(' · ')||'Sin asignar';
 const c=abrirHoja(`<h2 class="hoja-titulo">Mover o reordenar actividades</h2><p class="suave">Selecciona hasta ${MAX_MOVIMIENTO} actividades flexibles. Se mantienen sus horas y etapas. El orden manual se aplica después de las demás actividades de la misma hora o sin hora. Las reservas, compromisos fijos, actividades realizadas y actividades de varios días quedan excluidos.</p>
  <label class="campo"><span>Destino</span><select id="movDestino"><option value="sin-asignar">Sin asignar</option>${todas.map((j,i)=>`<option value="${esc(j.clave)}">${esc(nombreJornada(j,i))} · ${esc(fechaTexto(j))}</option>`).join('')}</select></label>
  <fieldset><legend>Actividades flexibles</legend>${lista.length?lista.map(e=>`<label class="check"><input type="checkbox" data-mov="${esc(e.id)}">${esc(e.titulo||'Actividad')} · ${esc(ubicacion(e))}</label>`).join(''):'<p class="suave">No hay actividades disponibles para mover.</p>'}</fieldset>
  <h3>Orden de la selección</h3><div id="movOrden"></div><div role="status" id="movError"></div><div id="movPreview"></div><div class="hoja-botones"><button class="btn btn--fantasma" type="button" data-cerrar>Cancelar</button><button class="btn" type="button" id="movRevisar">Revisar movimiento</button><button class="btn" type="button" id="movAplicar" disabled>Confirmar movimiento</button></div>`);
 const dest=$('#movDestino',c),orden=$('#movOrden',c),error=$('#movError',c),prev=$('#movPreview',c),revisar=$('#movRevisar',c),aplicar=$('#movAplicar',c);
 let preview=null,ocupado=false;
 const invalidar=()=>{preview=null;prev.innerHTML='';aplicar.disabled=true;error.textContent='';};
 const pintar=()=>{orden.innerHTML=seleccion.map((id,i)=>`<div class="mini"><span class="mini-texto">${i+1}. ${esc(porId.get(id)?.titulo)}</span><button type="button" class="btn btn--fantasma btn--sm" data-subir="${i}" ${i===0?'disabled':''} aria-label="Subir ${esc(porId.get(id)?.titulo)}">Subir</button><button type="button" class="btn btn--fantasma btn--sm" data-bajar="${i}" ${i===seleccion.length-1?'disabled':''} aria-label="Bajar ${esc(porId.get(id)?.titulo)}">Bajar</button></div>`).join('')||'<p class="suave">Sin seleccionar.</p>';
  revisar.disabled=ocupado||seleccion.length===0;$$('[data-subir],[data-bajar]',orden).forEach(b=>b.onclick=()=>{if(ocupado)return;const subir=b.dataset.subir!==undefined,i=Number(subir?b.dataset.subir:b.dataset.bajar),j=i+(subir?-1:1);[seleccion[i],seleccion[j]]=[seleccion[j],seleccion[i]];invalidar();pintar();});};
 $$('[data-mov]',c).forEach(b=>b.onchange=()=>{if(ocupado)return;if(b.checked){if(seleccion.length>=MAX_MOVIMIENTO){b.checked=false;error.textContent='Has alcanzado el límite de selección.';return;}seleccion.push(b.dataset.mov);}else{const i=seleccion.indexOf(b.dataset.mov);if(i>=0)seleccion.splice(i,1);}invalidar();pintar();});dest.onchange=invalidar;
 const bloquear=x=>{ocupado=x;dest.disabled=x;$$('[data-mov]',c).forEach(b=>b.disabled=x);revisar.disabled=x||!seleccion.length;aplicar.disabled=x||!preview;};
 revisar.onclick=async()=>{if(ocupado)return;invalidar();bloquear(true);try{const p=await ctx.datos.previsualizarMovimientoPlan(viaje.id,[...seleccion],dest.value);preview=p;prev.innerHTML=`<h3>Vista previa</h3><ul>${p.cambios.map(x=>`<li><strong>${esc(x.titulo)}</strong><p>${esc(ubicacion(x.antes))} → ${esc(ubicacion(x.despues))}${x.antes.hora?' · '+esc(x.antes.hora):''}</p></li>`).join('')}</ul>${p.advertencias.length?`<p><strong>Avisos a revisar</strong></p><ul>${p.advertencias.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}`;}catch(e){error.textContent=e.message;}finally{bloquear(false);}};
 aplicar.onclick=async()=>{if(ocupado||!preview)return;bloquear(true);try{const n=await ctx.datos.aplicarMovimientoPlan(viaje.id,preview);cerrarHoja();aviso(n+' actividades actualizadas');}catch(e){invalidar();error.textContent=e.message||'No se pudo completar el movimiento.';}finally{bloquear(false);}};
 pintar();
}

function dia(j,i,ctx) {
  const {viaje,elementos,jornadas}=ctx;
  const etapas=viaje.etapas.filter(e=>j.etapaIds?.includes(e.id));
  const agenda=elementosAgenda(elementos);
  const lista=actividadesJornada(agenda,j,jornadas);
  const conflictos=conflictosJornada(agenda,j,jornadas);
  const alternativas=elementos.filter(e=>e.estado==='alternativa'&&perteneceJornada(e,j,jornadas));
  const aloj=j.fecha?alojamientoDeNoche(elementos,j.fecha):null;
  const grupos=[...FRANJAS,'Sin horario'].map(f=>{
    const items=lista.filter(e=>!(e.tipo==='alojamiento'&&e.fechaFin)&&(normalizarFranja(e.franja)||franjaDesdeHora(e.hora)||'Sin horario')===f);
    return `<div class="franja"><div class="franja-etiqueta">${icono(ICONO_FRANJA[f]||'calendario')}<span>${f}</span></div>
      <div class="franja-items">${actividadHtml(items,viaje)}<button type="button" class="hueco" data-add="${esc(j.clave)}" data-franja="${esc(f==='Sin horario'?'':f)}">${icono('mas')}Añadir</button></div></div>`;
  }).join('');
  return `<article class="dia ${j.fecha===hoyIso()?'dia--hoy':''}" style="--c:var(--atlantico)">
    <header class="dia-cabecera"><div class="dia-fecha"><span>Jornada</span><strong>${i+1}</strong></div><div class="dia-info">
      <p class="dia-semana">${esc(fechaTexto(j))}</p><h3>${esc(j.nombre||viaje.notasDia?.[j.fecha]||nombreJornada(j,i))}</h3>
      <p>${esc(etapas.map(e=>e.nombre).join(' → '))}</p>${aloj?`<span class="dist dist--aloj">${icono('cama')}${esc(aloj.titulo)}</span>`:''}
      <button class="btn btn--fantasma btn--sm" type="button" data-edit-j="${esc(j.clave)}">${j.explicita?'Editar jornada':'Personalizar jornada'}</button>
      ${j.explicita?`<button type="button" class="btn btn--fantasma btn--sm" data-ia-j="${esc(j.id)}">ChatGPT</button>`:''}
    </div></header>
    ${conflictos.length?`<div class="bloque" role="status"><strong>Posibles solapamientos</strong><ul>${conflictos.map(([a,b])=>`<li>${esc(a.titulo)} · ${esc(b.titulo)}</li>`).join('')}</ul></div>`:''}
    <div class="dia-cuerpo">${grupos}</div>
    ${alternativas.length?`<section class="bloque"><h3>Alternativas (fuera del plan)</h3>${actividadHtml(alternativas,viaje)}</section>`:''}
  </article>`;
}

export function pintar(cont,ctx) {
  const {viaje,jornadas,elementos}=ctx;
  const agenda=elementosAgenda(elementos);
  const todas=jornadasPlan(jornadas,diasEntre(viaje.fechaInicio,viaje.fechaFin),agenda,f=>etapasEnDia(viaje,f));
  const sel=ctx.filtros.planEtapa||'';
  const lista=todas.filter(j=>!sel||j.etapaIds?.includes(sel));
  let vista=ctx.filtros.planVista||'jornadas';
  if(ctx.focoHoy){const hoy=todas.find(j=>j.fecha===hoyIso());if(hoy){ctx.filtros.planDia=hoy.clave;vista='dia';ctx.filtros.planVista=vista;}}
  const elegida=lista.find(j=>j.clave===ctx.filtros.planDia)||lista[0];
  const pendientes=sinAsignar(elementos,jornadas);
  const otras=elementos.filter(e=>e.estado==='alternativa'&&!todas.some(j=>perteneceJornada(e,j,jornadas)));
  cont.innerHTML=`
    <div class="segmento" aria-label="Vista del plan">${[['general','General'],['jornadas','Jornadas'],['dia','Día']].map(([k,t])=>`<button type="button" data-vista="${k}" class="${vista===k?'sel':''}" aria-pressed="${vista===k}">${t}</button>`).join('')}</div>
    <section class="bloque"><h2 class="bloque-titulo">Actividades sin asignar</h2>
      ${actividadHtml(pendientes,viaje)||'<p class="suave">Todavía no hay actividades sin asignar.</p>'}
      <button type="button" class="btn btn--fantasma btn--sm" id="crearSinAsignar">${icono('mas')}Añadir actividad</button>
      ${otras.length?`<h3>Alternativas sin jornada</h3>${actividadHtml(otras,viaje)}`:''}</section>
    <section class="bloque"><div class="chips-filtro"><button type="button" class="chip-filtro ${!sel?'sel':''}" data-etapa="">Todas las etapas</button>
      ${viaje.etapas.map(e=>`<button type="button" class="chip-filtro ${sel===e.id?'sel':''}" data-etapa="${esc(e.id)}">${esc(e.nombre)}</button>`).join('')}</div>
      <button type="button" class="btn btn--sm" id="nuevaJornada">${icono('mas')}Nueva jornada</button> <button type="button" class="btn btn--fantasma btn--sm" id="moverActividades">Mover o reordenar</button></section>
    ${vista==='general'?`<section class="bloque"><h2>Distribución del viaje</h2>${lista.map(j=>`<button class="mini" type="button" data-dia="${esc(j.clave)}"><span class="mini-texto"><strong>${esc(nombreJornada(j,todas.indexOf(j)))}</strong><small>${esc(fechaTexto(j))} · ${actividadesJornada(agenda,j,jornadas).length} actividades · ${esc(viaje.etapas.filter(e=>j.etapaIds?.includes(e.id)).map(e=>e.nombre).join(' / '))}</small></span></button>`).join('')}</section>`:''}
    ${vista==='dia'&&lista.length?`<label class="campo"><span>Jornada</span><select id="diaElegido">${lista.map(j=>`<option value="${esc(j.clave)}" ${j===elegida?'selected':''}>${esc(nombreJornada(j,todas.indexOf(j)))} · ${esc(fechaTexto(j))}</option>`).join('')}</select></label>`:''}
    <div class="dias">${(vista==='jornadas'?lista:vista==='dia'&&elegida?[elegida]:[]).map(j=>dia(j,todas.indexOf(j),ctx)).join('')}</div>
    ${!lista.length?'<p class="suave">No hay jornadas en esta selección. Puedes crear una jornada sin fecha.</p>':''}`;
  const repintar=()=>pintar(cont,ctx);
  $('#crearSinAsignar',cont).onclick=()=>hojaElemento(ctx,{estado:'sin-asignar'});
  $('#nuevaJornada',cont).onclick=()=>editarJornada(ctx);
  $('#moverActividades',cont).onclick=()=>moverActividades(ctx,todas);
  $$('[data-vista]',cont).forEach(b=>b.onclick=()=>{ctx.filtros.planVista=b.dataset.vista;repintar();});
  $$('[data-etapa]',cont).forEach(b=>b.onclick=()=>{ctx.filtros.planEtapa=b.dataset.etapa;repintar();});
  $$('[data-dia]',cont).forEach(b=>b.onclick=()=>{ctx.filtros.planVista='dia';ctx.filtros.planDia=b.dataset.dia;repintar();});
  const selector=$('#diaElegido',cont);if(selector)selector.onchange=()=>{ctx.filtros.planDia=selector.value;repintar();};
  $$('[data-ia-j]',cont).forEach(b=>b.onclick=()=>hojaIntercambio(ctx,{tipo:'jornada',id:b.dataset.iaJ}));
  $$('[data-edit-j]',cont).forEach(b=>b.onclick=()=>{const j=todas.find(x=>x.clave===b.dataset.editJ);editarJornada(ctx,j.explicita?j:{etapaIds:j.etapaIds},j.fecha);});
  $$('[data-add]',cont).forEach(b=>b.onclick=()=>{
    const j=todas.find(x=>x.clave===b.dataset.add), franja=b.dataset.franja||null;
    if(!j.explicita&&franja)return hojaHueco(ctx,j.fecha,franja);
    const base={estado:'planificado',jornadaId:j.id,fecha:j.fecha,franja,etapaId:j.etapaIds?.[0]||null};
    const candidatas=elementos.filter(e=>e.entidad!=='reserva'&&(e.estado==='idea'||pendientes.includes(e)));
    const c=abrirHoja(`<h2 class="hoja-titulo">Añadir a la jornada</h2><button type="button" class="btn btn--bloque" id="nuevaAct">Nueva actividad</button>
      ${candidatas.map(e=>`<button type="button" class="mini" data-add-existente="${esc(e.id)}"><span class="mini-texto"><strong>${esc(e.titulo)}</strong><small>${e.estado==='idea'?'Idea':'Sin asignar'}</small></span></button>`).join('')}`);
    $('#nuevaAct',c).onclick=()=>{cerrarHoja();hojaElemento(ctx,base);};
    $$('[data-add-existente]',c).forEach(x=>x.onclick=()=>{const e=elementos.find(y=>y.id===x.dataset.addExistente);cerrarHoja();hojaElemento(ctx,{...e,...base,etapaId:e.etapaId||base.etapaId});});
  });
  $$('.act',cont).forEach(card=>{const b=$('[data-accion="editar"]',card);if(b)b.onclick=()=>editarRegistro(ctx,agenda.find(x=>x.id===card.dataset.id)||elementos.find(x=>x.id===card.dataset.id));});
}
