// Planificación relativa: las actividades vinculadas se muestran una sola vez.
export const esActivo = e => !['idea','descartado','alternativa'].includes(e.estado);
export const esFijo = e => !!e.fijo || e.reserva === 'reservado' || e.estado === 'reservado';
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
  if (antes && antes.fecha!==despues.fecha && (actividadesJornada(elementos,antes,jornadas).some(e=>e.fecha || esFijo(e)) || elementos.some(e=>e.entidad==='reserva' && e.jornadaIds?.includes(antes.id) && (e.fecha || esFijo(e)))))
    throw new Error('La jornada tiene actividades fechadas o compromisos fijos. Revisa y reasigna esas actividades antes de cambiar su fecha.');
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
