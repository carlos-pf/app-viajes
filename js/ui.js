import {tituloVisible} from './clasificacion-actividad.js';
import { iconoEnlace } from './categorias-enlaces.js';
import { enlaceLugar } from './geo.js';
import { urlSegura } from './biblioteca.js';
import { icono, iconoElemento, iconoMapa, COLOR_TIPO } from './iconos.js';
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
  hoja.scrollTop=0;cont.scrollTop=0;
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
  if(el.tipo==='comida'&&el.modalidadActividad==='restaurante'&&!el.nombreLugar&&el.estado!=='idea')return '<span class="dist dist--pend">'+icono('reloj')+'Por elegir restaurante</span>';
  if (r === 'por-reservar') return `<span class="dist dist--pend">${icono('reloj')}Por reservar</span>`;
  return '';
}

// La clase histórica se conserva; también detectamos enlaces de Maps importados como web.
export function claseEnlace(url) {
  const segura = urlSegura(url);
  if (!segura) return 'web';
  const u = new URL(segura);
  if (u.hostname === 'maps.app.goo.gl' || u.hostname.startsWith('maps.google.') ||
      (u.hostname === 'goo.gl' && u.pathname.startsWith('/maps')) ||
      (/^(?:www\.)?google\.[a-z.]+$/i.test(u.hostname) && /^\/maps(?:\/|$)/.test(u.pathname))) return 'mapa';
  return /booking|airbnb|reserva/i.test(segura) ? 'reserva' : 'web';
}

function urlLugar(el, viaje) {
  const etapa = (viaje?.etapas || []).find((e) => e.id === el.etapaId);
  return enlaceLugar(el,[etapa?.nombre,pais(el.pais||etapa?.pais)?.nombre].filter(Boolean).join(', '));
}

export function urlMapa(el, viaje) {
  const mapa = (el.enlaces || []).find(l => (l.clase === 'mapa' || claseEnlace(l.url) === 'mapa') && urlSegura(l.url));
  return mapa ? urlSegura(mapa.url) : urlLugar(el, viaje);
}

export function enlacesHtml(el, viaje, { conMapa = true } = {}) {
  const guardados = (el.enlaces || []).filter(l => urlSegura(l.url));
  const links = guardados.map(l => {
    const mapa = l.clase === 'mapa' || claseEnlace(l.url) === 'mapa';
    return `<a class="chip-enlace${mapa ? ' chip-enlace--mapa' : ''}" href="${esc(urlSegura(l.url))}" target="_blank" rel="noopener">${icono(iconoEnlace(l) || (mapa ? 'pin' : l.clase === 'reserva' ? 'documento' : 'enlace'))}<span>${esc(l.etiqueta || 'Enlace')}</span></a>`;
  });
  const tieneMapa = guardados.some(l => l.clase === 'mapa' || claseEnlace(l.url) === 'mapa');
  // «Cómo llegar» busca el lugar del registro; los enlaces guardados mantienen su nombre y destino.
  // Si no hay lugar explícito pero ya hay un mapa, bastan sus enlaces nombrados.
  if (conMapa && el.tipo !== 'transporte' && (el.ubicacion || (!tieneMapa && el.titulo))) {
    const url = urlLugar(el, viaje);
    if (!guardados.some(l => urlSegura(l.url) === urlSegura(url))) links.unshift(
      `<a class="chip-enlace chip-enlace--mapa" href="${esc(url)}" target="_blank" rel="noopener">${icono('pin')}<span>Cómo llegar</span></a>`,
    );
  }
  return links.join('');
}

/** Tarjeta de actividad del plan o de una idea. */
export function tarjetaElemento(el, viaje, { modo = 'plan' } = {}) {
  const color=COLOR_TIPO[el.tipo]||'atlantico',titulo=tituloVisible(el);
  return `<article class="act act--${color} act--compacta" data-id="${esc(el.id)}">
    <button type="button" class="act-ver" data-accion="ver" aria-label="Ver detalle de ${esc(titulo)}">
      <span class="act-ico">${icono(iconoMapa(el))}</span><span class="act-cuerpo">
       <span class="act-fila">${el.hora?`<span class="act-hora">${esc(el.hora)}${el.horaFin?' – '+esc(el.horaFin):''}</span>`:''}${distintivoReserva(el)}</span>
       <strong class="act-titulo">${esc(titulo)}</strong>
       ${el.ubicacion&&el.ubicacion!==titulo?`<span class="act-meta">${icono('pin')}${esc(el.ubicacion)}</span>`:''}
      </span>${icono('adelante')}
    </button>

  </article>`;
}

export function vacio(texto, iconoNombre = 'brujula') {
  return `<div class="vacio">${icono(iconoNombre)}<p>${texto}</p></div>`;
}
