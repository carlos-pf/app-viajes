import test from 'node:test';
import assert from 'node:assert/strict';
import {jornadasPlan,actividadesJornada,sinAsignar,conflictosJornada,validarCambioJornada} from '../js/planificador.js';
import {totalesViaje} from '../js/calculos.js';
const fecha='2030-05-01';
const j=[{id:'j1',orden:0,fecha:null,etapaIds:['a','b']},{id:'j2',orden:1,fecha,etapaIds:['b']}];
const els=[
  {id:'a',jornadaId:'j1',fecha:null,estado:'planificado'},
  {id:'b',jornadaId:'j1',fecha,estado:'planificado'},
  {id:'c',fecha,estado:'planificado'},
  {id:'d',fecha:null,estado:'sin-asignar'},
  {id:'e',estado:'alternativa',fecha,coste:10},
  {id:'f',fecha:'2030-06-01',jornadaId:'inexistente',estado:'planificado'},
];
test('jornadas explícitas y virtuales no duplican citas y conservan fechas fuera de rango',()=>{
  const dias=jornadasPlan(j,[fecha,'2030-05-02'],els);
  assert.deepEqual(dias.map(x=>x.clave),['j:j1','j:j2','f:2030-05-02','f:2030-06-01']);
  assert.deepEqual(dias.flatMap(x=>actividadesJornada(els,x,j)).map(x=>x.id),['a','b','c','f']);
  assert.deepEqual(sinAsignar(els,j).map(e=>e.id),['d']);
});
test('bloquea fecha duplicada y protege citas fijas o fechadas',()=>{
  assert.throws(()=>validarCambioJornada(j[0],{...j[0],fecha},j,[]),/Ya hay/);
  assert.throws(()=>validarCambioJornada(j[0],{...j[0],fecha:'2030-05-04'},j,els),/compromisos/);
  assert.throws(()=>validarCambioJornada(j[0],{...j[0],fecha:'2030-05-04'},j,[{...els[0],reserva:'reservado'}]),/compromisos/);
  assert.doesNotThrow(()=>validarCambioJornada(j[0],{...j[0],fecha:'2030-05-04'},j,[els[0]]));
});
test('solapamientos y alternativas inactivas no cambian el total',()=>{
  const a={...els[0],hora:'10:00',horaFin:'11:00'};
  const b={...els[1],hora:'10:30',horaFin:'11:30'};
  assert.equal(conflictosJornada([a,b],j[0],j).length,1);
  assert.equal(totalesViaje([els[4]],{viajeros:2}).total,0);
});
