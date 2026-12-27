import { $, esc } from '../ui.js';
import { clasificarViaje } from '../calculos.js';
import { clavePlaneado } from '../modelo.js';

function saludo(nombre) {
  const h=new Date().getHours();
  const base=h<6?'Buenas noches':h<13?'Buenos días':h<20?'Buenas tardes':'Buenas noches';
  return nombre ? base + ', ' + nombre : base;
}
export async function montar(root,_params,ctx) {
  $('#saludo',root).textContent=saludo((ctx.usuario?.displayName || '').trim().split(/\s+/)[0]);
  const enlace=$('#viajeActivo',root), estado=$('#inicioEstado',root);
  (root.querySelectorAll?.('.umbral-acciones a')||[]).forEach(a=>a.addEventListener('click',ev=>{
    if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey||ev.button!==0||document.documentElement.dataset.movimiento==='reducido'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    ev.preventDefault();const portada=$('#inicio',root);
    if(portada.classList.contains('umbral-salida'))return;
    portada.classList.add('umbral-salida');setTimeout(()=>{if(portada.isConnected)ctx.ir(a.getAttribute('href'));},650);
  }));
  try{
    const viajes=await ctx.datos.listViajes();
    if(root.isConnected===false)return;
    const activo=viajes.filter(v=>clasificarViaje(v)==='actual').sort((a,b)=>clavePlaneado(a).localeCompare(clavePlaneado(b)))[0];
    const proximo=viajes.filter(v=>clasificarViaje(v)==='proximo').sort((a,b)=>clavePlaneado(a).localeCompare(clavePlaneado(b)))[0];
    const v=activo||proximo;
    if(v){enlace.href=`#/viaje/${encodeURIComponent(v.id)}/${activo?'plan/hoy':'resumen'}`;enlace.innerHTML=`<small>${activo?'En curso':'Próximo viaje'}</small><strong>${esc(v.nombre)}</strong><span aria-hidden="true">→</span>`;enlace.hidden=false;}
    estado.textContent='';
  }catch{estado.textContent='No se ha podido cargar el viaje destacado. Puedes abrir Viajes.';}

}
