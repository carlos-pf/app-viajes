import {regionEtapa} from './regiones-es.js';
// Protocolo de propuestas: datos externos no son órdenes ni documentos completos.
import {fechaIsoValida,revisionDe,mismaRevision} from './modelo.js';
import {urlSegura} from './biblioteca.js';
import {categoriaEnlaceValida} from './categorias-enlaces.js';
import {esFijo,perteneceJornada} from './planificador.js';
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
    fecha:v=>v===null||fechaIsoValida(v),fechaFin:v=>v===null||fechaIsoValida(v),jornadaId:v=>v===null||idValido(v),
    etapaId:v=>v===null||idValido(v),franja:ENUM(null,'mañana','mediodía','tarde','noche'),
    hora:HORA,horaFin:HORA,orden:v=>v===null||(Number.isInteger(v)&&v>=0&&v<=10000)
  }
};
const opcional=(max)=>(v)=>v===null||v===''||TEXTO(v,max);
const enlaceValido=l=>OBJ(l)&&Object.keys(l).every(k=>['etiqueta','url','clase','categoria'].includes(k))&&TEXTO(l.etiqueta,200)&&TEXTO(l.url,3000)&&!!urlSegura(l.url)&&(!l.clase||['web','mapa','reserva'].includes(l.clase))&&(!l.categoria||categoriaEnlaceValida(l.categoria));
const opcionesDetalle=d=>d===true?{descripcion:true,ubicacion:true}:d&&typeof d==='object'?d:{};
const campos=(tipo,detalle)=>{
 if(tipo!=='actividad')return CAMPOS[tipo];
 const d=opcionesDetalle(detalle);
 return {...CAMPOS.actividad,...(d.descripcion?{descripcion:opcional(4000)}:{}),...(d.ubicacion?{ubicacion:opcional(300)}:{}),
  ...(d.notas?{notas:opcional(4000),recomendadoPor:opcional(1000)}:{}),
  ...(d.enlaces?{enlaces:v=>Array.isArray(v)&&v.length<=30&&v.every(enlaceValido)}:{})};
};
const deduplicarEnlaces=links=>{const vistos=new Set();return links.filter(l=>{const key=urlSegura(l.url);if(vistos.has(key))return false;vistos.add(key);return true;});};
const AVISO_RESERVA='Reserva confirmada o compromiso fijo. Confirma la modificación de la agenda; no cambia ni cancela la contratación con el proveedor.';

const seleccion=(obj,ks)=>Object.fromEntries(ks.map(k=>[k,obj[k]??null]));
const permitido=(e,a,jornadas=[])=>a.tipo==='viaje'||(a.tipo==='actividad'&&e.id===a.id)||
 (a.tipo==='jornada'&&jornadas.some(j=>j.id===a.id&&perteneceJornada(e,j,jornadas)))||
 (a.tipo==='dia'&&perteneceJornada(e,{fecha:a.id},jornadas))||
 (a.tipo==='etapa'&&(e.etapaId===a.id||e.etapaIds?.includes(a.id)));
