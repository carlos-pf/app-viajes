// Adaptadores de cartografía: los datos y filtros se resuelven localmente.
// Los títulos de las actividades no se usan como consultas a proveedores.
import {icono,iconoMapa} from './iconos.js';
let cargaGoogle=null,errorAutorizacion=null;
async function cargarGoogle(clave){
 if(errorAutorizacion)throw errorAutorizacion;
 if(window.google?.maps?.importLibrary)return window.google.maps;
 if(!clave)throw Error('Google Maps necesita una clave configurada.');
 if(!cargaGoogle)cargaGoogle=new Promise((ok,mal)=>{
  const el=document.createElement('script'),callback='viajesMapaGoogleListo';
  const anterior=window.gm_authFailure;
  let resuelto=false;
  const terminar=(e)=>{if(resuelto)return;resuelto=true;clearTimeout(timer);delete window[callback];el.onerror=null;if(e){el.remove();mal(e);}else ok(window.google.maps);};
  const timer=setTimeout(()=>terminar(Error('Google Maps no responde.')),12000);
  window[callback]=()=>terminar(null);
  window.gm_authFailure=()=>{errorAutorizacion=Error('Google Maps no está autorizado.');terminar(errorAutorizacion);window.dispatchEvent(new Event('viajes-mapa-error'));if(typeof anterior==='function')anterior();};
  el.onerror=()=>terminar(Error('No se pudo cargar Google Maps.'));
  el.src='https://maps.googleapis.com/maps/api/js?'+new URLSearchParams({key:clave,loading:'async',v:'quarterly',callback});
  el.async=true;document.head.appendChild(el);
 }).catch(e=>{cargaGoogle=null;throw e;});
 return cargaGoogle;
}

export function agruparPuntos(puntos){
 const grupos=new Map();
 for(const p of puntos.filter(p=>p.coordenadas)){
  const {lat,lng}=p.coordenadas,k=lat.toFixed(5)+','+lng.toFixed(5);
  if(!grupos.has(k))grupos.set(k,[]);
  grupos.get(k).push(p);
 }
 return [...grupos.values()];
}
export function limitesPuntos(puntos){
 const ps=puntos.filter(p=>p.coordenadas).map(p=>p.coordenadas);
 if(!ps.length)return null;
 // Eliminar el arco vacío más largo evita enmarcar todo el mundo junto al antimeridiano.
 const xs=ps.map(p=>(p.lng+360)%360).sort((a,b)=>a-b);
 let corte=0,max=-1;
 for(let i=0;i<xs.length;i++){const gap=(i===xs.length-1?xs[0]+360:xs[i+1])-xs[i];if(gap>max){max=gap;corte=(i+1)%xs.length;}}
 let oeste=xs[corte],este=xs[(corte+xs.length-1)%xs.length];if(este<oeste)este+=360;
 if(oeste>180){oeste-=360;este-=360;}
 return [[oeste,Math.min(85,Math.max(-85,Math.min(...ps.map(p=>p.lat))))],[este,Math.max(-85,Math.min(85,Math.max(...ps.map(p=>p.lat))))]];
}
function marcador(grupo,onClick){
 const el=document.createElement('button');el.type='button';el.className='mapa-pin';el.style.setProperty('--pin',grupo.length===1?grupo[0].color:'#465b59');
 el.innerHTML=grupo.length===1?icono(iconoMapa(grupo[0].registro)):String(grupo.length)+'×';
 el.setAttribute('aria-label',grupo.length===1?grupo[0].nombre:grupo.length+' lugares en este punto');
 el.title=grupo.map(p=>p.nombre).join(' · ');
 el.onclick=e=>{e.stopPropagation();onClick(grupo);};return el;
}
function conTiempo(promesa,ms,mensaje){
 let t;return Promise.race([promesa,new Promise((_,mal)=>{t=setTimeout(()=>mal(Error(mensaje)),ms);})]).finally(()=>clearTimeout(t));
}

async function montarGoogle(cont,{clave,mapId,activo,onClick}){
 const g=await cargarGoogle(clave);
 const [{Map:GoogleMap},{AdvancedMarkerElement}]=await Promise.all([g.importLibrary('maps'),g.importLibrary('marker')]);
 if(errorAutorizacion)throw errorAutorizacion;
 if(!activo())return null;
 const mapa=new GoogleMap(cont,{center:{lat:25,lng:0},zoom:2,mapId,streetViewControl:false,mapTypeControl:false,fullscreenControl:false,gestureHandling:'cooperative'});
 let pins=[];
 try{await conTiempo(new Promise(ok=>g.event.addListenerOnce(mapa,'idle',ok)),12000,'Google Maps no ha cargado.');}catch(e){g.event.clearInstanceListeners(mapa);cont.replaceChildren();throw e;}
 if(errorAutorizacion||!activo()){g.event.clearInstanceListeners(mapa);cont.replaceChildren();if(errorAutorizacion)throw errorAutorizacion;return null;}
 const ajustar=puntos=>{
  const ps=puntos.filter(p=>p.coordenadas).map(p=>p.coordenadas);if(!ps.length)return;
  const b=limitesPuntos(puntos);if(b[0][0]===b[1][0]&&b[0][1]===b[1][1]){mapa.setCenter(ps[0]);mapa.setZoom(14);}
  else {const conv=x=>((x+180)%360+360)%360-180;mapa.fitBounds({west:conv(b[0][0]),south:b[0][1],east:conv(b[1][0]),north:b[1][1]},48);}
 };
 return {actualizar(puntos,reencuadrar=true){pins.forEach(p=>p.map=null);pins=agruparPuntos(puntos).map(gr=>new AdvancedMarkerElement({map:mapa,position:gr[0].coordenadas,content:marcador(gr,onClick),title:gr.map(p=>p.nombre).join(' · ')}));if(reencuadrar)ajustar(puntos);},ajustar,centrar(p){mapa.setCenter(p);mapa.setZoom(15);},destruir(){pins.forEach(p=>p.map=null);g.event.clearInstanceListeners(mapa);cont.replaceChildren();}};
}
export function montarMapa(cont,opciones){
 return montarGoogle(cont,opciones);
}
