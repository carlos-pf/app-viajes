import { $, $$, esc, banderas, abrirHoja, cerrarHoja, aviso, estadoReserva } from '../ui.js';
import { icono } from '../iconos.js';
import { hojaViaje } from '../hojas.js';
import {
  clasificarViaje,
  diasEntre,
  diasPara,
  rangoFechas,
  paisesDeViaje,
  totalesViaje,
  formatoEuros,
  formatoFecha,
} from '../calculos.js';

export function portadaEstilo(v) {
  return v.portadaUrl ? `background-image:url('${esc(v.portadaUrl)}')` : '';
}

export function portadaClase(v) {
  let h = 0;
  for (const ch of v.id || v.nombre || '') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return v.portadaUrl ? 'portada portada--foto' : `portada portada--${(h % 5) + 1}`;
}

export async function cargarEjemplo(ctx) {
  const ya = await ctx.datos.getViaje('demo-gomera');
  if (!ya) {
    const demo = await fetch('js/demo-gomera.json').then((r) => r.json());
    await ctx.datos.crearViajeCompleto(demo.viaje, demo.elementos);
  }
  aviso('Viaje de ejemplo cargado');
  ctx.ir('#/viaje/demo-gomera/resumen');
}

function menuMas(ctx) {
  const c = abrirHoja(`
    <h2 class="hoja-titulo">Añadir un viaje</h2>
    <div class="menu-opciones">
      <button type="button" class="opcion" data-op="nuevo">${icono('calendario')}<span><strong>Viaje con fechas</strong><small>Itinerario cerrado o por cerrar</small></span></button>
      <button type="button" class="opcion" data-op="deseo">${icono('globo')}<span><strong>Viaje por descubrir</strong><small>Un sueño: país y algún sitio, sin fechas</small></span></button>
      <button type="button" class="opcion" data-op="importar">${icono('subir')}<span><strong>Importar</strong><small>Boceto de Copilot (JSON) o Excel antiguo</small></span></button>
      <button type="button" class="opcion" data-op="ejemplo">${icono('estrella')}<span><strong>Viaje de ejemplo</strong><small>Fuerteventura y La Gomera</small></span></button>
    </div>
    <div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cerrar</button></div>`);
  $$('[data-op]', c).forEach(
    (b) =>
      (b.onclick = () => {
        const op = b.dataset.op;
        if (op === 'nuevo' || op === 'deseo')
          hojaViaje(null, { tipo: op === 'deseo' ? 'deseo' : 'fechas', alGuardar: (v) => ctx.ir(`#/viaje/${v.id}/resumen`) });
        if (op === 'importar') (cerrarHoja(), ctx.ir('#/importar'));
        if (op === 'ejemplo') (cerrarHoja(), cargarEjemplo(ctx));
      }),
  );
}

function tarjetaProxima(v, els) {
  const estado = clasificarViaje(v);
  const d = diasPara(v.fechaInicio);
  const cuenta = estado === 'actual' ? 'De viaje ahora' : d === 1 ? 'Mañana' : `En ${d} días`;
  const dias = diasEntre(v.fechaInicio, v.fechaFin).length;
  const { total } = totalesViaje(els, v);
  const pend = els.filter((e) => estadoReserva(e) === 'por-reservar' && e.estado !== 'idea' && e.estado !== 'descartado').length;
  const ruta = (v.etapas || []).map((e) => esc(e.nombre)).join('<span class="ruta-sep">→</span>');
  return `<a class="tarjeta-viaje" href="#/viaje/${v.id}/resumen">
    <div class="${portadaClase(v)}" style="${portadaEstilo(v)}">
      <span class="pildora pildora--clara">${icono('reloj')}${cuenta}</span>
      <span class="portada-banderas">${banderas(paisesDeViaje(v))}</span>
    </div>
    <div class="tarjeta-cuerpo">
      <h3>${esc(v.nombre)}</h3>
      <p class="tarjeta-fechas">${icono('calendario')}${rangoFechas(v.fechaInicio, v.fechaFin)}</p>
      ${ruta ? `<p class="tarjeta-ruta">${ruta}</p>` : ''}
      <div class="chips">
        <span class="chip">${icono('sol')}${dias} días</span>
        <span class="chip">${icono('ruta')}${(v.etapas || []).length} etapas</span>
        ${total ? `<span class="chip">${icono('cartera')}${formatoEuros(total, v.moneda)} pp</span>` : ''}
        ${pend ? `<span class="chip chip--aviso">${icono('alerta')}${pend} por reservar</span>` : ''}
      </div>
    </div>
  </a>`;
}

