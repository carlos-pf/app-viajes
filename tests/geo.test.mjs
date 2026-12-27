import test from 'node:test';
import assert from 'node:assert/strict';
import {coordenadas,normalizarCoordenadas,lugaresViaje,lugaresBiblioteca,encuadre,enlaceLugar} from '../js/geo.js';
import {resumenPorPais} from '../js/vistas/mapa.js';
test('coordenadas opcionales, rango y eliminación explícita',()=>{
 assert.deepEqual(coordenadas({lat:0,lng:0}),{lat:0,lng:0});
 assert.equal(coordenadas({lat:91,lng:0}),null);
 assert.equal(coordenadas({lat:1,lng:null,lon:2}),null);
 assert.equal(coordenadas({lat:1}),null);
 assert.throws(()=>normalizarCoordenadas('1',''));
 assert.deepEqual(normalizarCoordenadas('',''),{lat:null,lng:null});
});
test('lugares por jornada, etapa, clase y biblioteca activa',()=>{
 const es=[{id:'a',jornadaId:'j1',titulo:'a',estado:'idea'},{id:'b',fecha:'2026-01-01',titulo:'b',estado:'alternativa'},{id:'c',titulo:'c',estado:'archivado'},{id:'d',titulo:'d',entidad:'documento'}],js=[{id:'j1',fecha:'2026-01-01',etapaIds:['e']}];
 assert.equal(lugaresViaje(es,js,{jornada:'j:j1'}).length,2);
 assert.equal(lugaresViaje(es,js,{etapa:'e',clase:'ideas'}).length,1);
 assert.equal(lugaresViaje(es,js).length,2);
 assert.equal(lugaresBiblioteca([{entidad:'recomendacion',estado:'archivado'},{entidad:'recomendacion',nombre:'a'}]).length,1);
});
test('encuadre antimeridiano y enlaces sin coordenadas inventadas',()=>{
 assert.ok(Math.abs(encuadre([{coordenadas:{lat:1,lng:179}},{coordenadas:{lat:2,lng:-179}}]).lng)>179);
 assert.ok(enlaceLugar({lat:0,lng:0}).endsWith('0%2C0'));
 assert.ok(enlaceLugar({titulo:'París'}).endsWith('Par%C3%ADs'));
});
test('las recomendaciones sin viajes aparecen por país',()=>{
 const r=resumenPorPais([],[{pais:'FR',entidad:'recomendacion'},{pais:'ES',entidad:'recomendacion',estado:'archivado'}]);
 assert.equal(r.FR.estado,'recomendado');assert.equal(r.FR.recomendaciones,1);assert.equal(r.ES,undefined);
});

test('Recuerdos distingue viajes en curso y mantiene precedencia de visitas pasadas',()=>{
 const viajes=[{estadoManual:'actual',paises:['ES','PT']},{estadoManual:'pasado',paises:['ES']},{estadoManual:'proximo',paises:['PT','FR']},{estadoManual:'deseo',paises:['JP']},{estadoManual:'cancelado',paises:['IT']}];
 const r=resumenPorPais(viajes);
 assert.equal(r.ES.estado,'viajado');assert.equal(r.PT.estado,'actual');assert.equal(r.FR.estado,'planeado');assert.equal(r.JP.estado,'deseo');assert.equal(r.IT,undefined);
});
