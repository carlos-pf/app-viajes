import test from 'node:test';
import assert from 'node:assert/strict';
import {construirIntercambio,prepararPropuesta,validarPropuesta,FORMATO} from '../js/intercambio.js';
import * as datos from '../js/datos.js';
const v={id:'v',nombre:'Viaje ficticio',etapas:[{id:'a',nombre:'Etapa A'}],paises:[],fechaInicio:null,fechaFin:null,notas:{privada:'SECRETO'}};
const j=[{id:'j',entidad:'jornada',fecha:null,orden:0,etapaIds:['a']}];
const e=[{id:'e',titulo:'Paseo',tipo:'actividad',estado:'planificado',jornadaId:'j',etapaId:'a',fecha:null,localizador:'SECRETO',descripcion:'DETALLE',enlaces:[{url:'https://privado.test'}]},
{id:'f',titulo:'Reserva',tipo:'actividad',estado:'planificado',jornadaId:'j',etapaId:'a',fecha:null,reserva:'reservado'}];
const propuesta=(id,operaciones)=>({formato:FORMATO,intercambioId:id,viajeId:'v',operaciones});
const editar=(id='e',campos={titulo:'Paseo nuevo'})=>({idOperacion:'op1',accion:'editar',tipo:'actividad',id,campos});
test('exportación acotada excluye secretos, enlaces y descripciones por defecto',()=>{
  const {ticket,documento}=construirIntercambio(v,e,j,{tipo:'jornada',id:'j'},'x');
  const texto=JSON.stringify(documento);
  assert.ok(!texto.includes('SECRETO'));assert.ok(!texto.includes('DETALLE'));assert.ok(!texto.includes('privado.test'));
  assert.ok(ticket.targets.some(t=>t.id==='f'));
  assert.ok(documento.contexto.actividades.find(a=>a.id==='f').fijo);
  assert.ok(!ticket.targets.some(t=>t.tipo==='viaje'));
  assert.ok(JSON.stringify(construirIntercambio(v,e,j,{tipo:'viaje',id:'v'},'y',true).documento).includes('DETALLE'));
});
test('rechaza campos no autorizados, propuestas ajenas y versiones vencidas',()=>{
  const {ticket}=construirIntercambio(v,e,j,{tipo:'jornada',id:'j'},'x');
  assert.ok(prepararPropuesta(ticket,propuesta('x',[editar('f')]),v,[...e,...j])[0].reserva);
  assert.throws(()=>prepararPropuesta(ticket,propuesta('x',[editar('e',{localizador:'malo'})]),v,[...e,...j]),/campo/);
  assert.throws(()=>prepararPropuesta(ticket,propuesta('x',[editar('e',{jornadaId:'otra'})]),v,[...e,...j]),/Jornada/);
  assert.throws(()=>prepararPropuesta(ticket,propuesta('y',[editar()]),v,[...e,...j]),/no pertenece/);
  assert.throws(()=>prepararPropuesta(ticket,propuesta('x',[editar()]),v,[{...e[0],actualizado:'posterior'},...j]),/Conflicto/);
  assert.throws(()=>validarPropuesta(propuesta('x',[editar(),editar()])),/repetid/);
});
test('propuesta local: revisión, selección, aplicación atómica, idempotencia y recuperación',async()=>{
  const memoria=new Map();
  globalThis.localStorage={getItem:k=>memoria.get(k)??null,setItem:(k,val)=>memoria.set(k,String(val)),removeItem:k=>memoria.delete(k)};
  await datos.crearViajeCompleto(v,[...e,...j]);
  const doc=await datos.exportarIntercambio(v.id,{tipo:'viaje',id:'v'});
  const raw=propuesta(doc.intercambioId,[editar(),{idOperacion:'op2',accion:'añadir',tipo:'actividad',campos:{titulo:'Museo',estado:'planificado',jornadaId:'j',fecha:null}}]);
  const cambios=await datos.revisarIntercambio(v.id,raw);
  assert.equal((await datos.getElementos(v.id)).find(x=>x.id==='e').titulo,'Paseo');
  await assert.rejects(datos.aplicarIntercambio(v.id,raw,[]),/vista previa/);
  await datos.aplicarIntercambio(v.id,raw,cambios);
  assert.equal((await datos.getElementos(v.id)).length,3);
  assert.equal((await datos.getElementos(v.id)).find(x=>x.id==='e').localizador,'SECRETO');
  assert.deepEqual(await datos.aplicarIntercambio(v.id,raw,cambios),{repetido:true});
  assert.equal((await datos.listarIntercambios(v.id))[0].estado,'aplicado');
  await datos.recuperarIntercambio(v.id,doc.intercambioId);
  assert.equal((await datos.getElementos(v.id)).find(x=>x.id==='e').titulo,'Paseo');
  assert.equal((await datos.getElementos(v.id)).find(x=>x.titulo==='Museo').estado,'descartado');
  assert.equal((await datos.listarIntercambios(v.id))[0].estado,'recuperado');
  const doc2=await datos.exportarIntercambio(v.id,{tipo:'actividad',id:'e'});
  const raw2=propuesta(doc2.intercambioId,[editar('e',{titulo:'Otra edición'})]);
  await datos.aplicarIntercambio(v.id,raw2,await datos.revisarIntercambio(v.id,raw2));
  await datos.saveElemento(v.id,{id:'e',titulo:'Cambio posterior',versionContenido:99});
  await assert.rejects(datos.recuperarIntercambio(v.id,doc2.intercambioId),/posteriores/);
});

