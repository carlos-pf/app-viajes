// Subpestaña Logística: transportes, alojamientos y coche en línea de tiempo.
import { pintarLogistica } from './logistica-form.js';
import { $, esc, distintivoReserva, enlacesHtml, vacio } from '../ui.js';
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
  return `<article class="logi" data-id="${esc(el.id)}">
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
         ${false&&el.localizador ? `<span>${icono('documento')}Localizador <strong>${esc(el.localizador)}</strong></span>` : ''}
         ${false&&coste ? `<span>${icono('cartera')}${formatoEuros(coste, viaje.moneda)} pp estimado</span>` : ''}
        ${real ? `<span>${icono('moneda')}${formatoEuros(real, viaje.moneda)} pp real</span>` : ''}
      </div>
       ${false&&el.descripcion ? `<p class="act-desc">${esc(el.descripcion)}</p>` : ''}
      <div class="act-acciones"><button type="button" class="btn btn--sm" data-accion="ver">Ver detalle</button><button type="button" class="btn-icono" data-accion="editar" aria-label="Editar">${icono('editar')}</button></div>
    </div>
  </article>`;
}

export function pintar(cont, ctx) { pintarLogistica(cont,ctx,tarjeta); }
