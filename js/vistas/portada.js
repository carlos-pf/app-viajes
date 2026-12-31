import { $,esc } from '../ui.js';
import { movimientoReducido } from '../navegacion.js';
import { cargarContexto,primeraActividad,cuentaAtras } from '../inicio-contexto.js';
export function montar(root,_params,ctx){
 const portada=$('#portada',root), entrada=$('#entrarInicio',root);
 let activo=true,timeout=null,intervalo=null,origen=null;
 const abrir=ev=>{
  if(ev&&(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey))return;
  ev?.preventDefault();
  if(timeout!==null)return;
  if(movimientoReducido()){ctx.ir('#/inicio');return;}
  portada.classList.add('portada-salida');timeout=setTimeout(()=>{if(activo)ctx.ir('#/inicio');},260);
 };
 entrada.addEventListener('click',abrir);
 portada.addEventListener('touchstart',ev=>{origen=ev.touches.length===1?ev.touches[0].clientY:null;},{passive:true});
 portada.addEventListener('touchend',ev=>{if(origen!==null&&origen-ev.changedTouches[0].clientY>55)abrir();origen=null;},{passive:true});
 cargarContexto(ctx).then(x=>{
  if(!activo||!root.isConnected)return;
  $('#portadaEstado',root).hidden=true;const viaje=x.actual||x.proximo;if(!viaje)return;
  $('#portadaContador',root).hidden=false;$('#portadaDestino',root).textContent=viaje.nombre;
  const primera=x.plan?primeraActividad(viaje,x.plan.elementos,x.plan.jornadas):null;
  const pintar=()=>{
   const c=cuentaAtras(primera),cont=$('#portadaTiempo',root),nota=$('#portadaNota',root);
   const partes=c?[['días',c.dias],['horas',c.horas],['min',c.minutos]].filter(([,n])=>n!==null):[];
   cont.innerHTML=partes.map(([u,n])=>'<span><strong>'+esc(String(n).padStart(2,'0'))+'</strong><small>'+u+'</small></span>').join('');
   cont.hidden=!partes.length;
   nota.textContent=x.errorPlan?'No se pudo consultar la primera actividad':!primera?(x.actual?'Viaje en curso':'Primera actividad por definir'):!c?'Viaje en curso':c.horas===null?'Hasta la fecha de la primera actividad':'';
  };pintar();intervalo=setInterval(pintar,30000);
 }).catch(()=>{if(activo){$('#portadaEstado',root).classList.remove('estado-carga');$('#portadaEstado',root).textContent='No se pudo cargar el próximo viaje. Puedes entrar en Inicio.';}});
 return ()=>{activo=false;clearTimeout(timeout);clearInterval(intervalo);};
}