test('día importado: exporta solo la fecha elegida y añade una actividad sin crear jornada',()=>{
 const viaje={...v,fechaInicio:'2027-01-07',fechaFin:'2027-01-08'};
 const regs=[{...e[0],jornadaId:null,fecha:'2027-01-07',notas:'llevar agua',recomendadoPor:'Amigo'}, {...e[1],jornadaId:null,fecha:'2027-01-08'}];
 const {ticket,documento}=construirIntercambio(viaje,regs,[],{tipo:'dia',id:'2027-01-07'},'dia',{descripcion:true,ubicacion:true,notas:true,enlaces:true});
 assert.deepEqual(documento.contexto.actividades.map(x=>x.id),['e']);
 assert.equal(documento.contexto.actividades[0].notas,'llevar agua');
 assert.ok(documento.contexto.actividades[0].enlaces.length);
 const newLink={etiqueta:'Parking norte',url:'https://example.test/parking',clase:'mapa',categoria:'como-llegar'};
 const raw=propuesta('dia',[editar('e',{descripcion:'Paseo detallado',enlaces:[{etiqueta:'Enlace',url:'https://privado.test'},newLink,newLink],notas:'Agua y calzado'})]);
 const [c]=prepararPropuesta(ticket,raw,viaje,regs);
 assert.equal(c.despues.enlaces.length,2);
 assert.throws(()=>prepararPropuesta(ticket,propuesta('dia',[editar('f')]),viaje,regs),/ámbito/);
 assert.throws(()=>prepararPropuesta(ticket,propuesta('dia',[editar('e',{fecha:'2027-01-08'})]),viaje,regs),/ámbito/);
 assert.throws(()=>prepararPropuesta(ticket,propuesta('dia',[editar('e',{enlaces:[{etiqueta:'Mal',url:'javascript:alert(1)'}]})]),viaje,regs),/no válido/);
 const alta=prepararPropuesta(ticket,propuesta('dia',[{idOperacion:'op2',accion:'añadir',tipo:'actividad',campos:{titulo:'Paseo nuevo'}}]),viaje,regs)[0];
 assert.equal(alta.despues.fecha,'2027-01-07');assert.equal(alta.despues.jornadaId,null);
});

