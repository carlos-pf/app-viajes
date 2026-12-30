import {coordenadas} from './geo.js';
import {fechaIsoValida} from './modelo.js';
import {hoyIso} from './calculos.js';

const cache=new Map(),TTL=60*60*1000;
const diaria=['weather_code','temperature_2m_min','temperature_2m_max','precipitation_probability_max','wind_speed_10m_max'];
const oleaje=['wave_height','wave_period','wave_direction'];
export function fechaPronosticable(fecha,hoy=hoyIso()){
 if(!fechaIsoValida(fecha)||!fechaIsoValida(hoy))return false;
 const d=(Date.parse(fecha)-Date.parse(hoy))/86400000;
 return d>=0&&d<=15;
}
export function urlPronostico(punto,fecha,mar=false){
 const p=coordenadas(punto);if(!p)throw Error('Indica primero una ubicación fiable.');
 if(!fechaIsoValida(fecha))throw Error('Fecha no válida.');
 const url=new URL(mar?'https://marine-api.open-meteo.com/v1/marine':'https://api.open-meteo.com/v1/forecast');
 for(const [k,v] of Object.entries({latitude:p.lat.toFixed(5),longitude:p.lng.toFixed(5),timezone:'auto',start_date:fecha,end_date:fecha,[mar?'hourly':'daily']:(mar?oleaje:diaria).join(',')}))url.searchParams.set(k,v);
 return url.href;
}
const valor=(arr,i)=>typeof arr?.[i]==='number'&&Number.isFinite(arr[i])?arr[i]:null;
export function leerPronostico(json,fecha,mar=false,hora='09:00'){
 const grupo=mar?json?.hourly:json?.daily;
 if(!grupo||!Array.isArray(grupo.time))throw Error('El proveedor no ha devuelto un pronóstico.');
 const horaRedondeada=/^([01]\d|2[0-3]):[0-5]\d$/.test(hora||'')?hora.slice(0,2)+':00':'09:00';
 const momento=mar?fecha+'T'+horaRedondeada:fecha,i=grupo.time.indexOf(momento);
 if(i<0)throw Error('No hay previsión disponible para esa fecha y hora.');
 const campos=mar?oleaje:diaria,datos=Object.fromEntries(campos.map(k=>[k,valor(grupo[k],i)]));
 if(campos.every(k=>datos[k]===null))throw Error('No hay datos válidos para ese punto.');
 return {fecha,momento,datos,zona:typeof json.timezone==='string'?json.timezone:'hora local',mar};
}
export function estadoTiempo(c){
 if(c===null)return 'Sin información';
 if(c===0)return 'Despejado';
 if(c===1||c===2)return 'Parcialmente nuboso';
 if(c===3)return 'Cubierto';
 if(c===45||c===48)return 'Niebla';
 if(c>=51&&c<=67)return 'Lluvia';
 if(c>=71&&c<=77)return 'Nieve';
 if(c>=80&&c<=82)return 'Chubascos';
 if(c===85||c===86)return 'Chubascos de nieve';
 if(c>=95)return 'Tormenta';
 return 'Variable';
}

