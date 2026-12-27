import {regionEtapa} from './regiones-es.js';
// Protocolo de propuestas: datos externos no son órdenes ni documentos completos.
import {fechaIsoValida,revisionDe,mismaRevision} from './modelo.js';
import {esFijo} from './planificador.js';
export const FORMATO='viajes-cambios-v1';
export const MAX_OPS=30;
const OBJ=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const idValido=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
export const ticketId=id=>{if(!idValido(id))throw Error('Identificador de intercambio inválido.');return 'ia-ticket-'+id;};
const keys=(obj,permitidas)=>{if(!OBJ(obj)||Object.keys(obj).some(k=>!permitidas.includes(k)))throw Error('Formato o campo no permitido.');};
const TEXTO=(v,max=200)=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const HORA=v=>v===null||(typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v));
const ENUM=(...vals)=>v=>vals.includes(v);
const CAMPOS={
  viaje:{nombre:v=>TEXTO(v),periodoAproximado:v=>v===null||TEXTO(v),duracionEstimada:v=>v===null||(Number.isInteger(v)&&v>0&&v<=366)},
  etapa:{nombre:v=>TEXTO(v)},
  jornada:{nombre:v=>v===null||TEXTO(v)},
  actividad:{
    titulo:v=>TEXTO(v),tipo:ENUM('actividad','comida','transporte','alojamiento','coche','otro'),
    estado:ENUM('idea','planificado','sin-asignar','alternativa','hecho','descartado'),
    fecha:v=>v===null||fechaIsoValida(v),jornadaId:v=>v===null||idValido(v),
    etapaId:v=>v===null||idValido(v),franja:ENUM(null,'mañana','mediodía','tarde','noche'),
    hora:HORA,horaFin:HORA,orden:v=>v===null||(Number.isInteger(v)&&v>=0&&v<=10000)
  }
};
const CAMPOS_EXTRA={descripcion:v=>v===null||TEXTO(v,1500),ubicacion:v=>v===null||TEXTO(v,300)};
const campos=(tipo,detalle)=>tipo==='actividad'&&detalle?{...CAMPOS.actividad,...CAMPOS_EXTRA}:CAMPOS[tipo];
const seleccion=(obj,ks)=>Object.fromEntries(ks.map(k=>[k,obj[k]??null]));
const permitido=(e,a)=>a.tipo==='viaje'||(a.tipo==='actividad'&&e.id===a.id)||(a.tipo==='jornada'&&e.jornadaId===a.id)||(a.tipo==='etapa'&&e.etapaId===a.id);
const registroActividad=e=>!e.entidad||e.entidad==='actividad';
export function construirIntercambio(viaje,elementos,jornadas,ambito,id,detalle=false) {
  ticketId(id);keys(ambito,['tipo','id']);
  if(!['viaje','etapa','jornada','actividad'].includes(ambito.tipo))throw Error('Ámbito desconocido.');
  const candidatos=elementos.filter(registroActividad);
  if(ambito.tipo==='viaje'&&ambito.id!==viaje.id||
     ambito.tipo==='etapa'&&!viaje.etapas.some(e=>e.id===ambito.id)||
     ambito.tipo==='jornada'&&!jornadas.some(e=>e.id===ambito.id)||
     ambito.tipo==='actividad'&&!candidatos.some(e=>e.id===ambito.id))throw Error('Ámbito inexistente.');
  const targets=[];
  function target(tipo,r,editable){
    if(editable)targets.push({tipo,id:r.id,revision:revisionDe(tipo==='etapa'?viaje:r)});
    return {id:r.id,...seleccion(r,Object.keys(campos(tipo,detalle))),editable,revision:revisionDe(tipo==='etapa'?viaje:r)};
  }
  const v=target('viaje',viaje,ambito.tipo==='viaje');
  const etapas=viaje.etapas.map(e=>({...target('etapa',e,ambito.tipo==='viaje'||ambito.tipo==='etapa'&&ambito.id===e.id),pais:e.pais??null,...(regionEtapa(e)?{ccaa:regionEtapa(e).codigo}:{}),fechaInicio:e.fechaInicio??null,fechaFin:e.fechaFin??null}));
  const dias=jornadas.map(j=>({...target('jornada',j,ambito.tipo==='viaje'||ambito.tipo==='jornada'&&ambito.id===j.id),fecha:j.fecha??null,orden:j.orden,etapaIds:j.etapaIds||[]}));
  const acts=candidatos.filter(e=>permitido(e,ambito)).map(e=>({...target('actividad',e,!esFijo(e)),fijo:esFijo(e)}));
  if(targets.length>150||dias.length>150||acts.length>150)throw Error('Ámbito demasiado grande. Exporta una etapa, jornada o actividad.');
  const ticket={contextoIds:acts.map(e=>e.id),id:ticketId(id),entidad:'intercambio',formato:FORMATO,intercambioId:id,viajeId:viaje.id,ambito,detalle,targets,etapaIds:etapas.map(e=>e.id),jornadaIds:dias.map(e=>e.id),estado:'pendiente'};
  const documento={formato:FORMATO,intercambioId:id,viajeId:viaje.id,ambito,
    instrucciones:[
      'Interpreta el objetivo del usuario. Devuelve únicamente JSON con formato de respuesta; no sustituyas el viaje.',
      'Usa identificadores existentes y solo registros editable=true. No modifiques reservas, compromisos fijos, contraseñas ni datos privados.',
      'Operaciones: editar (campos parciales), mover (solo fecha/jornadaId/etapaId/franja/hora/horaFin/orden), retirar (actividad pasa a descartado), añadir (actividad nueva, título y tipo).',
      'Máximo 30 operaciones independientes. Cada idOperacion debe ser único (letras, números, guiones). Agrupa cambios de un mismo registro en una operación.',
      'No inventes fechas, reservas ni referencias. En un ámbito de actividad no puedes añadir otras. No se admiten cambios de fecha de jornadas/etapas ni cambios de costes en este protocolo.'
    ],restricciones:{camposPermitidos:Object.fromEntries(Object.keys(CAMPOS).map(k=>[k,Object.keys(campos(k,detalle))])),fechaInicio:viaje.fechaInicio??null,fechaFin:viaje.fechaFin??null,paises:viaje.paises||[]},
    contexto:{viaje:v,etapas,jornadas:dias,actividades:acts},
    respuesta:{formato:FORMATO,intercambioId:id,viajeId:viaje.id,operaciones:[]},
    ejemplo:{idOperacion:'op1',accion:'editar',tipo:'actividad',id:acts.find(e=>e.editable)?.id??'ID_ACTIVIDAD',campos:{titulo:'Título revisado'}}
  };
  return {ticket,documento};
}
export function validarPropuesta(raw) {
  keys(raw,['formato','intercambioId','viajeId','operaciones']);
  if(raw.formato!==FORMATO||!idValido(raw.intercambioId)||!idValido(raw.viajeId)||!Array.isArray(raw.operaciones)||!raw.operaciones.length||raw.operaciones.length>MAX_OPS)
    throw Error('Propuesta no válida: formato, identificadores o número de operaciones.');
  const opIds=new Set(), targets=new Set();
  for(const op of raw.operaciones){
    keys(op,['idOperacion','accion','tipo','id','campos']);
    if(!idValido(op.idOperacion)||opIds.has(op.idOperacion)||!['editar','mover','retirar','añadir'].includes(op.accion)||!Object.hasOwn(CAMPOS,op.tipo))throw Error('Operación no válida o repetida.');
    opIds.add(op.idOperacion);
    if(op.accion==='añadir'){
      if(op.tipo!=='actividad'||op.id!==undefined)throw Error('Solo se pueden añadir actividades sin ID existente.');
    }else{
      if(!idValido(op.id)||targets.has(op.tipo+':'+op.id))throw Error('Referencia inválida o registro repetido.');
      targets.add(op.tipo+':'+op.id);
    }
    if(!OBJ(op.campos)||Object.keys(op.campos).length>20)throw Error('Campos incorrectos.');
    if(op.accion==='retirar'&&(op.tipo!=='actividad'||Object.keys(op.campos).length))throw Error('Retirar solo admite actividad y campos vacíos.');
    if(op.accion==='mover'&&(op.tipo!=='actividad'||Object.keys(op.campos).some(k=>!['fecha','jornadaId','etapaId','franja','hora','horaFin','orden'].includes(k))))throw Error('Movimiento no permitido.');
  }
  return raw;
}
function validarActividad(row,viaje,jornadas,ticket){
  if(!TEXTO(row.titulo)||!CAMPOS.actividad.tipo(row.tipo))throw Error('La actividad debe tener título y tipo válidos.');
  if(row.etapaId&&(!ticket.etapaIds.includes(row.etapaId)||!viaje.etapas.some(e=>e.id===row.etapaId)))throw Error('Etapa no disponible.');
  if(row.jornadaId){
    if(!ticket.jornadaIds.includes(row.jornadaId))throw Error('Jornada fuera del contexto.');
    const j=jornadas.find(x=>x.id===row.jornadaId);
    if(!j||((row.fecha??null)!==(j.fecha??null)))throw Error('La fecha debe coincidir con la jornada seleccionada.');
  }
  if(row.fecha&&((viaje.fechaInicio&&row.fecha<viaje.fechaInicio)||(viaje.fechaFin&&row.fecha>viaje.fechaFin)))throw Error('Fecha fuera del viaje.');
  if(row.hora&&row.horaFin&&row.horaFin<=row.hora)throw Error('Hora final anterior o igual a la inicial.');
  if(ticket.ambito.tipo==='etapa'&&row.etapaId!==ticket.ambito.id||ticket.ambito.tipo==='jornada'&&row.jornadaId!==ticket.ambito.id)throw Error('La actividad saldría del ámbito exportado.');
  if(row.estado==='planificado'&&!row.fecha&&!row.jornadaId)throw Error('Una actividad planificada necesita fecha o jornada.');
}
function avisosActividad(row,id,contexto){
  if(['idea','alternativa','descartado'].includes(row.estado))return [];
  const normal=x=>String(x||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const avisos=[];
  for(const a of contexto){
    if(a.id===id||['idea','alternativa','descartado'].includes(a.estado))continue;
    const mismo=(row.jornadaId&&a.jornadaId===row.jornadaId)||(row.fecha&&a.fecha===row.fecha);
    if(!mismo)continue;
    if(normal(a.titulo)===normal(row.titulo))avisos.push('Posible duplicado: '+a.titulo);
    if(row.hora&&row.horaFin&&a.hora&&a.horaFin&&row.hora<a.horaFin&&a.hora<row.horaFin)avisos.push('Posible solapamiento: '+a.titulo+(esFijo(a)?' (compromiso fijo)':''));
  }
  return avisos.sort();
}
export function idsLectura(ticket,raw){
  validarPropuesta(raw);
  return [...new Set([...ticket.jornadaIds,...(ticket.contextoIds||[]),...raw.operaciones.filter(o=>o.tipo==='actividad'||o.tipo==='jornada').map(o=>o.accion==='añadir'?'ia-'+raw.intercambioId+'-'+o.idOperacion:o.id)])];
}
export function prepararPropuesta(ticket,raw,viaje,registros){
  validarPropuesta(raw);
  if(!ticket||ticket.entidad!=='intercambio'||ticket.formato!==FORMATO||ticket.intercambioId!==raw.intercambioId||ticket.viajeId!==raw.viajeId||viaje.id!==raw.viajeId)throw Error('El intercambio no pertenece a este viaje.');
  if(ticket.estado!=='pendiente')throw Error('Intercambio ya aplicado o cerrado.');
  const cambios=[];
  const porId=new Map(registros.map(r=>[r.id,r]));
  const jornadas=registros.filter(r=>r.entidad==='jornada');
  const contexto=registros.filter(r=>ticket.contextoIds?.includes(r.id)&&registroActividad(r));
  for(const op of raw.operaciones){
    const val=campos(op.tipo,ticket.detalle); keys(op.campos,Object.keys(val));
    for(const [k,v] of Object.entries(op.campos))if(!val[k](v))throw Error('Valor no válido en '+k+'.');
    let original, id=op.id, patch={...op.campos};
    if(op.accion==='añadir'){
      if(ticket.ambito.tipo==='actividad')throw Error('No se permiten altas en este ámbito.');
      id='ia-'+raw.intercambioId+'-'+op.idOperacion;
      if(porId.has(id))throw Error('El identificador de alta ya existe.');
      patch={tipo:'actividad',estado:'sin-asignar',fecha:null,jornadaId:null,etapaId:null,...patch};
      if(!patch.titulo)throw Error('La alta necesita título.');
      validarActividad(patch,viaje,jornadas,ticket);
      cambios.push({op:op.idOperacion,tipo:'actividad',id,alta:true,antes:{},despues:patch,avisos:avisosActividad(patch,id,contexto)});continue;
    }
    const t=ticket.targets.find(x=>x.tipo===op.tipo&&x.id===id);
    if(!t)throw Error('Registro fuera del ámbito exportado.');
    original=op.tipo==='viaje'?viaje:op.tipo==='etapa'?viaje.etapas.find(e=>e.id===id):porId.get(id);
    if(!original||!mismaRevision(op.tipo==='etapa'?viaje:original,t.revision))throw Error('Conflicto: el registro ha cambiado desde la exportación. Exporta de nuevo.');
    if(op.tipo==='actividad'){
      if(!registroActividad(original)||esFijo(original)||!permitido(original,ticket.ambito))throw Error('Actividad protegida o fuera del ámbito.');
      if(op.accion==='retirar')patch={estado:'descartado'};
      validarActividad({...original,...patch},viaje,jornadas,ticket);
    }else if(op.tipo==='jornada'&&original.entidad!=='jornada')throw Error('No es una jornada.');
    if(!Object.keys(patch).length)throw Error('No hay campos que modificar.');
    cambios.push({op:op.idOperacion,tipo:op.tipo,id,alta:false,antes:seleccion(original,Object.keys(patch)),despues:patch,...(op.tipo==='actividad'?{avisos:avisosActividad({...original,...patch},id,contexto)}:{})});
  }
  return cambios;
}

// Agrupa ediciones de viaje/etapas en una sola escritura sin sustituir el resto.
export function prepararEscrituras(cambios,viaje,registros,ahora){
  const porId=new Map(registros.map(r=>[r.id,r]));
  const filas=[];
  let patchViaje=null;
  const versionar=r=>({actualizado:ahora,versionContenido:revisionDe(r).version+1});
  for(const c of cambios){
    if(c.tipo==='viaje'||c.tipo==='etapa'){
      patchViaje ||= {};
      if(c.tipo==='viaje')Object.assign(patchViaje,c.despues);
      else {
        patchViaje.etapas ||= viaje.etapas.map(e=>({...e}));
        const i=patchViaje.etapas.findIndex(e=>e.id===c.id);
        if(i<0)throw Error('Etapa no disponible.');
        patchViaje.etapas[i]={...patchViaje.etapas[i],...c.despues};
      }
    }else{
      const antes=porId.get(c.id);
      filas.push({id:c.id,patch:{...c.despues,...versionar(antes),...(c.alta?{id:c.id,entidad:'actividad'}:{})}});
    }
  }
  if(patchViaje)Object.assign(patchViaje,versionar(viaje));
  const historial=cambios.map(c=>({...c,revisionPosterior:revisionDe(c.tipo==='viaje'||c.tipo==='etapa'?patchViaje:filas.find(f=>f.id===c.id).patch)}));
  return {patchViaje,filas,historial};
}
export function prepararRecuperacion(ticket,viaje,registros){
  if(ticket?.estado!=='aplicado'||!Array.isArray(ticket.historial))throw Error('No hay cambios recuperables.');
  const porId=new Map(registros.map(r=>[r.id,r]));
  return ticket.historial.map(c=>{
    const a=c.tipo==='viaje'||c.tipo==='etapa'?viaje:porId.get(c.id);
    if(!a||!mismaRevision(a,c.revisionPosterior))throw Error('Hay cambios posteriores; no es seguro recuperar.');
    if(c.tipo==='actividad'){
      if(esFijo(a))throw Error('La actividad está protegida ahora.');
      const restaurada={...a,...c.antes};
      if(!c.alta&&(['jornadaId','fecha','etapaId'].some(k=>Object.hasOwn(c.antes,k)))){
        if(restaurada.etapaId&&!viaje.etapas.some(e=>e.id===restaurada.etapaId))throw Error('No existe la etapa anterior.');
        if(restaurada.jornadaId){
          const j=porId.get(restaurada.jornadaId);
          if(!j||j.entidad!=='jornada'||(j.fecha??null)!==(restaurada.fecha??null))throw Error('La jornada anterior ha cambiado.');
        }
      }
    }
    return {...c,alta:false,antes:c.despues,despues:c.alta?{estado:'descartado'}:c.antes};
  });
}
