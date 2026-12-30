import {verRegistro} from './editar-registro.js';
// Calendario y jornadas detalladas en una única página continua.
import { elementosAgenda } from '../logistica.js';
import {pintar as pintarModo} from './viaje-hoy.js';
import { FRANJAS } from '../config.js';
import { $, $$, esc, tarjetaElemento, abrirHoja, cerrarHoja, aviso } from '../ui.js';
import { icono } from '../iconos.js';
import { hojaIntercambio } from './viaje-intercambio.js';
import { hojaElemento, hojaHueco } from '../hojas.js';
import { diasEntre, formatoFecha, etapasEnDia, alojamientoDeNoche, hoyIso, franjaDesdeHora, normalizarFranja, uuid } from '../calculos.js';
import {revisionDe,mismaRevision} from '../modelo.js';
import {movimientoReducido} from '../navegacion.js';
import { actividadesJornada, conflictosJornada, perteneceJornada, jornadasPlan, sinAsignar, validarCambioJornada,sePuedeMover,MAX_MOVIMIENTO } from '../planificador.js';

const ICONO_FRANJA={mañana:'sol',mediodía:'cubiertos',tarde:'camara',noche:'estrella'};
const nombreJornada=(j,i)=>j.nombre||'Día '+(i+1);
const fechaTexto=j=>j.fecha?formatoFecha(j.fecha,{weekday:'short',day:'numeric',month:'short'}):'Sin fecha';
const actividadHtml=(els,v)=>els.map(e=>tarjetaElemento(e,v)).join('');

function editarJornada(ctx,j={},fechaInicial=null) {
  const {viaje,jornadas,elementos}=ctx;
  const anterior=j.id?j:null;
  const orden=j.orden ?? Math.max(-1,...jornadas.map(x=>x.orden??0))+1;
  const c=abrirHoja(`
    <h2 class="hoja-titulo">${anterior?'Editar día':'Nuevo día'}</h2>
    <form class="form" id="formJornada">
      <label class="campo"><span>Nombre (opcional)</span><input name="nombre" value="${esc(j.nombre||'')}"></label>
      <div><label class="campo"><span>Fecha (opcional)</span><input type="date" name="fecha" value="${esc(j.fecha||fechaInicial||'')}"></label>
</div>
      <fieldset><legend>Etapas vinculadas (opcional)</legend>${viaje.etapas.map(e=>`<label class="check"><input type="checkbox" name="etapaIds" value="${esc(e.id)}" ${j.etapaIds?.includes(e.id)?'checked':''}>${esc(e.nombre)}</label>`).join('')||'<p class="suave">Sin etapas.</p>'}</fieldset>
      <label class="campo"><span>Notas</span><textarea name="notas" rows="3">${esc(j.notas||'')}</textarea></label>
      <p role="alert" id="errorJornada" class="suave"></p>
      <div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button><button class="btn" type="submit">Guardar</button></div>
    </form>`);
  const form=$('#formJornada',c), error=$('#errorJornada',c);
  form.onsubmit=async ev=>{
    ev.preventDefault(); error.textContent='';
    const f=new FormData(form);
    const row={id:j.id||uuid(),nombre:f.get('nombre').trim()||null,fecha:f.get('fecha')||null,orden,etapaIds:f.getAll('etapaIds'),notas:f.get('notas').trim()||null};
    const btn=form.querySelector('[type=submit]');
    try {
      // Lectura fresca para no confirmar usando una pantalla desactualizada.
      const [actuales,els]=await Promise.all([ctx.datos.getJornadas(viaje.id),ctx.datos.getElementos(viaje.id)]);
      const actual=actuales.find(x=>x.id===row.id);
      if(anterior && (!actual || !mismaRevision(actual,revisionDe(anterior)))) throw Error('El día ha cambiado. Abre la edición de nuevo.');
      validarCambioJornada(actual,row,actuales,els);
      const cambio=actual&&(actual.orden!==row.orden||actual.fecha!==row.fecha||JSON.stringify(actual.etapaIds)!==JSON.stringify(row.etapaIds));
      if(cambio && !confirm('Revisar cambios: orden '+(actual.orden+1)+' → '+(row.orden+1)+', fecha '+(actual.fecha||'sin fecha')+' → '+(row.fecha||'sin fecha')+'. Las actividades sin fecha propia seguirán el día, incluidas las reservas vinculadas. No se realizará ningún cambio con el proveedor. ¿Guardar?')) return;
      btn.disabled=true;
      await ctx.datos.saveJornada(viaje.id,row,anterior?revisionDe(anterior):null);
      ctx.filtros.planDia='j:'+row.id;ctx.planFoco='j:'+row.id;if(ctx.filtros.planEtapa&&!row.etapaIds.includes(ctx.filtros.planEtapa))ctx.filtros.planEtapa='';cerrarHoja(); aviso('Día guardado');ctx.pintar?.();
    } catch(e){error.textContent=e.message||'No se pudo guardar.';} finally {btn.disabled=false;}
  };
}

