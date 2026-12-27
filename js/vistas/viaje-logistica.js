// Subpestaña Logística: transportes, alojamientos y coche en línea de tiempo.
import { $$, esc, distintivoReserva, enlacesHtml, vacio } from '../ui.js';
import { icono, iconoElemento } from '../iconos.js';
import { hojaElemento } from '../hojas.js';
import { formatoFecha, nochesEntre, diasEntre, costeElementoPP, formatoEuros } from '../calculos.js';

const GRUPOS = [
  ['transporte', 'Vuelos y traslados', 'avion'],
  ['alojamiento', 'Alojamientos', 'cama'],
  ['coche', 'Coche', 'coche'],
];

function tarjeta(el, viaje) {
  const rango =
    el.fechaFin && (el.tipo === 'alojamiento' || el.tipo === 'coche')
      ? `${formatoFecha(el.fecha, { day: 'numeric', month: 'short' })} → ${formatoFecha(el.fechaFin, { day: 'numeric', month: 'short' })} · ${
          el.tipo === 'alojamiento' ? `${nochesEntre(el.fecha, el.fechaFin)} noches` : `${diasEntre(el.fecha, el.fechaFin).length} días`
        }`
      : `${formatoFecha(el.fecha, { weekday: 'short', day: 'numeric', month: 'short' })}${el.hora ? ' · ' + esc(el.hora) : ''}${el.horaFin ? '–' + esc(el.horaFin) : ''}`;
  const coste = costeElementoPP(el, viaje, 'coste');
  const real = costeElementoPP(el, viaje, 'costeReal');
  return `<article class="logi" data-id="${el.id}">
    <span class="logi-punto">${icono(iconoElemento(el))}</span>
    <div class="logi-cuerpo">
      <div class="act-fila"><span class="logi-fecha">${rango}</span>${distintivoReserva(el)}</div>
      <h4>${esc(el.titulo)}</h4>
      ${
        (el.origen || el.destino) && !el.titulo.includes(el.origen || '—')
          ? `<p class="act-meta">${esc(el.origen || '')} → ${esc(el.destino || '')}</p>`
          : el.ubicacion && el.ubicacion !== el.titulo
            ? `<p class="act-meta">${icono('pin')}${esc(el.ubicacion)}</p>`
            : ''
      }
      <div class="logi-datos">
        ${el.localizador ? `<span>${icono('documento')}Localizador <strong>${esc(el.localizador)}</strong></span>` : ''}
        ${coste ? `<span>${icono('cartera')}${formatoEuros(coste, viaje.moneda)} pp estimado</span>` : ''}
        ${real ? `<span>${icono('moneda')}${formatoEuros(real, viaje.moneda)} pp real</span>` : ''}
      </div>
      ${el.descripcion ? `<p class="act-desc">${esc(el.descripcion)}</p>` : ''}
      <div class="act-acciones">${enlacesHtml(el, viaje)}<button type="button" class="btn-icono" data-accion="editar" aria-label="Editar">${icono('editar')}</button></div>
    </div>
  </article>`;
}

export function pintar(cont, ctx) {
  const { viaje, elementos } = ctx;
  const activos = elementos.filter((e) => !['idea','descartado','alternativa'].includes(e.estado));
  const html = GRUPOS.map(([tipo, titulo, ico]) => {
    const lista = activos
      .filter((e) => e.tipo === tipo)
      .sort((a, b) => ((a.fecha || '') + (a.hora || '')).localeCompare((b.fecha || '') + (b.hora || '')));
    return `<section class="bloque">
      <h2 class="bloque-titulo">${icono(ico)}${titulo} <span class="contador">${lista.length}</span>
        <button type="button" class="btn-texto" data-nuevo="${tipo}">${icono('mas')}Añadir</button></h2>
      ${lista.length ? `<div class="linea-tiempo">${lista.map((e) => tarjeta(e, viaje)).join('')}</div>` : '<p class="suave">Nada todavía.</p>'}
    </section>`;
  }).join('');
  cont.innerHTML = activos.some((e) => GRUPOS.some(([t]) => t === e.tipo)) ? html : vacio('Aquí irán vuelos, ferris, alojamientos y coche.', 'maleta') + html;

  $$('[data-nuevo]', cont).forEach(
    (b) => (b.onclick = () => hojaElemento(ctx, { tipo: b.dataset.nuevo, estado: 'planificado', fecha: viaje.fechaInicio, reserva: 'por-reservar' })),
  );
  $$('.logi', cont).forEach((card) => {
    card.querySelector('[data-accion="editar"]').onclick = () => hojaElemento(ctx, elementos.find((x) => x.id === card.dataset.id));
  });
}