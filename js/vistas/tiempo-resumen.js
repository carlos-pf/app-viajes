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
const valor=(n,u)=>n===null||n===undefined?'—':`${n.toLocaleString('es-ES',u==='°'?{minimumFractionDigits:0,maximumFractionDigits:0}:{})}${u}`;
const localidadCorta=n=>[...new Set(String(n).split(',').map(p=>p.trim()).filter(Boolean))].slice(0,2).join(', ');
function tarjeta(d,etapa,min,max){const x=d.datos,alerta=avisoDia(x),estancia=diasEstancia([d],etapa).length>0;
 const lo=x.temperature_2m_min,hi=x.temperature_2m_max,span=Math.max(1,max-min),valido=Number.isFinite(lo)&&Number.isFinite(hi);
 return `<button type="button" class="tiempo-dia${estancia?' tiempo-dia--estancia':''}" data-dia-tiempo="${esc(d.fecha)}" aria-label="${esc(formatoFecha(d.fecha))}, ${esc(estadoTiempo(x.weather_code))}, ${valor(hi,'°')} máxima, ${valor(lo,'°')} mínima"><small>${esc(formatoFecha(d.fecha,{weekday:'short',day:'numeric'}))}</small><span class="tiempo-icono">${icono(x.weather_code===0?'sol':alerta?'alerta':'nube')}</span><strong>${valor(hi,'°')}</strong><span class="tiempo-min">${valor(lo,'°')}</span><span class="rango-temperatura">${valido?`<i style="left:${100*(lo-min)/span}%;width:${Math.max(3,100*(hi-lo)/span)}%"></i>`:''}</span>${x.precipitation_probability_max!=null?`<small>${icono('gota')} ${valor(x.precipitation_probability_max,'%')}</small>`:''}${alerta?'<small>Revisar aviso</small>':''}</button>`;
}
function detalleDia(d){const x=d.datos,a=avisoDia(x);abrirHoja(`<h2 class="hoja-titulo">${esc(formatoFecha(d.fecha,{weekday:'long',day:'numeric',month:'long'}))}</h2><p>${esc(estadoTiempo(x.weather_code))}</p><p>Máxima ${valor(x.temperature_2m_max,'°')} · mínima ${valor(x.temperature_2m_min,'°')}</p><p>Lluvia: ${valor(x.precipitation_probability_max,'%')} · ${valor(x.precipitation_sum,' mm')}</p><p>Viento máximo: ${valor(x.wind_speed_10m_max,' km/h')}</p>${a?`<p>${esc(a)}</p>`:''}<button class="btn" data-cerrar>Cerrar</button>`);}
export function pintarTiempo(cont,ctx){
 let vivo=true,gen=0;const pref=(ctx.filtros||={}).tiempo||={};
 const es=etapas(ctx.viaje);if(!es.some(e=>e.id===pref.etapa))pref.etapa='';
 cont.innerHTML=`<h2 class="bloque-titulo">${icono('sol')}Tiempo meteorológico <button type="button" class="btn-texto" id="tiempoAjustes">${icono('ajustes')} Ajustes</button></h2><div id="tiempoEtapas"></div><details class="tiempo-fuente"><summary>Información de la previsión</summary><p class="suave">Fuente: <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>. Previsión orientativa: avisamos de tormentas, chubascos intensos o ≥20 mm de lluvia acumulada; no son alertas oficiales. Las fechas más lejanas son menos fiables.</p></details>`;
 const lista=$('#tiempoEtapas',cont);
 $('#tiempoAjustes',cont).onclick=()=>{const c=abrirHoja(`<h2 class="hoja-titulo">Ajustes del tiempo</h2><label class="campo"><span>Etapa</span><select id="tiempoEtapa"><option value="">Todas</option>${es.map(e=>`<option value="${esc(e.id)}" ${pref.etapa===e.id?'selected':''}>${esc(e.nombre)}</option>`).join('')}</select></label><label class="campo"><span>Fechas</span><select id="tiempoRango"><option value="estancia">Días de estancia</option><option value="15" ${pref.completo?'selected':''}>15 días disponibles</option></select></label><button class="btn" id="tiempoAplicar">Aplicar</button>`);
 $('#tiempoAplicar',c).onclick=()=>{pref.etapa=$('#tiempoEtapa',c).value;pref.completo=$('#tiempoRango',c).value==='15';cerrarHoja();mostrar();};};
 async function mostrar(){const n=++gen,filas=es.filter(e=>!pref.etapa||e.id===pref.etapa);lista.innerHTML='';
  for(const etapa of filas){const ps=referenciasTiempo(ctx,etapa),section=document.createElement('section');section.className='tiempo-etapa';const i=Math.min(Math.max(0,pref.puntos?.[etapa.id]||0),Math.max(0,ps.length-1));
  const fechas=[etapa.fechaInicio,etapa.fechaFin].filter(Boolean).map(f=>formatoFecha(f,{day:'numeric',month:'short'})).join(' – ');
  section.innerHTML=`<div class="tiempo-cabecera"><div><h3>${esc(etapa.nombre)}${fechas?' · '+esc(fechas):''}</h3><small>${ps.length?esc(localidadCorta(ps[i].nombre)):'Sin localidad de referencia'}</small></div><button type="button" class="btn-texto tiempo-localidad" data-localidad aria-label="Ajustar localidad">${icono('ajustes')}<span>Localidad</span></button></div>${ps.length?'<div data-prevision role="status" class="estado-carga tiempo-cargando">Consultando…</div>':'<p class="fila-vacia">Elige una localidad para ver la previsión.</p>'}`;
  lista.appendChild(section);$('[data-localidad]',section).onclick=()=>{if(!ps.length)return hojaLugar(ctx,etapa);const c=abrirHoja(`<h2 class="hoja-titulo">Localidad de referencia</h2><label class="campo"><span>Localidad</span><select data-punto>${ps.map((p,j)=>`<option value="${j}" ${j===i?'selected':''}>${esc(p.nombre)}</option>`).join('')}</select></label><button class="btn" id="tiempoPuntoAceptar">Aplicar</button><button class="btn btn--fantasma" id="tiempoBuscar">Buscar otra localidad</button>`);$('#tiempoPuntoAceptar',c).onclick=()=>{(pref.puntos||={})[etapa.id]=Number($('[data-punto]',c).value);cerrarHoja();mostrar();};$('#tiempoBuscar',c).onclick=()=>hojaLugar(ctx,etapa);};if(!ps.length)continue;
  const salida=$('[data-prevision]',section);
  consultarDias(ps[i]).then(r=>{if(!vivo||n!==gen)return;salida.classList.remove('estado-carga','tiempo-cargando');const ds=diasEstancia(r.dias,etapa,pref.completo),mins=ds.map(d=>d.datos.temperature_2m_min).filter(Number.isFinite),maxs=ds.map(d=>d.datos.temperature_2m_max).filter(Number.isFinite);
  salida.innerHTML=ds.length?`<div class="tiempo-dias">${ds.map(d=>tarjeta(d,etapa,Math.min(...mins),Math.max(...maxs))).join('')}</div>${r.antiguo?'<p class="suave">Previsión guardada, sin actualizar</p>':''}`:'<p class="fila-vacia">Fechas fuera de la previsión disponible. Puedes consultar los próximos 15 días en Ajustes.</p>';
  $$('[data-dia-tiempo]',salida).forEach(b=>b.onclick=()=>detalleDia(ds.find(d=>d.fecha===b.dataset.diaTiempo)));
  }).catch(()=>{if(vivo&&n===gen){salida.classList.remove('estado-carga','tiempo-cargando');salida.innerHTML='<div class="estado-visual" role="alert">No se pudo consultar la previsión. Revisa la conexión.<button class="btn btn--fantasma">Reintentar</button></div>';salida.querySelector('button').onclick=mostrar;}});
  }
 }
 mostrar();return ()=>{vivo=false;gen++;};
}
