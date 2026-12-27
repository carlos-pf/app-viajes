import {$,esc,banderas} from '../ui.js';
import {paisesDeViaje,clasificarViaje} from '../calculos.js';
export async function montar(root,_params,ctx) {
  const cont=$('#bibliotecaViajes',root);
  try { const viajes=(await ctx.datos.listViajes()).filter(v=>clasificarViaje(v)!=='cancelado');
    cont.innerHTML=viajes.map(v=>`<a class="tarjeta-pasada" href="#/viaje/${encodeURIComponent(v.id)}/ideas"><div class="tarjeta-pasada-texto"><strong>${banderas(paisesDeViaje(v))} ${esc(v.nombre)}</strong><small>Ver ideas del viaje</small></div></a>`).join('') || '<p class="suave">Aún no hay viajes.</p>';
  } catch { cont.textContent='No se han podido cargar los viajes.'; }
}
