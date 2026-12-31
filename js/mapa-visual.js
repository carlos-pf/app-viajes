import {esc} from './ui.js';
import {encuadre} from './geo.js';

 const LIBRERIA='https://cdn.jsdelivr.net/npm/globe.gl@2.33.1/dist/globe.gl.min.js';
 const PAISES_GEO='https://cdn.jsdelivr.net/gh/vasturiano/globe.gl@master/example/datasets/ne_110m_admin_0_countries.geojson';
 let libreriaPromise=null,geoPromise=null;
 function cargarGlobo(){
  if(window.Globe)return Promise.resolve();
  if(!libreriaPromise)libreriaPromise=new Promise((ok,mal)=>{
   const s=document.createElement('script');s.src=LIBRERIA;s.onload=()=>window.Globe?ok():mal(Error('Mapa no disponible'));s.onerror=()=>{s.remove();mal(Error('No se pudo cargar el mapa.'));};document.head.appendChild(s);
  }).catch(e=>{libreriaPromise=null;throw e;});
  return libreriaPromise;
 }
 function cargarPaises(){
  if(!geoPromise)geoPromise=fetch(PAISES_GEO).then(r=>{if(!r.ok)throw Error('Datos geográficos no disponibles.');return r.json();}).then(x=>{if(!Array.isArray(x.features))throw Error('Datos geográficos incorrectos.');return x;}).catch(e=>{geoPromise=null;throw e;});
  return geoPromise;
 }
 function montarPuntos(cont,puntos,onClick=()=>{}){
  let activo=true,globo=null,observer=null;
  const datos=puntos.filter(p=>p.coordenadas);
  const ajustar=()=>{if(globo&&activo)globo.width(Math.max(100,cont.clientWidth)).height(Math.max(260,cont.clientHeight));};
  if(!datos.length){cont.innerHTML='<div class="vacio"><p>No hay coordenadas guardadas en esta selección. Consulta los lugares del listado.</p></div>';return ()=>{};}
  cont.innerHTML='<p class="suave globo-cargando">Cargando mapa…</p>';
  Promise.all([cargarGlobo(),cargarPaises()]).then(([,geo])=>{
   if(!activo||!cont.isConnected)return;
   cont.innerHTML='';
   globo=window.Globe()(cont).backgroundColor('rgba(0,0,0,0)').globeImageUrl(null).showAtmosphere(false)
    .polygonsData(geo.features).polygonCapColor(()=> '#F4F7FA').polygonSideColor(()=> 'rgba(31,42,55,.05)').polygonStrokeColor(()=> 'rgba(31,42,55,.25)').polygonAltitude(.002)
    .pointsData(datos).pointLat(p=>p.coordenadas.lat).pointLng(p=>p.coordenadas.lng).pointColor(p=>p.color).pointRadius(Math.max(.005,Math.min(.22,encuadre(datos).altitude*.07))).pointAltitude(.025)
    .pointLabel(p=>`<div class="globo-etiqueta">${esc(p.orden)} · ${esc(p.nombre)}</div>`).onPointClick(onClick);
   globo.globeMaterial().color?.set('#D9E5F0');
   globo.controls().autoRotate=false;globo.pointOfView(encuadre(datos),0);
   ajustar();if(typeof ResizeObserver==='function'){observer=new ResizeObserver(ajustar);observer.observe(cont);}else window.addEventListener('resize',ajustar);
  }).catch(e=>{if(activo){cont.innerHTML=`<div class="vacio"><p>El mapa no está disponible. Los enlaces del listado siguen disponibles.</p><button class="btn btn--fantasma">Reintentar</button></div>`;cont.querySelector('button').onclick=()=>location.reload();}});
  return ()=>{activo=false;observer?.disconnect();window.removeEventListener('resize',ajustar);globo?.pauseAnimation?.();globo?._destructor?.();};
 }

export {cargarGlobo,cargarPaises,montarPuntos};
