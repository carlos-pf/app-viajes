import { $, $$, esc, abrirHoja, cerrarHoja, aviso, estadoReserva } from '../ui.js';
import { icono } from '../iconos.js';
import { hojaViaje } from '../hojas.js';
import { clasificarViaje,diasEntre,diasPara,rangoFechas,totalesViaje,formatoEuros,formatoFecha,etiquetaCuentaViaje,estimacionPartidas,textoEstimacion } from '../calculos.js';

import { imagenPortada } from '../destinos.js';
import { clavePlaneado } from '../modelo.js';

export function portadaEstilo(v) { return "background-image:url('"+imagenPortada(v)+"')"; }
export function portadaClase() { return 'portada portada--foto'; }
export async function cargarEjemplo(ctx) {
  try {
    if (!await ctx.datos.getViaje('demo-gomera')) {
      const r=await fetch('js/demo-gomera.json'); if (!r.ok) throw new Error('No se pudo cargar el ejemplo.');
      const demo=await r.json(); await ctx.datos.crearViajeCompleto(demo.viaje,demo.elementos);
    }
    aviso('Viaje de ejemplo cargado'); ctx.ir('#/viaje/demo-gomera/resumen');
  } catch(e) { aviso(e.message); }
}
export function menuMas(ctx) {
  const c=abrirHoja(`<h2 class="hoja-titulo">Añadir un viaje</h2><div class="menu-opciones">
    <button class="opcion" data-op="nuevo">${icono('mas')}<span><strong>Desde cero</strong><small>Con fechas o sin ellas</small></span></button>
    <button class="opcion" data-op="importar">${icono('subir')}<span><strong>Importar</strong><small>Boceto JSON o Excel</small></span></button>
    <button class="opcion" data-op="ejemplo">${icono('estrella')}<span><strong>Viaje de ejemplo</strong><small>Cargar el itinerario de ejemplo</small></span></button>
    </div><div class="hoja-botones"><button class="btn btn--fantasma" data-cerrar>Cerrar</button></div>`);
  $$('[data-op]',c).forEach(b=>b.onclick=()=>{
    if(b.dataset.op==='nuevo') hojaViaje(null,{ctx,alGuardar:v=>ctx.ir(`#/viaje/${encodeURIComponent(v.id)}/resumen`)});
    if(b.dataset.op==='importar'){cerrarHoja();ctx.ir('#/importar');}
    if(b.dataset.op==='ejemplo'){cerrarHoja();cargarEjemplo(ctx);}
  });
}
function fechas(v) {
  const rango=rangoFechas(v.fechaInicio,v.fechaFin);
  const duracion=v.duracionEstimada ? `${v.duracionEstimada} días estimados` : '';
  return rango ? rango : [v.periodoAproximado,duracion].filter(Boolean).join(' · ') || (v.fechaInicio ? formatoFecha(v.fechaInicio,{day:'numeric',month:'long',year:'numeric'})+' · vuelta por definir' : 'Sin fechas');
}
function href(v){return '#/viaje/'+encodeURIComponent(v.id);}
function portada(v, etiqueta, stats='', mostrarImagen=true) {
  return `<div class="viaje-foto${mostrarImagen?'':' viaje-foto--sin-imagen'}" style="${mostrarImagen?portadaEstilo(v):''}"><span class="foto-insignia">${esc(etiqueta)}</span>${mostrarImagen?'':'<span class="foto-placeholder">'+icono('maleta')+'</span>'}<div class="foto-texto"><h3>${esc(v.nombre)}</h3><p>${esc(fechas(v))}</p>${stats?'<p class="foto-estadisticas">'+esc(stats)+'</p>':''}</div></div>`;
}
function tarjetaProxima(v, els, mostrarImagen=true) {
 const estado=clasificarViaje(v),d=diasPara(v.fechaInicio),dias=diasEntre(v.fechaInicio,v.fechaFin).length;
 const cuenta=etiquetaCuentaViaje(v);
 const estimacion=els?estimacionPartidas(els,v):null;
 const pend=els?.filter(e=>estadoReserva(e)==='por-reservar'&&!['idea','descartado','alternativa'].includes(e.estado)).length||0;
 const stats=[dias?dias+(dias===1?' día':' días'):'',v.etapas?.length?v.etapas.length+(v.etapas.length===1?' etapa':' etapas'):'',textoEstimacion(estimacion,v.moneda||'EUR')].filter(Boolean).join(' · ');
 const ruta=(v.etapas||[]).map(e=>esc(e.nombre)).join(' · ');
 return `<a class="tarjeta-viaje" href="${href(v)}">${portada(v,cuenta,[stats,pend?pend+' por reservar':''].filter(Boolean).join(' · '),mostrarImagen)}</a>`;
}
function tarjetaCompacta(v,mostrarImagen=true) {
 const etiquetas={deseo:'Por descubrir',pasado:'Vivido',cancelado:'Cancelado'};
 return `<a class="tarjeta-pasada" href="${href(v)}">${portada(v,etiquetas[clasificarViaje(v)]||'Viaje','',mostrarImagen)}</a>`;
}
export async function montar(root,params,ctx) {
  const descubrir=params[0]==='deseos';
  const mas=$('#btnMas',root); mas.innerHTML=icono('mas')+(descubrir?'Añadir destino':'Nuevo viaje'); mas.onclick=()=>descubrir?hojaViaje(null,{ctx,tipo:'deseo',alGuardar:v=>ctx.ir(href(v))}):menuMas(ctx);
  if(descubrir){
    $('#tituloViajes',root).textContent='Por descubrir';
    $('#subtituloViajes',root).textContent='Destinos para soñar y empezar a planear.';
    $('#volverViajes',root).hidden=false;
  }
  const estado=$('#estadoLista',root);
  try {
    const viajes=await ctx.datos.listViajes(); estado.hidden=true;
    const grupos={actual:[],proximo:[],deseo:[],pasado:[],cancelado:[]};
    viajes.forEach(v=>grupos[clasificarViaje(v)].push(v));
    grupos.proximo.sort((a,b)=>clavePlaneado(a).localeCompare(clavePlaneado(b)));
    const imagenes=new Map(),usadas=new Set();
    const mostrarImagen=v=>{if(imagenes.has(v.id))return imagenes.get(v.id);const imagen=imagenPortada(v),mostrar=!usadas.has(imagen);usadas.add(imagen);imagenes.set(v.id,mostrar);return mostrar;};
    const pintar=(id,grupo,fn)=>{ const bloque=$('#bloque'+id,root); bloque.hidden=!grupo.length; $('#'+id.toLowerCase(),root).innerHTML=grupo.map(v=>fn(v,mostrarImagen(v))).join(''); };
    grupos.pasado.sort((a,b)=>String(b.fechaFin||b.fechaInicio||'').localeCompare(String(a.fechaFin||a.fechaInicio||'')));
    if(descubrir){
      pintar('Deseos',grupos.deseo,tarjetaCompacta);
      if(!grupos.deseo.length) $('#vacio',root).innerHTML=`<div class="vacio vacio--grande">${icono('brujula')}<h2>¿Qué lugar os gustaría descubrir?</h2><p>Añadid un destino aunque aún no tengáis fechas.</p></div>`;
      return;
    }
    const portal=$('#portalDeseos',root);portal.hidden=false;
    $('#icoPortalDeseos',root).innerHTML=icono('brujula');
    $('#cuentaDeseos',root).textContent=grupos.deseo.length===1?'1 destino por descubrir':`${grupos.deseo.length} destinos por descubrir`;
    pintar('Actuales',grupos.actual,(v,mostrar)=>tarjetaProxima(v,null,mostrar));
    pintar('Proximos',grupos.proximo,(v,mostrar)=>tarjetaProxima(v,null,mostrar));
    pintar('Pasados',grupos.pasado,tarjetaCompacta);
    pintar('Cancelados',grupos.cancelado,tarjetaCompacta);
    // El detalle económico y de reservas es complementario; si falla, conservar las tarjetas.
    const vivos=[...grupos.actual,...grupos.proximo];
    const datos=Object.fromEntries(await Promise.all(vivos.map(async v=>[v.id,await ctx.datos.getElementos(v.id).catch(()=>null)])));
    pintar('Actuales',grupos.actual,(v,mostrar)=>tarjetaProxima(v,datos[v.id],mostrar));
    pintar('Proximos',grupos.proximo,(v,mostrar)=>tarjetaProxima(v,datos[v.id],mostrar));
    if (!viajes.length) {
      $('#vacio',root).innerHTML=`<div class="vacio vacio--grande">${icono('maleta')}<h2>Vuestro primer viaje os espera</h2><p>Creadlo desde cero o importad un boceto.</p><button class="btn" id="vNuevo">${icono('mas')} Nuevo viaje</button><button class="btn btn--fantasma" id="vEjemplo">Cargar viaje de ejemplo</button></div>`;
      $('#vNuevo',root).onclick=()=>menuMas(ctx);
      $('#vEjemplo',root)?.addEventListener('click',()=>cargarEjemplo(ctx));
    }
  } catch (e) {estado.hidden=false;estado.innerHTML='<div class="estado-visual" role="alert">'+icono('alerta')+'<p>No se han podido cargar los viajes. Revisa la conexión.</p><button class="btn">Reintentar</button></div>';estado.querySelector('button').onclick=()=>ctx.ir(location.hash);}
}
