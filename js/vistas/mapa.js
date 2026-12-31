// Mapamundi 3D: países coloreados según vuestros viajes. Pulsar un país abre su ficha.
import {COLORES_VISUALES} from '../apariencia.js';
import {montarGloboExplorar} from '../globo-explorar.js';
import { movimientoReducido } from '../navegacion.js';
import { cargarGlobo,cargarPaises } from '../mapa-visual.js';
import { $, esc, abrirHoja } from '../ui.js';
import { icono } from '../iconos.js';
import { pais } from '../paises.js';
import { REGIONES_ES, regionEtapa, regionesDeViaje } from '../regiones-es.js';
import { clasificarViaje, paisesDeViaje, rangoFechas, formatoFecha, nochesEntre, diasEntre } from '../calculos.js';

const ARREGLOS_ISO = { France: 'FR', Norway: 'NO' };

const ESTADOS = {
  viajado: { color: COLORES_VISUALES.gris, texto: 'Pasados' },
  actual: { color:COLORES_VISUALES.acento, texto:'En curso' },
  planeado: { color: COLORES_VISUALES.tinta, texto: 'Planeados' },
  deseo: { color: '#A0AEC0', texto: 'Por descubrir' },
  recomendado: {color:'#D2DCE8',texto:'Recomendaciones sin viaje'},
};
const PRIORIDAD = ['actual','viajado','planeado','deseo','recomendado'];

function estadoDeViaje(v) {
  const c = clasificarViaje(v);
  return c === 'pasado' ? 'viajado' : c === 'actual' ? 'actual' : c === 'deseo' ? 'deseo' : 'planeado';
}

/** { ES: { estado, viajes: [...] } } */
export function resumenPorPais(viajes,recomendaciones=[]) {
  const out = {};
  for (const v of viajes) {
    if (clasificarViaje(v) === 'cancelado') continue;
    const est = estadoDeViaje(v);
    for (const p of paisesDeViaje(v)) {
      out[p] ||= { estado: est, viajes: [], recomendaciones:0 };
      out[p].viajes.push(v);
      if (PRIORIDAD.indexOf(est) < PRIORIDAD.indexOf(out[p].estado)) out[p].estado = est;
    }
  }
  for(const r of recomendaciones){if(r.entidad!=='recomendacion'||r.estado==='archivado'||!r.pais)continue;out[r.pais]||={estado:'recomendado',viajes:[],recomendaciones:0};out[r.pais].recomendaciones++;}
  return out;
}

/** España mantiene su país en el globo; su ficha distingue las regiones conocidas. */
export function resumenPorRegion(viajes) {
  const out = {};
  for (const v of viajes) {
    if (clasificarViaje(v) === 'cancelado') continue;
    const estado = estadoDeViaje(v);
    for (const region of regionesDeViaje(v)) {
      const item = out[region.codigo] ||= { region, estado, viajes: [] };
      if (!item.viajes.some(x => x === v || (v.id && x.id === v.id))) item.viajes.push(v);
      if (PRIORIDAD.indexOf(estado) < PRIORIDAD.indexOf(item.estado)) item.estado = estado;
    }
  }
  return out;
}

function grupoEtapas(titulo, etapas, estado) {
  if (!etapas.length) return '';
  return `<p class="etiqueta region-etiqueta">${esc(titulo)}${estado ? ` <span class="dist" style="background:${ESTADOS[estado].color}22;color:${ESTADOS[estado].color}">${ESTADOS[estado].texto}</span>` : ''}</p>
    <div class="minis">${etapas.map(e => `<a class="mini" href="#/viaje/${encodeURIComponent(e.viaje.id)}/resumen"><span class="mini-ico" style="color:var(--tinta)">${icono('pin')}</span>
    <span class="mini-texto"><strong>${esc(e.nombre)}</strong><small>${esc(e.viaje.nombre)}${e.fechaInicio ? ` · ${formatoFecha(e.fechaInicio,{day:'numeric',month:'short',year:'numeric'})} · ${nochesEntre(e.fechaInicio,e.fechaFin)} noches` : ''}</small></span></a>`).join('')}</div>`;
}

function etapasPais(codigo, etapas, viajes) {
  if (codigo !== 'ES') return grupoEtapas('Etapas', etapas);
  const regiones = resumenPorRegion(viajes);
  return REGIONES_ES.map(r => grupoEtapas(r.nombre, etapas.filter(e => regionEtapa(e)?.codigo === r.codigo), regiones[r.codigo]?.estado)).join('') +
    grupoEtapas('Sin comunidad indicada', etapas.filter(e => !regionEtapa(e)));
}

