import { diasEntre,costeElementoPP,categoriaGasto,totalesViaje } from './calculos.js';
import { fuentesCoste } from './logistica.js';
import { revisionDe,mismaRevision } from './modelo.js';

 const CATEGORIAS=['Alojamiento','Transporte','Actividades','Restaurantes','Otros'];
 const MODOS=['grupo','pp','ppdia'];
 const importe=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 const conocido=v=>v!==null&&v!==undefined&&v!==''&&(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v))&&Number(v)>=0;
 const activo=e=>!['idea','descartado','alternativa','archivado'].includes(e.estado)&&!['documento','preparativo','evento-reserva'].includes(e.entidad);
 const redondear=n=>Math.round((n+Number.EPSILON)*100)/100;
 function numeroDias(v,jornadas=[]){
  const n=diasEntre(v.fechaInicio,v.fechaFin).length;
  return n||((Number.isInteger(v.duracionEstimada)&&v.duracionEstimada>0)?v.duracionEstimada:0)||jornadas.length||null;
 }
 function normalizarPresupuesto(raw={}){
  const categorias={};
  if(raw.categorias!=null&&(typeof raw.categorias!=='object'||Array.isArray(raw.categorias)||Object.keys(raw.categorias).some(k=>!CATEGORIAS.includes(k))))throw Error('Categorías de presupuesto no válidas.');
  for(const k of CATEGORIAS){
   const f=raw.categorias?.[k]||{};
   if(typeof f!=='object'||Array.isArray(f)||Object.keys(f).some(x=>!['estado','importe','modo','dias'].includes(x)))throw Error('Campos de previsión no válidos.');
   const estado=f.estado||'sin-estimar';
   if(!['sin-estimar','parcial','cubierta'].includes(estado))throw Error('Cobertura no válida.');
   const modo=f.modo||'grupo';if(!MODOS.includes(modo))throw Error('Unidad de previsión no válida.');
   const valor=f.importe??null;if(valor!==null&&!importe(valor))throw Error('Importe de previsión no válido.');
   if(estado==='parcial'&&valor===null)throw Error('Indica el importe que queda por gastar en '+k+'.');
   const dias=f.dias??null;
   if(dias!==null&&(!Number.isInteger(dias)||dias<1||dias>366))throw Error('Número de días no válido.');
   categorias[k]={estado,importe:estado==='parcial'?valor:null,modo,dias:modo==='ppdia'?dias:null};
  }
  return {version:1,categorias,cierre:raw.cierre||null};
 }
 function calcularPresupuesto(viaje,elementos,jornadas=[],raw=viaje.presupuestoV1||{}){
  const p=normalizarPresupuesto(raw),viajeros=Math.max(1,Number(viaje.viajeros)||2),dias=numeroDias(viaje,jornadas);
  const jmap=new Map(jornadas.map(j=>[j.id,j]));
  const filas=fuentesCoste(elementos,'costeReal').filter(activo).map(e=>({...e,fecha:e.fecha||jmap.get(e.jornadaId)?.fecha||null}));
  const conocidas=filas.filter(e=>conocido(e.costeReal));
  const desconocidas=filas.filter(e=>!conocido(e.costeReal));
  const porCategoria=CATEGORIAS.map(k=>{
   const con=conocidas.filter(e=>categoriaGasto(e)===k);
   const sin=desconocidas.filter(e=>categoriaGasto(e)===k);
   const real=con.reduce((sum,e)=>sum+costeElementoPP(e,viaje,'costeReal')*viajeros,0);
   const cfg=p.categorias[k],diasEstimacion=cfg.dias||dias;
   let pendiente=null,indeterminado=false;
   if(cfg.estado==='cubierta')pendiente=0;
   if(cfg.estado==='parcial'){
    if(cfg.modo==='ppdia'&&!diasEstimacion)indeterminado=true;
    else pendiente=cfg.importe*(cfg.modo==='grupo'?1:viajeros)*(cfg.modo==='ppdia'?diasEstimacion:1);
   }
   return {categoria:k,real:redondear(real),conocidos:con.length,desconocidos:sin.length,pendiente:pendiente===null?null:redondear(pendiente),indeterminado,cfg};
  });
  const real=redondear(porCategoria.reduce((s,x)=>s+x.real,0)),pendiente=redondear(porCategoria.reduce((s,x)=>s+(x.pendiente??0),0));
  const total=redondear(real+pendiente),incompleto=porCategoria.some(x=>x.pendiente===null);
  const porEtapa=totalesViaje(conocidas,viaje,'costeReal').porEtapa;
  const porDia=totalesViaje(conocidas,viaje,'costeReal').porDia;
  const asignado=Object.values(porDia).reduce((s,n)=>s+n*viajeros,0);
  return {real,pendiente,total,realPP:redondear(real/viajeros),totalPP:redondear(total/viajeros),promedioDiaPP:dias?redondear(total/viajeros/dias):null,realDiaPP:dias?redondear(real/viajeros/dias):null,dias,viajeros,conocidos:conocidas.length,desconocidos:desconocidas.length,porCategoria,incompleto,porEtapa,porDia,realSinFecha:redondear(Math.max(0,real-asignado)),cierre:p.cierre};
 }
 function crearCierre(resultado,nota='',hoy=new Date().toISOString()){
  return {fecha:hoy,real:resultado.real,conocidos:resultado.conocidos,desconocidos:resultado.desconocidos,nota:String(nota||'').trim().slice(0,2000)};
 }
 function exportarPresupuesto(viaje,resultado){
  return {formato:'presupuesto-propuesta-v1',viajeId:viaje.id,baseRevision:revisionDe(viaje),moneda:viaje.moneda||'EUR',viajeros:resultado.viajeros,dias:resultado.dias,
   instrucciones:'Propón solo importes restantes por categoría, no reemplaces costes conocidos. Usa estado sin-estimar, parcial (importe restante, modo grupo/pp/ppdia, días opcionales) o cubierta (importe null). Devuelve formato, viajeId, baseRevision y categorias. No cierres el presupuesto ni modifiques reservas, actividades o costes reales.',
   contexto:resultado.porCategoria.map(x=>({categoria:x.categoria,real:x.real,conocidos:x.conocidos,desconocidos:x.desconocidos,prevision:x.cfg})),
   respuesta:{formato:'presupuesto-propuesta-v1',viajeId:viaje.id,baseRevision:revisionDe(viaje),categorias:normalizarPresupuesto(viaje.presupuestoV1||{}).categorias}};
 }
 function revisarPresupuestoIA(raw,viaje){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!['formato','viajeId','baseRevision','categorias'].includes(k))||raw.formato!=='presupuesto-propuesta-v1'||raw.viajeId!==viaje.id||!raw.baseRevision||!mismaRevision(viaje,raw.baseRevision))throw Error('Propuesta de otro viaje, formato no válido o versión obsoleta. Exporta de nuevo.');
  if(!raw.categorias||typeof raw.categorias!=='object'||Object.keys(raw.categorias).length===0)throw Error('No hay previsiones que revisar.');
  const actual=normalizarPresupuesto(viaje.presupuestoV1||{});
  return normalizarPresupuesto({categorias:{...actual.categorias,...raw.categorias},cierre:actual.cierre});
 }

export {CATEGORIAS,MODOS,numeroDias,normalizarPresupuesto,calcularPresupuesto,crearCierre,exportarPresupuesto,revisarPresupuestoIA};
