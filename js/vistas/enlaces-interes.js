import { $, $$, esc, abrirHoja, cerrarHoja, aviso } from '../ui.js';
import { icono } from '../iconos.js';
import { revisionDe } from '../modelo.js';
import { prepararEnlacesInteres, enlacesInteresLegibles } from '../enlaces-interes.js';

export function bloqueEnlacesInteres(viaje){
 const enlaces=enlacesInteresLegibles(viaje);
 return `<section class="bloque"><h2 class="bloque-titulo">${icono('enlace')}Enlaces de interés<button type="button" class="btn-texto" id="editarEnlacesInteres">${enlaces.length?'Editar':'Añadir'}</button></h2>
 ${enlaces.length?`<div class="enlaces-interes-lista">${enlaces.map(e=>`<a class="chip-enlace" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${icono('enlace')} ${esc(e.etiqueta)}</a>`).join('')}</div>`:'<p class="suave">Guarda enlaces generales del viaje: tiempo, surf, rutas o guías.</p>'}</section>`;
}
const fila=e=>`<div class="enlace-fila" data-interes-fila><label class="campo"><span>Nombre</span><input data-interes-nombre maxlength="120" value="${esc(e.etiqueta||'')}" placeholder="Ej. Surf forecast"></label><label class="campo"><span>Enlace</span><input data-interes-url inputmode="url" autocomplete="off" value="${esc(e.url||'')}" placeholder="https://..."></label><button type="button" class="btn btn--fantasma btn--sm" data-interes-quitar>${icono('papelera')} Quitar</button></div>`;
export function editarEnlacesInteres(ctx){
 const viaje=ctx.viaje,actual=enlacesInteresLegibles(viaje);
 const c=abrirHoja(`<h2 class="hoja-titulo">Enlaces de interés</h2><p class="suave">Enlaces generales compartidos del viaje. Los enlaces de cada actividad se siguen editando en su ficha.</p><form class="form"><div id="interesFilas">${(actual.length?actual:[{}]).map(fila).join('')}</div><button type="button" class="btn btn--fantasma" id="interesAnadir">${icono('mas')} Añadir enlace</button><p class="form-error" id="interesError" role="alert" hidden></p><div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button><button type="submit" class="btn">Guardar</button></div></form>`);
 const lista=$('#interesFilas',c),error=$('#interesError',c),f=$('form',c);
 $('#interesAnadir',c).onclick=()=>{if(lista.children.length>=50)return aviso('Máximo de 50 enlaces.');lista.insertAdjacentHTML('beforeend',fila({}));$('[data-interes-nombre]',lista.lastElementChild).focus();};
 lista.onclick=ev=>ev.target.closest('[data-interes-quitar]')?.closest('[data-interes-fila]')?.remove();
 f.onsubmit=async ev=>{ev.preventDefault();error.hidden=true;const btn=$('[type=submit]',f);
  try{
   const enlacesInteres=prepararEnlacesInteres($$('[data-interes-fila]',lista).map(n=>({etiqueta:$('[data-interes-nombre]',n).value,url:$('[data-interes-url]',n).value})));
   if(actual.length&&!enlacesInteres.length&&!confirm('¿Quitar todos los enlaces de interés?'))return;
   btn.disabled=true;await ctx.datos.actualizarViajeParcial(viaje.id,{enlacesInteres},revisionDe(viaje));cerrarHoja();aviso('Enlaces guardados');
  }catch(e){error.hidden=false;error.textContent=e.message;}finally{btn.disabled=false;}
 };
}