// Selección explícita, orden de la selección y vista previa antes de una escritura atómica.
function moverActividades(ctx,todas){
 const {viaje,elementos}=ctx,lista=elementos.filter(e=>sePuedeMover(e,elementos));
 const porId=new Map(lista.map(e=>[e.id,e])),seleccion=[];
 const nombre=id=>{const i=todas.findIndex(j=>j.id===id);return i>=0?nombreJornada(todas[i],i):'Sin día';};
 const ubicacion=(x)=>[x.jornadaId?nombre(x.jornadaId):'',x.fecha||'',x.orden!=null?'orden '+x.orden:''].filter(Boolean).join(' · ')||'Sin asignar';
 const c=abrirHoja(`<h2 class="hoja-titulo">Mover o reordenar actividades</h2><p class="suave">Selecciona hasta ${MAX_MOVIMIENTO} actividades. Se mantienen sus horas y etapas. El orden manual se aplica después de las demás actividades de la misma hora o sin hora. Los compromisos confirmados mostrarán un aviso. Las actividades realizadas y de varios días se editan individualmente.</p>
  <label class="campo"><span>Destino</span><select id="movDestino"><option value="sin-asignar">Sin asignar</option>${todas.map((j,i)=>`<option value="${esc(j.clave)}">${esc(nombreJornada(j,i))} · ${esc(fechaTexto(j))}</option>`).join('')}</select></label>
  <fieldset><legend>Actividades</legend>${lista.length?lista.map(e=>`<label class="check"><input type="checkbox" data-mov="${esc(e.id)}">${esc(e.titulo||'Actividad')} · ${esc(ubicacion(e))}</label>`).join(''):'<p class="suave">No hay actividades disponibles para mover.</p>'}</fieldset>
  <h3>Orden de la selección</h3><div id="movOrden"></div><div role="status" id="movError"></div><div id="movPreview"></div><div class="hoja-botones"><button class="btn btn--fantasma" type="button" data-cerrar>Cancelar</button><button class="btn" type="button" id="movRevisar">Revisar movimiento</button><button class="btn" type="button" id="movAplicar" disabled>Confirmar movimiento</button></div>`);
 const dest=$('#movDestino',c),orden=$('#movOrden',c),error=$('#movError',c),prev=$('#movPreview',c),revisar=$('#movRevisar',c),aplicar=$('#movAplicar',c);
 let preview=null,ocupado=false;
 const invalidar=()=>{preview=null;prev.innerHTML='';aplicar.disabled=true;error.textContent='';};
 const pintar=()=>{orden.innerHTML=seleccion.map((id,i)=>`<div class="mini"><span class="mini-texto">${i+1}. ${esc(porId.get(id)?.titulo)}</span><button type="button" class="btn btn--fantasma btn--sm" data-subir="${i}" ${i===0?'disabled':''} aria-label="Subir ${esc(porId.get(id)?.titulo)}">Subir</button><button type="button" class="btn btn--fantasma btn--sm" data-bajar="${i}" ${i===seleccion.length-1?'disabled':''} aria-label="Bajar ${esc(porId.get(id)?.titulo)}">Bajar</button></div>`).join('')||'<p class="suave">Sin seleccionar.</p>';
  revisar.disabled=ocupado||seleccion.length===0;$$('[data-subir],[data-bajar]',orden).forEach(b=>b.onclick=()=>{if(ocupado)return;const subir=b.dataset.subir!==undefined,i=Number(subir?b.dataset.subir:b.dataset.bajar),j=i+(subir?-1:1);[seleccion[i],seleccion[j]]=[seleccion[j],seleccion[i]];invalidar();pintar();});};
 $$('[data-mov]',c).forEach(b=>b.onchange=()=>{if(ocupado)return;if(b.checked){if(seleccion.length>=MAX_MOVIMIENTO){b.checked=false;error.textContent='Has alcanzado el límite de selección.';return;}seleccion.push(b.dataset.mov);}else{const i=seleccion.indexOf(b.dataset.mov);if(i>=0)seleccion.splice(i,1);}invalidar();pintar();});dest.onchange=invalidar;
 const bloquear=x=>{ocupado=x;dest.disabled=x;$$('[data-mov]',c).forEach(b=>b.disabled=x);revisar.disabled=x||!seleccion.length;aplicar.disabled=x||!preview;};
 revisar.onclick=async()=>{if(ocupado)return;invalidar();bloquear(true);try{const p=await ctx.datos.previsualizarMovimientoPlan(viaje.id,[...seleccion],dest.value);preview=p;prev.innerHTML=`<h3>Vista previa</h3><ul>${p.cambios.map(x=>`<li><strong>${esc(x.titulo)}</strong><p>${esc(ubicacion(x.antes))} → ${esc(ubicacion(x.despues))}${x.antes.hora?' · '+esc(x.antes.hora):''}</p></li>`).join('')}</ul>${p.advertencias.length?`<p><strong>Avisos a revisar</strong></p><ul>${p.advertencias.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}`;}catch(e){error.textContent=e.message;}finally{bloquear(false);}};
 aplicar.onclick=async()=>{if(ocupado||!preview)return;if(preview.cambios.some(x=>x.reserva)&&!confirm('Hay reservas confirmadas o compromisos fijos. Se modifica la agenda, no la contratación. ¿Continuar?'))return;bloquear(true);try{const n=await ctx.datos.aplicarMovimientoPlan(viaje.id,preview);cerrarHoja();aviso(n+' actividades actualizadas');}catch(e){invalidar();error.textContent=e.message||'No se pudo completar el movimiento.';}finally{bloquear(false);}};
 pintar();
}

const idDia=clave=>'plan-dia-'+encodeURIComponent(clave);
function dia(j,i,ctx,agenda) {
  const {viaje,elementos,jornadas}=ctx;
  const etapas=viaje.etapas.filter(e=>j.etapaIds?.includes(e.id));
  const lista=actividadesJornada(agenda,j,jornadas);
  const conflictos=conflictosJornada(agenda,j,jornadas);
  const alternativas=elementos.filter(e=>e.estado==='alternativa'&&perteneceJornada(e,j,jornadas));
  const aloj=j.fecha?alojamientoDeNoche(elementos,j.fecha):null;
  const grupos=[...FRANJAS,'Sin horario'].map(f=>{
    const items=lista.filter(e=>!(e.tipo==='alojamiento'&&e.fechaFin)&&(franjaDesdeHora(e.hora)||normalizarFranja(e.franja)||'Sin horario')===f);
    return `<div class="franja"><div class="franja-etiqueta">${icono(ICONO_FRANJA[f]||'calendario')}<span>${f}</span></div>
      <div class="franja-items">${actividadHtml(items,viaje)}<button type="button" class="hueco" data-add="${esc(j.clave)}" data-franja="${esc(f==='Sin horario'?'':f)}">${icono('mas')}Añadir</button></div></div>`;
  }).join('');
  return `<article class="dia ${j.fecha===hoyIso()?'dia--hoy':''}" id="${idDia(j.clave)}" data-jornada="${esc(j.clave)}" tabindex="-1" aria-labelledby="${idDia(j.clave)}-titulo" style="--c:var(--atlantico)">
    <header class="dia-cabecera"><div class="dia-fecha"><span>Día</span><strong>${i+1}</strong></div><div class="dia-info">
      <p class="dia-semana">${esc(fechaTexto(j))}</p><h3 id="${idDia(j.clave)}-titulo">${esc(j.nombre||viaje.notasDia?.[j.fecha]||nombreJornada(j,i))}</h3>
      <p>${esc(etapas.map(e=>e.nombre).join(' → '))}</p>${aloj?`<span class="dist dist--aloj">${icono('cama')}${esc(aloj.titulo)}</span>`:''}
      <div class="dia-acciones"><button class="btn btn--fantasma btn--sm" type="button" data-edit-j="${esc(j.clave)}">${j.explicita?'Editar día':'Personalizar día'}</button>
      ${(j.explicita||j.fecha)?`<button type="button" class="btn btn--fantasma btn--sm" data-ia-j="${esc(j.clave)}">ChatGPT</button>`:''}</div>
    </div></header>
    ${conflictos.length?`<div class="bloque" role="status"><strong>Posibles solapamientos</strong><ul>${conflictos.map(([a,b])=>`<li>${esc(a.titulo)} · ${esc(b.titulo)}</li>`).join('')}</ul></div>`:''}
    <div class="dia-cuerpo">${grupos}</div>
    ${ctx.modo?.activo&&j.fecha===hoyIso()?'<details class="bloque" id="modoEnPlanDetalles"><summary>Durante el viaje · agenda y sin conexión</summary><div id="modoEnPlan"></div></details>':''}
    ${alternativas.length?`<section class="bloque"><h3>Alternativas (fuera del plan)</h3>${actividadHtml(alternativas,viaje)}</section>`:''}
  </article>`;
}

const colorSeguro=c=>/^#[0-9a-f]{6}$/i.test(c||'')?c:'#78958a';
export function diasDelPlan(viaje,jornadas,agenda){
 const todas=jornadasPlan(jornadas,diasEntre(viaje.fechaInicio,viaje.fechaFin),agenda,f=>etapasEnDia(viaje,f));
 const fechadas=todas.filter(j=>j.fecha).sort((a,b)=>a.fecha.localeCompare(b.fecha));
 const relativas=todas.filter(j=>!j.fecha);
 if(!fechadas.length&&Number.isInteger(viaje.duracionEstimada)){
  const n=Math.min(3660,viaje.duracionEstimada);
  for(let i=relativas.length;i<n;i++)relativas.push({clave:'r:'+i,id:null,fecha:null,orden:i,etapaIds:[],relativo:true});
 }
 return [...fechadas,...relativas];
}
function calendario(lista,todas,ctx,agenda){
 const meses=new Map(),relativas=lista.filter(j=>!j.fecha);
 for(const j of lista.filter(j=>j.fecha)){const mes=j.fecha.slice(0,7);if(!meses.has(mes))meses.set(mes,[]);meses.get(mes).push(j);}
 const boton=(j,num)=>{
  const colores=ctx.viaje.etapas.filter(e=>j.etapaIds?.includes(e.id)).map(e=>colorSeguro(e.color));
  const fondo=colores.length>1?'linear-gradient(90deg,'+colores.map((c,i)=>c+' '+i*100/colores.length+'% '+(i+1)*100/colores.length+'%').join(',')+')':colores[0]||'#e4e9e2';
  const n=actividadesJornada(agenda,j,ctx.jornadas).length;
  return `<button type="button" class="cal-dia ${j.fecha===hoyIso()?'cal-hoy':''}" data-dia="${esc(j.clave)}" aria-controls="${idDia(j.clave)}" ${ctx.filtros.planDia===j.clave?'aria-current="true"':''} style="--etapa-color:${fondo};--etapa-base:${colores[0]||'#e4e9e2'}" aria-label="${esc(j.fecha?formatoFecha(j.fecha):nombreJornada(j,todas.indexOf(j)))} · ${n} actividades"><strong>${num}</strong>${n?`<small>${n} <span aria-hidden="true">·</span></small>`:''}<span class="cal-banda"></span></button>`;
 };
 return [...meses].map(([mes,js])=>{
  const [y,m]=mes.split('-').map(Number),inicio=(new Date(y,m-1,1).getDay()+6)%7,total=new Date(y,m,0).getDate(),porDia=new Map(js.map(j=>[Number(j.fecha.slice(-2)),j]));
  return `<section class="bloque cal-mes"><h3>${esc(formatoFecha(mes+'-01',{month:'long',year:'numeric'}))}</h3><div class="cal-grid">${['L','M','X','J','V','S','D'].map(d=>`<span class="cal-semana">${d}</span>`).join('')}${Array.from({length:inicio},()=>'<span></span>').join('')}${Array.from({length:total},(_,i)=>porDia.has(i+1)?boton(porDia.get(i+1),i+1):`<span class="cal-fuera">${i+1}</span>`).join('')}</div></section>`;
 }).join('')+(relativas.length?`<section class="bloque cal-mes"><h3>Días sin fecha</h3><div class="cal-grid">${relativas.map(j=>boton(j,todas.indexOf(j)+1)).join('')}</div></section>`:'');
}
/** Las fechas apuntan a elementos existentes, sin reconstruir el calendario ni el detalle. */
export function irADia(cont,clave,behavior='smooth',enfocar=true){
  if(!clave)return false;
  const destino=$$('[data-jornada]',cont).find(d=>d.dataset.jornada===clave);
  if(!destino)return false;
  if(enfocar)destino.focus({preventScroll:true});
  destino.scrollIntoView({block:'start',behavior});
  return true;
}

export function pintar(cont,ctx) {
  const {viaje,jornadas,elementos}=ctx,agenda=elementosAgenda(elementos);
  const todas=diasDelPlan(viaje,jornadas,agenda);
  const hoy=todas.find(j=>j.fecha===hoyIso());
  const modoAbierto=$('#modoEnPlanDetalles',cont)?.open;
  ctx.diaHoyPlan=hoy?.clave||null;
  if(ctx.focoHoy&&hoy){ctx.filtros.planEtapa='';ctx.filtros.planDia=hoy.clave;}
  const sel=ctx.filtros.planEtapa||'',lista=todas.filter(j=>!sel||j.etapaIds?.includes(sel));
  const elegida=lista.find(j=>j.clave===ctx.filtros.planDia);
  ctx.planSeleccion=elegida&&!elegida.relativo?elegida:null;
  const pendientes=sinAsignar(elementos,jornadas),otras=elementos.filter(e=>e.estado==='alternativa'&&!todas.some(j=>perteneceJornada(e,j,jornadas)));
  cont.innerHTML=`
    <div class="chips-filtro plan-etapas" aria-label="Filtrar por etapa"><button type="button" class="chip-filtro ${!sel?'sel':''}" data-etapa="" aria-pressed="${!sel}">Todas</button>${viaje.etapas.map(e=>`<button type="button" class="chip-filtro ${sel===e.id?'sel':''}" data-etapa="${esc(e.id)}" aria-pressed="${sel===e.id}"><span class="punto-color" style="background:${colorSeguro(e.color)}"></span>${esc(e.nombre)}</button>`).join('')}</div>
    ${calendario(lista,todas,ctx,agenda)}
    ${!lista.length?'<p class="suave">No hay días en esta selección. Puedes añadir un día sin fecha.</p>':''}
    <div class="plan-acciones"><button type="button" class="btn btn--fantasma btn--sm" id="nuevaJornada">${icono('mas')}Añadir día</button><button type="button" class="btn btn--fantasma btn--sm" id="moverActividades">${icono('ruta')}Mover actividades</button><button type="button" class="btn btn--fantasma btn--sm" id="irSinAsignar">Sin asignar (${pendientes.length})</button></div>
    ${lista.length?`<div class="dias plan-dias">${lista.map(j=>dia(j,todas.indexOf(j),ctx,agenda)).join('')}</div>`:''}
    <details class="bloque" id="sinAsignarPlan" ${!lista.length?'open':''}><summary>Actividades sin asignar (${pendientes.length})</summary>${actividadHtml(pendientes,viaje)||'<p class="suave">No hay actividades pendientes.</p>'}<button type="button" class="btn btn--fantasma btn--sm" id="crearSinAsignar">${icono('mas')}Añadir actividad</button>${otras.length?`<h3>Alternativas sin día</h3>${actividadHtml(otras,viaje)}`:''}</details>`;
  let obs=null,frame=0;
  const botones=$$('[data-dia]',cont),articulos=$$('[data-jornada]',cont);
  const porClave=new Map(lista.map(j=>[j.clave,j])),botonPorClave=new Map(botones.map(b=>[b.dataset.dia,b]));
  let marcada=elegida?.clave||null;
  const seleccionar=j=>{
    const clave=j?.clave||null;
    ctx.filtros.planDia=clave;
    ctx.planSeleccion=j&&!j.relativo?j:null;
    if(marcada!==clave){
      botonPorClave.get(marcada)?.removeAttribute('aria-current');
      botonPorClave.get(clave)?.setAttribute('aria-current','true');
      marcada=clave;
    }
  };
  const navegar=(clave,behavior=movimientoReducido()?'auto':'smooth')=>{
    const j=porClave.get(clave);
    if(!j)return false;
    seleccionar(j);return irADia(cont,clave,behavior);
  };
  ctx.irDiaPlan=navegar;
  // El FAB usa la jornada que está visible al desplazarse, no una selección antigua.
  const detectarDia=()=>{
    frame=0;const top=100;
    // Las jornadas están ordenadas verticalmente: localizar por búsqueda binaria.
    let a=0,b=articulos.length;
    while(a<b){const m=(a+b)>>1;if(articulos[m].getBoundingClientRect().bottom<=top)a=m+1;else b=m;}
    const articulo=articulos[a];
    seleccionar(articulo&&articulo.getBoundingClientRect().top<=top?porClave.get(articulo.dataset.jornada):null);
  };
  const alScroll=()=>{if(!frame)frame=requestAnimationFrame(detectarDia);};
  if(typeof window!=='undefined'&&typeof window.addEventListener==='function'){
    window.addEventListener('scroll',alScroll,{passive:true});
    alScroll();
  }
  const limpiar=()=>{obs?.disconnect();if(typeof window!=='undefined'){window.removeEventListener('scroll',alScroll);if(frame)cancelAnimationFrame(frame);}if(ctx.irDiaPlan===navegar)ctx.irDiaPlan=null;};
  $('#irSinAsignar',cont).onclick=()=>{const d=$('#sinAsignarPlan',cont);d.open=true;d.scrollIntoView({block:'start',behavior:movimientoReducido()?'auto':'smooth'});};
  $('#crearSinAsignar',cont).onclick=()=>hojaElemento(ctx,{estado:'sin-asignar'});
  $('#nuevaJornada',cont).onclick=()=>editarJornada(ctx);
  $('#moverActividades',cont).onclick=()=>moverActividades(ctx,todas.filter(j=>!j.relativo));
  $$('[data-etapa]',cont).forEach(b=>b.onclick=()=>{ctx.filtros.planEtapa=b.dataset.etapa;ctx.filtros.planDia=null;ctx.pintar?.();});
  botones.forEach(b=>b.onclick=()=>navegar(b.dataset.dia));
  $$('[data-ia-j]',cont).forEach(b=>b.onclick=()=>{const clave=b.dataset.iaJ;hojaIntercambio(ctx,{tipo:clave.startsWith('j:')?'jornada':'dia',id:clave.slice(2)});});
  $$('[data-edit-j]',cont).forEach(b=>b.onclick=()=>{const j=todas.find(x=>x.clave===b.dataset.editJ);editarJornada(ctx,j.explicita?j:{etapaIds:j.etapaIds,orden:j.orden},j.fecha);});
  $$('[data-add]',cont).forEach(b=>b.onclick=()=>{
    const j=todas.find(x=>x.clave===b.dataset.add),franja=b.dataset.franja||null;
    if(j.relativo){aviso('Personaliza este día para poder asignarle actividades.');return editarJornada(ctx,{orden:j.orden});}
    if(!j.explicita&&j.fecha&&franja)return hojaHueco(ctx,j.fecha,franja);
    const base={estado:'planificado',jornadaId:j.id,fecha:j.fecha,franja,etapaId:j.etapaIds?.[0]||null};
    const candidatas=elementos.filter(e=>e.entidad!=='reserva'&&(e.estado==='idea'||pendientes.includes(e)));
    const c=abrirHoja(`<h2 class="hoja-titulo">Añadir al día</h2><button type="button" class="btn btn--bloque" id="nuevaAct">Nueva actividad</button>${candidatas.map(e=>`<button type="button" class="mini" data-add-existente="${esc(e.id)}"><span class="mini-texto"><strong>${esc(e.titulo)}</strong><small>${e.estado==='idea'?'Idea':'Sin asignar'}</small></span></button>`).join('')}`);
    $('#nuevaAct',c).onclick=()=>{cerrarHoja();hojaElemento(ctx,base);};
    $$('[data-add-existente]',c).forEach(x=>x.onclick=()=>{const e=elementos.find(y=>y.id===x.dataset.addExistente);cerrarHoja();hojaElemento(ctx,{...e,...base,etapaId:e.etapaId||base.etapaId});});
  });
  $$('.act',cont).forEach(card=>{const b=$('[data-accion="ver"]',card);if(b)b.onclick=()=>verRegistro(ctx,agenda.find(x=>x.id===card.dataset.id)||elementos.find(x=>x.id===card.dataset.id));});
  const modo=$('#modoEnPlan',cont);if(modo){if(modoAbierto)$('#modoEnPlanDetalles',cont).open=true;pintarModo(modo,ctx);}
  if(typeof IntersectionObserver==='function'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.movimiento!=='reducido'){
    obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('act-aparece');obs.unobserve(e.target);}}),{threshold:.12});
    $$('.dia .act',cont).forEach(e=>obs.observe(e));
  }
  return limpiar;
}
