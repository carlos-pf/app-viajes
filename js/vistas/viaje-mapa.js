import {icono} from '../iconos.js';
export function pintar(cont){
 cont.innerHTML=`<section class="bloque mapa-preparacion"><div class="mapa-preparacion-icono">${icono('mapa')}</div><h2>Mapa del viaje</h2><p>En preparación. Mientras tanto, abre «Cómo llegar» desde la ficha de cada actividad o reserva.</p></section>`;
}
