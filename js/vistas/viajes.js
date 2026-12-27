import { $, $$, esc, banderas, abrirHoja, cerrarHoja, aviso, estadoReserva } from '../ui.js';
import { icono } from '../iconos.js';
import { hojaViaje } from '../hojas.js';
import { clasificarViaje,diasEntre,diasPara,rangoFechas,paisesDeViaje,totalesViaje,formatoEuros,formatoFecha } from '../calculos.js';

// Solo imágenes http(s) y evitar interpolar sintaxis CSS en atributos de estilo.
function portadaUrl(v) {
  try { const u=new URL(v.portadaUrl); return ['https:','http:'].includes(u.protocol) ? u.href.replace(/['()]/g,c=>'%'+c.charCodeAt(0).toString(16)) : ''; } catch { return ''; }
}
export function portadaEstilo(v) {
  const url=portadaUrl(v); return url ? `background-image:url('${esc(url)}')` : '';
}
export function portadaClase(v) {
  let h=0;
  for (const ch of v.id || v.nombre || '') h=(h*31+ch.charCodeAt(0))>>>0;
  return portadaUrl(v)?'portada portada--foto':`portada portada--${h%5+1}`;
}
export async function cargarEjemplo(ctx) {
  try {
    if (!await ctx.datos.getViaje('demo-gomera')) {
      const r=await fetch('js/demo-gomera.json'); if (!r.ok) throw new Error('No se pudo cargar el ejemplo.');
      const demo=await r.json(); await ctx.datos.crearViajeCompleto(demo.viaje,demo.elementos);
    }
    aviso('Viaje de ejemplo cargado'); ctx.ir('#/viaje/demo-gomera/resumen');
  } catch(e) { aviso(e.message); }
}
function menuMas(ctx) {
  const c=abrirHoja(`<h2 class="hoja-titulo">Añadir un viaje</h2><div class="menu-opciones">
    <button class="opcion" data-op="nuevo">${icono('mas')}<span><strong>Desde cero</strong><small>Con fechas o sin ellas</small></span></button>
    <button class="opcion" data-op="importar">${icono('subir')}<span><strong>Importar</strong><small>Boceto JSON o Excel</small></span></button>
    <button class="opcion" data-op="ejemplo">${icono('estrella')}<span><strong>Viaje de ejemplo</strong><small>Cargar el itinerario de ejemplo</small></span></button>
    </div><div class="hoja-botones"><button class="btn btn--fantasma" data-cerrar>Cerrar</button></div>`);
  $$('[data-op]',c).forEach(b=>b.onclick=()=>{
    if(b.dataset.op==='nuevo') hojaViaje(null,{alGuardar:v=>ctx.ir(`#/viaje/${encodeURIComponent(v.id)}/resumen`)});
    if(b.dataset.op==='importar'){cerrarHoja();ctx.ir('#/importar');}
    if(b.dataset.op==='ejemplo'){cerrarHoja();cargarEjemplo(ctx);}
  });
}
function fechas(v) {
  const rango=rangoFechas(v.fechaInicio,v.fechaFin);
  const duracion=v.duracionEstimada ? `${v.duracionEstimada} días estimados` : '';
  return rango ? rango + (v.confirmado===false?' · provisional':'') : [v.periodoAproximado,duracion].filter(Boolean).join(' · ') || (v.fechaInicio ? formatoFecha(v.fechaInicio,{day:'numeric',month:'long',year:'numeric'})+' · vuelta por definir' : 'Sin fechas');
}
function href(v){return '#/viaje/'+encodeURIComponent(v.id);}
function portada(v, etiqueta='') {
  return `<div class="${portadaClase(v)}" style="${portadaEstilo(v)}">${etiqueta?`<span class="pildora pildora--clara">${icono('reloj')}${esc(etiqueta)}</span>`:''}<span class="portada-banderas">${banderas(paisesDeViaje(v))}</span></div>`;
}
function tarjetaProxima(v, els) {
  const estado=clasificarViaje(v), d=diasPara(v.fechaInicio), dias=diasEntre(v.fechaInicio,v.fechaFin).length;
  const cuenta=estado==='actual'?'De viaje ahora':d===1?'Mañana':d>1?`En ${d} días`:'Próximo';
  const total=els ? totalesViaje(els,v).total : 0;
  const pend=els?.filter(e=>estadoReserva(e)==='por-reservar'&&!['idea','descartado','alternativa'].includes(e.estado)).length||0;
  const ruta=(v.etapas||[]).map(e=>esc(e.nombre)).join('<span class="ruta-sep">→</span>');
  return `<a class="tarjeta-viaje" href="${href(v)}">${portada(v,cuenta)}<div class="tarjeta-cuerpo"><h3>${esc(v.nombre)}</h3><p class="tarjeta-fechas">${icono('calendario')}${esc(fechas(v))}</p>
    ${ruta?`<p class="tarjeta-ruta">${ruta}</p>`:''}<div class="chips">${dias?`<span class="chip">${dias} días</span>`:''}${v.etapas?.length?`<span class="chip">${v.etapas.length} etapas</span>`:''}
    ${total?`<span class="chip">${icono('cartera')}${esc(formatoEuros(total,v.moneda||'EUR'))} pp</span>`:''}${pend?`<span class="chip chip--aviso">${icono('alerta')}${pend} por reservar</span>`:''}</div></div></a>`;
}
function tarjetaCompacta(v) {
  return `<a class="tarjeta-pasada" href="${href(v)}">${portada(v)}<div class="tarjeta-pasada-texto"><strong>${esc(v.nombre)}</strong><small>${esc(fechas(v))}</small></div></a>`;
}
export async function montar(root,params,ctx) {
  const descubrir=params[0]==='deseos';
  const mas=$('#btnMas',root); mas.innerHTML=icono('mas')+(descubrir?'Añadir destino':'Nuevo viaje'); mas.onclick=()=>descubrir?hojaViaje(null,{tipo:'deseo',alGuardar:v=>ctx.ir(href(v))}):menuMas(ctx);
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
    grupos.proximo.sort((a,b)=>String(a.fechaInicio||'9999').localeCompare(String(b.fechaInicio||'9999')));
    const pintar=(id,grupo,fn)=>{ const bloque=$('#bloque'+id,root); bloque.hidden=!grupo.length; $('#'+id.toLowerCase(),root).innerHTML=grupo.map(fn).join(''); };
    grupos.pasado.sort((a,b)=>String(b.fechaFin||b.fechaInicio||'').localeCompare(String(a.fechaFin||a.fechaInicio||'')));
    if(descubrir){
      pintar('Deseos',grupos.deseo,tarjetaCompacta);
      if(!grupos.deseo.length) $('#vacio',root).innerHTML=`<div class="vacio vacio--grande">${icono('brujula')}<h2>¿Qué lugar os gustaría descubrir?</h2><p>Añadid un destino aunque aún no tengáis fechas.</p></div>`;
      return;
    }
    const portal=$('#portalDeseos',root);portal.hidden=false;
    $('#icoPortalDeseos',root).innerHTML=icono('brujula');
    $('#cuentaDeseos',root).textContent=grupos.deseo.length===1?'1 destino por descubrir':`${grupos.deseo.length} destinos por descubrir`;
    pintar('Actuales',grupos.actual,v=>tarjetaProxima(v,null));
    pintar('Proximos',grupos.proximo,v=>tarjetaProxima(v,null));
    pintar('Pasados',grupos.pasado,tarjetaCompacta);
    pintar('Cancelados',grupos.cancelado,tarjetaCompacta);
    // El detalle económico y de reservas es complementario; si falla, conservar las tarjetas.
    const vivos=[...grupos.actual,...grupos.proximo];
    const datos=Object.fromEntries(await Promise.all(vivos.map(async v=>[v.id,await ctx.datos.getElementos(v.id).catch(()=>null)])));
    pintar('Actuales',grupos.actual,v=>tarjetaProxima(v,datos[v.id]));
    pintar('Proximos',grupos.proximo,v=>tarjetaProxima(v,datos[v.id]));
    if (!viajes.length) {
      $('#vacio',root).innerHTML=`<div class="vacio vacio--grande">${icono('maleta')}<h2>Vuestro primer viaje os espera</h2><p>Creadlo desde cero o importad un boceto.</p><button class="btn" id="vNuevo">${icono('mas')} Nuevo viaje</button><button class="btn btn--fantasma" id="vEjemplo">Cargar viaje de ejemplo</button></div>`;
      $('#vNuevo',root).onclick=()=>menuMas(ctx);
      $('#vEjemplo',root)?.addEventListener('click',()=>cargarEjemplo(ctx));
    }
  } catch (e) {estado.hidden=false;estado.textContent='No se han podido cargar los viajes. Vuelve a abrir la pantalla para intentarlo de nuevo.';}
}
