import { $,esc,vacio } from '../ui.js';
import { icono } from '../iconos.js';
import { cargarContexto,primeraActividad,cuentaAtras,planHoy,saludoInicio } from '../inicio-contexto.js';
import { rangoFechas,diasEntre,diasPara } from '../calculos.js';
import { leerModo } from '../modo-viaje.js';
import { menuMas,portadaEstilo } from './viajes.js';
const href=(v,sub='resumen')=>'#/viaje/'+encodeURIComponent(v.id)+'/'+sub;
const accion=(ruta,ico,titulo)=>'<a class="panel-accion" href="'+ruta+'"><span class="fila-icono">'+icono(ico)+'</span><span>'+titulo+'</span>'+icono('adelante')+'</a>';
const nuevo=()=>'<button class="panel-accion" type="button" data-nuevo><span class="fila-icono">'+icono('mas')+'</span><span>Nuevo viaje</span>'+icono('adelante')+'</button>';
function textoCuenta(c){return !c?'':c.dias>0?'En '+c.dias+' '+(c.dias===1?'día':'días'):c.horas===null?'Hoy':c.horas>0?'En '+c.horas+' h':'En '+c.minutos+' min';}
export function montar(root,_params,ctx){
 const cont=$('#panelContenido',root);
 $('#panelSaludo',root).textContent=saludoInicio(ctx.usuario?.displayName);
 let activo=true,intervalo=null,x=null;
 root.addEventListener('click',e=>{if(e.target.closest('[data-nuevo]'))menuMas(ctx);if(e.target.closest('[data-reintentar]'))cargar();});
 const actualizar=()=>{
  const v=x.destacado;if(!v)return;
  const primera=x.plan?primeraActividad(v,x.plan.elementos,x.plan.jornadas):null;
  const dias=diasPara(v.fechaInicio);
  const cuenta=textoCuenta(cuentaAtras(primera))||(dias===0?'Hoy':dias>0?'En '+dias+' '+(dias===1?'día':'días'):'');
  const hoy=x.actual?planHoy(v,x.plan,new Date(),leerModo(localStorage,ctx.usuario,v.id).hechos):null;
  const badge=cont.querySelector('.foto-insignia');
  if(badge)badge.textContent=x.actual?'En curso':x.proximo?(cuenta||'Próximo viaje'):'En preparación';
  const parada=cont.querySelector('#inicioParada');
  if(parada)parada.textContent=x.actual?(hoy?.siguiente?.titulo||(x.errorPlan?'Itinerario no disponible':'No quedan actividades para hoy')):primera?.e?.titulo||v.etapas?.[0]?.nombre||'Por definir';
 };
 const pintar=()=>{
  const v=x.destacado;
  if(v){
   const dias=diasEntre(v.fechaInicio,v.fechaFin).length,etapas=v.etapas?.length||0;
   cont.innerHTML='<a class="viaje-foto inicio-foto-viaje" href="'+href(v)+'" style="'+portadaEstilo(v)+'"><span class="foto-insignia"></span><div class="foto-texto"><h2>'+esc(v.nombre)+'</h2><p>'+esc(rangoFechas(v.fechaInicio,v.fechaFin)||v.periodoAproximado||'Fechas por definir')+'</p><p class="foto-estadisticas">'+(dias?dias+' '+(dias===1?'día':'días'):'')+(dias&&etapas?' · ':'')+(etapas?etapas+' '+(etapas===1?'etapa':'etapas'):'')+'</p></div></a><section class="inicio-parada"><span>'+icono('pin')+' Siguiente parada</span><h2 id="inicioParada"></h2></section><a class="panel-principal" href="'+href(v,x.actual?'plan/hoy':'plan')+'">'+(x.actual?'Ver plan de hoy':'Continuar planificación')+' '+icono('adelante')+'</a><div class="panel-rapidas">'+nuevo()+accion(href(v,'logistica'),'maleta','Logística')+accion(href(v,'mapa'),'mapa','Mapa del viaje')+accion('#/viajes/deseos','brujula','Por descubrir')+'</div>';
   actualizar();if(x.errorPlan)cont.insertAdjacentHTML('beforeend','<div class="estado-visual" role="alert">No se pudo consultar el itinerario. <button class="btn btn--fantasma" data-reintentar>Reintentar</button></div>');
  }else{
   cont.innerHTML=vacio('Aún no hay un próximo viaje. Empieza a planear vuestra próxima aventura.','maleta')+'<button class="panel-principal" data-nuevo>Nuevo viaje '+icono('mas')+'</button><div class="panel-rapidas">'+accion('#/viajes/deseos','brujula','Por descubrir')+accion('#/mapa','globo','Recuerdos')+'</div>';
  }
 };
 async function cargar(){
  clearInterval(intervalo);cont.innerHTML='<div class="estado-visual estado-carga" role="status">Cargando tus viajes…</div>';
  try{x=await cargarContexto(ctx);if(!activo)return;pintar();intervalo=setInterval(actualizar,60000);}
  catch{if(activo)cont.innerHTML='<div class="estado-visual" role="alert">'+icono('alerta')+'<p>No se pudieron cargar los viajes. Revisa la conexión.</p><button class="btn" data-reintentar>Reintentar</button></div>';}
 }
 cargar();return ()=>{activo=false;clearInterval(intervalo);};
}
