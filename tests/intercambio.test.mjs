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

test('importación libre: JSON anterior del día completo desde otra actividad, sin reexportar y sin tocar campos omitidos',async()=>{
 const mem=new Map();globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,x)=>mem.set(k,String(x)),removeItem:k=>mem.delete(k)};
 const fecha='2027-01-08',viaje={...v,fechaInicio:'2027-01-07',fechaFin:'2027-01-09'};
 const filas=Array.from({length:9},(_,i)=>({id:'a'+i,titulo:'Actividad '+i,tipo:'actividad',estado:'planificado',fecha,jornadaId:null,etapaId:'a',hora:'13:00',descripcion:'Anterior',enlaces:[{etiqueta:'Mapa',clase:'mapa',url:'https://example.test/old'}],localizador:'SECRETO'}));
 await datos.crearViajeCompleto(viaje,filas);
 const antiguo=await datos.exportarIntercambio(v.id,{tipo:'dia',id:fecha},{descripcion:true,enlaces:true});
 // Una edición posterior a exportar no invalida todo el JSON: se revisa el contenido actual.
 await datos.saveElemento(v.id,{id:'a0',descripcion:'Editado manualmente'});
 const raw=propuesta(antiguo.intercambioId,filas.map((x,i)=>({idOperacion:'op'+i,accion:'editar',tipo:'actividad',id:x.id,campos:{descripcion:'Detalle '+i,enlaces:[{etiqueta:'Mapa',clase:'mapa',url:'https://example.test/old'},{etiqueta:'Ruta',clase:'mapa',categoria:'ruta-andando',url:'https://example.test/ruta/'+i}]}})));
 const rev=await datos.revisarImportacionIA(v.id,raw,{tipo:'actividad',id:'a3'});
 assert.equal(rev.cambios.length,9);assert.equal(rev.cambios[0].antes.descripcion,'Editado manualmente');
 assert.equal((await datos.listarIntercambios(v.id)).length,1); // revisión sin escrituras
 await datos.aplicarImportacionIA(v.id,rev,filas.map((_,i)=>i));
 const actuales=await datos.getElementos(v.id);
 assert.equal(actuales.length,9);
 assert.ok(actuales.every(x=>x.descripcion==='Detalle '+x.id.slice(1)&&x.enlaces.length===2&&x.hora==='13:00'&&x.localizador==='SECRETO'));
 assert.deepEqual(await datos.revisarImportacionIA(v.id,raw,{tipo:'viaje',id:v.id}),{repetido:true});
 // Otra modificación de la misma conversación incluso si sigue usando el ID anterior.
 const otra=propuesta(antiguo.intercambioId,[editar('a0',{descripcion:'Detalle definitivo'})]);
 const r2=await datos.revisarImportacionIA(v.id,otra,{tipo:'viaje',id:v.id});
 await datos.aplicarImportacionIA(v.id,r2,[0]);
 assert.equal((await datos.getElementos(v.id)).find(x=>x.id==='a0').descripcion,'Detalle definitivo');
 assert.equal((await datos.listarIntercambios(v.id)).filter(x=>x.estado==='aplicado').length,2);
 await datos.recuperarIntercambio(v.id,r2.ticket.intercambioId);
 assert.equal((await datos.getElementos(v.id)).find(x=>x.id==='a0').descripcion,'Detalle 0');
});

test('exportación informativa sin registro e importación sin exportación; identidad canónica y alta no duplicada',async()=>{
 const mem=new Map();globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,x)=>mem.set(k,String(x)),removeItem:k=>mem.delete(k)};
 const fecha='2027-01-08',viaje={...v,fechaInicio:fecha,fechaFin:fecha};
 await datos.crearViajeCompleto(viaje,[]);
 const doc=await datos.exportarIntercambio(v.id,{tipo:'dia',id:fecha},{descripcion:true},false);
 assert.equal((await datos.listarIntercambios(v.id)).length,0);
 const raw=propuesta('id-no-exportado',[{idOperacion:'alta1',accion:'añadir',tipo:'actividad',campos:{titulo:'Museo',fecha,etapaId:'a'}}]);
 const r=await datos.revisarImportacionIA(v.id,raw,{tipo:'actividad',id:'irrelevante'});
 assert.equal(r.cambios[0].despues.estado,'planificado');
 assert.equal((await datos.listarIntercambios(v.id)).length,0);
 await datos.aplicarImportacionIA(v.id,r,[0]);
 assert.equal((await datos.getElementos(v.id)).length,1);
 const reordenada={operaciones:[{campos:{etapaId:'a',fecha,titulo:'Museo'},tipo:'actividad',accion:'añadir',idOperacion:'alta1'}],viajeId:v.id,intercambioId:'id-no-exportado',formato:FORMATO};
 assert.deepEqual(await datos.revisarImportacionIA(v.id,reordenada,{tipo:'dia',id:fecha}),{repetido:true});
 assert.equal((await datos.getElementos(v.id)).length,1);
 assert.ok(doc.intercambioId);
});

