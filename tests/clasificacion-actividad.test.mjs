import test from 'node:test';
import assert from 'node:assert/strict';
import {TIPOS_ACTIVIDAD,claseRegistro,nombreActividad,grupoLogistica,medioTransporte,clasificacionValida} from '../js/clasificacion-actividad.js';
import {iconoElemento} from '../js/iconos.js';
import {alojamientosPorEtapa} from '../js/vistas/viaje-resumen.js';
import {prepararLogistica,fuentesCoste} from '../js/logistica.js';
import {validarBorrador} from '../js/ia-borrador.js';
test('todos los selectores comparten definiciones e iconos; tour único',()=>{
 assert.equal(TIPOS_ACTIVIDAD.length,8);
 for(const t of TIPOS_ACTIVIDAD)for(const o of [t,...t.sub,...(t.mod||[])])assert.ok(o.icono&&o.nombre);
 assert.deepEqual(TIPOS_ACTIVIDAD.find(t=>t.id==='visita').mod.map(s=>s.id),['libre','guiado']);
});
test('título e icono según clasificación, sin inventar destinos',()=>{
 const t={tipo:'transporte',claseActividad:'transporte',subtipoActividad:'ferry',origen:'Tenerife',destino:'La Gomera'};
 assert.equal(nombreActividad(t),'Traslado de Tenerife a La Gomera');
 assert.equal(iconoElemento(t),'barco');
 assert.equal(nombreActividad({...t,destino:''}),'');
 assert.equal(nombreActividad({tipo:'comida',claseActividad:'comida',subtipoActividad:'cena',modalidadActividad:'restaurante',nombreLugar:'Restaurante de ejemplo'}),'Cena en Restaurante de ejemplo');
 assert.equal(nombreActividad({claseActividad:'visita',subtipoActividad:'pueblo',modalidadActividad:'guiado',nombreLugar:'Lisboa'}),'Tour guiado por Lisboa');
});
test('logística incluye contratación, no desplazamientos en coche ni comidas libres',()=>{
 for(const medio of ['avion','ferry','tren','bus','taxi','otros']) assert.equal(grupoLogistica({tipo:'transporte',claseActividad:'transporte',subtipoActividad:medio}),'transporte');
 assert.equal(grupoLogistica({tipo:'transporte',claseActividad:'transporte',subtipoActividad:'coche'}),null);
 assert.equal(grupoLogistica({tipo:'transporte',titulo:'Traslado a El Cotillo'}),null);
 assert.equal(grupoLogistica({tipo:'transporte',titulo:'Ferry a La Gomera'}),'transporte');
 assert.equal(grupoLogistica({tipo:'transporte',titulo:'Traslado antiguo',reserva:'reservado'}),'transporte');
 assert.equal(grupoLogistica({tipo:'coche',titulo:'Alquiler'}),'coche');
 assert.equal(grupoLogistica({tipo:'comida',reserva:'por-reservar'}),'comida');
 assert.equal(grupoLogistica({tipo:'comida',reserva:'reservado'}),'comida');
 assert.equal(grupoLogistica({tipo:'comida'}),null);
 assert.equal(grupoLogistica({tipo:'comida',estado:'descartado',reserva:'reservado'}),null);
 assert.equal(medioTransporte({tipo:'transporte',medio:'coche de alquiler'}),'coche');
 assert.equal(medioTransporte({tipo:'transporte',medio:'otros'}),'otros');
});
test('varios alojamientos por etapa son referencias únicas, sin costes duplicados',()=>{
 const v={etapas:[{id:'a',fechaInicio:'2027-01-01',fechaFin:'2027-01-05'},{id:'b',fechaInicio:'2027-01-05',fechaFin:'2027-01-07'}]};
 const a={id:'h',tipo:'alojamiento',fecha:'2027-01-01',fechaFin:'2027-01-03',costeReal:100};
 const b={id:'i',...prepararLogistica({entidad:'reserva',tipo:'alojamiento',titulo:'Hotel',tipoAlojamiento:'hotel',etapaIds:['a'],fecha:'2027-01-03',fechaFin:'2027-01-05',costeReal:50})};
 const g=alojamientosPorEtapa(v,[a,b]);
 assert.deepEqual(g[0].alojamientos.map(x=>x.id),['h','i']);
 assert.equal(g[1].alojamientos.length,0);
 assert.equal(fuentesCoste([a,b],'costeReal').length,2);
 assert.equal(b.tipoAlojamiento,'hotel');
});
test('borrador IA compatible con legado y rechaza combinación incoherente',()=>{
 const datos={titulo:'Traslado',tipo:'transporte',claseActividad:'transporte',subtipoActividad:'ferry',origen:'A',destino:'B'};
 assert.equal(clasificacionValida(datos),true);
 assert.equal(validarBorrador({tipo:'actividad',token:'t',datos},'actividad','t'),datos);
 assert.throws(()=>validarBorrador({tipo:'actividad',token:'t',datos:{...datos,subtipoActividad:'cena'}},'actividad','t'));
 assert.equal(claseRegistro({tipo:'actividad',titulo:'Surf en Corralejo'}),'deporte');
});
