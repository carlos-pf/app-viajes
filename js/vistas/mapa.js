// Mapamundi 3D: países coloreados según vuestros viajes. Pulsar un país abre su ficha.
import { $, esc, abrirHoja } from '../ui.js';
import { icono } from '../iconos.js';
import { pais } from '../paises.js';
import { clasificarViaje, paisesDeViaje, rangoFechas, formatoFecha, nochesEntre, diasEntre } from '../calculos.js';

const LIBRERIA = 'https://cdn.jsdelivr.net/npm/globe.gl@2.33.1/dist/globe.gl.min.js';
const PAISES_GEO = 'https://cdn.jsdelivr.net/gh/vasturiano/globe.gl@master/example/datasets/ne_110m_admin_0_countries.geojson';
const ARREGLOS_ISO = { France: 'FR', Norway: 'NO' };

const ESTADOS = {
  viajado: { color: '#7A9A5B', texto: 'Viajado' },
  planeado: { color: '#2E6F95', texto: 'Planeado' },
  deseo: { color: '#F2B84B', texto: 'Por descubrir' },
};
const PRIORIDAD = ['viajado', 'planeado', 'deseo'];

function cargarLibreria() {
  if (window.Globe) return Promise.resolve();
  return new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = LIBRERIA;
    s.onload = ok;
    s.onerror = () => mal(new Error('No se pudo cargar el mapa (¿sin conexión?)'));
    document.head.appendChild(s);
  });
}

function estadoDeViaje(v) {
  const c = clasificarViaje(v);
  return c === 'pasado' ? 'viajado' : c === 'deseo' ? 'deseo' : 'planeado';
}

/** { ES: { estado, viajes: [...] } } */
function resumenPorPais(viajes) {
  const out = {};
  for (const v of viajes) {
    if (clasificarViaje(v) === 'cancelado') continue;
    const est = estadoDeViaje(v);
    for (const p of paisesDeViaje(v)) {
      out[p] ||= { estado: est, viajes: [] };
      out[p].viajes.push(v);
      if (PRIORIDAD.indexOf(est) < PRIORIDAD.indexOf(out[p].estado)) out[p].estado = est;
    }
  }
  return out;
}

function fichaPais(codigo, info, ctx) {
  const p = pais(codigo);
  const etapas = info.viajes.flatMap((v) =>
    (v.etapas || []).filter((e) => e.pais === codigo).map((e) => ({ ...e, viaje: v })),
  );
  const c = abrirHoja(`
    <div class="ficha-pais">
      <span class="ficha-pais-bandera">${p.bandera}</span>
      <h2 class="hoja-titulo">${esc(p.nombre)}</h2>
      <span class="dist" style="background:${ESTADOS[info.estado].color}22;color:${ESTADOS[info.estado].color}">${ESTADOS[info.estado].texto}</span>
    </div>
    ${
      etapas.length
        ? `<p class="etiqueta">Etapas</p><div class="minis">${etapas
            .map(
              (e) => `<div class="mini"><span class="mini-ico" style="color:${e.color || 'var(--atlantico)'}">${icono('pin')}</span>
            <span class="mini-texto"><strong>${esc(e.nombre)}</strong><small>${esc(e.viaje.nombre)}${
              e.fechaInicio ? ` · ${formatoFecha(e.fechaInicio, { day: 'numeric', month: 'short', year: 'numeric' })} · ${nochesEntre(e.fechaInicio, e.fechaFin)} noches` : ''
            }</small></span></div>`,
            )
            .join('')}</div>`
        : ''
    }
    <p class="etiqueta">Viajes</p>
    <div class="menu-opciones">${info.viajes
      .map(
        (v) => `<a class="opcion" href="#/viaje/${v.id}/resumen">${icono(v.tipo === 'deseo' ? 'estrella' : 'maleta')}<span><strong>${esc(v.nombre)}</strong><small>${
          v.tipo === 'deseo' ? 'Viaje por descubrir' : rangoFechas(v.fechaInicio, v.fechaFin)
        }</small></span></a>`,
      )
      .join('')}</div>
    <div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cerrar</button></div>`);
  c.querySelectorAll('a.opcion').forEach((a) => a.addEventListener('click', () => document.getElementById('hoja').close()));
}

export async function montar(root, _params, ctx) {
  $('#btnVolver', root).innerHTML = icono('atras');
  $('#btnVolver', root).onclick = () => ctx.ir('#/viajes');

  const viajes = await ctx.datos.listViajes();
  const activos=viajes.filter(v=>clasificarViaje(v)!=='cancelado');
  const vividos=activos.filter(v=>clasificarViaje(v)==='pasado');
  const visitados=new Set(vividos.flatMap(paisesDeViaje));
  $('#mapamundiCifras', root).innerHTML = `<div class="cifra"><strong>${activos.length}</strong><span>viajes</span></div><div class="cifra"><strong>${visitados.size}</strong><span>países visitados</span></div><div class="cifra"><strong>${vividos.reduce((n,v)=>n+diasEntre(v.fechaInicio,v.fechaFin).length,0)}</strong><span>días viajados</span></div>`;
  const porPais = resumenPorPais(activos);
  const cuenta = (est) => Object.values(porPais).filter((x) => x.estado === est).length;
  $('#leyenda', root).innerHTML = PRIORIDAD.map(
    (k) => `<span class="leyenda-item"><i style="background:${ESTADOS[k].color}"></i>${ESTADOS[k].texto} <strong>${cuenta(k)}</strong></span>`,
  ).join('');

  const cont = $('#globo', root);
  let globo = null;
  const ajustar = () => globo?.width(cont.clientWidth).height(cont.clientHeight);

  try {
    const [, geo] = await Promise.all([cargarLibreria(), fetch(PAISES_GEO).then((r) => r.json())]);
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
    globo.controls().autoRotate = true;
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