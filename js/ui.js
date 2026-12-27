import { enlaceLugar } from './geo.js';
import { urlSegura } from './biblioteca.js';
import { icono, iconoElemento, COLOR_TIPO } from './iconos.js';
import { pais } from './paises.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function aviso(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(aviso._t);
  aviso._t = setTimeout(() => (t.hidden = true), 2800);
}

/** Panel que sube desde abajo. Devuelve el contenedor para enganchar eventos. */
export function abrirHoja(html) {
  const hoja = $('#hoja');
  const cont = $('#hojaContenido');
  cont.innerHTML = `<div class="hoja-asa"></div>${html}`;
  if (!hoja.open) hoja.showModal();
  $$('[data-cerrar]', cont).forEach((b) => b.addEventListener('click', cerrarHoja));
  hoja.onclick = (ev) => {
    if (ev.target === hoja) cerrarHoja();
  };
  return cont;
}

export function cerrarHoja() {
  const hoja = $('#hoja');
  if (hoja.open) hoja.close();
}

export function banderas(codigos = []) {
  return codigos.map((c) => pais(c)?.bandera || '').join(' ');
}

export function estadoReserva(el) {
  return el.reserva || (el.estado === 'reservado' ? 'reservado' : null);
}

export function distintivoReserva(el) {
  const r = estadoReserva(el);
  if (r === 'reservado') return `<span class="dist dist--ok">${icono('check')}Reservado</span>`;
  if (r === 'por-reservar') return `<span class="dist dist--pend">${icono('reloj')}Por reservar</span>`;
  return '';
}

export function urlMapa(el, viaje) {
  const mapa = (el.enlaces || []).find((l) => l.clase === 'mapa' && urlSegura(l.url));
  if (mapa) return urlSegura(mapa.url);
  const etapa = (viaje?.etapas || []).find((e) => e.id === el.etapaId);
  return enlaceLugar(el,[etapa?.nombre,pais(el.pais||etapa?.pais)?.nombre].filter(Boolean).join(', '));
}

export function enlacesHtml(el, viaje, { conMapa = true } = {}) {
  const links = (el.enlaces || [])
    .filter((l) => l.clase !== 'mapa' && urlSegura(l.url))
    .map(
      (l) =>
        `<a class="chip-enlace" href="${esc(urlSegura(l.url))}" target="_blank" rel="noopener">${icono(l.clase === 'reserva' ? 'documento' : 'enlace')}${esc(l.etiqueta || 'Enlace')}</a>`,
    );
  const tieneMapa = (el.enlaces || []).some((l) => l.clase === 'mapa' && urlSegura(l.url));
  if (conMapa && (tieneMapa || (el.tipo !== 'transporte' && (el.ubicacion || el.titulo)))) {
    links.unshift(
      `<a class="chip-enlace chip-enlace--mapa" href="${esc(urlMapa(el, viaje))}" target="_blank" rel="noopener">${icono('pin')}Cómo llegar</a>`,
    );
  }
  return links.join('');
}

/** Tarjeta de actividad del plan o de una idea. */
export function tarjetaElemento(el, viaje, { modo = 'plan' } = {}) {
  const color=COLOR_TIPO[el.tipo]||'atlantico';
  return `<article class="act act--${color} act--compacta" data-id="${esc(el.id)}">
    <button type="button" class="act-ver" data-accion="ver" aria-label="Ver detalle de ${esc(el.titulo)}">
      <span class="act-ico">${icono(iconoElemento(el))}</span><span class="act-cuerpo">
       <span class="act-fila">${el.hora?`<span class="act-hora">${esc(el.hora)}${el.horaFin?' – '+esc(el.horaFin):''}</span>`:''}${distintivoReserva(el)}</span>
       <strong class="act-titulo">${esc(el.titulo)}</strong>
       ${el.ubicacion&&el.ubicacion!==el.titulo?`<span class="act-meta">${icono('pin')}${esc(el.ubicacion)}</span>`:''}
      </span>${icono('adelante')}
    </button>
    ${modo==='idea'?'<button type="button" class="btn btn--fantasma btn--sm act-anadir" data-accion="anadir">'+icono('mas')+'Añadir al viaje</button>':''}
  </article>`;
}

export function vacio(texto, iconoNombre = 'brujula') {
  return `<div class="vacio">${icono(iconoNombre)}<p>${texto}</p></div>`;
}