test('importación libre conserva control de concurrencia y tolera orden de claves en enlaces',async()=>{
 const mem=new Map();globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,x)=>mem.set(k,String(x)),removeItem:k=>mem.delete(k)};
 const fecha='2027-01-08',viaje={...v,fechaInicio:fecha,fechaFin:fecha};
 await datos.crearViajeCompleto(viaje,[{...e[0],fecha,jornadaId:null,enlaces:[{etiqueta:'Mapa',url:'https://example.test/mapa',clase:'mapa'}]}]);
 const raw=propuesta('nuevo',[editar('e',{descripcion:'Cambio',enlaces:[{etiqueta:'Mapa',url:'https://example.test/mapa',clase:'mapa'}]})]);
 const r=await datos.revisarImportacionIA(v.id,raw,{tipo:'dia',id:fecha});
 // Simula Firestore devolviendo un mapa con idénticos valores pero claves reordenadas.
 const k=[...mem.keys()].find(k=>k.endsWith('-el-v'));const rows=JSON.parse(mem.get(k));
 rows[0].enlaces=[{clase:'mapa',etiqueta:'Mapa',url:'https://example.test/mapa'}];mem.set(k,JSON.stringify(rows));
 await datos.aplicarImportacionIA(v.id,r,[0]);
 assert.equal((await datos.getElementos(v.id))[0].descripcion,'Cambio');
 const otra=propuesta('otra',[editar('e',{descripcion:'Nuevo'})]);
 const r2=await datos.revisarImportacionIA(v.id,otra,{tipo:'dia',id:fecha});
 await datos.saveElemento(v.id,{id:'e',descripcion:'Edición de pareja',versionContenido:99});
 await assert.rejects(datos.aplicarImportacionIA(v.id,r2,[0]),/Conflicto/);
 assert.equal((await datos.getElementos(v.id))[0].descripcion,'Edición de pareja');
 assert.equal((await datos.listarIntercambios(v.id)).length,1);
 await assert.rejects(datos.revisarImportacionIA(v.id,{...otra,viajeId:'otro'}),/otro viaje/);
 await assert.rejects(datos.revisarImportacionIA(v.id,propuesta('privado',[editar('e',{localizador:'no'})])),/campo/);
 await assert.rejects(datos.revisarImportacionIA(v.id,propuesta('falta',[editar('no-existe')])),/fuera del ámbito/);
});

test('importación libre: selección parcial, aviso reserva y recuperación, compatibilidad con antiguo aplicado',async()=>{
 const mem=new Map();globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,x)=>mem.set(k,String(x)),removeItem:k=>mem.delete(k)};
 const fecha='2027-01-08',viaje={...v,fechaInicio:fecha,fechaFin:fecha};
 await datos.crearViajeCompleto(viaje,[{...e[0],fecha,jornadaId:null},{...e[1],fecha,jornadaId:null}]);
 const raw=propuesta('seleccion',[editar('e',{descripcion:'No seleccionado'}),{...editar('f',{descripcion:'Reserva enriquecida'}),idOperacion:'op2'}]);
 const r=await datos.revisarImportacionIA(v.id,raw,{tipo:'dia',id:fecha});
 assert.equal(r.cambios[1].reserva,true);
 await datos.aplicarImportacionIA(v.id,r,[1]);
 const els=await datos.getElementos(v.id);
 assert.equal(els.find(x=>x.id==='e').descripcion,'DETALLE');
 assert.equal(els.find(x=>x.id==='f').descripcion,'Reserva enriquecida');
 assert.deepEqual(await datos.revisarImportacionIA(v.id,raw),{repetido:true});
 const legacy=await datos.exportarIntercambio(v.id,{tipo:'viaje',id:v.id},true);
 const anterior=propuesta(legacy.intercambioId,[editar('e',{descripcion:'Edición antigua'})]);
 await datos.aplicarIntercambio(v.id,anterior,await datos.revisarIntercambio(v.id,anterior));
 assert.deepEqual(await datos.revisarImportacionIA(v.id,anterior),{repetido:true});
});
