import {CAMPOS_CATALOGO,validarFuentes,datosCatalogo} from './catalogo.js';
import {clasificacionValida,nombreActividad,instruccionesClasificacion,tituloAutomatico,usaTituloAutomatico} from './clasificacion-actividad.js';
import {coordenadas,normalizarCoordenadas} from './geo.js';
import {regionEtapa} from './regiones-es.js';
// Protocolo de propuestas: datos externos no son órdenes ni documentos completos.
import {fechaIsoValida,revisionDe,mismaRevision} from './modelo.js';
import {urlSegura} from './biblioteca.js';
import {categoriaEnlaceValida} from './categorias-enlaces.js';
import {esFijo,perteneceJornada} from './planificador.js';
export const FORMATO='viajes-cambios-v1';
export const MAX_OPS=30;
export const MAX_OPS_NORMALIZACION=220;
// Importación ampliada solo para normalización de registros existentes y nuevas ideas sin fecha.
const CAMPOS_NORMALIZACION=new Set(['titulo','tipo','claseActividad','subtipoActividad','modalidadActividad','nombreLugar','localidad','origen','destino','descripcion','notas','recomendadoPor','ubicacion','lat','lng','enlaces','reserva',...CAMPOS_CATALOGO]);
const CAMPOS_IDEA=new Set([...CAMPOS_NORMALIZACION,'estado','fecha','jornadaId','etapaId','pais']);

