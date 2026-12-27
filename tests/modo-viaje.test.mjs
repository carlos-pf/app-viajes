import test from 'node:test';
import assert from 'node:assert/strict';
import {agendaHoy,leerModo,guardarModo,copiaEsencial,validarValoracion} from '../js/modo-viaje.js';
const elementos=[{id:'a',entidad:'actividad',titulo:'a',jornadaId:'j1',hora:'09:00'},{id:'b',titulo:'b',fecha:'2026-01-03',hora:'10:00'},{id:'r',entidad:'reserva',tipo:'alojamiento',fecha:'2026-01-02',fechaFin:'2026-01-03',horaFin:'11:00',titulo:'Hotel',contratacion:'contratada',localizador:'SECRET'},{id:'c',estado:'alternativa',titulo:'c'},{id:'d',estado:'descartado',titulo:'d',fecha:'2026-01-03'}];
const jornadas=[{id:'j1',fecha:'2026-01-03'}];
test('agenda con jornada, hotel, alternativas y siguiente actividad',()=>{
 const a=agendaHoy(elementos,jornadas,'2026-01-03','09:30');
 assert.deepEqual(a.agenda.map(e=>e.id),['a','b','r:salida']);
 assert.equal(a.siguiente.id,'b');assert.equal(a.reservas.length,1);assert.equal(a.alternativas.length,1);
 assert.equal(agendaHoy(elementos,jornadas,'2026-01-03','09:30',['b']).siguiente.id,'r:salida');
});
test('preferencias de modo y revisión separadas por cuenta y viaje',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 guardarModo(storage,{uid:'u'},'v',{activo:true,hechos:['b']});
 assert.deepEqual(leerModo(storage,{uid:'u'},'v'),{activo:true,hechos:['b']});
 assert.equal(leerModo(storage,{uid:'u2'},'v').activo,false);
 assert.equal(leerModo(storage,{uid:'u'},'v2').activo,false);
});
test('copia esencial sin HTML inyectado ni localizador por defecto',()=>{
 const html=copiaEsencial({nombre:'<script>x</script>'},elementos,jornadas);
 assert.ok(!html.includes('SECRET')&&!html.includes('<script>')&&html.includes('&lt;script&gt;'));
 assert.ok(copiaEsencial({nombre:'Viaje'},elementos,jornadas,{incluyeLocalizadores:true}).includes('SECRET'));
});
test('valoración solo en actividades activas',()=>{
 assert.equal(validarValoracion(elementos[0],'buena'),'buena');
 assert.throws(()=>validarValoracion(elementos[2],'buena'));
 assert.throws(()=>validarValoracion(elementos[3],'buena'));
 assert.throws(()=>validarValoracion(elementos[0],'inventada'));
});

test('una actividad ya marcada como hecha no aparece como siguiente',()=>{
 const a=agendaHoy([{id:'h',titulo:'Hecha',estado:'hecho',fecha:'2026-01-03',hora:'10:00'},{id:'p',titulo:'Pendiente',fecha:'2026-01-03',hora:'11:00'}],[],'2026-01-03','09:00');
 assert.equal(a.siguiente.id,'p');
});

test('la copia solo incluye documentos seleccionados, no archivados, y marca antigüedad',()=>{
 const documentos=[{id:'d1',entidad:'documento',titulo:'PASE',contenido:'<script>malicioso</script>\nTexto',url:'https://example.test/privado'},{id:'d2',entidad:'documento',titulo:'SECRETO'},{id:'d3',entidad:'documento',estado:'archivado',titulo:'ARCHIVADO'}];
 const vacia=copiaEsencial({nombre:'Viaje'},elementos,jornadas,{documentos});assert.ok(!vacia.includes('PASE')&&!vacia.includes('privado'));
 const html=copiaEsencial({nombre:'Viaje'},elementos,jornadas,{documentos,idsDocumentos:['d1','d3'],ultimaConfirmacion:'2026-01-03 10:00'});
 assert.ok(html.includes('PASE')&&html.includes('&lt;script&gt;')&&html.includes('Referencia (requiere conexión)')&&html.includes('2026-01-03 10:00'));
 assert.ok(!html.includes('<script>')&&!html.includes('SECRETO')&&!html.includes('ARCHIVADO'));
});
