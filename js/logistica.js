import {TIPOS_ALOJAMIENTO,medioTransporte,tituloAutomatico,clasificacionValida,descripcionUnificada} from './clasificacion-actividad.js';
import {normalizarCoordenadas} from './geo.js';
import {fechaIsoValida} from './modelo.js';
import {categoriaEnlaceValida} from './categorias-enlaces.js';
import {urlSegura} from './biblioteca.js';

 const TIPOS_RESERVA=['transporte','alojamiento','coche','comida','entrada','otro'];
 const texto=(v,max=200)=>String(v??'').trim().slice(0,max);
 const ids=(v=[])=>{if(!Array.isArray(v)||v.length>100||v.some(x=>typeof x!=='string'||!x||x.includes('/')))throw Error('Referencias inválidas.');return [...new Set(v)];};
 const fecha=v=>{if(v==null||v==='')return null;if(!fechaIsoValida(v))throw Error('Fecha inválida.');return v;};
 const hora=v=>{if(v==null||v==='')return null;if(typeof v!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))throw Error('Hora inválida.');return v;};
 function prepararLogistica(raw){
  const n=texto(tituloAutomatico(raw)||raw.titulo),base={actividadIds:ids(raw.actividadIds),jornadaIds:ids(raw.jornadaIds),etapaIds:ids(raw.etapaIds)};
  if(raw.entidad==='reserva'){
   if(!n)throw Error('Escribe el nombre de la reserva.');
   const tipo=TIPOS_RESERVA.includes(raw.tipo)?raw.tipo:'otro',contratacion=['pendiente','contratada','cancelada'].includes(raw.contratacion)?raw.contratacion:'pendiente';
   const inicio=fecha(raw.fecha),fin=fecha(raw.fechaFin);if(inicio&&fin&&fin<inicio)throw Error('La fecha final es anterior al inicio.');
   const h=hora(raw.hora),hf=hora(raw.horaFin);if(h&&hf&&inicio===fin&&hf<h)throw Error('La hora final es anterior a la inicial.');
   const costeReal=raw.costeReal===null||raw.costeReal===''||raw.costeReal===undefined?null:Number(raw.costeReal);
   if(costeReal!==null&&(!Number.isFinite(costeReal)||costeReal<0))throw Error('Coste real no válido.');
   const enlaces=(raw.enlaces||[]).map(l=>{const url=urlSegura(l.url);if(!url)throw Error('Enlace inválido.');return {url,etiqueta:texto(l.etiqueta)||'Enlace',clase:['web','mapa','reserva'].includes(l.clase)?l.clase:'reserva',...(categoriaEnlaceValida(l.categoria)?{categoria:l.categoria}:{})};});
   const descripcion=descripcionUnificada(raw);if(descripcion.length>12000)throw Error('La descripción supera los 12.000 caracteres.');
   if(raw.claseActividad&&raw.claseActividad===tipo&&!clasificacionValida(raw))throw Error('Clasificación de reserva no válida.');
   return {...base,...(raw.claseActividad===tipo&&['transporte','comida'].includes(tipo)?{claseActividad:tipo,subtipoActividad:raw.subtipoActividad||null,modalidadActividad:raw.modalidadActividad||null,nombreLugar:raw.nombreLugar?texto(raw.nombreLugar):null}:Object.hasOwn(raw,'claseActividad')?{claseActividad:null,subtipoActividad:null,modalidadActividad:null,nombreLugar:null}:{}),...(Object.hasOwn(raw,'notas')?{notas:null}:{}),...(tipo==='alojamiento'?{tipoAlojamiento:TIPOS_ALOJAMIENTO.some(t=>t.id===raw.tipoAlojamiento)?raw.tipoAlojamiento:null}:{}),...(tipo==='transporte'?{medio:raw.medio?texto(raw.medio):null,origen:texto(raw.origen),destino:texto(raw.destino)}:{}),...normalizarCoordenadas(raw.lat,(raw.lng!==undefined?raw.lng:raw.lon)),entidad:'reserva',tipo,titulo:n,contratacion,pago:['pendiente','pagado'].includes(raw.pago)?raw.pago:null,
    estado:contratacion==='cancelada'?'descartado':'planificado',reserva:contratacion==='contratada'?'reservado':contratacion==='pendiente'?'por-reservar':null,
    fijo:contratacion==='contratada'||!!raw.fijo,fecha:inicio,fechaFin:fin,hora:h,horaFin:hf,proveedor:texto(raw.proveedor),localizador:texto(raw.localizador),ubicacion:texto(raw.ubicacion,300),
    descripcion,costeReal,unidadCoste:raw.unidadCoste==='pp'?'pp':'total',cubrirCoste:!!raw.cubrirCoste,enlaces,jornadaId:base.jornadaIds.length===1?base.jornadaIds[0]:null,etapaId:base.etapaIds.length===1?base.etapaIds[0]:null};
  }
  if(raw.entidad==='documento'){
   const contenido=texto(raw.contenido,12000),link=raw.url?urlSegura(raw.url):null;
   if(raw.url&&!link)throw Error('Enlace inválido.');
   if(!contenido&&!link)throw Error('Añade un enlace o texto.');
   return {...base,entidad:'documento',titulo:n||'Documento',contenido,url:link,reservaIds:ids(raw.reservaIds),estado:raw.estado==='archivado'?'archivado':'activo'};
  }
  if(raw.entidad==='preparativo'){
   if(!n)throw Error('Escribe el nombre del preparativo.');
   return {...base,entidad:'preparativo',titulo:n,descripcion:texto(raw.descripcion,4000),fechaLimite:fecha(raw.fechaLimite),responsable:texto(raw.responsable),reservaIds:ids(raw.reservaIds),estado:raw.estado==='archivado'?'archivado':raw.estado==='completado'?'completado':'pendiente'};
  }
  throw Error('Entidad logística desconocida.');
 }
 function validarReferenciasLogistica(row,viaje,registros){
  const porId=new Map(registros.map(r=>[r.id,r]));
  if(row.etapaIds.some(id=>!viaje.etapas.some(e=>e.id===id))||row.jornadaIds.some(id=>porId.get(id)?.entidad!=='jornada'))throw Error('Etapa o jornada no disponible.');
  if(row.actividadIds.some(id=>{const e=porId.get(id);return !e||e.entidad&&e.entidad!=='actividad';}))throw Error('Actividad no disponible.');
  if((row.reservaIds||[]).some(id=>{const e=porId.get(id);return !e||!(e.entidad==='reserva'||((!e.entidad||e.entidad==='actividad')&&(['transporte','alojamiento','coche'].includes(e.tipo)||!!e.reserva)));}))throw Error('Reserva no disponible.');
  if(row.entidad==='reserva'&&row.jornadaId){
   const j=porId.get(row.jornadaId);
   if(j.fecha&&row.fecha&&j.fecha!==row.fecha)throw Error('La fecha inicial no coincide con la jornada única seleccionada.');
  }
 }
 const esReserva=e=>e.entidad==='reserva';
 const activa=e=>!['idea','descartado','alternativa','archivado'].includes(e.estado)&&e.contratacion!=='cancelada';
 function fuentesCoste(els,campo){
  const cubiertas=new Set(els.filter(e=>esReserva(e)&&activa(e)&&e.cubrirCoste&&e[campo]!=null&&e[campo]!==''&&Number.isFinite(Number(e[campo]))&&Number(e[campo])>=0).flatMap(e=>e.actividadIds||[]));
  return els.filter(e=>e.entidad!=='evento-reserva'&&!['documento','preparativo'].includes(e.entidad)&&!cubiertas.has(e.id));
 }
 function eventosReserva(e){
  if(!esReserva(e)||!activa(e))return [];
  if(e.tipo!=='alojamiento'||!e.fecha||!e.fechaFin)return [];
  const base={...e,entidad:'evento-reserva',tipo:'otro',reservaOrigenId:e.id,fechaFin:null,jornadaId:null,actividadIds:[],coste:null,costeReal:null,cubrirCoste:false,orden:0};
  return [{...base,id:e.id+':entrada',titulo:'Entrada · '+e.titulo,fecha:e.fecha,hora:e.hora,horaFin:null},
          {...base,id:e.id+':salida',titulo:'Salida · '+e.titulo,fecha:e.fechaFin,hora:e.horaFin,horaFin:null}];
 }
 function elementosAgenda(els){
  return els.flatMap(e=>{const derivados=eventosReserva(e);return derivados.length?derivados:[e];});
 }
 function cambioReservaProtegido(antes,despues){
  return !!antes&&(antes.contratacion==='contratada'||antes.reserva==='reservado'||antes.fijo)&&['fecha','fechaFin','hora','horaFin','contratacion','actividadIds','jornadaIds','etapaIds'].some(k=>JSON.stringify(antes[k]??null)!==JSON.stringify(despues[k]??null));
 }

