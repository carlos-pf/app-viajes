// Catálogo lógico: los registros de ideas y Biblioteca conservan sus IDs y rutas.
// La agenda guarda solo una referencia y los datos propios de la actividad.
import {claseRegistro,tipoActividad,tituloVisible,descripcionUnificada} from './clasificacion-actividad.js';
import {coordenadas} from './geo.js';
const txt=v=>String(v??'').trim();
export const normalCatalogo=v=>txt(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');
export const TIPOS_FUENTE=['personal','lista','ia','otra'];
export const CAMPOS_CATALOGO=['localidad','zona','region','fuentes','cocina','precioOrientativo','horarios','reservaRecomendada'];
export const validarFuentes=v=>Array.isArray(v)&&v.length<=20&&v.every(s=>s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).every(k=>['tipo','nombre'].includes(k))&&TIPOS_FUENTE.includes(s.tipo)&&typeof s.nombre==='string'&&s.nombre.trim()&&s.nombre.length<=200);
export function fuentesCatalogo(r={}){
 if(validarFuentes(r.fuentes)&&r.fuentes.length)return r.fuentes;
 const nombre=txt(r.fuente||r.recomendadoPor);
 if(!nombre||/^(plan acordado|reservas del viaje)$/i.test(nombre))return [];
 return [{tipo:/chatgpt|\bIA\b|blogs/i.test(nombre)?'ia':'otra',nombre}];
}
export function fusionFuentes(...listas){
 const m=new Map();for(const f of listas.flat())if(f?.nombre)m.set(f.tipo+':'+normalCatalogo(f.nombre),f);
 return [...m.values()].slice(0,20);
}
export function textoFuentes(r){
 return fuentesCatalogo(r).map(f=>(f.tipo==='personal'?'Recomendado por ':f.tipo==='lista'?'Guardado por ':f.tipo==='ia'?'Sugerencia IA · ':'')+f.nombre).join(' · ');
}
export function datosCatalogo(r={}){
 const row={};
 for(const k of CAMPOS_CATALOGO){
  if(!Object.hasOwn(r,k))continue;
  const v=r[k];if(k==='fuentes'){if(v!==null&&!validarFuentes(v))throw Error('Fuentes de recomendación no válidas.');row[k]=fusionFuentes(v||[]);}
  else if(k==='reservaRecomendada'){if(![null,'si','no','desconocido',''].includes(v))throw Error('Necesidad de reserva no válida.');row[k]=v||null;}
  else{if(v!=null&&(typeof v!=='string'||v.length>(k==='horarios'?500:200)))throw Error('Valor no válido en '+k+'.');row[k]=txt(v)||null;}
 }
 return row;
}
export function fichaIdea(e,v){
 const etapa=v?.etapas?.find(x=>x.id===e.etapaId);
 return {...e,...(coordenadas(e)||{}),nombre:e.nombreLugar&&e.claseActividad==='comida'&&!e.subtipoActividad?e.nombreLugar:tituloVisible(e),descripcion:descripcionUnificada(e),destino:e.localidad||e.zona||etapa?.nombre||'',pais:e.pais||etapa?.pais||null,fuentes:fuentesCatalogo(e),
  entidad:'recomendacion',estado:'activo',viajeOrigenId:v.id,viajeOrigenNombre:v.nombre,ideaOrigenId:e.id,clave:'idea:'+v.id+':'+e.id,etapaNombre:etapa?.nombre||'',claseActividad:e.claseActividad||claseRegistro(e)};
}
export const fichaBiblioteca=r=>({...r,clave:'bib:'+r.id,claseActividad:r.claseActividad||claseRegistro(r),descripcion:descripcionUnificada(r),fuentes:fuentesCatalogo(r)});
export function referenciaCatalogo(r){
 return r?.viajeOrigenId?{origenIdeaViajeId:r.viajeOrigenId,origenIdeaId:r.ideaOrigenId,origenRecomendacionId:null}:{origenIdeaViajeId:null,origenIdeaId:null,origenRecomendacionId:r?.id||null};
}
export function claveReferencia(e){
 return e.origenIdeaViajeId&&e.origenIdeaId?'idea:'+e.origenIdeaViajeId+':'+e.origenIdeaId:e.origenRecomendacionId?'bib:'+e.origenRecomendacionId:null;
}
export const restaurante=r=>r?.tipo==='comida'&&(r.modalidadActividad==='restaurante'||!r.viajeOrigenId&&!r.modalidadActividad);
export const categoriaCatalogo=r=>restaurante(r)?'restaurante':r.tipo==='alojamiento'?'alojamiento':r.claseActividad||claseRegistro(r);
export function coincideNombreLugar(a,b){
 const n=normalCatalogo(a.nombre||a.nombreLugar||a.titulo),m=normalCatalogo(b.nombre||b.nombreLugar||b.titulo);
 if(!n||n!==m||!a.pais||a.pais!==b.pais)return false;
 const la=normalCatalogo(a.localidad||a.destino||a.ubicacion),lb=normalCatalogo(b.localidad||b.destino||b.ubicacion);
 return !!la&&la===lb;
}
export function combinarCatalogo(lista,visitados=[]){
 const unicos=[];
 const orden=[...lista].sort((a,b)=>Number(!!a.viajeOrigenId)-Number(!!b.viajeOrigenId)||Number(!!claveReferencia(a))-Number(!!claveReferencia(b)));
 for(const r of orden){
  if(r.estado==='archivado')continue;
  const ref=claveReferencia(r),c=unicos.find(x=>x.clave===r.clave||ref&&[x.clave,...(x.referencias||[])].includes(ref)||coincideNombreLugar(x,r));
  if(c){c.fuentes=fusionFuentes(c.fuentes,fuentesCatalogo(r));c.referencias=[...new Set([...(c.referencias||[]),r.clave])];c.visitado ||= !!r.visitado;continue;}
  unicos.push({...r,fuentes:fuentesCatalogo(r),referencias:[]});
 }
 for(const r of unicos)r.visitado ||= visitados.some(e=>[r.clave,...r.referencias].includes(claveReferencia(e))||coincideNombreLugar(r,{...e,nombre:e.nombreLugar||e.titulo,destino:e.localidad||e.ubicacion}));
 return unicos;
}
export function filtrarCatalogo(lista,{busqueda='',categoria='',pais='',zona='',viajeId='',etapaId=''}={}){
 const q=normalCatalogo(busqueda),z=normalCatalogo(zona);
 const zonaTexto=r=>normalCatalogo([r.localidad,r.zona,r.region,r.destino,r.ubicacion,r.etapaNombre].filter(Boolean).join(' '));
 return lista.filter(r=>(!categoria||categoriaCatalogo(r)===categoria)&&(!pais||r.pais===pais)&&(!z||zonaTexto(r).includes(z))&&(!etapaId||r.etapaId===etapaId&&(!viajeId||r.viajeOrigenId===viajeId))&&(!q||normalCatalogo([r.nombre,r.descripcion,textoFuentes(r),zonaTexto(r),r.cocina].join(' ')).includes(q)))
 .sort((a,b)=>Number(!!b.fuentes?.some(f=>f.tipo==='personal'))-Number(!!a.fuentes?.some(f=>f.tipo==='personal'))||a.nombre.localeCompare(b.nombre,'es'));
}
export function ideaDesdeActividad(e,v,id){
 const nombre=e.nombreLugar||e.titulo;
 if(!txt(nombre)||e.tipo==='comida'&&e.modalidadActividad==='restaurante'&&!e.nombreLugar)throw Error('Elige primero un lugar concreto.');
 const clase=e.claseActividad||claseRegistro(e);
 return {id,entidad:'actividad',estado:'idea',tipo:e.tipo,claseActividad:clase,subtipoActividad:clase==='comida'?null:e.subtipoActividad||null,modalidadActividad:e.modalidadActividad||null,nombreLugar:clase==='comida'?nombre:e.nombreLugar||null,titulo:nombre,fecha:null,fechaFin:null,hora:null,horaFin:null,jornadaId:null,franja:null,etapaId:e.etapaId||null,pais:e.pais||null,ubicacion:e.ubicacion||null,descripcion:descripcionUnificada(e)||null,enlaces:(e.enlaces||[]).filter(l=>l.clase!=='reserva'),...datosCatalogo(e),...coordenadas(e),fuentes:fuentesCatalogo(e),recomendadoPor:e.recomendadoPor||null};
}
