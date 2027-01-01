import {tituloVisible} from '../clasificacion-actividad.js';
import { $,esc,vacio } from '../ui.js';
import { icono } from '../iconos.js';
import { cargarContexto,primeraActividad,cuentaAtras,planHoy,saludoInicio } from '../inicio-contexto.js';
import { rangoFechas,diasEntre,etiquetaCuentaViaje,formatoFecha } from '../calculos.js';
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
  const hoy=x.actual?planHoy(v,x.plan,new Date(),leerModo(localStorage,ctx.usuario,v.id).hechos):null;
  const badge=cont.querySelector('.foto-insignia');
  if(badge)badge.textContent=x.actual?'En curso':x.proximo?etiquetaCuentaViaje(v):'En preparación';
  const parada=cont.querySelector('#inicioParada'),meta=cont.querySelector('#inicioParadaMeta'),seccion=cont.querySelector('.inicio-parada');
  const actividad=x.actual?hoy?.siguiente:primera?.e,fecha=x.actual?hoy?.fecha:primera?.fecha;
  if(seccion)seccion.hidden=!actividad||!fecha;
  if(actividad&&fecha&&parada){parada.textContent=tituloVisible(actividad);meta.textContent=[formatoFecha(fecha,{weekday:'long',day:'numeric',month:'short'}),actividad.hora].filter(Boolean).join(' · ');}

 };
 const pintar=()=>{
  const v=x.destacado;
  if(v){
   const dias=diasEntre(v.fechaInicio,v.fechaFin).length,etapas=v.etapas?.length||0;
   cont.innerHTML='<a class="viaje-foto inicio-foto-viaje" href="'+href(v)+'" style="'+portadaEstilo(v)+'"><span class="foto-insignia"></span><div class="foto-texto"><h2>'+esc(v.nombre)+'</h2><p>'+esc(rangoFechas(v.fechaInicio,v.fechaFin)||v.periodoAproximado||'Fechas por definir')+'</p><p class="foto-estadisticas">'+(dias?dias+' '+(dias===1?'día':'días'):'')+(dias&&etapas?' · ':'')+(etapas?etapas+' '+(etapas===1?'etapa':'etapas'):'')+'</p></div></a><a class="inicio-parada" href="'+href(v,'plan')+'"><span>'+icono('pin')+' Siguiente parada</span><h2 id="inicioParada"></h2><p id="inicioParadaMeta" class="suave"></p></a><a class="panel-principal" href="'+href(v,x.actual?'plan/hoy':'plan')+'">'+(x.actual?'Ver plan de hoy':'Continuar planificación')+' '+icono('adelante')+'</a><section class="panel-rapidas"><h2>Este viaje</h2>'+accion(href(v,'logistica'),'maleta','Logística')+accion(href(v,'mapa'),'mapa','Mapa del viaje')+'</section><section class="panel-rapidas"><h2>Vuestros viajes</h2>'+nuevo()+accion('#/viajes/deseos','brujula','Por descubrir')+'</section>';
   actualizar();if(x.errorPlan)cont.insertAdjacentHTML('beforeend','<div class="estado-visual" role="alert">No se pudo consultar el itinerario. <button class="btn btn--fantasma" data-reintentar>Reintentar</button></div>');
  }else{
   cont.innerHTML=vacio('Aún no hay un próximo viaje. Empieza a planear vuestra próxima aventura.','maleta')+'<button class="panel-principal" data-nuevo>Nuevo viaje '+icono('mas')+'</button><div class="panel-rapidas">'+accion('#/viajes/deseos','brujula','Por descubrir')+accion('#/mapa','globo','Explorar')+'</div>';
  }
 };
 async function cargar(){
  clearInterval(intervalo);cont.innerHTML='<div class="estado-visual estado-carga" role="status">Cargando tus viajes…</div>';
  try{x=await cargarContexto(ctx);if(!activo)return;pintar();intervalo=setInterval(actualizar,60000);}
  catch{if(activo)cont.innerHTML='<div class="estado-visual" role="alert">'+icono('alerta')+'<p>No se pudieron cargar los viajes. Revisa la conexión.</p><button class="btn" data-reintentar>Reintentar</button></div>';}
 }
 cargar();return ()=>{activo=false;clearInterval(intervalo);};
}