export {TIPOS_RESERVA,prepararLogistica,validarReferenciasLogistica,esReserva,fuentesCoste,eventosReserva,elementosAgenda,cambioReservaProtegido};


 function validarImportacionLogistica(raw){
  if(!raw||raw.formato!=='logistica-propuestas-v1'||!Array.isArray(raw.registros)||!raw.registros.length||raw.registros.length>20)throw Error('Formato logistica-propuestas-v1 con un máximo de 20 registros.');
  const campos=['entidad','titulo','tipo','contratacion','pago','fecha','fechaFin','hora','horaFin','proveedor','ubicacion','descripcion','costeReal','unidadCoste','medio','origen','destino','tipoAlojamiento','fechaLimite','responsable','contenido','url'];
  return raw.registros.map(r=>{
   if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!campos.includes(k)))throw Error('Campo no permitido. No se admiten localizadores, IDs ni referencias en este formato.');
   if(Object.entries(r).some(([k,v])=>v!==null&&(k==='costeReal'?typeof v!=='number':typeof v!=='string')))throw Error('Tipo de dato no válido.');
   // La importación registra propuestas; no afirma contratación/pago por sí sola.
   if(r.entidad==='reserva')return prepararLogistica({...r,contratacion:'pendiente',pago:null});
   if(r.entidad==='preparativo'||r.entidad==='documento')return prepararLogistica(r);
   throw Error('Entidad no válida.');
  });
 }

export {validarImportacionLogistica};
