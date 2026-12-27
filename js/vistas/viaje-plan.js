// Subpestaña Plan: día a día, por etapas y franjas.
import { FRANJAS } from '../config.js';
import { $, $$, esc, tarjetaElemento } from '../ui.js';
import { icono } from '../iconos.js';
import { hojaElemento, hojaHueco } from '../hojas.js';
import {
  diasEntre,
  formatoFecha,
  etapasEnDia,
  elementosPorFranja,
  alojamientoDeNoche,
  hoyIso,
} from '../calculos.js';

const ICONO_FRANJA = { mañana: 'sol', mediodía: 'cubiertos', tarde: 'camara', noche: 'estrella' };

function chipsEtapas(viaje, sel) {
  return `<div class="chips-filtro">
    <button type="button" class="chip-filtro ${!sel ? 'sel' : ''}" data-etapa="">Todo</button>
    ${(viaje.etapas || [])
      .map((e) => `<button type="button" class="chip-filtro ${sel === e.id ? 'sel' : ''}" data-etapa="${e.id}" style="--c:${e.color}">${esc(e.nombre)}</button>`)
      .join('')}
  </div>`;
}

function dia(fecha, i, ctx) {
  const { viaje, elementos } = ctx;
  const etapas = etapasEnDia(viaje, fecha);
  const traslado = etapas.length > 1;
  const titulo = viaje.notasDia?.[fecha];
  const aloj = alojamientoDeNoche(elementos, fecha);
  const porFranja = elementosPorFranja(elementos, fecha);
  const etapa = etapas[etapas.length - 1];

  const franjas = FRANJAS.map((f) => {
    const items = porFranja[f];
    return `<div class="franja">
      <div class="franja-etiqueta">${icono(ICONO_FRANJA[f])}<span>${f}</span></div>
      <div class="franja-items">
        ${items.map((el) => tarjetaElemento(el, viaje)).join('')}
        ${items.length ? '' : `<button type="button" class="hueco" data-hueco="${f}">${icono('mas')}Añadir</button>`}
      </div>
    </div>`;
  }).join('');

  return `<article class="dia ${fecha === hoyIso() ? 'dia--hoy' : ''}" id="d-${fecha}" data-fecha="${fecha}" style="--c:${etapa?.color || 'var(--atlantico)'}">
    <header class="dia-cabecera">
      <div class="dia-fecha"><span>Día ${i + 1}</span><strong>${formatoFecha(fecha, { day: 'numeric' })}</strong><span>${formatoFecha(fecha, { month: 'short' })}</span></div>
      <div class="dia-info">
        <p class="dia-semana">${formatoFecha(fecha, { weekday: 'long' })} ${etapa ? `· <span class="dia-etapa">${esc(etapa.nombre)}</span>` : ''}</p>
        <h3>${esc(titulo || (traslado ? 'Día de traslado' : 'Día libre para explorar'))}</h3>
        <div class="dia-chips">
          ${traslado ? `<span class="dist dist--traslado">${icono('ruta')}${etapas.map((e) => esc(e.nombre)).join(' → ')}</span>` : ''}
          ${aloj ? `<span class="dist dist--aloj">${icono('cama')}${esc(aloj.titulo)}</span>` : ''}
        </div>
      </div>
    </header>
    <div class="dia-cuerpo">${franjas}</div>
  </article>`;
}

export function pintar(cont, ctx) {
  const { viaje } = ctx;
  const sel = ctx.filtros.planEtapa || '';
  let dias = diasEntre(viaje.fechaInicio, viaje.fechaFin);
  const todos = dias;
  if (sel) {
    const e = viaje.etapas.find((x) => x.id === sel);
    if (e?.fechaInicio) dias = dias.filter((d) => d >= e.fechaInicio && d <= e.fechaFin);
  }

  const sinAsignar = ctx.elementos.filter(e=>e.estado==='sin-asignar' || (!e.fecha && !['idea','descartado'].includes(e.estado)));
  cont.innerHTML = `
    <section class="bloque"><h2 class="bloque-titulo">Actividades sin asignar</h2>
      ${sinAsignar.length ? sinAsignar.map(e=>tarjetaElemento(e,viaje)).join('') : '<p class="suave">Todavía no hay actividades sin asignar.</p>'}
      <button type="button" class="btn btn--fantasma btn--sm" id="crearSinAsignar">${icono('mas')} Añadir actividad</button></section>
    ${!dias.length?'<p class="suave">El viaje aún no tiene fechas completas. Puedes guardar actividades y asignarlas más adelante.</p>':''}
    ${chipsEtapas(viaje, sel)}
    <div class="tira-dias">${dias
      .map((d) => `<button type="button" class="tira-dia" data-ir="${d}"><small>${formatoFecha(d, { weekday: 'narrow' })}</small><strong>${formatoFecha(d, { day: 'numeric' })}</strong></button>`)
      .join('')}</div>
    <div class="dias">${dias.map((d) => dia(d, todos.indexOf(d), ctx)).join('')}</div>`;

  $('#crearSinAsignar',cont).onclick=()=>hojaElemento(ctx,{estado:'sin-asignar'});
  $$('[data-etapa]', cont).forEach(
    (b) => (b.onclick = () => ((ctx.filtros.planEtapa = b.dataset.etapa), pintar(cont, ctx))),
  );
  $$('[data-ir]', cont).forEach(
    (a) =>
      (a.onclick = () => {
        const destino = $(`#d-${a.dataset.ir}`, cont);
        window.scrollTo({ top: destino.getBoundingClientRect().top + window.scrollY - 70, behavior: 'smooth' });
      }),
  );
  $$('[data-hueco]', cont).forEach((b) => {
    b.onclick = () => hojaHueco(ctx, b.closest('.dia').dataset.fecha, b.dataset.hueco);
  });
  $$('.act', cont).forEach((card) => {
    $('[data-accion="editar"]', card).onclick = () => hojaElemento(ctx, ctx.elementos.find((x) => x.id === card.dataset.id));
  });
}