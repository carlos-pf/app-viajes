import {grupoLogistica} from './clasificacion-actividad.js';
import {elementosAgenda} from './logistica.js';
import {ordenarActividades,perteneceJornada} from './planificador.js';

const VALORACIONES=['buena','normal','no-repetiria'];
const activo=e=>!['idea','alternativa','descartado','archivado'].includes(e.estado)&&e.contratacion!=='cancelada';
const propia=e=>!e.entidad||e.entidad==='actividad';
function clavePreferencia(usuario,viajeId){
 const uid=usuario?.uid||(usuario?.local?'demo':null);
 return uid&&viajeId?'viajes-modo-v1:'+encodeURIComponent(uid)+':'+encodeURIComponent(viajeId):null;
}
function leerModo(storage,usuario,id){
 const k=clavePreferencia(usuario,id);if(!k)return {activo:false,hechos:[]};
 try{const x=JSON.parse(storage.getItem(k)||'{}');return {activo:x.activo===true,hechos:Array.isArray(x.hechos)?x.hechos.filter(x=>typeof x==='string'):[]};}catch{return {activo:false,hechos:[]};}
}
function guardarModo(storage,usuario,id,preferencia){
 const k=clavePreferencia(usuario,id);if(!k)throw Error('Sesión no disponible.');
 storage.setItem(k,JSON.stringify({activo:preferencia.activo===true,hechos:[...new Set(preferencia.hechos||[])]}));
}
function agendaHoy(elementos,jornadas,fecha,horaActual='',hechos=[]){
 const js=jornadas.filter(j=>j.fecha===fecha),ids=new Set(js.map(j=>j.id));
 const corresponde=e=>js.some(j=>perteneceJornada(e,j,jornadas))||(!jornadas.some(j=>j.id===e.jornadaId)&&e.fecha===fecha)||e.jornadaIds?.some(id=>ids.has(id));
 const originales=elementos.filter(activo);
 const agenda=ordenarActividades(elementosAgenda(originales.filter(e=>e.tipo!=='alojamiento')).filter(e=>e.entidad==='evento-reserva'?e.fecha===fecha:corresponde(e)));
 const reservas=originales.filter(e=>grupoLogistica(e)&&(corresponde(e)||(e.fecha&&e.fechaFin&&e.fecha<=fecha&&fecha<=e.fechaFin)));
 const alternativas=ordenarActividades(elementos.filter(e=>e.estado==='alternativa'&&(corresponde(e)||(!e.fecha&&!e.jornadaId&&!e.jornadaIds?.length))));
 const siguiente=agenda.find(e=>e.estado!=='hecho'&&!hechos.includes(e.id)&&(!e.hora||!horaActual||(e.horaFin||e.hora)>=horaActual))||null;
 return {agenda,reservas,alternativas,siguiente};
}
function validarValoracion(e,valor){
 if(!e||!propia(e)||!activo(e))throw Error('Solo se puede valorar una actividad activa.');
 if(valor!==null&&!VALORACIONES.includes(valor))throw Error('Valoración no válida.');
 return valor;
}
const escapar=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function copiaEsencial(viaje,elementos,jornadas,{incluyeLocalizadores=false,documentos=[],idsDocumentos=[],fechaCopia='',ultimaConfirmacion='',desde='',hasta=''}={}){
 const es=elementos.filter(e=>activo(e)||e.estado==='alternativa');
 const porId=new Map(jornadas.map(j=>[j.id,j]));
 const periodo=e=>porId.get(e.jornadaId)?.fecha||e.fecha||'';
 const dentro=e=>{const f=periodo(e),fin=e.fechaFin||f;return (!desde||!fin||fin>=desde)&&(!hasta||!f||f<=hasta);};
 const filas=es.filter(dentro).filter(e=>!['documento','preparativo','evento-reserva'].includes(e.entidad)).sort((a,b)=>(periodo(a)+' '+(a.hora||'99')).localeCompare(periodo(b)+' '+(b.hora||'99')));
 const seleccion=new Set(idsDocumentos);
 const docs=documentos.filter(d=>d.entidad==='documento'&&d.estado!=='archivado'&&seleccion.has(d.id));
 const seccionDocs=docs.length?'<h2>Documentación seleccionada</h2>'+docs.map(d=>'<article><h3>'+escapar(d.titulo||'Documento')+'</h3>'+(d.contenido?'<p class="documento">'+escapar(d.contenido)+'</p>':'')+(d.url?'<p>Referencia (requiere conexión): <span class="documento">'+escapar(d.url)+'</span></p>':'')+'</article>').join(''):'';
 const registro=e=>'<li><strong>'+escapar(e.titulo)+'</strong> · '+escapar([periodo(e)||'Sin fecha',e.hora,e.fechaFin&&e.fechaFin!==periodo(e)?'hasta '+e.fechaFin:'',e.ubicacion].filter(Boolean).join(' · '))+(incluyeLocalizadores&&e.localizador?'<p>Localizador: '+escapar(e.localizador)+'</p>':'')+(e.estado==='alternativa'?'<p>Alternativa</p>':'')+'</li>';
 return '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>'+escapar(viaje.nombre)+'</title><style>body{font:1rem/1.6 system-ui,sans-serif;max-width:48rem;margin:auto;padding:1.25rem;color:#24374a;background:#fff}li{margin:0 0 .85rem}h1{line-height:1.15}.documento{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>'+escapar(viaje.nombre)+'</h1><p>Copia sin conexión · '+escapar(fechaCopia)+(ultimaConfirmacion?' · Última confirmación del servidor: '+escapar(ultimaConfirmacion):' · Antigüedad de sincronización no disponible')+' · Puede estar desactualizada. Conserva este archivo en un dispositivo de confianza.</p><h2>Plan y reservas</h2><ul>'+filas.map(registro).join('')+'</ul>'+seccionDocs+'<p>Solo se incluye texto de los documentos seleccionados, no archivos remotos ni mapas. Comprueba los horarios con el proveedor antes de viajar.</p></html>';
}
export {VALORACIONES,clavePreferencia,leerModo,guardarModo,agendaHoy,validarValoracion,copiaEsencial};
