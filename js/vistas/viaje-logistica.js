import {tituloVisible} from '../clasificacion-actividad.js';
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
  return `<article class="logi" data-id="${esc(el.id)}"><button class="registro-fila" type="button" data-accion="ver"><span class="fila-icono">${icono(iconoElemento(el))}</span><span class="registro-texto"><strong class="logi-fecha">${rango}</strong><strong>${esc(tituloVisible(el))}</strong>${distintivoReserva(el)}</span><span class="registro-precio">${real?esc(formatoEuros(real,viaje.moneda))+' pp':''}</span>${icono('adelante')}</button></article>`;
}

export function pintar(cont, ctx) { pintarLogistica(cont,ctx,tarjeta); }
