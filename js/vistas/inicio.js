import { $,esc,abrirHoja } from '../ui.js';
import { icono } from '../iconos.js';
import { movimientoReducido } from '../navegacion.js';
import { cargarGlobo,cargarPaises } from '../mapa-visual.js';
import { cargarContexto,primeraActividad,cuentaAtras,planHoy,marcadoresInicio,saludoInicio } from '../inicio-contexto.js';
import { rangoFechas,diasEntre } from '../calculos.js';
import { leerModo } from '../modo-viaje.js';
import { menuMas } from './viajes.js';
const href=(v,sub='resumen')=>'#/viaje/'+encodeURIComponent(v.id)+'/'+sub;
const accion=(ruta,ico,titulo)=>'<a class="panel-accion" href="'+ruta+'">'+icono(ico)+'<span>'+titulo+'</span></a>';
const nuevo=()=>'<button class="panel-accion" type="button" data-nuevo>'+icono('mas')+'<span>Nuevo viaje</span></button>';
function textoCuenta(c){return !c?'':c.dias>0?' · En '+c.dias+' '+(c.dias===1?'día':'días'):c.horas===null?' · Hoy':c.horas>0?' · En '+c.horas+' h':' · En '+c.minutos+' min';}
function abrirMarcador(m){
 if(!m.viajes.length){abrirHoja('<h2 class="hoja-titulo">Madrid</h2><p>Casa · ubicación representativa de la ciudad.</p><div class="hoja-botones"><button class="btn btn--fantasma" data-cerrar>Cerrar</button></div>');return;}
 const c=abrirHoja('<h2 class="hoja-titulo">'+esc(m.nombre)+'</h2>'+(m.aprox?'<p class="suave">Ubicación representativa, no un lugar exacto visitado.</p>':'')+'<div class="menu-opciones">'+m.viajes.map(v=>'<a class="opcion" href="'+href(v)+'">'+icono('maleta')+'<span>'+esc(v.nombre)+'</span></a>').join('')+'</div><div class="hoja-botones"><button class="btn btn--fantasma" data-cerrar>Cerrar</button></div>');
 c.querySelectorAll('a').forEach(a=>a.onclick=()=>document.getElementById('hoja').close());
}
function montarGlobo(root,viajes,destacado){
 const cont=$('#mundoGlobo',root),lista=$('#mundoDestinos',root);
 let activo=true,globo=null,observer=null,media=window.matchMedia('(prefers-reduced-motion: reduce)'),visible=true;
 const ajustar=()=>{if(globo&&activo)globo.width(Math.max(100,cont.clientWidth)).height(Math.max(130,cont.clientHeight));};
 const rotar=()=>{if(globo)globo.controls().autoRotate=visible&&!movimientoReducido();};
 const vis=()=>{visible=!document.hidden;rotar();};
 const pintarLista=ms=>{
  lista.innerHTML=ms.map((m,i)=>m.clase==='casa'?'<p>Madrid · Casa</p>':'<button type="button" data-marcador="'+i+'">'+esc(m.nombre)+' · '+esc(m.viajes.map(v=>v.nombre).join(', '))+(m.aprox?' (ubicación representativa)':'')+'</button>').join('');
  lista.querySelectorAll('[data-marcador]').forEach(b=>b.onclick=()=>abrirMarcador(ms[Number(b.dataset.marcador)]));
 };
 pintarLista(marcadoresInicio(viajes,destacado,null));
 const geografia=cargarPaises().catch(()=>null).then(geo=>{if(activo)pintarLista(marcadoresInicio(viajes,destacado,geo));return geo;});
 Promise.all([cargarGlobo(),geografia]).then(([,geo])=>{
  if(!activo||!cont.isConnected)return;
  const ms=marcadoresInicio(viajes,destacado,geo);pintarLista(ms);
  cont.innerHTML='';
  const primario=getComputedStyle(document.documentElement).getPropertyValue('--color-primario').trim()||'#165AD5';
  globo=window.Globe()(cont).backgroundColor('rgba(0,0,0,0)').globeImageUrl('img/tierra-blue-marble.webp').showAtmosphere(true).atmosphereColor('#5ca0e5').atmosphereAltitude(.13)
   .htmlElementsData(ms).htmlLat(m=>m.lat).htmlLng(m=>m.lng).htmlAltitude(.025)
   .htmlElement(m=>{
    const b=document.createElement('button');b.type='button';b.className='globo-marca globo-marca--'+m.clase;b.style.setProperty('--pin',primario);
    b.setAttribute('aria-label',m.nombre+(m.aprox?' (ubicación representativa)':'')+' · '+(m.clase==='casa'?'Casa':m.clase==='pasado'?'Viaje vivido':m.clase==='actual'?'Viaje en curso':'Viaje planeado'));
    const pin=document.createElement('span');pin.className='globo-pin';if(m.clase==='casa')pin.innerHTML=icono('casa');b.append(pin);
    const etiqueta=document.createElement('span');etiqueta.className='globo-nombre'+(m.permanente?' permanente':'');etiqueta.textContent=m.nombre;b.append(etiqueta);
    b.onclick=ev=>{ev.stopPropagation();abrirMarcador(m);};return b;
   });
  globo.pointOfView({lat:30,lng:-15,altitude:2.5},0);
  globo.controls().autoRotateSpeed=.40;globo.controls().enableZoom=true;rotar();ajustar();
  if(typeof ResizeObserver==='function'){observer=new ResizeObserver(ajustar);observer.observe(cont);}else window.addEventListener('resize',ajustar);
  media.addEventListener?.('change',rotar);document.addEventListener('visibilitychange',vis);
 }).catch(()=>{
  if(!activo)return;
  cont.innerHTML='<div class="mundo-globo-fallback"><p>Globo 3D no disponible</p><a href="#/mapa">Consultar Recuerdos</a></div>';
 });
 return ()=>{activo=false;observer?.disconnect();window.removeEventListener('resize',ajustar);media.removeEventListener?.('change',rotar);document.removeEventListener('visibilitychange',vis);globo?.pauseAnimation?.();globo?._destructor?.();};
}
export function montar(root,_params,ctx){
 const contenido=$('#panelContenido',root), mas=$('#panelMas',root), asa=$('#panelAsa',root), panel=$('#mundoPanel',root);
 $('#mundoAjustes',root).innerHTML=icono('ajustes');
 $('#panelSaludo',root).textContent=saludoInicio(ctx.usuario?.displayName);
 let activo=true,limpiar=null,intervalo=null,origen=null;
 const expandir=on=>{asa.setAttribute('aria-expanded',String(on));asa.setAttribute('aria-label',on?'Contraer panel':'Ampliar panel');mas.hidden=!on;panel.classList.toggle('ampliado',on);};
 asa.onclick=()=>expandir(asa.getAttribute('aria-expanded')!=='true');
 panel.addEventListener('touchstart',e=>{origen=e.touches.length===1?e.touches[0].clientY:null;},{passive:true});
 panel.addEventListener('touchend',e=>{if(origen!==null&&Math.abs(origen-e.changedTouches[0].clientY)>45)expandir(origen>e.changedTouches[0].clientY);origen=null;},{passive:true});
 panel.addEventListener('click',e=>{if(e.target.closest('[data-nuevo]'))menuMas(ctx);});
 const pintar=x=>{
  const v=x.destacado;const actual=x.actual,proximo=x.proximo;
  const p=x.plan&&v?primeraActividad(v,x.plan.elementos,x.plan.jornadas):null;
  const c=proximo&&!actual?cuentaAtras(p):null, hoy=actual?planHoy(actual,x.plan,new Date(),leerModo(localStorage,ctx.usuario,actual.id).hechos):null;
  const textoFechas=v?[rangoFechas(v.fechaInicio,v.fechaFin)||v.periodoAproximado||'Fechas por definir',diasEntre(v.fechaInicio,v.fechaFin).length?diasEntre(v.fechaInicio,v.fechaFin).length+' días':''].filter(Boolean).join(' · '):'';
  const cuenta=c?textoCuenta(c):'';
  if(actual){
   contenido.innerHTML='<div class="panel-contexto"><small class="panel-kicker">'+esc(hoy?.dia>0?'Día '+hoy.dia+' de '+hoy.total+' · '+actual.nombre:'En curso · '+actual.nombre)+'</small><a class="panel-titulo" href="'+href(actual)+'">'+esc(hoy?.siguiente?.titulo||'El plan de hoy')+'</a><p class="panel-detalle">'+esc(hoy?.siguiente?['Siguiente actividad',hoy.siguiente.hora||hoy.siguiente.franja].filter(Boolean).join(' · '):'Consulta tu itinerario')+'</p></div><a class="panel-principal" href="'+href(actual,'plan/hoy')+'">Ver plan de hoy '+icono('adelante')+'</a>';
  }else if(v){
   contenido.innerHTML='<a class="panel-viaje" href="'+href(v)+'"><div><small class="panel-kicker">'+(proximo?'Próximo viaje'+esc(cuenta):'En preparación')+'</small><strong>'+esc(v.nombre)+'</strong><span class="panel-detalle">'+esc(textoFechas)+'</span></div>'+icono('adelante')+'</a><a class="panel-principal" href="'+href(v,'plan')+'">'+(proximo?'Continuar planificación':'Retomar planificación')+' '+icono('adelante')+'</a>';
  }else{
   contenido.innerHTML='<div class="panel-contexto"><h2>¿Adónde vamos ahora?</h2><p class="panel-detalle">Aún no hay un próximo viaje.</p></div><button class="panel-principal" type="button" data-nuevo>Nuevo viaje '+icono('mas')+'</button>';
  }
  contenido.insertAdjacentHTML('beforeend','<div class="panel-rapidas">'+(v?nuevo():accion('#/viajes/deseos','brujula','Por descubrir'))+accion('#/mapa','reloj','Redescubrir')+'</div>'+(x.errorPlan?'<p class="panel-estado" role="status">No se pudo consultar el itinerario. Puedes abrir el viaje.</p>':''));
  mas.innerHTML=(v?'<h3>Accesos del viaje</h3>'+accion(href(v,'logistica'),'maleta','Logística')+accion(href(v,'mapa'),'mapa','Mapa del viaje'):'')+'<h3>Más formas de viajar</h3>'+nuevo()+accion('#/viajes/deseos','brujula','Por descubrir')+accion('#/mapa','reloj','Redescubrir');
 };
 cargarContexto(ctx).then(x=>{
  if(!activo||!root.isConnected)return;
  pintar(x);limpiar=montarGlobo(root,x.viajes,x.destacado);
  // Actualizar únicamente la cifra de tiempo; no reemplazar controles enfocados.
  intervalo=setInterval(()=>{
   if(x.actual&&x.plan){
    const h=planHoy(x.actual,x.plan,new Date(),leerModo(localStorage,ctx.usuario,x.actual.id).hechos);
    const k=contenido.querySelector('.panel-kicker'),t=contenido.querySelector('.panel-titulo'),d=contenido.querySelector('.panel-detalle');
    if(k&&t&&d){k.textContent=h?.dia>0?'Día '+h.dia+' de '+h.total+' · '+x.actual.nombre:'En curso · '+x.actual.nombre;t.textContent=h?.siguiente?.titulo||'El plan de hoy';d.textContent=h?.siguiente?['Siguiente actividad',h.siguiente.hora||h.siguiente.franja].filter(Boolean).join(' · '):'Consulta tu itinerario';}
   }else if(x.proximo&&x.plan){const k=contenido.querySelector('.panel-kicker');if(k)k.textContent='Próximo viaje'+textoCuenta(cuentaAtras(primeraActividad(x.proximo,x.plan.elementos,x.plan.jornadas)));}
  },60000);
 }).catch(()=>{
  if(!activo)return;
  contenido.innerHTML='<p role="status">No se han podido cargar los viajes.</p><a class="panel-principal" href="#/viajes">Abrir Viajes</a><div class="panel-rapidas">'+nuevo()+accion('#/mapa','reloj','Redescubrir')+'</div>';
  limpiar=montarGlobo(root,[],null);
 });
 return ()=>{activo=false;clearInterval(intervalo);limpiar?.();};
}
