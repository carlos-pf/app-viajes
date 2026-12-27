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
export function estadoViaje(v, hoy) {
  if (ESTADOS_VIAJE.includes(v.estadoManual)) return v.estadoManual;
  // Los registros anteriores mantenían el cálculo por fechas.
  const confirmado = typeof v.confirmado === 'boolean' ? v.confirmado : v.tipo !== 'deseo' && tieneFechas(v);
  if (!confirmado || !tieneFechas(v)) return 'deseo';
  if (v.fechaFin < hoy) return 'pasado';
  if (v.fechaInicio > hoy) return 'proximo';
  return 'actual';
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
