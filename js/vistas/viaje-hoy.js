import {$,$$,esc,aviso,enlacesHtml,abrirHoja,cerrarHoja} from '../ui.js';
import {hoyIso,formatoFecha} from '../calculos.js';
import {revisionDe} from '../modelo.js';
import {agendaHoy,copiaEsencial,VALORACIONES} from '../modo-viaje.js';
import {hojaElemento} from '../hojas.js';

const etiquetas={buena:'Buena',normal:'Normal','no-repetiria':'No repetiría'};
const horaLocal=()=>{const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
function descargar(ctx){
 const docs=(ctx.logistica||[]).filter(d=>d.entidad==='documento'&&d.estado!=='archivado'&&(d.contenido||d.url));
 const c=abrirHoja(`<h2 class="hoja-titulo">Información esencial sin conexión</h2><p>Guarda un archivo HTML que podrás abrir sin internet. Si estás usando una copia de caché, la descarga puede estar incompleta. Contiene nombres, horarios y ubicaciones del viaje. No se guarda automáticamente ni se sincroniza después.</p><label class="check"><input type="checkbox" id="incluyeLocalizadores"> Incluir localizadores de reservas (datos privados)</label>
 ${docs.length?`<fieldset><legend>Documentación opcional (datos privados)</legend>${docs.map(d=>`<label class="check"><input type="checkbox" data-doc-copia="${esc(d.id)}">${esc(d.titulo||'Documento')} · ${d.contenido?'Texto disponible':'Solo enlace, requiere internet'}</label>`).join('')}</fieldset>`:''}
 <p class="suave">El archivo no está cifrado. Descárgalo solo en un dispositivo de confianza. Solo se incluirá texto y referencias de los documentos que selecciones; no los archivos remotos, entradas ni mapas.</p><div class="hoja-botones"><button class="btn" type="button" id="guardarCopia">Descargar información</button><button class="btn btn--fantasma" type="button" data-cerrar>Cancelar</button></div>`);
 $('#guardarCopia',c).onclick=()=>{const html=copiaEsencial(ctx.viaje,ctx.elementos,ctx.jornadas,{incluyeLocalizadores:$('#incluyeLocalizadores',c).checked,documentos:ctx.logistica||[],idsDocumentos:$$('[data-doc-copia]:checked',c).map(x=>x.dataset.docCopia),fechaCopia:new Date().toLocaleString('es-ES'),ultimaConfirmacion:ctx.estadoDatos.ultimaConfirmacion?new Date(ctx.estadoDatos.ultimaConfirmacion).toLocaleString('es-ES'):''});const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='info-viaje-'+hoyIso()+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);cerrarHoja();};
}

function pintar(cont,ctx){
 const fecha=hoyIso(),{agenda,reservas,alternativas,siguiente}=agendaHoy(ctx.elementos,ctx.jornadas,fecha,horaLocal(),ctx.modo.hechos);
 const el=id=>ctx.elementos.find(e=>e.id===id);
 const tarjeta=(e,marcar=false)=>{const hecho=ctx.modo.hechos.includes(e.id);const permiteValor=(!e.entidad||e.entidad==='actividad')&&!['idea','alternativa','archivado','descartado'].includes(e.estado);
  return `<article class="bloque modo-viaje-tarjeta"><p class="suave">${esc([e.hora||'Sin hora',e.horaFin?'hasta '+e.horaFin:'',e.ubicacion].filter(Boolean).join(' · '))}</p><h3>${esc(e.titulo||'Actividad')}</h3>${e.entidad==='reserva'||e.entidad==='evento-reserva'?`<p class="suave">${esc([e.contratacion,e.pago].filter(Boolean).join(' · '))}</p>`:''}${e.localizador?`<details><summary>Localizador</summary><p>${esc(e.localizador)}</p></details>`:''}
  ${enlacesHtml(e,ctx.viaje)}${marcar?`<div class="hoja-botones"><button type="button" class="btn btn--sm btn--fantasma" data-hecho="${esc(e.id)}" aria-pressed="${hecho}">${hecho?'Desmarcar en mi agenda':'Marcar realizado en mi agenda'}</button></div>`:''}
  ${marcar&&permiteValor?`<label class="campo"><span>Valoración compartida (opcional)</span><select data-valor="${esc(e.id)}"><option value="">Sin valoración</option>${VALORACIONES.map(x=>`<option value="${x}" ${e.valoracion===x?'selected':''}>${etiquetas[x]}</option>`).join('')}</select></label>`:''}</article>`;
 };
 cont.innerHTML=`<section class="bloque"><h2 class="bloque-titulo">Agenda del día · ${esc(formatoFecha(fecha))}</h2><p class="suave">Hora local de este dispositivo. Las marcas de realización y el modo viaje solo se guardan en este navegador para tu cuenta.</p>${siguiente?`<div class="mini"><span class="mini-texto"><strong>A continuación: ${esc(siguiente.titulo)}</strong><small>${esc(siguiente.hora||'Sin hora')}</small></span></div>`:'<p>No hay más actividades con hora pendiente; consulta la agenda.</p>'}
 <div class="hoja-botones"><button type="button" class="btn btn--sm" data-subir="plan">Consultar plan completo</button><button type="button" class="btn btn--fantasma btn--sm" id="copiaEsencial" ${!ctx.estadoDatos.completo||ctx.estadoDatos.error?'disabled':''}>Descargar información sin conexión</button></div></section>
 <section class="bloque bloque--plano"><h2 class="bloque-titulo">Agenda</h2>${agenda.length?agenda.map(e=>tarjeta(e,true)).join(''):'<p class="suave">No hay actividades asignadas a hoy.</p>'}</section>
 <section class="bloque bloque--plano"><h2 class="bloque-titulo">Reservas de hoy</h2>${reservas.length?reservas.map(e=>tarjeta(e)).join(''):'<p class="suave">No hay reservas asignadas a hoy.</p>'}</section>
 <section class="bloque bloque--plano"><h2 class="bloque-titulo">Alternativas</h2>${alternativas.length?alternativas.map(e=>`<div>${tarjeta(e)}<button class="btn btn--fantasma btn--sm" type="button" data-alt="${esc(e.id)}">Revisar alternativa</button></div>`).join(''):'<p class="suave">No hay alternativas disponibles para hoy.</p>'}</section>`;
 $('#copiaEsencial',cont).onclick=()=>descargar(ctx);
 $$('[data-subir]',cont).forEach(b=>b.onclick=()=>{ctx.filtros.planVista='general';ctx.focoHoy=false;ctx.cambiarSub(b.dataset.subir);});
 $$('[data-alt]',cont).forEach(b=>b.onclick=()=>hojaElemento(ctx,el(b.dataset.alt)));
 $$('[data-hecho]',cont).forEach(b=>b.onclick=()=>{try{const id=b.dataset.hecho,hechos=ctx.modo.hechos.includes(id)?ctx.modo.hechos.filter(x=>x!==id):[...ctx.modo.hechos,id];ctx.guardarModo({...ctx.modo,hechos});ctx.pintar();}catch(e){aviso(e.message);}});
 $$('[data-valor]',cont).forEach(b=>b.onchange=async()=>{const e=el(b.dataset.valor),anterior=e?.valoracion||'';if(!e)return;const valor=b.value||null;b.disabled=true;try{await ctx.datos.actualizarValoracion(ctx.viaje.id,e.id,valor,revisionDe(e));aviso('Valoración guardada');}catch(err){b.value=anterior;aviso(err.message||'No se ha podido guardar. Inténtalo con conexión.');}finally{b.disabled=false;}});
}
export {pintar};
