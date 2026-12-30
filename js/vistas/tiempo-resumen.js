import {$,$$,esc,abrirHoja,cerrarHoja,aviso} from '../ui.js';
import {icono} from '../iconos.js';
import {coordenadas,lugaresViaje} from '../geo.js';
import {revisionDe} from '../modelo.js';
import {formatoFecha} from '../calculos.js';
import {consultarDias,buscarLocalidades,diasEstancia,avisoDia,estadoTiempo} from '../meteorologia.js';

const SIN_ETAPA='__viaje';
function etapas(v){return v.etapas?.length?v.etapas:[{id:SIN_ETAPA,nombre:v.nombre,fechaInicio:v.fechaInicio,fechaFin:v.fechaFin}];}
function guardadas(v){return Array.isArray(v.ubicacionesTiempo)?v.ubicacionesTiempo.filter(p=>p&&typeof p.etapaId==='string'&&typeof p.nombre==='string'&&coordenadas(p)):[];}
export function referenciasTiempo(ctx,etapa){
 const lugares=lugaresViaje(ctx.elementos||[],ctx.jornadas||[],{etapa:etapa.id===SIN_ETAPA?'':etapa.id}).filter(p=>p.coordenadas&&p.origen==='guardadas'&&!['ideas','alternativas'].includes(p.clase));
 lugares.sort((a,b)=>Number(b.registro.tipo==='alojamiento')-Number(a.registro.tipo==='alojamiento'));
 const ps=[...guardadas(ctx.viaje).filter(p=>p.etapaId===etapa.id),...lugares.map(p=>({nombre:p.nombre,...p.coordenadas}))];
 const vistos=new Set();return ps.filter(p=>{const k=p.lat+','+p.lng;if(vistos.has(k))return false;vistos.add(k);return true;});
}
function hojaLugar(ctx,etapa){
 const v=ctx.viaje,c=abrirHoja(`<h2 class="hoja-titulo">Localidad del tiempo</h2><p class="suave">Busca una localidad de ${esc(etapa.nombre)}. Selecciona la que corresponda; se guardará como referencia compartida de esta etapa.</p><form class="form"><label class="campo"><span>Localidad</span><input name="ciudad" required maxlength="100" placeholder="Ej. Corralejo"></label><button class="btn" type="submit">Buscar</button></form><div id="tiempoLugares" role="status"></div><div class="hoja-botones"><button class="btn btn--fantasma" type="button" data-cerrar>Cerrar</button></div>`);
 const f=$('form',c),salida=$('#tiempoLugares',c);let opciones=[];
 f.onsubmit=async ev=>{ev.preventDefault();const btn=$('[type=submit]',f);btn.disabled=true;salida.textContent='Buscando…';try{opciones=await buscarLocalidades(f.elements.ciudad.value);salida.innerHTML=opciones.length?opciones.map((p,i)=>`<button class="opcion" type="button" data-tiempo-lugar="${i}">${icono('pin')}<span>${esc(p.nombre)}</span></button>`).join(''):'No se han encontrado localidades. Prueba otro nombre.';}catch{salida.textContent='No se pudo buscar. Revisa la conexión.';}finally{btn.disabled=false;}};
 salida.onclick=async ev=>{const b=ev.target.closest('[data-tiempo-lugar]');if(!b)return;const p=opciones[Number(b.dataset.tiempoLugar)];if(!p)return;b.disabled=true;try{if(ctx.filtros?.tiempo?.puntos)ctx.filtros.tiempo.puntos[etapa.id]=0;const ubicacionesTiempo=[...guardadas(v).filter(x=>x.etapaId!==etapa.id),{etapaId:etapa.id,...p}];await ctx.datos.actualizarViajeParcial(v.id,{ubicacionesTiempo},revisionDe(v));cerrarHoja();aviso('Localidad guardada');}catch(e){b.disabled=false;aviso(e.message);}};
}
const valor=(n,u)=>n===null||n===undefined?'—':`${n.toLocaleString('es-ES')}${u}`;
function tarjeta(d,etapa){const x=d.datos,alerta=avisoDia(x),estancia=diasEstancia([d],etapa).length>0;return `<article class="tiempo-dia${alerta?' tiempo-dia--aviso':''}${estancia?' tiempo-dia--estancia':''}"><small>${esc(formatoFecha(d.fecha,{weekday:'short',day:'numeric',month:'short'}))}${estancia?' · estancia':''}</small><strong>${icono(x.weather_code===0?'sol':alerta?'alerta':'nube')} ${esc(estadoTiempo(x.weather_code))}</strong><span>${valor(x.temperature_2m_min,'°')} / ${valor(x.temperature_2m_max,'°')}</span><small>Lluvia ${valor(x.precipitation_probability_max,'%')} · ${valor(x.precipitation_sum,' mm')}</small><small>Viento máx. ${valor(x.wind_speed_10m_max,' km/h')}</small>${alerta?`<strong class="tiempo-aviso">${esc(alerta)}</strong>`:''}</article>`;}
export function pintarTiempo(cont,ctx){
 let vivo=true,gen=0;const pref=(ctx.filtros||={}).tiempo||={};
 const es=etapas(ctx.viaje);if(!es.some(e=>e.id===pref.etapa))pref.etapa='';
 cont.innerHTML=`<h2 class="bloque-titulo">${icono('sol')}Tiempo meteorológico</h2><div class="fila2"><label class="campo"><span>Etapa</span><select id="tiempoEtapa"><option value="">Todas</option>${es.map(e=>`<option value="${esc(e.id)}" ${pref.etapa===e.id?'selected':''}>${esc(e.nombre)}</option>`).join('')}</select></label><label class="campo"><span>Fechas</span><select id="tiempoRango"><option value="estancia">Días de estancia</option><option value="15" ${pref.completo?'selected':''}>15 días disponibles</option></select></label></div><div id="tiempoEtapas"></div><p class="suave">Fuente: <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>. Previsión orientativa: avisamos de tormentas, chubascos intensos o ≥20 mm de lluvia acumulada; no son alertas oficiales. Las fechas más lejanas son menos fiables.</p>`;
 const lista=$('#tiempoEtapas',cont);
 async function mostrar(){const n=++gen,filas=es.filter(e=>!pref.etapa||e.id===pref.etapa);lista.innerHTML='';
  for(const etapa of filas){const ps=referenciasTiempo(ctx,etapa),section=document.createElement('section');section.className='tiempo-etapa';const i=Math.min(Math.max(0,pref.puntos?.[etapa.id]||0),Math.max(0,ps.length-1));
   section.innerHTML=`<div class="mapa-cabecera"><h3>${esc(etapa.nombre)}</h3><button type="button" class="btn-texto" data-localidad>${ps.length?'Cambiar localidad':'Elegir localidad'}</button></div>${ps.length?`<label class="campo"><span>Lugar de referencia</span><select data-punto>${ps.map((p,j)=>`<option value="${j}" ${j===i?'selected':''}>${esc(p.nombre)}</option>`).join('')}</select></label><div data-prevision role="status">Consultando…</div>`:'<p class="suave">Selecciona una localidad para ver la previsión.</p>'}`;
   lista.appendChild(section);$('[data-localidad]',section).onclick=()=>hojaLugar(ctx,etapa);if(!ps.length)continue;
   $('[data-punto]',section).onchange=ev=>{(pref.puntos||={})[etapa.id]=Number(ev.target.value);mostrar();};const salida=$('[data-prevision]',section);
   consultarDias(ps[i]).then(r=>{if(!vivo||n!==gen)return;const ds=diasEstancia(r.dias,etapa,pref.completo);salida.innerHTML=ds.length?`<div class="tiempo-dias">${ds.map(d=>tarjeta(d,etapa)).join('')}</div><small class="suave">${r.antiguo?'Copia anterior, sin actualizar · ':''}Consultado ${esc(new Date(r.consultado).toLocaleString('es-ES'))}</small>`:'<p class="suave">Los días de esta estancia quedan fuera de la previsión disponible. Selecciona «15 días disponibles» para ver el tiempo próximo.</p>';}).catch(e=>{if(vivo&&n===gen)salida.textContent=e.message;});
  }
 }
 $('#tiempoEtapa',cont).onchange=ev=>{pref.etapa=ev.target.value;mostrar();};$('#tiempoRango',cont).onchange=ev=>{pref.completo=ev.target.value==='15';mostrar();};mostrar();return ()=>{vivo=false;gen++;};
}
