// Globo de Exploración: textura local, etiquetas de posición representativa y
// giro explícito. El render 2D conserva el globo si WebGL/CDN no está disponible.
import {icono} from './iconos.js';
import {marcadoresInicio,contextoInicio} from './inicio-contexto.js';
import {cargarGlobo,cargarPaises} from './mapa-visual.js';
import {COLORES_VISUALES} from './apariencia.js';
const RAD=Math.PI/180;
const TEX='img/tierra-blue-marble.webp';
const colores={casa:COLORES_VISUALES.tinta,actual:COLORES_VISUALES.acento,proximo:COLORES_VISUALES.tinta,pasado:COLORES_VISUALES.gris};
export function proyectarGlobo(lat,lng,centroLat=30,centroLng=-15){
 const a=lat*RAD,b=(lng-centroLng)*RAD,c=centroLat*RAD;
 return {x:Math.cos(a)*Math.sin(b),y:Math.cos(c)*Math.sin(a)-Math.sin(c)*Math.cos(a)*Math.cos(b),z:Math.sin(c)*Math.sin(a)+Math.cos(c)*Math.cos(a)*Math.cos(b)};
}
export function montarGloboExplorar(cont,giro,viajes,abrir){
 let activo=true,globo=null,observer=null,lon=-15,geo=null,tex=null,rotando=false;
 const lat=30,destacado=contextoInicio(viajes).destacado;
 let ms=marcadoresInicio(viajes,destacado,null);
 cont.innerHTML='<div class="explorar-globo-stage"><canvas class="explorar-planeta" aria-label="Globo terrestre"></canvas><div class="explorar-etiquetas"></div></div><div class="globo-controles"><button type="button" class="btn btn--fantasma btn--sm" data-oeste>‹ Oeste</button><button type="button" class="btn btn--fantasma btn--sm" data-centro>Europa</button><button type="button" class="btn btn--fantasma btn--sm" data-este>Este ›</button></div>';
 const stage=cont.querySelector('.explorar-globo-stage'),canvas=cont.querySelector('canvas'),etiquetas=cont.querySelector('.explorar-etiquetas'),ctx=canvas.getContext('2d',{alpha:true});
 const marca=(m,clase='globo-marca')=>{const b=document.createElement('button');b.type='button';b.className=clase+' globo-marca--'+m.clase;b.style.setProperty('--pin',colores[m.clase]||COLORES_VISUALES.acento);b.setAttribute('aria-label',m.nombre+(m.aprox?' (ubicación representativa)':'')+(m.clase==='casa'?' · Casa':''));const pin=document.createElement('span');pin.className='globo-pin';if(m.clase==='casa')pin.innerHTML=icono('casa');b.append(pin);const etiqueta=document.createElement('span');etiqueta.className='globo-nombre';etiqueta.textContent=m.nombre;b.append(etiqueta);b.onclick=e=>{e.stopPropagation();abrir(m);};return b;};
 function etiquetas2D(){
  etiquetas.replaceChildren();let ocupados=[];
  // Mostrar solo el hemisferio visible. Las etiquetas colisionantes se omiten, no se recolocan geográficamente.
  const orden=[...ms].sort((a,b)=>Number(b.permanente)-Number(a.permanente));
  for(const m of orden){const p=proyectarGlobo(m.lat,m.lng,lat,lon);if(p.z<.18)continue;const x=50+44*p.x,y=50-44*p.y;
   const b=marca(m,'globo-marca globo-marca-2d');b.style.left=x+'%';b.style.top=y+'%';
   if(ocupados.some(o=>Math.abs(o.x-x)<22&&Math.abs(o.y-y)<8))b.classList.add('solo-pin');else ocupados.push({x,y});
   etiquetas.append(b);
  }
 }
 function pintar2D(){
  if(!activo||globo)return;const size=360;canvas.width=canvas.height=size;
  if(tex&&ctx){const im=ctx.createImageData(size,size),data=im.data,src=tex.data,w=tex.width,h=tex.height,r=size*.44,centro=size/2,phi=lat*RAD,lambda=lon*RAD;
   const sen=Math.sin(phi),cos=Math.cos(phi);
   for(let j=0;j<size;j++)for(let i=0;i<size;i++){const x=(i+.5-centro)/r,y=(centro-j-.5)/r,rr=x*x+y*y;if(rr>1)continue;const z=Math.sqrt(1-rr),p=Math.asin(y*cos+z*sen),l=lambda+Math.atan2(x,z*cos-y*sen);const u=((l/(2*Math.PI)+.5)%1+1)%1,v=.5-p/Math.PI;const ix=Math.min(w-1,Math.floor(u*w)),iy=Math.min(h-1,Math.max(0,Math.floor(v*h))),k=(iy*w+ix)*4,n=(j*size+i)*4,s=.72+.28*z;data[n]=src[k]*s;data[n+1]=src[k+1]*s;data[n+2]=src[k+2]*s;data[n+3]=255;}
   ctx.putImageData(im,0,0);
  }
  etiquetas2D();
 }
 const img=new Image();img.onload=()=>{if(!activo)return;try{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);tex=g.getImageData(0,0,c.width,c.height);}catch{}pintar2D();};img.src=TEX;
 const cambiar=delta=>{lon=delta===0?-15:((lon+delta+540)%360)-180;if(globo)globo.pointOfView({lat,lng:lon,altitude:2.1},300);else pintar2D();};
 cont.querySelector('[data-oeste]').onclick=()=>cambiar(-45);cont.querySelector('[data-este]').onclick=()=>cambiar(45);cont.querySelector('[data-centro]').onclick=()=>cambiar(0);
 etiquetas2D();giro.hidden=true;
 const geografia=cargarPaises().catch(()=>null).then(g=>{if(activo){geo=g;ms=marcadoresInicio(viajes,destacado,geo);pintar2D();}return g;});
 Promise.all([cargarGlobo(),geografia]).then(()=>{
  if(!activo||!stage.isConnected)return;const webgl=document.createElement('div');webgl.className='explorar-webgl';stage.append(webgl);
  try{
   globo=window.Globe()(webgl).backgroundColor('rgba(0,0,0,0)').globeImageUrl(TEX).showAtmosphere(false)
    .htmlElementsData(ms).htmlLat(m=>m.lat).htmlLng(m=>m.lng).htmlAltitude(.025).htmlElement(m=>marca(m));
   const control=globo.controls();control.enableZoom=false;control.enablePan=false;control.enableRotate=false;control.autoRotate=false;control.minPolarAngle=Math.PI/4;control.maxPolarAngle=Math.PI*3/4;
   const ajustar=()=>{if(globo&&activo)globo.width(stage.clientWidth).height(stage.clientHeight);};
   ajustar();globo.pointOfView({lat,lng:lon,altitude:2.1},0);canvas.hidden=true;etiquetas.hidden=true;giro.hidden=false;
   giro.onclick=()=>{rotando=!rotando;giro.setAttribute('aria-pressed',String(rotando));giro.textContent=rotando?'Terminar giro':'Girar con el dedo';control.enableRotate=rotando;stage.classList.toggle('globo-interactivo',rotando);if(!rotando)cambiar(0);};
   if(typeof ResizeObserver==='function'){observer=new ResizeObserver(ajustar);observer.observe(stage);}
  }catch{globo?._destructor?.();globo=null;webgl.remove();pintar2D();}
 }).catch(()=>{if(activo)pintar2D();});
 return ()=>{activo=false;observer?.disconnect();globo?.pauseAnimation?.();globo?._destructor?.();};
}