// Firestore puede devolver las mismas claves en otro orden. Los arrays conservan
// su orden (por ejemplo enlaces, operaciones y agenda); los mapas no.
export function jsonCanonico(valor){
  if(Array.isArray(valor))return '['+valor.map(x=>jsonCanonico(x)??'null').join(',')+']';
  if(valor!==null&&typeof valor==='object')return '{'+Object.keys(valor).sort().filter(k=>valor[k]!==undefined).map(k=>JSON.stringify(k)+':'+jsonCanonico(valor[k])).join(',')+'}';
  return JSON.stringify(valor);
}
export const mismoContenido=(a,b)=>jsonCanonico(a)===jsonCanonico(b);
export async function idPropuestaImportada(raw){
  validarPropuesta(raw);
  const bytes=new TextEncoder().encode(jsonCanonico(raw));
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return 'p-'+Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}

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
    claseActividad:v=>v===null||TEXTO(v,40),subtipoActividad:v=>v===null||TEXTO(v,40),modalidadActividad:v=>v===null||TEXTO(v,40),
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
 return {...CAMPOS.actividad,...(d.descripcion?{descripcion:opcional(4000)}:{}),...(d.ubicacion?{ubicacion:opcional(300),localidad:opcional(200),pais:v=>v===null||typeof v==='string'&&/^[A-Z]{2}$/.test(v),nombreLugar:opcional(200),origen:opcional(200),destino:opcional(200),lat:v=>v===null||(typeof v==='number'&&Number.isFinite(v)&&v>=-90&&v<=90),lng:v=>v===null||(typeof v==='number'&&Number.isFinite(v)&&v>=-180&&v<=180)}:{}),
  ...(d.notas?{notas:opcional(4000),recomendadoPor:opcional(1000),zona:opcional(200),region:opcional(200),cocina:opcional(200),precioOrientativo:opcional(200),horarios:opcional(500),fuentes:v=>v===null||validarFuentes(v),reservaRecomendada:v=>v===null||['si','no','desconocido'].includes(v)}:{}),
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
    if(Object.hasOwn(datos,'lat'))Object.assign(datos,coordenadas(r)||{lat:null,lng:null});
    if(Object.hasOwn(datos,'enlaces'))datos.enlaces=Array.isArray(r.enlaces)?r.enlaces.filter(l=>l&&urlSegura(l.url)).map(l=>({etiqueta:l.etiqueta||'Enlace',url:l.url,...(l.clase?{clase:l.clase}:{}),...(categoriaEnlaceValida(l.categoria)?{categoria:l.categoria}:{})})):[];
    return {id:r.id,...datos,editable,revision:revisionDe(tipo==='etapa'?viaje:r)};
  }
  const v=target('viaje',viaje,ambito.tipo==='viaje');
  const etapas=viaje.etapas.map(e=>({...target('etapa',e,ambito.tipo==='viaje'||ambito.tipo==='etapa'&&ambito.id===e.id),pais:e.pais??null,...(regionEtapa(e)?{ccaa:regionEtapa(e).codigo}:{}),fechaInicio:e.fechaInicio??null,fechaFin:e.fechaFin??null}));
  const dias=jornadas.map(j=>({...target('jornada',j,ambito.tipo==='viaje'||ambito.tipo==='jornada'&&ambito.id===j.id),fecha:j.fecha??null,orden:j.orden,etapaIds:j.etapaIds||[]}));
  const acts=candidatos.filter(e=>permitido(e,ambito,jornadas)).map(e=>({...target('actividad',e,true),entidad:e.entidad||'actividad',...(opcionesDetalle(detalle).ubicacion&&e.tipo==='transporte'?{medio:e.medio??null}:{}),fijo:reservaVinculada(e,candidatos),fechaFin:e.fechaFin??null,...(opcionesDetalle(detalle).reservas?{datosReserva:seleccion(e,['reserva','contratacion','proveedor','localizador','coste','costeReal','unidadCoste','pago'])}:{})}));
  if(targets.length>500||dias.length>150||acts.length>500)throw Error('Ámbito demasiado grande. Exporta una etapa, jornada o actividad.');
  const ticket={avisosReservas:true, contextoIds:[...new Set([...acts.map(e=>e.id),...candidatos.filter(r=>r.entidad==='reserva'&&r.actividadIds?.some(id=>acts.some(a=>a.id===id))).map(r=>r.id)])],id:ticketId(id),entidad:'intercambio',formato:FORMATO,intercambioId:id,viajeId:viaje.id,ambito,detalle,targets,etapaIds:etapas.map(e=>e.id),jornadaIds:dias.map(e=>e.id),estado:'pendiente'};
  const documento={formato:FORMATO,intercambioId:id,viajeId:viaje.id,ambito,
    instrucciones:[
      'Interpreta el objetivo del usuario. Devuelve únicamente JSON con formato de respuesta; no sustituyas el viaje. Puedes reutilizar este contexto en varias iteraciones. Para cada propuesta nueva usa un intercambioId único; conserva viajeId e identificadores de los registros.',
      'Usa identificadores existentes y solo registros editable=true. Las reservas confirmadas pueden editarse con aviso y confirmación. Los posibles datosReserva son solo informativos. No cambies datos de contratación, pago, localizadores ni datos privados.',
      'Operaciones: editar (campos parciales), mover (solo fecha/jornadaId/etapaId/franja/hora/horaFin/orden), retirar (actividad pasa a descartado), añadir (actividad nueva, título y tipo).',
      'En reservas independientes (entidad=reserva) edita título, descripción, notas, ubicación, enlaces y horarios/fecha inicial si son coherentes. Para transporte o comida puedes completar sus campos de clasificación sin cambiar el tipo de la reserva. Los datos de contratación y vínculos se editan manualmente. Puedes editar fecha final si el usuario lo pide expresamente.',
      'Si lat y lng aparecen entre los campos permitidos, devuelve ambas coordenadas numéricas juntas, solo para un punto exacto comprobado en una fuente. No inventes coordenadas ni uses el centro de un mapa o de un municipio como ubicación de una actividad. Si no puedes comprobarlas, omítelas. Dos valores null retiran el marcador.',
      'Para enlaces devuelve la lista completa, conservando los existentes, sin duplicados. Cada enlace: etiqueta, url HTTP(S), clase opcional web/mapa/reserva y categoria opcional como-llegar/ruta-andando/informacion/otros. Usa solo enlaces reales comprobados. Los campos que omitas no cambian.',
      'Conserva las reservas y horarios existentes salvo que el usuario solicite expresamente cambiarlos. En cada alta indica explícitamente fecha, jornadaId y etapaId según corresponda (null si no hay); para un día de calendario sin jornada, utiliza fecha igual al id del ámbito y jornadaId null.',
      'Usa la clasificación de actividades facilitada para actividades nuevas y reclasificación. En transporte y comida estructurados la app genera el título; omítelo si se proporcionan los campos completos. No adivines origen, destino ni modalidad. Si se fusionan notas con descripción, conserva todo el texto útil y devuelve notas: null.',
      'Máximo 30 operaciones independientes por propuesta ordinaria. Para normalización exclusivamente de textos, clasificación, ubicación y fuentes de registros existentes y nuevas ideas sin fecha, usa normalizacion:true (hasta 220 operaciones), copia revision de cada registro editado y no modifiques reservas, importes ni horarios. En altas de ideas indica estado:idea, fecha:null, jornadaId:null y etapaId explícita o null. Incluye datos del catálogo solo si proceden de una fuente fiable: localidad, zona, region, fuentes [{tipo:personal/lista/ia/otra,nombre}], cocina, precioOrientativo, horarios, reservaRecomendada. No inventes datos. Cada idOperacion es único. Si supera el límite de tamaño, divide la propuesta.',
      'No inventes fechas, reservas ni referencias. En un ámbito de actividad no puedes añadir otras. No se admiten cambios de fecha de jornadas/etapas ni cambios de costes en este protocolo.'
    ],clasificacionActividades:instruccionesClasificacion(),restricciones:{camposPermitidos:Object.fromEntries(Object.keys(CAMPOS).map(k=>[k,Object.keys(campos(k,detalle))])),fechaInicio:viaje.fechaInicio??null,fechaFin:viaje.fechaFin??null,paises:viaje.paises||[]},
    contexto:{viaje:v,etapas,jornadas:dias,actividades:acts},
    respuesta:{formato:FORMATO,intercambioId:id,viajeId:viaje.id,operaciones:[]},
    ejemplo:{idOperacion:'op1',accion:'editar',tipo:'actividad',id:acts.find(e=>e.editable)?.id??'ID_ACTIVIDAD',campos:{titulo:'Título revisado'}}
  };
  return {ticket,documento};
}
export function validarPropuesta(raw) {
  keys(raw,['formato','intercambioId','viajeId','operaciones','normalizacion']);
  if(raw.normalizacion!==undefined&&raw.normalizacion!==true)throw Error('Modo de normalización no válido.');
  if(raw.formato!==FORMATO||!idValido(raw.intercambioId)||!idValido(raw.viajeId)||!Array.isArray(raw.operaciones)||!raw.operaciones.length||raw.operaciones.length>(raw.normalizacion?MAX_OPS_NORMALIZACION:MAX_OPS))
    throw Error('Propuesta no válida: formato, identificadores o número de operaciones.');
  const opIds=new Set(), targets=new Set();
  for(const op of raw.operaciones){
    keys(op,['idOperacion','accion','tipo','id','campos','revision']);
    if(!idValido(op.idOperacion)||opIds.has(op.idOperacion)||!['editar','mover','retirar','añadir'].includes(op.accion)||!Object.hasOwn(CAMPOS,op.tipo))throw Error('Operación no válida o repetida.');
    opIds.add(op.idOperacion);
    if(op.accion==='añadir'){
      if(op.tipo!=='actividad'||op.id!==undefined)throw Error('Solo se pueden añadir actividades sin ID existente.');
    }else{
      if(!idValido(op.id)||targets.has(op.tipo+':'+op.id))throw Error('Referencia inválida o registro repetido.');
      targets.add(op.tipo+':'+op.id);
    }
    if(op.revision!==undefined){
      keys(op.revision,['version','actualizado']);
      if(op.accion!=='editar'||!Number.isInteger(op.revision.version)||op.revision.version<0||!(op.revision.actualizado===null||TEXTO(op.revision.actualizado,100)))throw Error('Revisión de origen no válida.');
    }
    if(!OBJ(op.campos)||Object.keys(op.campos).length>25)throw Error('Campos incorrectos.');
    if(raw.normalizacion){
      if(op.tipo!=='actividad'||!['editar','añadir'].includes(op.accion))throw Error('La normalización solo admite editar actividades o añadir ideas.');
      if(op.accion==='editar'&&(!op.revision||Object.keys(op.campos).some(k=>!CAMPOS_NORMALIZACION.has(k))))throw Error('La normalización exige la revisión original y no permite modificar horarios, reservas confirmadas ni costes.');
      if(op.accion==='añadir'&&(op.campos.estado!=='idea'||op.campos.fecha!==null||op.campos.jornadaId!==null||Object.keys(op.campos).some(k=>!CAMPOS_IDEA.has(k))||op.campos.reserva!=null))throw Error('Solo se pueden añadir ideas sin fecha ni reserva en una normalización.');
      if(Object.hasOwn(op.campos,'reserva')&&op.campos.reserva!==null)throw Error('No puedes confirmar una reserva por normalización.');
    }
    if(op.accion==='retirar'&&(op.tipo!=='actividad'||Object.keys(op.campos).length))throw Error('Retirar solo admite actividad y campos vacíos.');
    if(op.accion==='mover'&&(op.tipo!=='actividad'||Object.keys(op.campos).some(k=>!['fecha','jornadaId','etapaId','franja','hora','horaFin','orden'].includes(k))))throw Error('Movimiento no permitido.');
  }
  return raw;
}
// El ámbito de exportación es contexto, no una autorización de un solo uso.
 // La importación obtiene los registros y revisiones actuales del viaje.
