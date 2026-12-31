import {editarRegistro} from './editar-registro.js';
import {$,$$,esc,abrirHoja,cerrarHoja,aviso} from '../ui.js';
import {icono} from '../iconos.js';
import {revisionDe} from '../modelo.js';
import {categoriaGasto} from '../calculos.js';
import {fuentesCoste} from '../logistica.js';
import {extraerJsonDeTexto} from '../importar.js';
import {CATEGORIAS,calcularPresupuesto,normalizarPresupuesto,crearCierre,exportarPresupuesto,revisarPresupuestoIA} from '../presupuesto.js';
import {pintar as pintarLegado} from './viaje-costes-legado.js';

 const dinero=(v,m='EUR')=>{if(v===null||v===undefined)return 'Sin estimar';try{return new Intl.NumberFormat('es-ES',{style:'currency',currency:m||'EUR',minimumFractionDigits:0,maximumFractionDigits:2}).format(v);}catch{return Number(v).toFixed(2)+' '+String(m||'');}};
 const opts=(arr,s)=>arr.map(([k,n])=>`<option value="${esc(k)}" ${k===s?'selected':''}>${esc(n)}</option>`).join('');
 const conocida=e=>e.costeReal!=null&&e.costeReal!==''&&Number.isFinite(Number(e.costeReal))&&Number(e.costeReal)>=0;
 const resumen=(r,m)=>{const previsto=r.conocidos||r.porCategoria.some(c=>c.pendiente!==null)?r.total:null,porcentaje=previsto>0&&r.conocidos&&(!r.incompleto||previsto>r.real)?Math.min(100,100*r.real/previsto):0;return `<div class="totales"><div class="total total--real"><small>Coste real</small><strong>${r.conocidos?dinero(r.real,m):'Sin registrar'}</strong><span>${r.conocidos?dinero(r.realPP,m)+' por persona':'Sin coste conocido todavía'}</span><div class="progreso-presupuesto" aria-label="Progreso del presupuesto"><span style="width:${porcentaje}%"></span></div><span>${previsto===null?'Sin previsión':previsto===r.real&&r.conocidos?'Sin gasto adicional estimado aún':'Previsión '+dinero(previsto,m)}${r.incompleto?' · parcial':''}</span></div></div>`;};
 function hojaPresupuesto(ctx){
  const v=ctx.viaje,base=normalizarPresupuesto(v.presupuestoV1||{}),m=v.moneda||'EUR';
  const c=abrirHoja(`<h2 class="hoja-titulo">Calculadora de presupuesto</h2><p class="suave">Los costes reales conocidos se suman automáticamente. Indica únicamente lo que queda por gastar, no una estimación del gasto de toda la categoría.</p>
   <form id="presForm" class="form">${CATEGORIAS.map((k,i)=>{const f=base.categorias[k];return `<fieldset class="bloque" data-cat="${i}"><legend>${esc(k)}</legend><label class="campo"><span>Estimación</span><select name="estado${i}">${opts([['sin-estimar','Sin estimación'],['parcial','Estimación'],['cubierta','No aplica (sin gasto adicional)']],f.estado)}</select></label><div class="fila2"><label class="campo"><span>Importe restante (${esc(m)})</span><input type="number" step=".01" min="0" name="importe${i}" value="${esc(f.importe??'')}"></label><label class="campo"><span>Unidad</span><select name="modo${i}">${opts([['grupo','Grupo'],['pp','Persona'],['ppdia','Persona/día']],f.modo)}</select></label></div><label class="campo"><span>Días restantes (opcional; si falta usa la duración del viaje)</span><input name="dias${i}" type="number" min="1" max="366" step="1" value="${esc(f.dias??'')}"></label></fieldset>`;}).join('')}
   <div id="presCalculo" aria-live="polite"></div><p role="alert" id="presError"></p><div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button><button type="submit" class="btn">Guardar previsión</button></div></form>`);
  const form=$('#presForm',c),error=$('#presError',c);
  const leer=()=>{const f=new FormData(form),categorias={};CATEGORIAS.forEach((k,i)=>{const estado=f.get('estado'+i),modo=f.get('modo'+i)||'grupo',imp=f.get('importe'+i),dia=f.get('dias'+i);categorias[k]={estado,modo,importe:estado==='parcial'&&imp!==null&&imp!==''?Number(imp):null,dias:estado==='parcial'&&modo==='ppdia'&&dia!==null&&dia!==''?Number(dia):null};});return normalizarPresupuesto({categorias,cierre:base.cierre});};
  const actualizar=()=>{CATEGORIAS.forEach((_,i)=>{const parcial=form.elements['estado'+i].value==='parcial';form.elements['importe'+i].disabled=!parcial;form.elements['modo'+i].disabled=!parcial;form.elements['dias'+i].disabled=!parcial||form.elements['modo'+i].value!=='ppdia';});try{const p=leer(),r=calcularPresupuesto(v,ctx.elementos,ctx.jornadas,p);$('#presCalculo',c).innerHTML=resumen(r,m)+(r.incompleto?'<p class="suave">Hay categorías sin estimar o una duración desconocida. El importe es parcial.</p>':'');error.textContent='';}catch(e){$('#presCalculo',c).innerHTML='';error.textContent=e.message;}};
  form.oninput=actualizar;actualizar();
  form.onsubmit=async ev=>{ev.preventDefault();const btn=form.querySelector('[type=submit]');btn.disabled=true;try{const p=leer();await ctx.datos.actualizarViajeParcial(v.id,{presupuestoV1:p},revisionDe(v));cerrarHoja();aviso('Previsión guardada');}catch(e){error.textContent=e.message;}finally{btn.disabled=false;}};
 }
 function hojaIA(ctx,r){
  const v=ctx.viaje,doc=exportarPresupuesto(v,r),m=v.moneda||'EUR';
  const c=abrirHoja(`<h2 class="hoja-titulo">Presupuesto con ChatGPT</h2><p class="suave">Solo se comparten totales por categoría, número de viajeros, moneda y duración. No se incluyen reservas individuales ni datos bancarios.</p><label class="campo"><span>JSON de contexto e instrucciones</span><textarea rows="7" readonly>${esc(JSON.stringify(doc,null,2))}</textarea></label><button class="btn btn--fantasma" id="presDescargar" type="button">Descargar contexto</button><label class="campo"><span>Respuesta JSON o texto</span><textarea id="presEntrada" rows="7"></textarea></label><label class="campo"><span>O archivo JSON</span><input id="presArchivo" type="file" accept=".json,.txt"></label><button class="btn" type="button" id="presRevisar">Revisar previsión</button><div id="presPrevia"></div><p role="alert" id="presIAError"></p>`);
  const entrada=$('#presEntrada',c),previa=$('#presPrevia',c),error=$('#presIAError',c);
  $('#presDescargar',c).onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='presupuesto-contexto.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
  entrada.oninput=()=>{previa.innerHTML='';error.textContent='';};
  $('#presArchivo',c).onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>1000000){error.textContent='Archivo demasiado grande.';return;}try{entrada.value=await f.text();entrada.oninput();}catch(e){error.textContent=e.message;}};
  $('#presRevisar',c).onclick=()=>{try{error.textContent='';previa.innerHTML='';if(entrada.value.length>1000000)throw Error('Texto demasiado largo.');const p=revisarPresupuestoIA(extraerJsonDeTexto(entrada.value),v),nuevo=calcularPresupuesto(v,ctx.elementos,ctx.jornadas,p);
    previa.innerHTML=`<h3>Antes y después</h3>${nuevo.porCategoria.map((x,i)=>`<p>${esc(x.categoria)}: ${esc(dinero(r.porCategoria[i].pendiente,m))} → ${esc(dinero(x.pendiente,m))}</p>`).join('')}${resumen(nuevo,m)}<button type="button" class="btn" id="presAceptar">Confirmar previsión</button>`;
    $('#presAceptar',previa).onclick=async()=>{const b=$('#presAceptar',previa);b.disabled=true;try{await ctx.datos.actualizarViajeParcial(v.id,{presupuestoV1:p},revisionDe(v));cerrarHoja();aviso('Previsión actualizada');}catch(e){error.textContent=e.message;b.disabled=false;}};
    }catch(e){error.textContent=e.message;}};
 }
 function hojaCierre(ctx,resultado){
  const v=ctx.viaje,p=normalizarPresupuesto(v.presupuestoV1||{});
  const c=abrirHoja(`<h2 class="hoja-titulo">Balance final</h2><p>Coste real conocido: ${esc(dinero(resultado.real,v.moneda))}. ${resultado.desconocidos} elementos sin coste indicado.</p><p class="suave">El cierre es voluntario, no bloquea cambios posteriores y conserva una referencia del momento en que se guardó.</p><form class="form" id="cierreForm"><label class="campo"><span>Nota (opcional)</span><textarea name="nota" rows="4">${esc(p.cierre?.nota||'')}</textarea></label><p role="alert" id="cierreError"></p><div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button><button type="submit" class="btn">Guardar balance</button></div></form>`);
  $('#cierreForm',c).onsubmit=async ev=>{ev.preventDefault();const btn=ev.target.querySelector('[type=submit]');btn.disabled=true;try{await ctx.datos.actualizarViajeParcial(v.id,{presupuestoV1:{...p,cierre:crearCierre(resultado,new FormData(ev.target).get('nota'))}},revisionDe(v));cerrarHoja();aviso('Balance registrado');}catch(e){$('#cierreError',c).textContent=e.message;btn.disabled=false;}};
 }
 function pintar(cont,ctx){
  const {viaje,elementos,jornadas=[]}=ctx,m=viaje.moneda||'EUR';let r;
  try{r=calcularPresupuesto(viaje,elementos,jornadas);}catch(e){cont.textContent='No se pudo interpretar el presupuesto: '+e.message;return;}
  const rows=fuentesCoste(elementos,'costeReal').filter(e=>!['idea','descartado','alternativa','archivado'].includes(e.estado));
  const con=rows.filter(conocida),sin=rows.filter(e=>!conocida(e));
  const lista=els=>els.map(e=>`<button type="button" class="mini" data-coste="${esc(e.id)}"><span class="mini-texto"><strong>${esc(e.titulo)}</strong><small>${esc(categoriaGasto(e))}${conocida(e)?e.unidadCoste==='pp'?' · por persona':' · grupo':''}</small></span><strong>${conocida(e)?esc(dinero(e.costeReal,m)):'—'}</strong>${icono('adelante')}</button>`).join('');
  cont.innerHTML=`${resumen(r,m)}
   <section class="bloque"><h2 class="bloque-titulo">${icono('cartera')}Coste real</h2><p class="suave">${r.conocidos} registrados · ${r.desconocidos} sin importe. No se exige registrar todos los gastos.</p><details ${con.length&&con.length<6?'open':''}><summary>Importes registrados (${con.length})</summary>${lista(con)||'<p class="suave">Aún no hay costes registrados.</p>'}</details><details><summary>Sin importe indicado (${sin.length})</summary>${lista(sin)||'<p class="suave">Todos los registros activos tienen importe.</p>'}</details>
   ${r.realSinFecha>0?`<p class="suave">${esc(dinero(r.realSinFecha,m))} no repartidos por fechas concretas.</p>`:''}</section>
   <section class="bloque"><h2 class="bloque-titulo">${icono('moneda')}Calculadora de presupuesto</h2>
   ${r.porCategoria.map(x=>{const suma=x.real+(x.pendiente??0);return `<div class="categoria-presupuesto"><div class="categoria-cabecera"><span>${esc(x.categoria)}</span><span>${x.conocidos||x.pendiente!==null?esc(dinero(suma,m)):'—'}</span></div><div class="progreso-presupuesto"><span style="width:${r.total>0?Math.min(100,100*suma/r.total):0}%"></span></div><small>${x.cfg.estado==='cubierta'?'Sin gasto adicional':x.indeterminado?'Falta duración':x.pendiente===null?'Pendiente de estimar':'Restante '+esc(dinero(x.pendiente,m))}</small></div>`;}).join('')}
   <p class="suave">${r.incompleto?'La previsión es parcial: faltan categorías o duración. ':''}Coste real conocido + gasto restante: ${esc(dinero(r.total,m))} · ${esc(dinero(r.totalPP,m))} por persona.</p>
   <div class="hoja-botones"><button type="button" class="btn" id="presEditar">Editar previsión</button><button type="button" class="btn btn--fantasma" id="presIA">ChatGPT</button></div></section>
   <section class="bloque"><h2 class="bloque-titulo">Balance final</h2>${r.cierre?`<p>${esc(dinero(r.cierre.real,m))} registrados el ${esc(String(r.cierre.fecha).slice(0,10))} · ${r.cierre.desconocidos} sin importe</p>${r.cierre.nota?`<p>${esc(r.cierre.nota)}</p>`:''}${r.cierre.real!==r.real?'<p class="suave">Hay costes modificados después del balance.</p>':''}`:'<p class="suave">Opcional. Puedes registrar el balance al finalizar el viaje.</p>'}<div class="hoja-botones"><button class="btn btn--fantasma" type="button" id="presCerrar">${r.cierre?'Actualizar balance':'Registrar balance'}</button>${r.cierre?'<button class="btn btn--fantasma" type="button" id="presReabrir">Retirar balance</button>':''}</div></section>
   <details class="bloque" id="presLegado"><summary>Desglose y comparaciones históricas</summary><div id="presLegadoCont"></div></details>`;
  $$('[data-coste]',cont).forEach(b=>b.onclick=()=>editarRegistro(ctx,elementos.find(e=>e.id===b.dataset.coste)));
  $('#presEditar',cont).onclick=()=>hojaPresupuesto(ctx);$('#presIA',cont).onclick=()=>hojaIA(ctx,r);$('#presCerrar',cont).onclick=()=>hojaCierre(ctx,r);
  const reabrir=$('#presReabrir',cont);if(reabrir)reabrir.onclick=async()=>{if(!confirm('¿Retirar el balance guardado? Los costes se mantienen.'))return;reabrir.disabled=true;try{await ctx.datos.actualizarViajeParcial(viaje.id,{presupuestoV1:{...normalizarPresupuesto(viaje.presupuestoV1||{}),cierre:null}},revisionDe(viaje));aviso('Balance retirado');}catch(e){aviso(e.message);reabrir.disabled=false;}};
  const det=$('#presLegado',cont);det.ontoggle=()=>{if(det.open)pintarLegado($('#presLegadoCont',cont),ctx);};
 }

export {pintar};