const reservaVinculada=(e,registros)=>esFijo(e)||registros.some(r=>r.entidad==='reserva'&&esFijo(r)&&r.actividadIds?.includes(e.id));
const registroActividad=e=>!e.entidad||e.entidad==='actividad'||e.entidad==='reserva';
export function construirIntercambio(viaje,elementos,jornadas,ambito,id,detalle=false) {
  ticketId(id);keys(ambito,['tipo','id']);
  if(!['viaje','etapa','jornada','dia','actividad'].includes(ambito.tipo))throw Error('Ámbito desconocido.');
  const candidatos=elementos.filter(registroActividad);
  if(ambito.tipo==='viaje'&&ambito.id!==viaje.id||
     ambito.tipo==='etapa'&&!viaje.etapas.some(e=>e.id===ambito.id)||
     ambito.tipo==='jornada'&&!jornadas.some(e=>e.id===ambito.id)||
     ambito.tipo==='dia'&&(!fechaIsoValida(ambito.id)||jornadas.some(j=>j.fecha===ambito.id)||(!candidatos.some(e=>e.fecha===ambito.id)&&(!viaje.fechaInicio||!viaje.fechaFin||ambito.id<viaje.fechaInicio||ambito.id>viaje.fechaFin)))||
     ambito.tipo==='actividad'&&!candidatos.some(e=>e.id===ambito.id))throw Error('Ámbito inexistente.');
  const targets=[];
  function target(tipo,r,editable){
    if(editable)targets.push({tipo,id:r.id,revision:revisionDe(tipo==='etapa'?viaje:r)});
    const datos=seleccion(r,Object.keys(campos(tipo,detalle)));
    if(Object.hasOwn(datos,'enlaces'))datos.enlaces=Array.isArray(r.enlaces)?r.enlaces.filter(l=>l&&urlSegura(l.url)).map(l=>({etiqueta:l.etiqueta||'Enlace',url:l.url,...(l.clase?{clase:l.clase}:{}),...(categoriaEnlaceValida(l.categoria)?{categoria:l.categoria}:{})})):[];
    return {id:r.id,...datos,editable,revision:revisionDe(tipo==='etapa'?viaje:r)};
  }
  const v=target('viaje',viaje,ambito.tipo==='viaje');
  const etapas=viaje.etapas.map(e=>({...target('etapa',e,ambito.tipo==='viaje'||ambito.tipo==='etapa'&&ambito.id===e.id),pais:e.pais??null,...(regionEtapa(e)?{ccaa:regionEtapa(e).codigo}:{}),fechaInicio:e.fechaInicio??null,fechaFin:e.fechaFin??null}));
  const dias=jornadas.map(j=>({...target('jornada',j,ambito.tipo==='viaje'||ambito.tipo==='jornada'&&ambito.id===j.id),fecha:j.fecha??null,orden:j.orden,etapaIds:j.etapaIds||[]}));
  const acts=candidatos.filter(e=>permitido(e,ambito,jornadas)).map(e=>({...target('actividad',e,true),entidad:e.entidad||'actividad',fijo:reservaVinculada(e,candidatos),fechaFin:e.fechaFin??null,...(opcionesDetalle(detalle).reservas?{datosReserva:seleccion(e,['reserva','contratacion','proveedor','localizador','coste','costeReal','unidadCoste','pago'])}:{})}));
  if(targets.length>150||dias.length>150||acts.length>150)throw Error('Ámbito demasiado grande. Exporta una etapa, jornada o actividad.');
  const ticket={avisosReservas:true, contextoIds:[...new Set([...acts.map(e=>e.id),...candidatos.filter(r=>r.entidad==='reserva'&&r.actividadIds?.some(id=>acts.some(a=>a.id===id))).map(r=>r.id)])],id:ticketId(id),entidad:'intercambio',formato:FORMATO,intercambioId:id,viajeId:viaje.id,ambito,detalle,targets,etapaIds:etapas.map(e=>e.id),jornadaIds:dias.map(e=>e.id),estado:'pendiente'};
  const documento={formato:FORMATO,intercambioId:id,viajeId:viaje.id,ambito,
    instrucciones:[
      'Interpreta el objetivo del usuario. Devuelve únicamente JSON con formato de respuesta; no sustituyas el viaje.',
      'Usa identificadores existentes y solo registros editable=true. Las reservas confirmadas pueden editarse con aviso y confirmación. Los posibles datosReserva son solo informativos. No cambies datos de contratación, pago, localizadores ni datos privados.',
      'Operaciones: editar (campos parciales), mover (solo fecha/jornadaId/etapaId/franja/hora/horaFin/orden), retirar (actividad pasa a descartado), añadir (actividad nueva, título y tipo).',
      'En reservas independientes (entidad=reserva) edita título, descripción, ubicación, enlaces y horarios/fecha inicial si son coherentes. Los datos de contratación y vínculos se editan manualmente. Puedes editar fecha final si el usuario lo pide expresamente.',
      'Para enlaces devuelve la lista completa, conservando los existentes, sin duplicados. Cada enlace: etiqueta, url HTTP(S), clase opcional web/mapa/reserva y categoria opcional como-llegar/ruta-andando/informacion/otros. Usa solo enlaces reales comprobados. Los campos que omitas no cambian.',
      'Conserva las reservas y horarios existentes salvo que el usuario solicite expresamente cambiarlos. Para un día de calendario sin jornada, utiliza fecha igual al id del ámbito y jornadaId null.',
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
  if(!TEXTO(row.titulo)||!(CAMPOS.actividad.tipo(row.tipo)||row.entidad==='reserva'&&row.tipo==='entrada'))throw Error('La actividad debe tener título y tipo válidos.');
  if(row.etapaId&&(!ticket.etapaIds.includes(row.etapaId)||!viaje.etapas.some(e=>e.id===row.etapaId)))throw Error('Etapa no disponible.');
  if(row.jornadaId){
    if(!ticket.jornadaIds.includes(row.jornadaId))throw Error('Jornada fuera del contexto.');
    const j=jornadas.find(x=>x.id===row.jornadaId);
    if(!j||((row.fecha??null)!==(j.fecha??null)))throw Error('La fecha debe coincidir con la jornada seleccionada.');
  }
  if(row.fechaFin&&(!row.fecha||row.fechaFin<row.fecha))throw Error('Fecha final anterior a la inicial.');
  if(row.fecha&&((viaje.fechaInicio&&row.fecha<viaje.fechaInicio)||(viaje.fechaFin&&row.fecha>viaje.fechaFin)))throw Error('Fecha fuera del viaje.');
  if(row.hora&&row.horaFin&&row.horaFin<=row.hora&&!(row.fechaFin>row.fecha))throw Error('Hora final anterior o igual a la inicial.');
  if(ticket.ambito.tipo==='etapa'&&!permitido(row,ticket.ambito,jornadas)||['jornada','dia'].includes(ticket.ambito.tipo)&&!permitido(row,ticket.ambito,jornadas))throw Error('La actividad saldría del ámbito exportado.');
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
    if(patch.enlaces)patch.enlaces=deduplicarEnlaces(patch.enlaces);
    if(op.accion==='añadir'){
      if(ticket.ambito.tipo==='actividad')throw Error('No se permiten altas en este ámbito.');
      id='ia-'+raw.intercambioId+'-'+op.idOperacion;
      if(porId.has(id))throw Error('El identificador de alta ya existe.');
      const dia=ticket.ambito.tipo==='dia'?ticket.ambito.id:ticket.ambito.tipo==='jornada'?jornadas.find(j=>j.id===ticket.ambito.id)?.fecha:null;
      patch={tipo:'actividad',estado:dia||ticket.ambito.tipo==='jornada'?'planificado':'sin-asignar',fecha:dia||null,jornadaId:ticket.ambito.tipo==='jornada'?ticket.ambito.id:null,etapaId:ticket.ambito.tipo==='etapa'?ticket.ambito.id:null,...patch};
      if(!patch.titulo)throw Error('La alta necesita título.');
      validarActividad(patch,viaje,jornadas,ticket);
      cambios.push({op:op.idOperacion,tipo:'actividad',id,alta:true,antes:{},despues:patch,titulo:patch.titulo,avisos:avisosActividad(patch,id,contexto)});continue;
    }
    const t=ticket.targets.find(x=>x.tipo===op.tipo&&x.id===id);
    if(!t)throw Error('Registro fuera del ámbito exportado.');
    original=op.tipo==='viaje'?viaje:op.tipo==='etapa'?viaje.etapas.find(e=>e.id===id):porId.get(id);
    if(!original||!mismaRevision(op.tipo==='etapa'?viaje:original,t.revision))throw Error('Conflicto: el registro ha cambiado desde la exportación. Exporta de nuevo.');
    if(op.tipo==='actividad'){
      if(!registroActividad(original)||(!ticket.avisosReservas&&esFijo(original))||!permitido(original,ticket.ambito,jornadas))throw Error('Actividad fuera del ámbito.');
      if(original.entidad==='reserva'&&(op.accion==='retirar'||Object.keys(patch).some(k=>!['titulo','fecha','fechaFin','hora','horaFin','descripcion','ubicacion','enlaces'].includes(k))))throw Error('Los datos de contratación y vínculos de esta reserva se editan en su ficha.');
      if(op.accion==='retirar')patch={estado:'descartado'};
      validarActividad({...original,...patch},viaje,jornadas,ticket);
    }else if(op.tipo==='jornada'&&original.entidad!=='jornada')throw Error('No es una jornada.');
    if(!Object.keys(patch).length)throw Error('No hay campos que modificar.');
    const reserva=op.tipo==='actividad'&&reservaVinculada(original,registros);
    const avisos=op.tipo==='actividad'?avisosActividad({...original,...patch},id,contexto):[];
    if(reserva)avisos.unshift(AVISO_RESERVA);
    if(patch.enlaces&&Array.isArray(original.enlaces)&&original.enlaces.some(l=>!patch.enlaces.some(n=>urlSegura(n.url)===urlSegura(l.url))))avisos.push('Se quitarán enlaces existentes. Comprueba los enlaces antes de confirmar.');
    cambios.push({op:op.idOperacion,tipo:op.tipo,id,titulo:original.titulo||original.nombre||id,alta:false,antes:seleccion(original,Object.keys(patch)),despues:patch,...(op.tipo==='actividad'?{avisos,reserva}:{})});
  }
  if(new TextEncoder().encode(JSON.stringify({ticket,raw,cambios})).length>600000)throw Error('La propuesta es demasiado grande. Divide los cambios en varios intercambios.');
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
      // Las reservas siguen siendo editables; la recuperación requiere confirmación en la interfaz.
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
