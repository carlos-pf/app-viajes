import {pintarTiempo} from './tiempo-resumen.js';
// Resumen de un vistazo: ruta, duración, presupuesto, reservas pendientes y notas.
import { calcularPresupuesto } from '../presupuesto.js';
import { $, esc } from '../ui.js';
import { icono } from '../iconos.js';
import { pais } from '../paises.js';
import { regionEtapa } from '../regiones-es.js';
import { hojaViaje, NOTAS } from '../hojas.js';
import { diasEntre, nochesEntre, formatoFecha, hoyIso, porReservar, paisesDeViaje,diasPara,estimacionPartidas,textoEstimacion,formatoEuros } from '../calculos.js';
import { estadoViaje, fechaIsoValida } from '../modelo.js';

function ruta(viaje,elementos=[]) {
  const etapas=viaje.etapas||[];
  if(!etapas.length){
    const destinos=paisesDeViaje(viaje);
    return destinos.length?`<div class="chips">${destinos.map(c=>`<span class="chip">${esc(pais(c)?.nombre||c)}</span>`).join('')}</div>`:'<p class="suave">Sin etapas todavía.</p>';
  }
  return `<ol class="ruta">${etapas.map(e=>{
    const p=pais(e.pais),region=regionEtapa(e);
    const noches=e.fechaInicio&&e.fechaFin?nochesEntre(e.fechaInicio,e.fechaFin):null;
    const fechas=[e.fechaInicio,e.fechaFin].filter(Boolean).map(f=>formatoFecha(f,{day:'numeric',month:'short'})).join(' – ');
    const detalle=[region?.nombre,noches?`${noches} ${noches===1?'noche':'noches'}`:''].filter(Boolean).join(' · ');
    const color=/^#[0-9a-f]{6}$/i.test(e.color||'')?e.color:'var(--atlantico)';
    const transportes=elementos.filter(x=>x.tipo==='transporte'&&x.etapaId===e.id&&!['idea','alternativa','descartado','archivado'].includes(x.estado)&&x.contratacion!=='cancelada');
    return `<li class="ruta-etapa" style="--c:var(--atlantico)"><span class="ruta-punto"></span><div><strong>${esc(e.nombre)}</strong>${detalle?`<small>${esc(detalle)}</small>`:''}${transportes.map(t=>`<small>${icono('avion')} ${esc(t.titulo)}${t.hora?' · '+esc(t.hora):''}</small>`).join('')}</div></li>`;
  }).join('')}</ol>`;
}