// No realiza peticiones automáticas; cachea en memoria solo las consultas solicitadas.
export async function consultarPronostico(punto,fecha,{mar=false,hora='09:00',hoy=hoyIso(),fetcher=globalThis.fetch,forzar=false}={}){
 if(!fechaPronosticable(fecha,hoy))throw Error('El pronóstico está disponible desde hoy hasta 15 días después.');
 const url=urlPronostico(punto,fecha,mar),clave=url+'|'+(mar?hora:'');
 const anterior=cache.get(clave);
 if(!forzar&&anterior&&Date.now()-anterior.consultado<TTL)return anterior;
 try{
  const c=new AbortController(),t=setTimeout(()=>c.abort(),10000);
  let json;
  try{const r=await fetcher(url,{signal:c.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Pronóstico no disponible.');json=await r.json();}finally{clearTimeout(t);}
  const res={...leerPronostico(json,fecha,mar,hora),consultado:Date.now(),antiguo:false};
  if(cache.size>=100)cache.delete(cache.keys().next().value);
  cache.set(clave,res);return res;
 }catch(e){if(anterior)return {...anterior,antiguo:true};throw Error('No se pudo consultar la previsión. Revisa la conexión o prueba más tarde.');}
}

// 15 fechas locales del destino, desde hoy. No se envían títulos ni reservas.
const cacheDias=new Map(),pendientesDias=new Map();
const camposDias=[...diaria,'precipitation_sum'];
export function urlDias(punto){
 const p=coordenadas(punto);if(!p)throw Error('Indica primero una ubicación fiable.');
 const url=new URL('https://api.open-meteo.com/v1/forecast');
 for(const [k,v] of Object.entries({latitude:p.lat.toFixed(5),longitude:p.lng.toFixed(5),timezone:'auto',forecast_days:15,daily:camposDias.join(',')}))url.searchParams.set(k,v);
 return url.href;
}
export function leerDias(json){
 const d=json?.daily;if(!Array.isArray(d?.time))throw Error('No hay previsión disponible.');
 const dias=d.time.slice(0,15).map((fecha,i)=>({fecha,datos:Object.fromEntries(camposDias.map(k=>[k,valor(d[k],i)]))})).filter(x=>fechaIsoValida(x.fecha)&&camposDias.some(k=>x.datos[k]!==null));
 if(!dias.length)throw Error('No hay datos válidos.');return dias;
}
export function avisoDia(d){
 if([95,96,99].includes(d.weather_code))return 'Posible tormenta';
 if([65,82].includes(d.weather_code))return 'Lluvia o chubascos intensos';
 if(d.precipitation_sum!==null&&d.precipitation_sum>=20)return 'Lluvia acumulada ≥ 20 mm';
 return null;
}
export function diasEstancia(dias,etapa,completo=false){
 return completo?dias:dias.filter(d=>(!etapa.fechaInicio||d.fecha>=etapa.fechaInicio)&&(!etapa.fechaFin||d.fecha<=etapa.fechaFin));
}
async function consultarJson(url,fetcher){
 const c=new AbortController(),t=setTimeout(()=>c.abort(),10000);
 try{const r=await fetcher(url,{signal:c.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Servicio no disponible.');return await r.json();}finally{clearTimeout(t);}
}
export async function consultarDias(punto,{fetcher=globalThis.fetch,forzar=false}={}){
 const url=urlDias(punto),anterior=cacheDias.get(url);
 if(!forzar&&anterior&&Date.now()-anterior.consultado<TTL)return anterior;
 if(pendientesDias.has(url))return pendientesDias.get(url);
 const tarea=(async()=>{try{const json=await consultarJson(url,fetcher);const res={dias:leerDias(json),consultado:Date.now(),antiguo:false};if(cacheDias.size>=50)cacheDias.delete(cacheDias.keys().next().value);cacheDias.set(url,res);return res;}catch{if(anterior)return {...anterior,antiguo:true};throw Error('No se pudo consultar la previsión. Revisa la conexión.');}})();
 pendientesDias.set(url,tarea);try{return await tarea;}finally{pendientesDias.delete(url);}
}
// Búsqueda explícita de ciudades/localidades, no direcciones ni POI.
export async function buscarLocalidades(nombre,{fetcher=globalThis.fetch}={}){
 nombre=nombre.trim();if(nombre.length<2||nombre.length>100)throw Error('Escribe una localidad (2–100 caracteres).');
 const url=new URL('https://geocoding-api.open-meteo.com/v1/search');url.search=new URLSearchParams({name:nombre,count:'8',language:'es',format:'json'});
 const json=await consultarJson(url.href,fetcher);return (Array.isArray(json?.results)?json.results:[]).slice(0,8).map(x=>({nombre:[x.name,x.admin1,x.country].filter(s=>typeof s==='string'&&s).join(', ').slice(0,250),lat:x.latitude,lng:x.longitude})).filter(x=>x.nombre&&coordenadas(x));
}
