import {editarRegistro} from './editar-registro.js';
// Subpestaña Resumen: la "ficha de agencia" del viaje.
import { calcularPresupuesto } from '../presupuesto.js';
import { $, $$, esc, distintivoReserva, enlacesHtml } from '../ui.js';
import { icono, iconoElemento } from '../iconos.js';
import { pais } from '../paises.js';
import { hojaViaje, NOTAS } from '../hojas.js';
import {
  diasEntre,
  nochesEntre,
  formatoFecha,
  totalesViaje,
  formatoEuros,
  hoyIso,
  porReservar,
  clasificarViaje,
} from '../calculos.js';

function ruta(viaje) {
  return `<ol class="ruta">${(viaje.etapas || [])
    .map((e) => {
      const p = pais(e.pais);
      const noches = e.fechaInicio && e.fechaFin ? nochesEntre(e.fechaInicio, e.fechaFin) : null;
      return `<li class="ruta-etapa" style="--c:${e.color || 'var(--atlantico)'}">
        <span class="ruta-punto"></span>
        <div><strong>${p?.bandera || ''} ${esc(e.nombre)}</strong>
        <small>${e.fechaInicio ? `${formatoFecha(e.fechaInicio, { day: 'numeric', month: 'short' })} – ${formatoFecha(e.fechaFin, { day: 'numeric', month: 'short' })}` : ''}${noches ? ` · ${noches} noches` : ''}</small></div>
      </li>`;
    })
    .join('')}</ol>`;
}

function kpis(viaje, els,jornadas=[]) {
  const p=calcularPresupuesto(viaje,els,jornadas);
  const est=p.totalPP, real=p.realPP;
  const planes = els.filter((e) => !['idea','descartado','alternativa'].includes(e.estado) && e.tipo !== 'alojamiento').length;
  const ideas = els.filter((e) => e.estado === 'idea').length;
  const pend = porReservar(els).length;
  const k = (ico, valor, txt, clase = '') => `<div class="kpi ${clase}">${icono(ico)}<strong>${valor}</strong><span>${txt}</span></div>`;
  return `<div class="kpis">
    ${k('sol', diasEntre(viaje.fechaInicio, viaje.fechaFin).length, 'días')}
    ${k('ruta', (viaje.etapas || []).length, 'etapas')}
    ${k('calendario', planes, 'planes')}
    ${k('idea', ideas, 'ideas')}
    ${k('cartera', p.conocidos || p.porCategoria.some(c=>c.pendiente!==null) ? formatoEuros(est, viaje.moneda) : '—', p.incompleto?'previsión parcial pp':'previsión pp')}
    ${k('moneda', p.conocidos ? formatoEuros(real, viaje.moneda) : '—', 'real conocido pp')}
    ${k('alerta', pend, 'por reservar', pend ? 'kpi--aviso' : '')}
  </div>`;
}

function filaMini(el, viaje) {
  const cuando = el.fecha ? formatoFecha(el.fecha, { weekday: 'short', day: 'numeric', month: 'short' }) : '';
  return `<button type="button" class="mini" data-id="${esc(el.id)}">
    <span class="mini-ico">${icono(iconoElemento(el))}</span>
    <span class="mini-texto"><strong>${esc(el.titulo)}</strong><small>${cuando}${el.hora ? ' · ' + esc(el.hora) : ''}${el.fechaFin && el.tipo === 'alojamiento' ? ` → ${formatoFecha(el.fechaFin, { day: 'numeric', month: 'short' })}` : ''}</small></span>
    ${distintivoReserva(el)}
  </button>`;
}

function proxima(viaje, els) {
  const hoy = hoyIso();
  const plan = els
    .filter((e) => e.fecha && !['idea','descartado','alternativa'].includes(e.estado) && e.estado !== 'hecho')
    .sort((a, b) => (a.fecha + (a.hora || '99')).localeCompare(b.fecha + (b.hora || '99')));
  return plan.find((e) => e.fecha >= hoy) || null;
}

function pintarDeseo(cont, ctx) {
  const { viaje, elementos: els } = ctx;
  const paises = [...new Set([...(viaje.paises || []), ...(viaje.etapas || []).map((e) => e.pais)].filter(Boolean))];
  const ideas = els.filter((e) => e.estado === 'idea').length;
  cont.innerHTML = `
    <section class="bloque bloque--destacado">
      <h2 class="bloque-titulo">${icono('globo')}En planificación</h2>
      <p class="suave">Puedes guardar ideas y actividades; añade o confirma fechas cuando lo tengáis claro.</p>
      <button type="button" class="btn btn--bloque" id="aFechas">${icono('calendario')}Editar fechas y estado</button>
    </section>
    <section class="bloque">
      <h2 class="bloque-titulo">${icono('mapa')}Dónde</h2>
      <div class="chips">${paises.map((p) => `<span class="chip">${pais(p)?.bandera||''} ${esc(pais(p)?.nombre||p)}</span>`).join('') || '<span class="suave">Sin país todavía</span>'}</div>
      ${(viaje.etapas || []).length ? `<div style="margin-top:.9rem">${ruta(viaje)}</div>` : ''}
    </section>
    <div class="kpis">
      <div class="kpi">${icono('idea')}<strong>${ideas}</strong><span>ideas</span></div>
      <div class="kpi">${icono('ruta')}<strong>${(viaje.etapas || []).length}</strong><span>lugares</span></div>
    </div>`;
  $('#aFechas', cont).onclick = () => hojaViaje(viaje, { tipo: 'fechas' });
}