function fichaPais(codigo, info, ctx) {
  const p = pais(codigo);
  const etapas = info.viajes.flatMap((v) =>
    (v.etapas || []).filter((e) => e.pais === codigo).map((e) => ({ ...e, viaje: v })),
  );
  const c = abrirHoja(`
    <div class="ficha-pais">
      <span class="ficha-pais-bandera">${icono('globo')}</span>
      <h2 class="hoja-titulo">${esc(p?.nombre||codigo)}</h2>
      <span class="dist" style="background:${ESTADOS[info.estado].color}22;color:${ESTADOS[info.estado].color}">${ESTADOS[info.estado].texto}</span>
    </div>
    ${etapasPais(codigo, etapas, info.viajes)}
    ${info.recomendaciones?`<p><a class="btn btn--fantasma btn--sm" href="#/biblioteca/${encodeURIComponent(codigo)}">Ver ${info.recomendaciones} ${info.recomendaciones===1?'recomendación':'recomendaciones'}</a></p>`:''}
    <p class="etiqueta">Viajes</p>
    <div class="menu-opciones">${info.viajes
      .map(
        (v) => `<a class="opcion" href="#/viaje/${encodeURIComponent(v.id)}/resumen">${icono(clasificarViaje(v) === 'deseo' ? 'estrella' : 'maleta')}<span><strong>${esc(v.nombre)}</strong><small>${
          clasificarViaje(v) === 'deseo' ? 'Viaje por descubrir' : (rangoFechas(v.fechaInicio, v.fechaFin) || esc(v.periodoAproximado || 'Fechas por definir'))
        }</small></span></a>`,
      )
      .join('')}</div>
    <div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cerrar</button></div>`);
  c.querySelectorAll('a[href^="#/"]').forEach((a) => a.addEventListener('click', () => document.getElementById('hoja').close()));
}

export async function montar(root, _params, ctx) {
  $('#btnVolver', root).innerHTML = icono('atras');
  $('#btnVolver', root).onclick = () => ctx.ir('#/viajes');

  const viajes = await ctx.datos.listViajes();
  let recomendaciones=[];
  try{recomendaciones=await ctx.datos.listarBiblioteca();}catch{const estado=$('#paisesEstado',root);estado.innerHTML='<span>No se pudieron cargar las recomendaciones; se muestran los viajes.</span> <button class="btn btn--fantasma btn--sm">Reintentar</button>';estado.querySelector('button').onclick=()=>ctx.ir(location.hash);}
  const activos=viajes.filter(v=>clasificarViaje(v)!=='cancelado');
  const vividos=activos.filter(v=>clasificarViaje(v)==='pasado');
  const visitados=new Set(vividos.flatMap(paisesDeViaje));
  $('#mapamundiCifras', root).innerHTML = `<div class="cifra"><strong>${activos.length}</strong><span>${activos.length===1?'viaje':'viajes'}</span></div><div class="cifra"><strong>${visitados.size}</strong><span>${visitados.size===1?'país visitado':'países visitados'}</span></div><div class="cifra"><strong>${vividos.reduce((n,v)=>n+diasEntre(v.fechaInicio,v.fechaFin).length,0)}</strong><span>días viajados</span></div>`;
  const porPais = resumenPorPais(activos,recomendaciones);
  const cuenta = (est) => Object.values(porPais).filter((x) => x.estado === est).length;
  $('#leyenda', root).innerHTML = PRIORIDAD.filter(k=>k!=='recomendado'||cuenta(k)>0).map(
    (k) => `<span class="leyenda-item"><i style="background:${ESTADOS[k].color}"></i>${ESTADOS[k].texto} <strong>${cuenta(k)}</strong></span>`,
  ).join('');

  const lista=$('#paisesLista',root);
  lista.innerHTML=Object.entries(porPais).sort(([a],[b])=>(pais(a)?.nombre||a).localeCompare(pais(b)?.nombre||b,'es')).map(([codigo,info])=>`<button type="button" class="mini" data-pais="${esc(codigo)}"><span class="mini-ico">${icono('pin')}</span><span class="mini-texto"><strong>${esc(pais(codigo)?.nombre||codigo)}</strong><small>${esc(ESTADOS[info.estado].texto)} · ${info.viajes.length} ${info.viajes.length===1?'viaje':'viajes'}${codigo==='ES' && Object.keys(resumenPorRegion(info.viajes)).length ? ' · '+Object.keys(resumenPorRegion(info.viajes)).length+(Object.keys(resumenPorRegion(info.viajes)).length===1?' región':' regiones') : ''}${info.recomendaciones?' · '+info.recomendaciones+' '+(info.recomendaciones===1?'recomendación':'recomendaciones'):''}</small></span>${icono("adelante")}</button>`).join('')||'<div class="estado-visual">'+icono('pin')+'<p>Aún no hay destinos. Añade un viaje o una recomendación.</p></div>';
  lista.querySelectorAll('[data-pais]').forEach(b=>b.onclick=()=>fichaPais(b.dataset.pais,porPais[b.dataset.pais],ctx));
  const cont = $('#globo', root);
  const abrir=m=>{
    if(!m.viajes.length){abrirHoja(`<h2 class="hoja-titulo">${esc(m.nombre)}</h2><p>Casa · ubicación representativa.</p><button class="btn" data-cerrar>Cerrar</button>`);return;}
    const c=abrirHoja(`<h2 class="hoja-titulo">${esc(m.nombre)}</h2>${m.aprox?'<p class="suave">Ubicación representativa del destino.</p>':''}<div class="menu-opciones">${m.viajes.map(v=>`<a class="opcion" href="#/viaje/${encodeURIComponent(v.id)}/resumen">${icono('maleta')}<span>${esc(v.nombre)}</span>${icono('adelante')}</a>`).join('')}</div><button class="btn btn--fantasma" data-cerrar>Cerrar</button>`);
    c.querySelectorAll('a[href^="#/"]').forEach(a=>a.onclick=()=>document.getElementById('hoja').close());
  };
  return montarGloboExplorar(cont,$('#girarGlobo',root),activos,abrir);
}
