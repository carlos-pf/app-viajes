import test from 'node:test';
import assert from 'node:assert/strict';
import {primeraActividad,cuentaAtras,instanteLocal,contextoInicio,marcadoresInicio,planHoy,cargarContexto} from '../js/inicio-contexto.js';
import {preferenciaPaleta,guardarPaleta,PALETAS} from '../js/apariencia.js';
const v={id:'v',nombre:'Islas de ejemplo',paises:['ES'],fechaInicio:'2027-01-07',fechaFin:'2027-01-10',etapas:[{id:'e',pais:'ES',ccaa:'ES-CN',nombre:'Canarias',fechaInicio:'2027-01-07',fechaFin:'2027-01-10'}]};
const el={id:'a',estado:'planificado',tipo:'actividad',etapaId:'e',fecha:'2027-01-07',titulo:'Paseo'};
test('cuenta atrás con hora local de Canarias y selección de actividad activa',()=>{
 const p=primeraActividad(v,[{...el,hora:'09:00'},{...el,id:'b',hora:'07:00',estado:'alternativa'},{...el,id:'c',franja:'mediodía'},{...el,id:'d',hora:'06:00',estado:'cancelado'}]);
 assert.equal(p.instante,Date.parse('2027-01-07T09:00:00Z'));
 assert.deepEqual(cuentaAtras(p,new Date('2027-01-06T08:30:00Z')),{dias:1,horas:0,minutos:30});
 assert.equal(cuentaAtras(p,new Date('2027-01-08')),null);
});
test('franjas exactas, jornada explícita prevalece y fecha sin hora no inventa hora',()=>{
 for(const [franja,hora] of [['mañana','06:00'],['mediodía','12:00'],['tarde','15:00'],['noche','21:00']]){
  const p=primeraActividad(v,[{...el,franja,jornadaId:'j'}],[{id:'j',fecha:'2027-01-08'}]);assert.equal(p.fecha,'2027-01-08');assert.equal(p.hora,hora);
 }
 const p=primeraActividad(v,[el,{...el,id:'b',hora:'07:00'}]);assert.equal(p.instante,null);
 assert.deepEqual(cuentaAtras(p,new Date('2027-01-05T12:00:00Z')),{dias:2,horas:null,minutos:null});
 assert.equal(primeraActividad(v,[{...el,estado:'idea'}]),null);
});
test('horario verano y cambio horario ambiguo/inexistente; huso desconocido degrada a fecha',()=>{
 assert.equal(instanteLocal('2027-07-07','09:00','Europe/Madrid'),Date.parse('2027-07-07T07:00Z'));
 assert.equal(instanteLocal('2027-03-28','02:30','Europe/Madrid'),null);
 assert.equal(instanteLocal('2027-10-31','02:30','Europe/Madrid'),null);
 assert.equal(primeraActividad({...v,paises:['ES'],etapas:[]},[{...el,hora:'09:00'}]).instante,null);
});
test('contexto próximo/actual/preparación/vacío y plan del día sin activar modo viaje',()=>{
 const sinFechas={id:'s',nombre:'En preparación',estadoManual:'proximo'};
 assert.equal(contextoInicio([v,sinFechas],new Date('2027-01-01T12:00Z')).destacado.id,'v');
 assert.equal(contextoInicio([sinFechas],new Date('2027-01-01T12:00Z')).destacado.id,'s');
 assert.equal(contextoInicio([{...v,estadoManual:'cancelado'}]).destacado,null);
 const h=planHoy(v,{elementos:[{...el,hora:'14:00'}],jornadas:[]},new Date('2027-01-07T11:00Z'));
 assert.equal(h.dia,1);assert.equal(h.total,4);assert.equal(h.siguiente.titulo,'Paseo');
});
test('pins Madrid, planificado y pasado agrupados; sin ubicaciones inventadas ni cancelados',()=>{
 const ms=marcadoresInicio([v,{...v,id:'p',fechaInicio:'2020-01-01',fechaFin:'2020-01-02'},{...v,id:'c',estadoManual:'cancelado'},{id:'u',estadoManual:'pasado'}],v,null,'2026-12-31');
 assert.equal(ms.length,2);assert.equal(ms[0].nombre,'Madrid');assert.equal(ms[1].clase,'proximo');assert.equal(ms[1].aprox,true);assert.equal(ms[1].permanente,true);assert.equal(ms[1].viajes.length,2);
});
test('solo una lectura del plan destacado y manejo de fallo',async()=>{
 let ids=[];const ctx={datos:{listViajes:async()=>[{...v,fechaInicio:'2099-01-01',fechaFin:'2099-01-03'}],getPlanInicio:async id=>{ids.push(id);throw Error('offline');}}};
 const c=await cargarContexto(ctx);assert.deepEqual(ids,['v']);assert.equal(c.errorPlan,true);assert.equal(c.plan,null);
});
test('paleta única aprobada ignora preferencias cromáticas antiguas',()=>{
 const mem=new Map(),storage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};const anterior=globalThis.document;globalThis.document={documentElement:{dataset:{}}};
 try{assert.equal(preferenciaPaleta(storage),'A');assert.equal(guardarPaleta('C',storage),true);assert.equal(preferenciaPaleta(storage),'A');assert.equal(document.documentElement.dataset.paleta,'A');assert.equal(PALETAS.A.primario,'#28617D');assert.equal(preferenciaPaleta({getItem(){throw Error();}}),'A');}
 finally{globalThis.document=anterior;}
});
test('el día de comienzo mantiene la cuenta hasta la hora real y plan de hoy omite franjas pasadas/hechos',()=>{
 const primera=primeraActividad(v,[{...el,hora:'14:00'}]);
 assert.deepEqual(cuentaAtras(primera,new Date('2027-01-07T12:00Z')),{dias:0,horas:2,minutos:0});
 const agenda=planHoy(v,{elementos:[{...el,id:'mañana',franja:'mañana'},{...el,id:'hecho',hora:'14:30'},{...el,id:'tarde',franja:'tarde'}],jornadas:[]},new Date('2027-01-07T13:00Z'),['hecho']);
 assert.equal(agenda.siguiente.id,'tarde');
});

test('cuenta atrás única por fecha civil, también durante el cambio horario',async()=>{
 const {diasPara,etiquetaCuentaViaje}=await import('../js/calculos.js');
 assert.equal(diasPara('2027-01-07','2026-12-31'),7);
 assert.equal(diasPara('2027-03-29','2027-03-27'),2);
 assert.equal(etiquetaCuentaViaje(v,'2026-12-31'),'En 7 días');
});
test('estimación histórica de partidas comparte importe por persona y total',async()=>{
 const {estimacionPartidas,textoEstimacion}=await import('../js/calculos.js');
 const viaje={...v,viajeros:2};
 const est=estimacionPartidas([{...el,coste:1127,unidadCoste:'grupo'}],viaje);
 assert.deepEqual(est,{pp:563.5,total:1127});
 assert.match(textoEstimacion(est,'EUR'),/564/);
 assert.equal(estimacionPartidas([],viaje),null);
});
test('proyección del globo conserva centro y distingue hemisferio oculto',async()=>{
 const {proyectarGlobo}=await import('../js/globo-explorar.js');
 const centro=proyectarGlobo(30,-15);
 assert.ok(Math.abs(centro.x)<1e-8&&Math.abs(centro.y)<1e-8&&centro.z>.999);
 assert.ok(proyectarGlobo(-30,165).z<-.999);
});