function tarjetaPasada(v) {
  return `<a class="tarjeta-pasada" href="#/viaje/${v.id}/resumen">
    <div class="${portadaClase(v)}" style="${portadaEstilo(v)}"><span class="portada-banderas">${banderas(paisesDeViaje(v))}</span></div>
    <div class="tarjeta-pasada-texto">
      <strong>${esc(v.nombre)}</strong>
      <small>${formatoFecha(v.fechaInicio, { month: 'long', year: 'numeric' })} · ${diasEntre(v.fechaInicio, v.fechaFin).length} días</small>
    </div>
  </a>`;
}

function tarjetaDeseo(v) {
  const lugares = (v.etapas || []).map((e) => esc(e.nombre)).join(' · ');
  return `<a class="tarjeta-deseo" href="#/viaje/${v.id}/resumen">
    <div class="${portadaClase(v)}" style="${portadaEstilo(v)}"><span class="portada-banderas">${banderas(paisesDeViaje(v))}</span></div>
    <div class="tarjeta-pasada-texto">
      <strong>${esc(v.nombre)}</strong>
      <small>${lugares || 'Sin etapas todavía'}</small>
    </div>
  </a>`;
}

export async function montar(root, _params, ctx) {
  $('#btnInicio', root).innerHTML = icono('arriba');
  $('#btnInicio', root).onclick = () => ctx.ir('#/inicio');
  $('#btnMas', root).innerHTML = icono('mas');
  $('#btnMas', root).onclick = () => menuMas(ctx);

  const viajes = await ctx.datos.listViajes();
  $('#btnMapa .acceso-mapa-globo', root).innerHTML = icono('globo');
  const proximos = viajes
    .filter((v) => ['proximo', 'actual'].includes(clasificarViaje(v)))
    .sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));
  const pasados = viajes.filter((v) => clasificarViaje(v) === 'pasado');
  const deseos = viajes.filter((v) => clasificarViaje(v) === 'deseo');

  const paises = new Set(viajes.filter((v) => clasificarViaje(v) !== 'deseo').flatMap(paisesDeViaje));
  const diasViajados = pasados.reduce((s, v) => s + diasEntre(v.fechaInicio, v.fechaFin).length, 0);
  $('#cifras', root).innerHTML = `
    <div class="cifra"><strong>${viajes.length}</strong><span>viajes</span></div>
    <div class="cifra"><strong>${paises.size}</strong><span>países</span></div>
    <div class="cifra"><strong>${diasViajados}</strong><span>días viajados</span></div>`;

  $('#bloqueDeseos', root).hidden = !deseos.length;
  $('#deseos', root).innerHTML = deseos.map(tarjetaDeseo).join('');

  if (!viajes.length) {
    $('#btnMapa', root).hidden = true;
    $('#bloqueProximos', root).hidden = true;
    $('#bloquePasados', root).hidden = true;
    $('#vacio', root).innerHTML = `<div class="vacio vacio--grande">
      ${icono('maleta')}
      <h2>Vuestro primer viaje os espera</h2>
      <p>Creadlo desde cero, importad un boceto o probad con el de ejemplo.</p>
      <button type="button" class="btn" id="vNuevo">${icono('mas')}Nuevo viaje</button>
      <button type="button" class="btn btn--fantasma" id="vEjemplo">${icono('estrella')}Cargar viaje de ejemplo</button>
    </div>`;
    $('#vNuevo', root).onclick = () => menuMas(ctx);
    $('#vEjemplo', root).onclick = () => cargarEjemplo(ctx);
    return;
  }

  const elementos = Object.fromEntries(
    await Promise.all(proximos.map(async (v) => [v.id, await ctx.datos.getElementos(v.id)])),
  );
  $('#bloqueProximos', root).hidden = !proximos.length;
  $('#proximos', root).innerHTML = proximos.map((v) => tarjetaProxima(v, elementos[v.id])).join('');
  $('#bloquePasados', root).hidden = !pasados.length;
  $('#pasados', root).innerHTML = pasados.map(tarjetaPasada).join('');
}