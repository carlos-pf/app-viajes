// Comunidades y ciudades autónomas: códigos ISO 3166-2, sin sustituir el país ES.
export const REGIONES_ES = [
  ['ES-AN','Andalucía','es-andalucia'],
  ['ES-AR','Aragón','es-pirineos'],
  ['ES-AS','Asturias','es-cantabrico'],
  ['ES-IB','Islas Baleares','es-baleares'],
  ['ES-CN','Canarias','es-canarias'],
  ['ES-CB','Cantabria','es-cantabrico'],
  ['ES-CL','Castilla y León','es-interior'],
  ['ES-CM','Castilla-La Mancha','es-interior'],
  ['ES-CT','Cataluña','es-levantino'],
  ['ES-CE','Ceuta','es-andalucia'],
  ['ES-VC','Comunidad Valenciana','es-levantino'],
  ['ES-EX','Extremadura','es-interior'],
  ['ES-GA','Galicia','es-cantabrico'],
  ['ES-RI','La Rioja','es-interior'],
  ['ES-MD','Comunidad de Madrid','es-interior'],
  ['ES-ML','Melilla','es-levantino'],
  ['ES-MC','Región de Murcia','es-levantino'],
  ['ES-NC','Navarra','es-pirineos'],
  ['ES-PV','País Vasco','es-cantabrico'],
].map(([codigo,nombre,portada])=>({codigo,nombre,portada})).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));

const porCodigo=new Map(REGIONES_ES.map(r=>[r.codigo,r]));
export const regionEs=codigo=>porCodigo.get(codigo)||null;
export const regionEtapa=etapa=>etapa?.pais==='ES'?regionEs(etapa.ccaa):null;
export function regionesDeViaje(viaje){
  return [...new Set((viaje?.etapas||[]).map(e=>regionEtapa(e)?.codigo).filter(Boolean))].map(regionEs);
}