export function pintar(cont, ctx) {
  if (clasificarViaje(ctx.viaje) === 'deseo' && !ctx.viaje.fechaInicio && !ctx.viaje.fechaFin) return pintarDeseo(cont, ctx);
  const { viaje, elementos: els } = ctx;
  const sig = proxima(viaje, els);
  const preparativos=(ctx.logistica||[]).filter(e=>e.entidad==='preparativo'&&e.estado==='pendiente');
  const pend = porReservar(els).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
  const alojamientos = els.filter((e) => e.tipo === 'alojamiento' && !['idea','descartado','alternativa'].includes(e.estado)).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
  const vuelos = els.filter((e) => e.tipo === 'transporte' && !['idea','descartado','alternativa'].includes(e.estado)).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
  const notas = viaje.notas || {};
  const hayNotas = NOTAS.some(([k]) => notas[k]);

  cont.innerHTML = `
    <section class="bloque">
      <h2 class="bloque-titulo">${icono('ruta')}La ruta</h2>
      ${ruta(viaje)}
    </section>

    ${kpis(viaje, els,ctx.jornadas)}
    <section class="bloque"><h2 class="bloque-titulo">Preparativos pendientes</h2><p>${preparativos.length} pendientes</p><a class="btn btn--fantasma btn--sm" href="#/viaje/${encodeURIComponent(viaje.id)}/logistica">Ver logística</a></section>

    ${
      sig
        ? `<section class="bloque bloque--destacado">
            <h2 class="bloque-titulo">${icono('brujula')}Lo siguiente</h2>
            <div class="siguiente" data-id="${esc(sig.id)}">
              <div class="siguiente-fecha"><strong>${formatoFecha(sig.fecha, { day: 'numeric' })}</strong><span>${formatoFecha(sig.fecha, { month: 'short' })}</span></div>
              <div><h3>${esc(sig.titulo)}</h3><p>${formatoFecha(sig.fecha, { weekday: 'long' })}${sig.hora ? ' · ' + esc(sig.hora) : sig.franja ? ' · ' + sig.franja : ''}</p>
              <div class="act-acciones">${enlacesHtml(sig, viaje)}</div></div>
            </div>
          </section>`
        : ''
    }

    <section class="bloque">
      <h2 class="bloque-titulo">${icono('alerta')}Pendiente de reservar <span class="contador">${pend.length}</span></h2>
      ${pend.length ? `<div class="minis">${pend.slice(0, 6).map((e) => filaMini(e, viaje)).join('')}</div>` : '<p class="suave">Todo reservado. ¡Bien!</p>'}
    </section>

    <section class="bloque">
      <h2 class="bloque-titulo">${icono('cama')}Dónde dormimos</h2>
      ${alojamientos.length ? `<div class="minis">${alojamientos.map((e) => filaMini(e, viaje)).join('')}</div>` : '<p class="suave">Aún sin alojamientos.</p>'}
    </section>

    <section class="bloque">
      <h2 class="bloque-titulo">${icono('avion')}Vuelos y traslados</h2>
      ${vuelos.length ? `<div class="minis">${vuelos.map((e) => filaMini(e, viaje)).join('')}</div>` : '<p class="suave">Aún sin transportes.</p>'}
    </section>

    <section class="bloque">
      <h2 class="bloque-titulo">${icono('info')}Notas prácticas <button type="button" class="btn-texto" id="editNotas">Editar</button></h2>
      ${
        hayNotas
          ? `<div class="notas">${NOTAS.filter(([k]) => notas[k])
              .map(([k, ico, t]) => `<div class="nota">${icono(ico)}<div><small>${t}</small><p>${esc(notas[k])}</p></div></div>`)
              .join('')}</div>`
          : '<p class="suave">Moneda, enchufes, documentación, clima... Pulsa Editar para añadirlas.</p>'
      }
    </section>`;

  $('#editNotas', cont).onclick = () => hojaViaje(viaje);
  $$('[data-id]', cont).forEach((b) => {
    b.onclick = (ev) => {
      if (ev.target.closest('a')) return;
      const el = els.find((x) => x.id === b.dataset.id);
      if (el) editarRegistro(ctx, el);
    };
  });
}