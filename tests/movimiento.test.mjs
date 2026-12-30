import test from 'node:test';
import assert from 'node:assert/strict';
import {prepararMovimiento,sePuedeMover} from '../js/planificador.js';
import {revisionDe} from '../js/modelo.js';
import * as datos from '../js/datos.js';
const v={id:'v-bulk',nombre:'Viaje ficticio',fechaInicio:'2030-05-01',fechaFin:'2030-05-03',etapas:[]};
const j=[{id:'j1',orden:0,fecha:'2030-05-01',entidad:'jornada',etapaIds:[]},{id:'j2',orden:1,fecha:'2030-05-02',entidad:'jornada',etapaIds:[]}];
const els=[{id:'a',titulo:'Paseo',fecha:'2030-05-01',jornadaId:'j1',estado:'planificado',hora:'10:00',horaFin:'11:00'},{id:'b',titulo:'Museo',estado:'sin-asignar'},{id:'c',titulo:'Visita',fecha:'2030-05-02',jornadaId:'j2',estado:'planificado',hora:'10:30',horaFin:'11:30',orden:3},{id:'f',titulo:'Fijo',estado:'planificado',fijo:true},{id:'l',titulo:'Vinculada',estado:'planificado'},{id:'r',titulo:'Entrada',entidad:'reserva',contratacion:'contratada',actividadIds:['l']},{id:'h',titulo:'Terminada',estado:'hecho'}];
test('movimiento múltiple respeta horas, IDs y orden con avisos',()=>{
 const p=prepararMovimiento(v,els,j,['b','a'],'j:j2');
 assert.deepEqual(p.cambios.map(x=>x.id),['b','a']);assert.equal(p.cambios[0].patch.orden,4);assert.equal(p.cambios[1].patch.orden,5);
 assert.equal(p.cambios[1].despues.hora,'10:00');assert.equal(p.cambios[1].patch.fecha,'2030-05-02');assert.equal(p.cambios[1].patch.jornadaId,'j2');assert.ok(p.advertencias.length);
 assert.equal(prepararMovimiento(v,els,j,['a'],'sin-asignar').cambios[0].patch.fecha,null);
});
test('permite mover fijos con aviso y excluye reservas independientes, finalizadas y destinos inexistentes',()=>{
 for(const id of ['f','l']){assert.equal(sePuedeMover(els.find(e=>e.id===id),els),true);assert.ok(prepararMovimiento(v,els,j,[id],'j:j2').cambios[0].reserva);}
 for(const id of ['r','h']){assert.equal(sePuedeMover(els.find(e=>e.id===id),els),false);assert.throws(()=>prepararMovimiento(v,els,j,[id],'j:j2'));}
 assert.throws(()=>prepararMovimiento(v,els,j,['a'],'j:ausente'));assert.throws(()=>prepararMovimiento(v,els,j,['a','a'],'j:j2'));
});
test('persistencia atómica local, conflicto de versión y rechazo de reenvío',async()=>{
 const mem=new Map();globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,x)=>mem.set(k,String(x)),removeItem:k=>mem.delete(k)};
 await datos.crearViajeCompleto(v,[...els,...j]);
 const p=await datos.previsualizarMovimientoPlan(v.id,['b','a'],'j:j2');
 await datos.saveElemento(v.id,{...els[0],titulo:'Otro título',versionContenido:2});
 await assert.rejects(datos.aplicarMovimientoPlan(v.id,p),/cambiado/);
 assert.equal((await datos.getElementos(v.id)).find(e=>e.id==='b').estado,'sin-asignar');
 const p2=await datos.previsualizarMovimientoPlan(v.id,['b','a'],'j:j2');
 assert.equal(await datos.aplicarMovimientoPlan(v.id,p2),2);
 const actual=await datos.getElementos(v.id);
 assert.equal(actual.find(e=>e.id==='a').titulo,'Otro título');assert.equal(actual.find(e=>e.id==='b').jornadaId,'j2');
 await assert.rejects(datos.aplicarMovimientoPlan(v.id,p2),/cambiado/);
 const j2=(await datos.getJornadas(v.id)).find(e=>e.id==='j2');
 await assert.rejects(datos.saveJornada(v.id,{...j2,fecha:'2030-05-01'},revisionDe(j2)),/fecha/);
 await assert.rejects(datos.saveJornada(v.id,{...j2,fecha:'2030-05-03'},revisionDe(j2)),/fecha propia/);
 const j1=(await datos.getJornadas(v.id)).find(e=>e.id==='j1');
 await datos.saveJornada(v.id,{...j1,nombre:'Revisada'},revisionDe(j1));
 await assert.rejects(datos.saveJornada(v.id,{...j1,nombre:'Obsoleta'},revisionDe(j1)),/ha cambiado/);
});
