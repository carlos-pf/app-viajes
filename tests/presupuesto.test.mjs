import test from 'node:test';
import assert from 'node:assert/strict';
import {calcularPresupuesto,normalizarPresupuesto,crearCierre,exportarPresupuesto,revisarPresupuestoIA,numeroDias} from '../js/presupuesto.js';
import {prepararLogistica} from '../js/logistica.js';
const v={id:'v',viajeros:2,fechaInicio:'2030-05-01',fechaFin:'2030-05-03',etapas:[],moneda:'EUR',versionContenido:2};
const els=[{id:'a',tipo:'actividad',estado:'planificado',costeReal:0,unidadCoste:'pp',fecha:'2030-05-01'},{id:'b',tipo:'comida',estado:'planificado',costeReal:null},{id:'c',tipo:'alojamiento',estado:'planificado',costeReal:200,unidadCoste:'total',fecha:'2030-05-01',fechaFin:'2030-05-03'},{id:'d',tipo:'actividad',estado:'alternativa',costeReal:900}];
test('costes conocidos, cero, cobertura y unidades del gasto restante',()=>{
 const r=calcularPresupuesto(v,els,[],{categorias:{Restaurantes:{estado:'parcial',importe:20,modo:'ppdia',dias:2},Alojamiento:{estado:'cubierta'}}});
 assert.equal(r.conocidos,2);assert.equal(r.desconocidos,1);assert.equal(r.real,200);assert.equal(r.pendiente,80);assert.equal(r.total,280);assert.equal(r.totalPP,140);assert.equal(r.promedioDiaPP,46.67);
 assert.equal(r.porCategoria.find(x=>x.categoria==='Alojamiento').pendiente,0);
 assert.equal(crearCierre(r,'nota','2030-05-10').real,200);
});
test('duración opcional, alternativas, costes cubiertos y propuestas acotadas',()=>{
 const x=calcularPresupuesto({...v,fechaInicio:null,fechaFin:null},els,[],{categorias:{Restaurantes:{estado:'parcial',importe:20,modo:'ppdia'}}});
 assert.ok(x.incompleto);assert.equal(x.promedioDiaPP,null);assert.ok(x.porCategoria.find(c=>c.categoria==='Restaurantes').indeterminado);
 assert.equal(numeroDias({...v,fechaInicio:null,fechaFin:null,duracionEstimada:4}),4);
 const r=calcularPresupuesto(v,[{id:'x',tipo:'actividad',estado:'planificado',costeReal:20}, {...prepararLogistica({entidad:'reserva',titulo:'Entrada',costeReal:50,actividadIds:['x'],cubrirCoste:true}),id:'r'}]);
 assert.equal(r.real,50);
 const doc=exportarPresupuesto(v,r);
 assert.equal(revisarPresupuestoIA({...doc.respuesta,categorias:{Alojamiento:{estado:'cubierta'}}},v).categorias.Alojamiento.estado,'cubierta');
 assert.throws(()=>revisarPresupuestoIA(doc.respuesta,{...v,versionContenido:3}));
 assert.throws(()=>normalizarPresupuesto({categorias:{Restaurantes:{estado:'parcial',importe:-1}}}));
});