export function prepararImportacionLibre(viaje,registros,raw,id,origen={tipo:'viaje',id:viaje.id}){
  validarPropuesta(raw);
  if(raw.viajeId!==viaje.id)throw Error('La propuesta corresponde a otro viaje.');
  const candidatos=registros.filter(registroActividad),jornadas=registros.filter(r=>r.entidad==='jornada');
  const operaciones=raw.operaciones.map(op=>{
    if(op.accion!=='añadir')return op;
    const c={...op.campos};
    // Un JSON antiguo puede haber omitido la fecha/jornada porque la aportaba su export.
    if(!Object.hasOwn(c,'fecha')&&!Object.hasOwn(c,'jornadaId')){
      if(origen.tipo==='dia'){c.fecha=origen.id;c.jornadaId=null;}
      else if(origen.tipo==='jornada'){
        const j=jornadas.find(x=>x.id===origen.id);
        if(!j)throw Error('La jornada de origen ya no existe. Indica una fecha explícita.');
        c.jornadaId=j.id;c.fecha=j.fecha??null;
      }
    }
    if(c.jornadaId&&!Object.hasOwn(c,'fecha')){
      const j=jornadas.find(x=>x.id===c.jornadaId);
      if(!j)throw Error('Jornada no disponible.');
      c.fecha=j.fecha??null;
    }
    if(origen.tipo==='etapa'&&!Object.hasOwn(c,'etapaId'))c.etapaId=origen.id;
    if(!Object.hasOwn(c,'estado')&&(c.fecha||c.jornadaId))c.estado='planificado';
    return {...op,campos:c};
  });
  const normal={...raw,intercambioId:id,operaciones};
  // Limitar las lecturas a los registros de los días afectados y reservas vinculadas.
  const objetivos=new Set(operaciones.filter(o=>o.tipo==='actividad'&&o.id).map(o=>o.id));
  const fechas=new Set(),dias=new Set();
  for(const op of operaciones){
    if(op.tipo!=='actividad')continue;
    const original=candidatos.find(e=>e.id===op.id);
    for(const row of [original,op.campos]){
      if(row?.fecha)fechas.add(row.fecha);
      if(row?.jornadaId){
        dias.add(row.jornadaId);
        const j=jornadas.find(x=>x.id===row.jornadaId);if(j?.fecha)fechas.add(j.fecha);
      }
    }
  }
  const relevantes=candidatos.filter(e=>objetivos.has(e.id)||fechas.has(e.fecha)||dias.has(e.jornadaId)||
    e.entidad==='reserva'&&e.actividadIds?.some(x=>objetivos.has(x)));
  // Referencias y permisos salen de los datos actuales, nunca del JSON.
  const {ticket}=construirIntercambio(viaje,relevantes,jornadas,{tipo:'viaje',id:viaje.id},id,{descripcion:true,ubicacion:true,enlaces:true,notas:true});
  // Etiqueta del historial inferida de las operaciones, no del botón que abrió la hoja.
  const tipos=new Set(operaciones.map(o=>o.tipo));
  ticket.origenAmbito={tipo:'viaje',id:viaje.id};
  if(tipos.size===1&&tipos.has('actividad')){
    if(fechas.size===1)ticket.origenAmbito={tipo:'dia',id:[...fechas][0]};
    else if(!fechas.size&&dias.size===1)ticket.origenAmbito={tipo:'jornada',id:[...dias][0]};
    else if(operaciones.length===1&&operaciones[0].id)ticket.origenAmbito={tipo:'actividad',id:operaciones[0].id};
  }else if(operaciones.length===1&&['etapa','jornada'].includes(operaciones[0].tipo))ticket.origenAmbito={tipo:operaciones[0].tipo,id:operaciones[0].id};
  return {ticket,normal,cambios:prepararPropuesta(ticket,normal,viaje,registros)};
}

