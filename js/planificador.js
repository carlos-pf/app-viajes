import {revisionDe} from './modelo.js';
import {diasEntre,etapasEnDia} from './calculos.js';
import {elementosAgenda} from './logistica.js';
// Planificación relativa: las actividades vinculadas se muestran una sola vez.
export const esActivo = e => !['idea','descartado','alternativa','archivado'].includes(e.estado)&&e.contratacion!=='cancelada';
export const esFijo = e => !!e.fijo || e.reserva === 'reservado' || e.estado === 'reservado'||e.contratacion==='contratada';
export const ordenarActividades = els => [...els].sort((a,b)=>
  (a.hora || '99').localeCompare(b.hora || '99') ||
  (a.orden ?? 0)-(b.orden ?? 0) || String(a.id).localeCompare(String(b.id)));
export function perteneceJornada(e,jornada,jornadas=[]) {
  const vinculada=e.jornadaId && (e.jornadaId===jornada.id || jornadas.some(j=>j.id===e.jornadaId));
  return !!((jornada.id && e.jornadaId===jornada.id) || (!vinculada && jornada.fecha && e.fecha===jornada.fecha));
}
export function actividadesJornada(elementos,jornada,jornadas=[]) {
  return ordenarActividades(elementos.filter(e=>esActivo(e) && perteneceJornada(e,jornada,jornadas)));
}
export function sinAsignar(elementos,jornadas) {
  const ids=new Set(jornadas.map(j=>j.id));
  return ordenarActividades(elementos.filter(e=>esActivo(e) && !e.fecha && !ids.has(e.jornadaId)));
}
export function conflictosJornada(elementos,jornada,jornadas=[]) {
  const lista=actividadesJornada(elementos,jornada,jornadas).filter(e=>e.hora && e.horaFin && e.horaFin>e.hora);
  return lista.flatMap((a,i)=>lista.slice(i+1).filter(b=>a.hora < b.horaFin && b.hora < a.horaFin).map(b=>[a,b]));
}
export function validarCambioJornada(antes,despues,jornadas,elementos) {
  if (despues.fecha && jornadas.some(j=>j.id!==despues.id && j.fecha===despues.fecha))
    throw new Error('Ya hay una jornada con esa fecha.');
  if (antes && antes.fecha!==despues.fecha && (actividadesJornada(elementos,antes,jornadas).some(e=>e.fecha) || elementos.some(e=>e.entidad==='reserva' && esActivo(e) && e.jornadaIds?.includes(antes.id) && e.fecha)))
    throw new Error('La jornada tiene actividades o reservas con fecha propia. Revisa y reasigna esas actividades antes de cambiar su fecha.');
}

// Combina jornadas persistidas con días del calendario antiguos sin crear documentos.
export function jornadasPlan(jornadas, fechas, elementos, etapasEnFecha=()=>[]) {
  const ids=new Set(jornadas.map(j=>j.id));
  const ocupadas=new Set(jornadas.map(j=>j.fecha).filter(Boolean));
  const calendario=new Set([...fechas,...elementos.filter(e=>esActivo(e)&&e.fecha&&!ids.has(e.jornadaId)).map(e=>e.fecha)]);
  const explicitas=jornadas.map(j=>({...j,clave:'j:'+j.id,explicita:true}));
  const virtuales=[...calendario].filter(f=>!ocupadas.has(f)).sort().map(fecha=>({
    clave:'f:'+fecha, id:null, fecha, explicita:false, etapaIds:etapasEnFecha(fecha).map(e=>e.id)
  }));
  // El orden relativo es independiente de las fechas, que se muestran como etiqueta.
  if (!explicitas.length) return virtuales;
  return [...explicitas.sort((a,b)=>(a.orden??0)-(b.orden??0)||a.id.localeCompare(b.id)),...virtuales];
}

export const MAX_MOVIMIENTO=40;
export function sePuedeMover(e,elementos){
 return !!e&&(!e.entidad||e.entidad==='actividad')&&e.tipo!=='alojamiento'&&esActivo(e)&&e.estado!=='hecho'&&
  (!e.fechaFin||e.fechaFin===e.fecha);
}
export function firmaPlan(viaje,registros){
 return {viaje:revisionDe(viaje),revisionPlan:viaje?.revisionPlan??0,registros:registros.map(r=>({id:r.id,...revisionDe(r),plan:['entidad','tipo','fecha','fechaFin','hora','horaFin','estado','fijo','reserva','contratacion','jornadaId','jornadaIds','actividadIds','etapaId','etapaIds','orden'].map(k=>r[k]??null)})).sort((a,b)=>a.id.localeCompare(b.id))};
}
export function prepararMovimiento(viaje,elementos,jornadas,ids,destino){
 if(!viaje||!Array.isArray(ids)||!ids.length||ids.length>MAX_MOVIMIENTO||new Set(ids).size!==ids.length)throw Error('Selecciona de 1 a 40 actividades distintas.');
 const agenda=elementosAgenda(elementos);
 const destinos=jornadasPlan(jornadas,diasEntre(viaje.fechaInicio,viaje.fechaFin),agenda,f=>etapasEnDia(viaje,f));
 const j=destino==='sin-asignar'?null:destinos.find(x=>x.clave===destino);
 if(destino!=='sin-asignar'&&!j)throw Error('La jornada de destino ya no existe.');
 const elegidos=ids.map(id=>elementos.find(e=>e.id===id));
 if(elegidos.some(e=>!sePuedeMover(e,elementos)))throw Error('Hay actividades no disponibles, realizadas, reservas independientes o actividades de varios días. Edítalas individualmente.');
 const otros=(j?actividadesJornada(elementos,j,jornadas):sinAsignar(elementos,jornadas)).filter(e=>!ids.includes(e.id));
 let orden=Math.max(-1,...otros.map(e=>Number.isSafeInteger(e.orden)?e.orden:0));
 if(orden>1000000)throw Error('El orden de destino no es válido.');
 const cambios=elegidos.map(e=>{
  const patch={fecha:j?.fecha||null,jornadaId:j?.id||null,estado:j?'planificado':'sin-asignar',orden:++orden};
  if(e.fechaFin)patch.fechaFin=j?.fecha||null;
  return {id:e.id,titulo:e.titulo,reserva:esFijo(e)||elementos.some(r=>r.entidad==='reserva'&&esActivo(r)&&esFijo(r)&&r.actividadIds?.includes(e.id)),antes:{fecha:e.fecha??null,jornadaId:e.jornadaId??null,orden:e.orden??null,estado:e.estado??null,hora:e.hora??null},despues:{...patch,hora:e.hora??null},patch};
 });
 const m=new Map(cambios.map(c=>[c.id,c.patch]));
 const proyectados=elementos.map(e=>m.has(e.id)?{...e,...m.get(e.id)}:e);
 const advertencias=cambios.filter(c=>c.reserva).map(c=>'Reserva confirmada o compromiso fijo: '+c.titulo+'. El proveedor no recibirá cambios.');
 if(j){
  for(const [a,b] of conflictosJornada(elementosAgenda(proyectados),j,jornadas))if(ids.includes(a.id)||ids.includes(b.id))advertencias.push('Posible solapamiento: '+(a.titulo||a.id)+' / '+(b.titulo||b.id));
  for(const e of elegidos)if(e.etapaId&&j.etapaIds?.length&&!j.etapaIds.includes(e.etapaId))advertencias.push('Se conserva la etapa de '+(e.titulo||e.id)+' aunque no está vinculada a la jornada de destino.');
 }
 return {destino,ids:[...ids],cambios,advertencias};
}
