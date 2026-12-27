// Adaptador de lectura compatible con los viajes existentes. Nunca escribe al leer.
export const VERSION_ESQUEMA = 1;
export const ESTADOS_VIAJE = ['deseo', 'proximo', 'actual', 'pasado', 'cancelado'];
export function fechaIsoValida(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const d = new Date(valor + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valor;
}
export function tieneFechas(v) {
  return fechaIsoValida(v?.fechaInicio) && fechaIsoValida(v?.fechaFin) && v.fechaInicio <= v.fechaFin;
}
export const TEMPORADAS = [['invierno','Invierno',1],['primavera','Primavera',3],['semana-santa','Semana Santa',4],['verano','Verano',6],['otono','Otoño',9],['navidades','Navidades',12]];
const normal = t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
export function leerPeriodo(texto) {
  const t=normal(texto), year=t.match(/\b(19\d{2}|20\d{2}|21\d{2})\b/);
  const estacion=TEMPORADAS.find(([k,n])=>t.includes(normal(n)));
  return {anio:year?Number(year[1]):null,temporada:estacion?.[0]||null};
}
export function nombrePeriodo(anio,temporada) {
  const t=TEMPORADAS.find(([k])=>k===temporada);
  if(!Number.isInteger(Number(anio))||Number(anio)<1900||Number(anio)>2199||!t)return null;
  return t[1]+' de '+Number(anio);
}
// Solo para ordenar, nunca para inventar fechas de viaje.
export function clavePlaneado(v) {
  if(fechaIsoValida(v.fechaInicio))return v.fechaInicio;
  if(fechaIsoValida(v.fechaFin))return v.fechaFin;
  const {anio,temporada}=leerPeriodo(v.periodoAproximado);
  const mes=TEMPORADAS.find(([k])=>k===temporada)?.[2];
  return anio?String(anio)+'-'+String(mes||12).padStart(2,'0')+'-01':'9999-12-31';
}
export function estadoViaje(v, hoy) {
  if (v.estadoManual==='cancelado')return 'cancelado';
  if(tieneFechas(v)){
    if(v.fechaFin<hoy)return 'pasado';
    if(v.fechaInicio>hoy)return 'proximo';
    return 'actual';
  }
  // Conservar correcciones manuales históricas sin fechas completas.
  if(['actual','pasado'].includes(v.estadoManual))return v.estadoManual;
  if(v.estadoManual==='proximo'||String(v.periodoAproximado||'').trim()||fechaIsoValida(v.fechaInicio)||fechaIsoValida(v.fechaFin))return 'proximo';
  return 'deseo';
}
export const ETIQUETAS_VIAJE={deseo:'Por descubrir',proximo:'Planeado',actual:'En curso',pasado:'Pasado',cancelado:'Cancelado'};
export function ordenarEtapas(etapas) {
  return [...etapas].sort((a,b)=>(fechaIsoValida(a.fechaInicio)?a.fechaInicio:'9999-12-31').localeCompare(fechaIsoValida(b.fechaInicio)?b.fechaInicio:'9999-12-31'));
}
export function adaptarViaje(v) {
  return { ...v, fechaInicio: v.fechaInicio ?? null, fechaFin: v.fechaFin ?? null,
    etapas: Array.isArray(v.etapas) ? v.etapas : [], paises: Array.isArray(v.paises) ? v.paises : [] };
}
export function ordenarViajes(viajes) {
  return viajes.filter(v=>v.id!=='__biblioteca_v1__'&&v.entidad!=='biblioteca').map(adaptarViaje).sort((a,b) => {
    const af = fechaIsoValida(a.fechaInicio) ? a.fechaInicio : '';
    const bf = fechaIsoValida(b.fechaInicio) ? b.fechaInicio : '';
    return bf.localeCompare(af) || String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es') || String(a.id).localeCompare(String(b.id));
  });
}
export function revisionDe(v) {
  return { version: Number.isInteger(v?.versionContenido) ? v.versionContenido : 0, actualizado: v?.actualizado ?? null };
}
export function mismaRevision(v, revision) {
  const actual = revisionDe(v);
  return actual.version === revision.version && actual.actualizado === revision.actualizado;
}
export function cambiosViaje(antes, despues) {
  const cambios = {};
  for (const [k,v] of Object.entries(despues)) {
    if (!['id','versionContenido','actualizado','versionEsquema'].includes(k) && JSON.stringify(v) !== JSON.stringify(antes[k])) cambios[k] = v;
  }
  return cambios;
}
// Las jornadas explícitas usan la colección existente de elementos y un discriminador independiente del tipo heredado.
export function prepararJornada(j) {
  if (!j.id || !Number.isInteger(j.orden) || j.orden < 0) throw new Error('La jornada necesita identificador y orden válidos.');
  if (j.fecha != null && !fechaIsoValida(j.fecha)) throw new Error('Fecha de jornada no válida.');
  if (j.etapaIds != null && (!Array.isArray(j.etapaIds) || j.etapaIds.some(id=>typeof id !== 'string' || !id))) throw new Error('Etapas de jornada no válidas.');
  return { ...j, entidad:'jornada', versionEsquema:VERSION_ESQUEMA, fecha:j.fecha ?? null,
    etapaIds:[...new Set(j.etapaIds || [])].filter(Boolean) };
}
export function separarElementos(registros) {
  return { elementos: registros.filter(e => !['jornada','intercambio','recomendacion','captura','biblioteca-importacion','documento','preparativo','logistica-importacion'].includes(e.entidad)),
    jornadas: registros.filter(e => e.entidad === 'jornada').sort((a,b) => (a.orden ?? 0)-(b.orden ?? 0) || a.id.localeCompare(b.id)) };
}
