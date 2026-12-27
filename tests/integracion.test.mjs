import test from 'node:test';
import assert from 'node:assert/strict';
import {resolverRegistroEditable} from '../js/vistas/editar-registro.js';
import {pintar as plan} from '../js/vistas/viaje-plan.js';
import {pintar as mapa} from '../js/vistas/viaje-mapa.js';
import {pintar as costes} from '../js/vistas/viaje-costes.js';
import {pintar as resumen} from '../js/vistas/viaje-resumen.js';
import {pintar as logistica} from '../js/vistas/viaje-logistica.js';
import {pintar as ideas} from '../js/vistas/viaje-ideas.js';
import {pintar as hoy} from '../js/vistas/viaje-hoy.js';
import {montar as viaje} from '../js/vistas/viaje.js';
import {montar as biblioteca} from '../js/vistas/biblioteca.js';
import {prepararLogistica} from '../js/logistica.js';
import {prepararRecomendacion} from '../js/biblioteca.js';
test('todos los módulos de viaje y biblioteca exponen su entrada',()=>{
 for(const f of [plan,mapa,costes,resumen,logistica,ideas,hoy,viaje,biblioteca])assert.equal(typeof f,'function');
});
test('un evento de la agenda remite a la única reserva original',()=>{
 const r={id:'r',entidad:'reserva'},e={id:'r:entrada',entidad:'evento-reserva',reservaOrigenId:'r'};
 assert.equal(resolverRegistroEditable([r],e),r);
 assert.equal(resolverRegistroEditable([],e),null);
 assert.equal(resolverRegistroEditable([r],r),r);
});
test('borrar coordenadas antiguas conserva la pareja nula',()=>{
 const r=prepararLogistica({entidad:'reserva',titulo:'Hotel',lat:null,lng:null,lon:20});
 assert.equal(r.lat,null);assert.equal(r.lng,null);
 const b=prepararRecomendacion({nombre:'Lugar',lat:null,lng:null,lon:20});
 assert.equal(b.lat,null);assert.equal(b.lng,null);
});