function validarActividad(row,viaje,jornadas,ticket){
  if(row.claseActividad&&!clasificacionValida(row))throw Error('Clasificación de actividad no válida.');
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
    const val={...campos(op.tipo,ticket.detalle),...(raw.normalizacion&&op.tipo==='actividad'?{reserva:v=>v===null,descripcion:opcional(8000)}:{})}; keys(op.campos,Object.keys(val));
    for(const [k,v] of Object.entries(op.campos))if(!val[k](v))throw Error('Valor no válido en '+k+'.');
    let original, id=op.id, patch={...op.campos};
    if(patch.enlaces)patch.enlaces=deduplicarEnlaces(patch.enlaces);
    if(Object.hasOwn(patch,'lat')||Object.hasOwn(patch,'lng')){
      if(!Object.hasOwn(patch,'lat')||!Object.hasOwn(patch,'lng'))throw Error('Indica latitud y longitud juntas.');
      Object.assign(patch,normalizarCoordenadas(patch.lat,patch.lng));
    }
    if(op.accion==='añadir'){
      if(ticket.ambito.tipo==='actividad')throw Error('No se permiten altas en este ámbito.');
      id='ia-'+raw.intercambioId+'-'+op.idOperacion;
      if(porId.has(id))throw Error('El identificador de alta ya existe.');
      const dia=ticket.ambito.tipo==='dia'?ticket.ambito.id:ticket.ambito.tipo==='jornada'?jornadas.find(j=>j.id===ticket.ambito.id)?.fecha:null;
      patch={tipo:'actividad',estado:dia||ticket.ambito.tipo==='jornada'?'planificado':'sin-asignar',fecha:dia||null,jornadaId:ticket.ambito.tipo==='jornada'?ticket.ambito.id:null,etapaId:ticket.ambito.tipo==='etapa'?ticket.ambito.id:null,...patch};
      if(patch.claseActividad&&clasificacionValida(patch)){
        const auto=tituloAutomatico(patch);
        if(usaTituloAutomatico(patch)&&!auto)throw Error('Completa los datos para generar el título de transporte o comida.');
        patch.titulo=auto||patch.titulo||nombreActividad(patch);
      }
      if(!patch.titulo)throw Error('La alta necesita título.');
      validarActividad(patch,viaje,jornadas,ticket);
      cambios.push({op:op.idOperacion,tipo:'actividad',id,alta:true,antes:{},despues:patch,titulo:patch.titulo,avisos:[...avisosActividad(patch,id,contexto),...(Object.hasOwn(patch,'lat')?['Revisa que las coordenadas sitúen el lugar exacto.']:[])]});continue;
    }
    const t=ticket.targets.find(x=>x.tipo===op.tipo&&x.id===id);
    if(!t)throw Error('Registro fuera del ámbito exportado.');
    original=op.tipo==='viaje'?viaje:op.tipo==='etapa'?viaje.etapas.find(e=>e.id===id):porId.get(id);
    if(!original||!mismaRevision(op.tipo==='etapa'?viaje:original,t.revision))throw Error(ticket.origenAmbito?'Conflicto: el registro cambió desde la revisión. Pulsa Revisar cambios de nuevo.':'Conflicto: el registro ha cambiado desde la exportación. Exporta de nuevo.');
    if(op.revision&&!mismaRevision(op.tipo==='etapa'?viaje:original,op.revision))throw Error('Conflicto: '+(original.titulo||'registro')+' cambió desde la exportación. Exporta de nuevo antes de aplicar la normalización.');
    if(op.tipo==='actividad'){
      if(raw.normalizacion){
       if(patch.tipo&&patch.tipo!==original.tipo&&reservaVinculada(original,registros))throw Error('No puedes reclasificar el tipo de una reserva confirmada.');
       if(Object.hasOwn(patch,'reserva')&&(original.reserva!=='por-reservar'||original.entidad==='reserva'||reservaVinculada(original,registros)||!['casa','picnic'].includes(patch.modalidadActividad||original.modalidadActividad)))throw Error('Solo se puede retirar una reserva pendiente de una comida en casa o pícnic.');
      }
      if(!registroActividad(original)||(!ticket.avisosReservas&&esFijo(original))||!permitido(original,ticket.ambito,jornadas))throw Error('Actividad fuera del ámbito.');
      if(original.entidad==='reserva'){
        const clasificacion=['transporte','comida'].includes(original.tipo)&&(!Object.hasOwn(patch,'claseActividad')||patch.claseActividad===original.tipo)?['claseActividad','subtipoActividad','modalidadActividad','nombreLugar',...(original.tipo==='transporte'?['origen','destino']:['localidad'])]:[];
        if(op.accion==='retirar'||Object.keys(patch).some(k=>!['titulo','fecha','fechaFin','hora','horaFin','descripcion','notas','ubicacion','lat','lng','enlaces',...clasificacion].includes(k)))throw Error('Los datos de contratación y vínculos de esta reserva se editan en su ficha.');
      }
      const afectaTitulo=['claseActividad','subtipoActividad','modalidadActividad','nombreLugar','localidad','origen','destino','tipo','titulo'].some(k=>Object.hasOwn(patch,k));
      const combinado={...original,...patch};
      if(op.accion==='editar'&&afectaTitulo&&usaTituloAutomatico(combinado)){
        const auto=tituloAutomatico(combinado);
        if(auto){patch.titulo=auto;}
        else if(['claseActividad','subtipoActividad','modalidadActividad','nombreLugar','localidad','origen','destino'].some(k=>Object.hasOwn(patch,k)))throw Error('Completa los datos para generar el título de transporte o comida.');
      }
      if(op.accion==='retirar')patch={estado:'descartado'};
      validarActividad({...original,...patch},viaje,jornadas,ticket);
    }else if(op.tipo==='jornada'&&original.entidad!=='jornada')throw Error('No es una jornada.');
    if(!Object.keys(patch).length)throw Error('No hay campos que modificar.');
    const reserva=op.tipo==='actividad'&&reservaVinculada(original,registros);
    const avisos=op.tipo==='actividad'?avisosActividad({...original,...patch},id,contexto):[];
    if(reserva)avisos.unshift(AVISO_RESERVA);
    if(Object.hasOwn(patch,'lat'))avisos.push('Revisa la ubicación: '+(patch.lat===null?'se retirará el marcador.':'comprueba el punto exacto antes de confirmar.'));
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
