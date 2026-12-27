// Mapamundi 3D: países coloreados según vuestros viajes. Pulsar un país abre su ficha.
import { movimientoReducido } from '../navegacion.js';
import { cargarGlobo,cargarPaises } from '../mapa-visual.js';
import { $, esc, abrirHoja } from '../ui.js';
import { icono } from '../iconos.js';
import { pais } from '../paises.js';
import { REGIONES_ES, regionEtapa, regionesDeViaje } from '../regiones-es.js';
import { clasificarViaje, paisesDeViaje, rangoFechas, formatoFecha, nochesEntre, diasEntre } from '../calculos.js';

const ARREGLOS_ISO = { France: 'FR', Norway: 'NO' };

const ESTADOS = {
  viajado: { color: '#7A9A5B', texto: 'Pasados' },
  actual: { color:'#9A4C2F', texto:'En curso' },
  planeado: { color: '#2E6F95', texto: 'Planeados' },
  deseo: { color: '#F2B84B', texto: 'Por descubrir' },
  recomendado: {color:'#8B5C92',texto:'Recomendaciones sin viaje'},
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
    <div class="minis">${etapas.map(e => `<a class="mini" href="#/viaje/${encodeURIComponent(e.viaje.id)}/resumen"><span class="mini-ico" style="color:${/^#[0-9a-f]{6}$/i.test(e.color||'')?e.color:'var(--atlantico)'}">${icono('pin')}</span>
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
      <span class="ficha-pais-bandera">${p?.bandera||''}</span>
      <h2 class="hoja-titulo">${esc(p?.nombre||codigo)}</h2>
      <span class="dist" style="background:${ESTADOS[info.estado].color}22;color:${ESTADOS[info.estado].color}">${ESTADOS[info.estado].texto}</span>
    </div>
    ${etapasPais(codigo, etapas, info.viajes)}
    ${info.recomendaciones?`<p><a class="btn btn--fantasma btn--sm" href="#/biblioteca/${encodeURIComponent(codigo)}">Ver ${info.recomendaciones} recomendaciones</a></p>`:''}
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
  try{recomendaciones=await ctx.datos.listarBiblioteca();}catch{$('#paisesEstado',root).textContent='No se pudieron cargar las recomendaciones; se muestran los viajes.';}
  const activos=viajes.filter(v=>clasificarViaje(v)!=='cancelado');
  const vividos=activos.filter(v=>clasificarViaje(v)==='pasado');
  const visitados=new Set(vividos.flatMap(paisesDeViaje));
  $('#mapamundiCifras', root).innerHTML = `<div class="cifra"><strong>${activos.length}</strong><span>viajes</span></div><div class="cifra"><strong>${visitados.size}</strong><span>países visitados</span></div><div class="cifra"><strong>${vividos.reduce((n,v)=>n+diasEntre(v.fechaInicio,v.fechaFin).length,0)}</strong><span>días viajados</span></div>`;
  const porPais = resumenPorPais(activos,recomendaciones);
  const cuenta = (est) => Object.values(porPais).filter((x) => x.estado === est).length;
  $('#leyenda', root).innerHTML = PRIORIDAD.filter(k=>k!=='recomendado'||cuenta(k)>0).map(
    (k) => `<span class="leyenda-item"><i style="background:${ESTADOS[k].color}"></i>${ESTADOS[k].texto} <strong>${cuenta(k)}</strong></span>`,
  ).join('');

  const lista=$('#paisesLista',root);
  lista.innerHTML=Object.entries(porPais).sort(([a],[b])=>(pais(a)?.nombre||a).localeCompare(pais(b)?.nombre||b,'es')).map(([codigo,info])=>`<button type="button" class="mini" data-pais="${esc(codigo)}"><span class="mini-ico">${pais(codigo)?.bandera||'🌐'}</span><span class="mini-texto"><strong>${esc(pais(codigo)?.nombre||codigo)}</strong><small>${esc(ESTADOS[info.estado].texto)} · ${info.viajes.length} viajes${codigo==='ES' && Object.keys(resumenPorRegion(info.viajes)).length ? ' · '+Object.keys(resumenPorRegion(info.viajes)).length+' regiones' : ''} · ${info.recomendaciones} recomendaciones</small></span></button>`).join('')||'<p class="suave">Aún no hay destinos.</p>';
  lista.querySelectorAll('[data-pais]').forEach(b=>b.onclick=()=>fichaPais(b.dataset.pais,porPais[b.dataset.pais],ctx));
  const cont = $('#globo', root);
  let globo = null;
  const ajustar = () => globo?.width(cont.clientWidth).height(cont.clientHeight);

  try {
    const [, geo] = await Promise.all([cargarGlobo(), cargarPaises()]);
    const iso = (f) => ARREGLOS_ISO[f.properties.ADMIN] || f.properties.ISO_A2;
    const color = (f) => (porPais[iso(f)] ? ESTADOS[porPais[iso(f)].estado].color : 'rgba(255,253,249,0.92)');
    cont.innerHTML = '';
    globo = window
      .Globe()(cont)
      .backgroundColor('rgba(0,0,0,0)')
      .showAtmosphere(true)
      .atmosphereColor('#9cc3d5')
      .atmosphereAltitude(0.18)
      .globeImageUrl(null)
      .polygonsData(geo.features.filter((f) => f.properties.ISO_A2 !== 'AQ'))
      .polygonCapColor(color)
      .polygonSideColor(() => 'rgba(31,42,55,0.08)')
      .polygonStrokeColor(() => 'rgba(31,42,55,0.25)')
      .polygonAltitude((f) => (porPais[iso(f)] ? 0.03 : 0.006))
      .polygonLabel((f) => {
        const p = pais(iso(f));
        const info = porPais[iso(f)];
        return `<div class="globo-etiqueta">${p?.bandera || ''} ${esc(p?.nombre || f.properties.ADMIN)}${info ? `<small>${ESTADOS[info.estado].texto}</small>` : ''}</div>`;
      })
      .onPolygonHover((f) => {
        globo.polygonAltitude((g) => (g === f ? 0.06 : porPais[iso(g)] ? 0.03 : 0.006));
        cont.style.cursor = f && porPais[iso(f)] ? 'pointer' : 'grab';
      })
      .onPolygonClick((f) => {
        const info = porPais[iso(f)];
        if (info) fichaPais(iso(f), info, ctx);
      });

    const mar = globo.globeMaterial();
    mar.color?.set('#dcebf2');
    globo.controls().autoRotate = !movimientoReducido();
    globo.controls().autoRotateSpeed = 0.6;
    globo.pointOfView({ lat: 30, lng: -10, altitude: cont.clientWidth < 500 ? 3.2 : 2.6 });
    ajustar();
    window.addEventListener('resize', ajustar);
  } catch (e) {
    cont.innerHTML = `<div class="vacio">${icono('globo')}<p>${esc(e.message)}</p></div>`;
  }

  return () => {
    window.removeEventListener('resize', ajustar);
    globo?.pauseAnimation?.();
    globo?._destructor?.();
  };
}