/** No inventar fechas ante períodos aproximados ni confundir 0 con importe desconocido. */
export function indicadoresResumen(viaje,elementos=[],jornadas=[],hoy=hoyIso()){
  const exactos=diasEntre(viaje.fechaInicio,viaje.fechaFin).length;
  const estimados=Number.isInteger(viaje.duracionEstimada)&&viaje.duracionEstimada>0?viaje.duracionEstimada:null;
  const inicio=estadoViaje(viaje,hoy)==='proximo'&&fechaIsoValida(viaje.fechaInicio)&&viaje.fechaInicio>hoy
    ?diasPara(viaje.fechaInicio,hoy):null;
  const pendientes=porReservar(elementos).filter(e=>e.estado!=='archivado'&&e.contratacion!=='cancelada').length;
  let real=null,previsto=null,parcial=false,errorPresupuesto=false;
  try{
    const p=calcularPresupuesto(viaje,elementos,jornadas);
    real=p.conocidos?p.real:null;
    previsto=p.conocidos||p.porCategoria.some(c=>c.pendiente!==null)?p.total:null;
    parcial=p.incompleto;
  }catch{errorPresupuesto=true;}
  return {inicio,duracion:exactos||estimados,estimada:!exactos&&!!estimados,real,previsto,parcial,pendientes,errorPresupuesto};
}
function dinero(n,moneda){
  if(n===null)return '—';
  try{return new Intl.NumberFormat('es-ES',{style:'currency',currency:moneda||'EUR',maximumFractionDigits:2}).format(n);}
  catch{return n.toLocaleString('es-ES')+' '+String(moneda||'EUR');}
}
export function tarjetasResumen(viaje,elementos=[],jornadas=[],hoy=hoyIso()){
  const x=indicadoresResumen(viaje,elementos,jornadas,hoy),id=encodeURIComponent(viaje.id),est=estimacionPartidas(elementos,viaje);
  return `<div class="kpis resumen-kpis${x.inicio===null?' resumen-kpis--sin-cuenta':''}">
    ${x.inicio!==null?`<div class="kpi resumen-tiempo">${icono('reloj')}<strong>${x.inicio}</strong><span>${x.inicio===1?'día hasta el viaje':'días hasta el viaje'}</span></div>`:''}
    <div class="kpi resumen-tiempo">${icono('calendario')}<strong>${x.duracion??'—'}</strong><span>${x.duracion===null?'Duración por definir':x.estimada?'días estimados':x.duracion===1?'día de viaje':'días de viaje'}</span></div>
    <a class="kpi resumen-costes" href="#/viaje/${id}/costes">
      <div class="resumen-costes-titulo">${icono('cartera')}<span>Gastos totales</span></div>
      <div class="resumen-costes-valores"><div><strong>${est?esc(formatoEuros(est.pp,viaje.moneda))+' pp':esc(dinero(x.real,viaje.moneda))}</strong><span>${est?'Estimación de partidas · '+esc(formatoEuros(est.total,viaje.moneda))+' total':'Real registrado'}</span>${est?`<span>Real registrado: ${x.real===null?'sin registrar':esc(dinero(x.real,viaje.moneda))}</span>`:''}</div></div><div class="progreso-presupuesto"><span style="width:${x.previsto>0&&x.real!==null&&(!x.parcial||x.previsto>x.real)?Math.min(100,100*x.real/x.previsto):0}%"></span></div><span>${x.previsto===null?(est?'Sin previsión de gasto restante':'Sin previsión'):x.previsto===x.real?(x.parcial?'Previsión parcial · falta estimar':'Sin gasto adicional previsto'):(x.parcial?'Previsión parcial ':'Previsión ')+esc(dinero(x.previsto,viaje.moneda))}</span>
      ${x.errorPresupuesto?'<small class="suave">Revisa el presupuesto en Costes.</small>':''}
    </a>
    ${x.pendientes?`<a class="kpi kpi--aviso resumen-reservas" href="#/viaje/${id}/logistica">${icono('alerta')}<strong>${x.pendientes}</strong><span>por reservar</span></a>`:''}
  </div>`;
}

export function pintar(cont,ctx){
  const {viaje,elementos=[],jornadas=[]}=ctx,notas=viaje.notas||{};
  const hayNotas=NOTAS.some(([k])=>notas[k]);
  cont.innerHTML=`
    <section class="bloque"><h2 class="bloque-titulo">${icono('ruta')}La ruta</h2>${ruta(viaje,elementos)}</section>
    ${tarjetasResumen(viaje,elementos,jornadas)}
    <section class="bloque" id="tiempoResumen"></section>
    <section class="bloque resumen-notas">
      <h2 class="bloque-titulo">${icono('info')}Notas prácticas <button type="button" class="btn-texto" id="editNotas">${icono('editar')}Editar</button></h2>
      ${hayNotas?`<div class="notas">${NOTAS.filter(([k])=>notas[k]).map(([k,ico,t])=>`<div class="nota"><span class="nota-icono">${icono(ico)}</span><div><small>${esc(t)}</small><p>${esc(notas[k])}</p></div></div>`).join('')}</div>`:
      '<p class="suave">Añade información sobre moneda, enchufes, documentación, clima o idioma.</p>'}
    </section>`;
  $('#editNotas',cont).onclick=()=>hojaViaje(viaje,{ctx,tipo:'notas'});
  const panel=$('#tiempoResumen',cont);if(panel&&typeof panel.querySelector==='function')return pintarTiempo(panel,ctx);
}