test('día explícito incluye las actividades heredadas de la misma fecha',()=>{
 const fecha='2027-01-07',viaje={...v,fechaInicio:fecha,fechaFin:fecha};
 const dias=[{...j[0],fecha}];
 const regs=[{...e[0],fecha,jornadaId:null},{...e[1],fecha}];
 const {ticket,documento}=construirIntercambio(viaje,regs,dias,{tipo:'jornada',id:'j'},'ex',true);
 assert.equal(documento.contexto.actividades.length,2);
 assert.equal(prepararPropuesta(ticket,propuesta('ex',[editar('e',{descripcion:'Detalle'})]),viaje,[...regs,...dias])[0].despues.descripcion,'Detalle');
});

test('IA aplica y recupera enlaces, notas y descripción en reserva confirmada conservando el localizador',async()=>{
 const mem=new Map();globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,x)=>mem.set(k,String(x)),removeItem:k=>mem.delete(k)};
 const fecha='2027-01-07',viaje={...v,fechaInicio:fecha,fechaFin:'2027-01-08'};
 const reservada={...e[0],fecha,jornadaId:null,reserva:'reservado'};
 await datos.crearViajeCompleto(viaje,[reservada]);
 const doc=await datos.exportarIntercambio(viaje.id,{tipo:'dia',id:fecha},{descripcion:true,ubicacion:true,enlaces:true,notas:true});
 const raw=propuesta(doc.intercambioId,[editar('e',{descripcion:'Nuevo detalle',notas:'Llevar agua',enlaces:[{etiqueta:'Ruta',clase:'mapa',categoria:'ruta-andando',url:'https://example.test/ruta'}]})]);
 const previo=await datos.revisarIntercambio(viaje.id,raw,doc.ambito);
 assert.ok(previo[0].reserva);assert.match(previo[0].avisos.join(' '),/quitarán enlaces/);
 await datos.aplicarIntercambio(viaje.id,raw,previo,doc.ambito);
 let a=(await datos.getElementos(viaje.id))[0];assert.equal(a.localizador,'SECRETO');assert.equal(a.enlaces[0].categoria,'ruta-andando');assert.equal(a.notas,'Llevar agua');assert.equal(a.reserva,'reservado');
 await datos.recuperarIntercambio(viaje.id,doc.intercambioId,doc.ambito);
 a=(await datos.getElementos(viaje.id))[0];assert.deepEqual(a.enlaces,reservada.enlaces);assert.equal(a.descripcion,'DETALLE');
});

test('reserva independiente confirmada permite editar detalle y horario sin cambiar contratación',()=>{
 const res={id:'res',entidad:'reserva',tipo:'entrada',titulo:'Entrada',estado:'planificado',contratacion:'contratada',reserva:'reservado',fecha:null,jornadaId:'j',etapaId:'a',localizador:'SECRETO'};
 const {ticket}=construirIntercambio(v,[res],j,{tipo:'jornada',id:'j'},'res',{descripcion:true,enlaces:true});
 const [c]=prepararPropuesta(ticket,propuesta('res',[editar('res',{descripcion:'Acceso',hora:'11:00'})]),v,[res,...j]);
 assert.equal(c.reserva,true);assert.equal(c.despues.hora,'11:00');
 assert.throws(()=>prepararPropuesta(ticket,propuesta('res',[editar('res',{estado:'descartado'})]),v,[res,...j]),/contratación/);
});

test('datos sensibles de reserva solo opt-in y estrictamente informativos',()=>{
 const {ticket,documento}=construirIntercambio(v,e,j,{tipo:'jornada',id:'j'},'sensible',{reservas:true});
 assert.equal(documento.contexto.actividades.find(a=>a.id==='e').datosReserva.localizador,'SECRETO');
 assert.throws(()=>prepararPropuesta(ticket,propuesta('sensible',[editar('e',{localizador:'otro'})]),v,[...e,...j]),/campo/);
});
