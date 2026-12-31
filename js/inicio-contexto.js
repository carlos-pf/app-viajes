import {estadoViaje,clavePlaneado,fechaIsoValida,ordenarEtapas} from './modelo.js';
import {diasEntre,etapasEnDia} from './calculos.js';
import {coordenadas} from './geo.js';
import {agendaHoy} from './modo-viaje.js';
import {pais} from './paises.js';
import {regionEtapa} from './regiones-es.js';

const FRANJAS={'mañana':'06:00','mediodía':'12:00','tarde':'15:00','noche':'21:00'};
const ZONAS={FR:'Europe/Paris',IT:'Europe/Rome',DE:'Europe/Berlin',GB:'Europe/London',IE:'Europe/Dublin',AT:'Europe/Vienna',CH:'Europe/Zurich',NL:'Europe/Amsterdam',BE:'Europe/Brussels',GR:'Europe/Athens',JP:'Asia/Tokyo',TH:'Asia/Bangkok',VN:'Asia/Ho_Chi_Minh',SG:'Asia/Singapore',IN:'Asia/Kolkata',IS:'Atlantic/Reykjavik',MA:'Africa/Casablanca',NO:'Europe/Oslo',SE:'Europe/Stockholm',DK:'Europe/Copenhagen'};
const CANARIAS=/\b(canarias|fuerteventura|lanzarote|tenerife|gran canaria|la gomera|la palma|el hierro|corralejo|morro jable)\b/i;
const fechaUTC=f=>Date.parse(f+'T00:00:00Z');
const horaValida=h=>typeof h==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(h);
function zonaValida(z){if(!z||typeof z!=='string')return null;try{new Intl.DateTimeFormat('es',{timeZone:z});return z;}catch{return null;}}
function zonaLugar(v,e={},etapa={}){
 const explicita=zonaValida(e.zonaHoraria||e.timezone)||zonaValida(etapa.zonaHoraria||etapa.timezone)||zonaValida(v.zonaHoraria||v.timezone);
 if(explicita)return explicita;
 const codigo=e.pais||etapa.pais||(v.paises?.length===1?v.paises[0]:null);
 if(codigo==='ES'){
  if(etapa.ccaa==='ES-CN'||CANARIAS.test(etapa.nombre||'')||CANARIAS.test(e.ubicacion||''))return 'Atlantic/Canary';
  if(etapa.ccaa&&regionEtapa(etapa))return 'Europe/Madrid';
  // España sin región no permite descartar Canarias: mostrar precisión de fecha.
  if(/\b(madrid|barcelona|zaragoza|sevilla|valencia|bilbao|malaga|málaga|palma de mallorca)\b/i.test([etapa.nombre,e.ubicacion].join(' ')))return 'Europe/Madrid';
 }
 return ZONAS[codigo]||null;
}
function partes(instante,zona){
 const f=new Intl.DateTimeFormat('en-CA',{timeZone:zona||undefined,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 const p=Object.fromEntries(f.formatToParts(instante).map(x=>[x.type,x.value]));
 return {fecha:p.year+'-'+p.month+'-'+p.day,hora:p.hour+':'+p.minute,seg:p.second};
}
// Conversión de una fecha civil al instante correspondiente, incluida hora de verano.
// Horas ambiguas o inexistentes durante el cambio horario se degradan a fecha.
function instanteLocal(fecha,hora,zona){
 if(!fechaIsoValida(fecha)||!horaValida(hora)||!zonaValida(zona))return null;
 const civil=Date.parse(fecha+'T'+hora+':00Z'), offsets=new Set();
 for(const h of [-36,0,36]){
  const t=civil+h*3600000, p=partes(new Date(t),zona);
  offsets.add(Date.parse(p.fecha+'T'+p.hora+':'+p.seg+'Z')-t);
 }
 const candidatos=[...offsets].map(o=>civil-o).filter(t=>{const p=partes(new Date(t),zona);return p.fecha===fecha&&p.hora===hora;});
 return candidatos.length===1?candidatos[0]:null;
}
function etapaActividad(v,e,j,fecha){
 const ids=[e.etapaId,...(e.etapaIds||[]),...(j?.etapaIds||[])].filter(Boolean);
 const explicit=ids.map(id=>(v.etapas||[]).find(x=>x.id===id)).filter(Boolean);
 if(explicit.length===1)return explicit[0];
 const en=etapasEnDia(v,fecha);return en.length===1?en[0]:v.etapas?.length===1?v.etapas[0]:{};
}
function primeraActividad(v,elementos=[],jornadas=[]){
 const jmap=new Map(jornadas.map(j=>[j.id,j]));
 const xs=elementos.filter(e=>!['idea','alternativa','descartado','archivado','cancelado','cancelada'].includes(e.estado)&&e.contratacion!=='cancelada'&&(!e.entidad||e.entidad==='actividad')&&!['alojamiento','coche'].includes(e.tipo))
 .map(e=>{
  const j=jmap.get(e.jornadaId), fecha=j?j.fecha:e.fecha;
  const hora=horaValida(e.hora)?e.hora:FRANJAS[e.franja]||null;
  const etapa=etapaActividad(v,e,j,fecha),zona=zonaLugar(v,e,etapa);
  return {e,fecha,hora,zona,instante:instanteLocal(fecha,hora,zona)};
 }).filter(x=>fechaIsoValida(x.fecha));
 if(!xs.length)return null;
 xs.sort((a,b)=>a.fecha.localeCompare(b.fecha)||(a.hora||'').localeCompare(b.hora||'')||(a.e.orden??0)-(b.e.orden??0));
 const fecha=xs[0].fecha, eseDia=xs.filter(x=>x.fecha===fecha);
 // Sin hora documentada o sin huso, no afirmar que sabemos qué instante llega primero.
 if(eseDia.some(x=>x.instante===null))return {fecha,hora:null,zona:eseDia[0].zona,instante:null};
 return eseDia.sort((a,b)=>a.instante-b.instante)[0];
}
function cuentaAtras(primera,ahora=new Date()){
 if(!primera)return null;
 if(primera.instante===null){
  const hoy=partes(ahora,primera.zona).fecha;
  const dias=Math.round((fechaUTC(primera.fecha)-fechaUTC(hoy))/86400000);
  return dias<0?null:{dias,horas:null,minutos:null};
 }
 const ms=primera.instante-ahora.getTime();if(ms<0)return null;
 const minutos=Math.ceil(ms/60000);return {dias:Math.floor(minutos/1440),horas:Math.floor(minutos/60)%24,minutos:minutos%60};
}
function saludoInicio(nombre=''){const primero=String(nombre).trim().split(/\s+/)[0];return primero?'Hola, '+primero.charAt(0).toLocaleUpperCase('es-ES')+primero.slice(1):'Hola';}
function contextoInicio(viajes,ahora=new Date()){
 const hoy=partes(ahora).fecha;
 const orden=(a,b)=>clavePlaneado(a).localeCompare(clavePlaneado(b));
 const actual=viajes.filter(v=>estadoViaje(v,hoy)==='actual').sort(orden)[0];
 const proximos=viajes.filter(v=>estadoViaje(v,hoy)==='proximo').sort(orden);
 const proximo=proximos.find(v=>fechaIsoValida(v.fechaInicio));
 const preparando=proximos.find(v=>!fechaIsoValida(v.fechaInicio));
 return {actual:actual||null,proximo:proximo||null,preparando:preparando||null,destacado:actual||proximo||preparando||null,hoy};
}
async function cargarContexto(ctx){
 const viajes=await ctx.datos.listViajes(), base=contextoInicio(viajes);
 let plan=null,errorPlan=false;
 if(base.destacado){try{plan=await ctx.datos.getPlanInicio(base.destacado.id);}catch{errorPlan=true;}}
 return {...base,viajes,plan,errorPlan};
}
function planHoy(v,plan,ahora=new Date(),hechos=[]){
 if(!v||!plan)return null;
 const fechaLocal=partes(ahora).fecha, etapas=etapasEnDia(v,fechaLocal), etapa=etapas.length===1?etapas[0]:{};
 const zona=zonaLugar(v,{},etapa), p=partes(ahora,zona), dias=diasEntre(v.fechaInicio,v.fechaFin);
 const agenda=agendaHoy(plan.elementos,plan.jornadas,p.fecha,'',hechos);
 const finFranja={'mañana':'12:00','mediodía':'15:00','tarde':'21:00','noche':'24:00'};
 const pendiente=e=>e.estado!=='hecho'&&!hechos.includes(e.id)&&(!zona||(!e.hora&&!finFranja[e.franja])||(e.horaFin||e.hora||finFranja[e.franja])>=p.hora);
 const siguientes=agenda.agenda.filter(pendiente).sort((a,b)=>(a.hora||FRANJAS[a.franja]||'99').localeCompare(b.hora||FRANJAS[b.franja]||'99')||(a.orden??0)-(b.orden??0));
 return {dia:dias.indexOf(p.fecha)+1,total:dias.length,siguiente:siguientes[0]||null,fecha:p.fecha};
}

// Coordenadas representativas de comunidades (centro o capital regional, no un lugar visitado).
const REGION={ 'ES-AN':[37.39,-5.99],'ES-AR':[41.65,-0.88],'ES-AS':[43.36,-5.85],'ES-IB':[39.57,2.65],'ES-CN':[28.29,-16.63],'ES-CB':[43.46,-3.81],'ES-CL':[41.65,-4.72],'ES-CM':[39.86,-4.02],'ES-CT':[41.39,2.17],'ES-CE':[35.89,-5.32],'ES-VC':[39.47,-0.38],'ES-EX':[38.92,-6.34],'ES-GA':[42.88,-8.54],'ES-RI':[42.46,-2.45],'ES-MD':[40.42,-3.70],'ES-ML':[35.29,-2.94],'ES-MC':[37.98,-1.13],'ES-NC':[42.82,-1.64],'ES-PV':[42.85,-2.67]};
function puntoPais(codigo,geo){
 const f=geo?.features?.find(f=>f.properties?.ISO_A2===codigo||({France:'FR',Norway:'NO'}[f.properties?.ADMIN]===codigo));
 const g=f?.geometry,pol=g?.type==='Polygon'?[g.coordinates]:g?.type==='MultiPolygon'?g.coordinates:[];
 // Centro aproximado de la parte principal; nunca se etiqueta como coordenada exacta.
 const area=r=>Math.abs(r.reduce((a,p,i)=>{const q=r[(i+1)%r.length];return a+p[0]*q[1]-q[0]*p[1];},0));
 const r=pol.map(p=>p[0]).sort((a,b)=>area(b)-area(a))[0];if(!r?.length)return null;
 let lat=0,x=0,y=0;for(const p of r){lat+=p[1];x+=Math.cos(p[0]*Math.PI/180);y+=Math.sin(p[0]*Math.PI/180);}
 return {lat:lat/r.length,lng:Math.atan2(y,x)*180/Math.PI};
}
function marcadoresInicio(viajes,destacado,geo,hoy=partes(new Date()).fecha){
 const grupos=new Map(), casa={lat:40.4168,lng:-3.7038,nombre:'Madrid',clase:'casa',permanente:true,viajes:[]};
 const agregar=(p,v,nombre,aprox,clase,permanente)=>{
  if(!p)return;const key=Math.round(p.lat*2)+':'+Math.round(p.lng*2);
  const x=grupos.get(key)||{...p,nombre,aprox,clase,permanente:false,viajes:[]};
  if(!x.viajes.some(a=>a.id===v.id))x.viajes.push(v);
  if(permanente){x.permanente=true;x.nombre=nombre;x.clase=clase;}
  else if(x.clase==='pasado'&&clase!=='pasado')x.clase=clase;
  grupos.set(key,x);
 };
 for(const v of viajes){
  const clase=estadoViaje(v,hoy);if(!['actual','proximo','pasado'].includes(clase))continue;
  const etapas=ordenarEtapas(v.etapas||[]), destinos=etapas.length?etapas:(v.paises||[]).map(pais=>({pais}));
  let etiquetaDisponible=true;
  for(const e of destinos){
   const region=regionEtapa(e)||(e.pais==='ES'&&CANARIAS.test(e.nombre||'')?{codigo:'ES-CN',nombre:'Canarias'}:null);
   const p=coordenadas(e), reg=REGION[region?.codigo];
   const destino=p|| (reg?{lat:reg[0],lng:reg[1]}:puntoPais(e.pais,geo));
   if(!destino)continue;
   const nombre=p?(e.nombre||v.nombre):region?.nombre||pais(e.pais)?.nombre||v.nombre;
   const permanente=v.id===destacado?.id&&etiquetaDisponible;
   agregar(destino,v,nombre,!p,clase,permanente);
   if(permanente)etiquetaDisponible=false;
  }
 }
 return [casa,...grupos.values()];
}
export {FRANJAS,zonaLugar,instanteLocal,primeraActividad,cuentaAtras,contextoInicio,cargarContexto,planHoy,marcadoresInicio,saludoInicio};
