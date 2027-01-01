import {COLORES_VISUALES} from './apariencia.js';

 function coordenadas(registro){
  const a=registro?.lat,b=registro && Object.prototype.hasOwnProperty.call(registro,'lng')?registro.lng:registro?.lon;
  if(a===null||a===undefined||a===''||b===null||b===undefined||b==='')return null;
  if(!['number','string'].includes(typeof a)||!['number','string'].includes(typeof b)||String(a).trim()===''||String(b).trim()==='')return null;
  const lat=Number(a),lng=Number(b);
  return Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=-90&&lat<=90&&lng>=-180&&lng<=180?{lat,lng}:null;
 }
 function normalizarCoordenadas(lat,lng){
  if((lat===''||lat==null)&&(lng===''||lng==null))return {lat:null,lng:null};
  const p=coordenadas({lat,lng});if(!p)throw Error('Indica latitud y longitud válidas juntas (±90°, ±180°).');return p;
 }
 function claseLugar(e){
  if(e.estado==='alternativa')return 'alternativas';
  if(e.estado==='idea')return 'ideas';
  if(e.entidad==='reserva'||e.reserva||['transporte','alojamiento','coche'].includes(e.tipo))return 'reservas';
  return 'plan';
 }
 const COLORES={plan:COLORES_VISUALES.acento,ideas:'#526581',alternativas:'#718096',reservas:COLORES_VISUALES.tinta,biblioteca:'#526581'};
 // Los enlaces con una consulta numérica explícita son utilizables sin geocodificar.
 // No usamos @lat,lng (centro de cámara), destinos de rutas, shortlinks ni enlaces ambiguos.
 function coordenadasEnlace(url){
  try{
   const u=new URL(url);
   if(u.protocol!=='https:'||u.username||u.password||!['www.google.com','maps.google.com','google.com','www.google.es'].includes(u.hostname)||(!u.pathname.startsWith('/maps/')&&u.pathname!=='/maps'&&u.hostname!=='maps.google.com'))return null;
   const q=u.searchParams.get('query')||u.searchParams.get('q')||'';
   const m=q.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
   return m?coordenadas({lat:m[1],lng:m[2]}):null;
  }catch{return null;}
 }
 function coordenadasLugar(e){
  const guardadas=coordenadas(e);
  if(guardadas)return {coordenadas:guardadas,origen:'guardadas'};
  // Una eliminación explícita no vuelve a crear un marcador automáticamente.
  if(e.lat===null&&e.lng===null)return {coordenadas:null,origen:null};
  const puntos=(Array.isArray(e.enlaces)?e.enlaces:[]).filter(l=>!l.categoria||l.categoria==='como-llegar').map(l=>coordenadasEnlace(l.url)).filter(Boolean);
  if(puntos.length&&puntos.every(p=>p.lat===puntos[0].lat&&p.lng===puntos[0].lng))return {coordenadas:puntos[0],origen:'enlace'};
  return {coordenadas:null,origen:null};
 }
 function enFecha(e,j,fecha){
  const inicio=e.fecha||j?.fecha;
  if(!inicio)return false;
  return inicio===fecha||(['alojamiento','coche'].includes(e.tipo)&&e.fechaFin&&inicio<=fecha&&fecha<=e.fechaFin);
 }
 function lugaresViaje(elementos,jornadas,{etapa='',jornada='',clase='',valoracion='',tipo=''}={}){
  const jmap=new Map(jornadas.map(j=>[j.id,j]));
  const filas=elementos.filter(e=>!['descartado','archivado'].includes(e.estado)&&!['documento','preparativo','evento-reserva','jornada','intercambio'].includes(e.entidad)&&e.contratacion!=='cancelada').filter(e=>{
   const j=jmap.get(e.jornadaId);
   if(etapa&&e.etapaId!==etapa&&!e.etapaIds?.includes(etapa)&&!j?.etapaIds?.includes(etapa))return false;
   if(jornada){
    if(jornada.startsWith('j:')){const id=jornada.slice(2),sel=jmap.get(id);if(e.jornadaId!==id&&!e.jornadaIds?.includes(id)&&!(sel?.fecha&&(!e.jornadaId||['alojamiento','coche'].includes(e.tipo))&&enFecha(e,j,sel.fecha)))return false;}
    else if(jornada.startsWith('f:')&&!enFecha(e,j,jornada.slice(2)))return false;
   }
   if(clase&&claseLugar(e)!==clase)return false;
   if(tipo&&e.tipo!==tipo)return false;
   if(valoracion&&String(e.valoracion||'')!==valoracion)return false;
   return !!(e.titulo||e.ubicacion);
  });
  const orden=e=>{const j=jmap.get(e.jornadaId);return [e.fecha||j?.fecha||'9999',String(j?.orden??99999).padStart(6,'0'),e.hora||'99',String(e.orden??99999).padStart(6,'0'),String(e.id)].join('|');};
  return filas.sort((a,b)=>orden(a).localeCompare(orden(b))).map((e,i)=>({id:e.id,nombre:e.titulo||e.ubicacion,ubicacion:e.ubicacion||null,clase:claseLugar(e),color:COLORES[claseLugar(e)],...coordenadasLugar(e),orden:i+1,registro:e}));
 }
 function lugaresBiblioteca(registros){return registros.filter(r=>r.entidad==='recomendacion'&&r.estado!=='archivado').map((r,i)=>({id:r.id,nombre:r.nombre,ubicacion:r.ubicacion||r.destino||null,clase:'biblioteca',color:COLORES.biblioteca,coordenadas:coordenadas(r),orden:i+1,registro:r}));}
 function encuadre(puntos){
  const p=puntos.filter(x=>x.coordenadas).map(x=>x.coordenadas);if(!p.length)return {lat:30,lng:0,altitude:2.6};
  const rad=Math.PI/180,lat=p.reduce((s,x)=>s+x.lat,0)/p.length;
  const lng=Math.atan2(p.reduce((s,x)=>s+Math.sin(x.lng*rad),0),p.reduce((s,x)=>s+Math.cos(x.lng*rad),0))/rad;
  const dif=(a,b)=>Math.abs(((a-b+540)%360)-180);
  const espacio=Math.max(0,...p.map(x=>Math.max(Math.abs(x.lat-lat),dif(x.lng,lng)*Math.max(.15,Math.cos(lat*rad)))));
  return {lat,lng,altitude:Math.min(3.2,Math.max(.12,.12+espacio/25))};
 }
 function enlaceLugar(r,contexto=''){
  const p=coordenadas(r);
  const q=p?p.lat+','+p.lng:[r.ubicacion||r.localidad||r.nombre||r.titulo||'',contexto].filter(Boolean).join(', ');
  return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
 }

export {coordenadas,coordenadasEnlace,coordenadasLugar,normalizarCoordenadas,claseLugar,COLORES,lugaresViaje,lugaresBiblioteca,encuadre,enlaceLugar};
