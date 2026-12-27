import {editarRegistro} from './editar-registro.js';
import {$,$$,esc,urlMapa} from '../ui.js';
import {lugaresViaje,COLORES} from '../geo.js';
import {montarPuntos} from '../mapa-visual.js';
import {jornadasPlan} from '../planificador.js';
import {diasEntre,etapasEnDia} from '../calculos.js';

 const tipo=[['','Todos'],['plan','Plan'],['ideas','Ideas'],['alternativas','Alternativas'],['reservas','Reservas']];
 const opciones=(xs,sel)=>xs.map(([v,n])=>`<option value="${esc(v)}" ${sel===v?'selected':''}>${esc(n)}</option>`).join('');
 function pintar(cont,ctx){
  const {viaje,elementos,jornadas=[]}=ctx;
  const f=ctx.filtros.mapa||={etapa:'',jornada:'',clase:'',valoracion:''};
  const dias=jornadasPlan(jornadas,diasEntre(viaje.fechaInicio,viaje.fechaFin),elementos,x=>etapasEnDia(viaje,x));
  const lugares=lugaresViaje(elementos,jornadas,f);
  const con=lugares.filter(x=>x.coordenadas),sin=lugares.length-con.length;
  const valores=[...new Set(elementos.map(e=>e.valoracion).filter(Boolean).map(String))].sort();
  cont.innerHTML=`<section class="bloque"><h2 class="bloque-titulo">Mapa del viaje</h2><div class="fila2"><label class="campo"><span>Etapa</span><select id="geoEtapa">${opciones([['','Todas'],...(viaje.etapas||[]).map(e=>[e.id,e.nombre])],f.etapa)}</select></label>
   <label class="campo"><span>Jornada</span><select id="geoJornada">${opciones([['','Todas'],...dias.map((j,i)=>[j.clave,(j.nombre||'Jornada '+(i+1))+(j.fecha?' · '+j.fecha:'')])],f.jornada)}</select></label>
   <label class="campo"><span>Información</span><select id="geoClase">${opciones(tipo,f.clase)}</select></label>
   ${valores.length?`<label class="campo"><span>Valoración</span><select id="geoValor">${opciones([['','Todas'],...valores.map(x=>[x,x])],f.valoracion)}</select></label>`:''}</div>
   <div class="mapa-viaje-globo" id="geoGlobo" role="region" aria-label="Mapa de ubicaciones con coordenadas"></div>
   <p class="suave">${con.length} lugares con coordenadas · ${sin} sin coordenadas. El orden es el de planificación, no una ruta calculada.</p>
   <div class="leyenda">${tipo.slice(1).map(([k,n])=>`<span class="leyenda-item"><i style="background:${COLORES[k]}"></i>${n}</span>`).join('')}</div></section>
   <section class="bloque"><h2 class="bloque-titulo">Lugares</h2>${lugares.length?lugares.map(p=>`<article class="mini geo-lugar" data-lugar="${esc(p.id)}" tabindex="-1"><span class="mini-ico" style="color:${p.color}">${p.orden}</span><span class="mini-texto"><strong>${esc(p.nombre)}</strong><small>${esc(p.ubicacion||'Ubicación por completar')} · ${p.coordenadas?'Coordenadas guardadas':'Sin coordenadas'}</small><a class="chip-enlace" href="${esc(urlMapa(p.registro,viaje))}" target="_blank" rel="noopener noreferrer">Abrir en Google Maps</a></span><button class="btn btn--fantasma btn--sm" type="button" data-edit-geo="${esc(p.id)}">Editar</button></article>`).join(''):'<p class="suave">No hay lugares en esta selección.</p>'}</section>`;
  const cancelar=montarPuntos($('#geoGlobo',cont),lugares,p=>{const el=$$('[data-lugar]',cont).find(x=>x.dataset.lugar===p.id);el?.scrollIntoView({block:'center',behavior:'smooth'});el?.focus({preventScroll:true});});
  const cambiar=(id,k)=>{const s=$('#'+id,cont);if(s)s.onchange=()=>{f[k]=s.value;ctx.pintar();};};
  cambiar('geoEtapa','etapa');cambiar('geoJornada','jornada');cambiar('geoClase','clase');cambiar('geoValor','valoracion');
  $$('[data-edit-geo]',cont).forEach(b=>b.onclick=()=>editarRegistro(ctx,elementos.find(e=>e.id===b.dataset.editGeo)));
  return cancelar;
 }

export {pintar};
