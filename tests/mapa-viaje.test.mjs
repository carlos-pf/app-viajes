import test from 'node:test';
import assert from 'node:assert/strict';
import {coordenadasEnlace,coordenadasLugar,lugaresViaje} from '../js/geo.js';
import {agruparPuntos,limitesPuntos} from '../js/mapa-interactivo.js';
import {prepararEnlacesInteres,enlacesInteresLegibles} from '../js/enlaces-interes.js';
import {bloqueEnlacesInteres} from '../js/vistas/enlaces-interes.js';
import {revisionDe} from '../js/modelo.js';
import * as datos from '../js/datos.js';

const link=(v,categoria)=>({url:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(v),categoria});
test('solo coordenadas explícitas, no vistas de cámara ni búsquedas por texto, rutas o sitios de terceros',()=>{
 assert.deepEqual(coordenadasEnlace(link('28.1,-17.2').url),{lat:28.1,lng:-17.2});
 for(const u of ['https://maps.app.goo.gl/example','https://www.google.com/maps/@28,-17,12z','https://www.google.com/maps/dir/?destination=28,-17','https://evil.example/maps?q=28,-17','https://www.google.com/maps?q=91,20','https://www.google.com/maps?q=Caldera','https://usuario@www.google.com/maps?q=1,2'])assert.equal(coordenadasEnlace(u),null,u);
 assert.deepEqual(coordenadasLugar({lat:3,lng:4,enlaces:[link('1,2')]}),{coordenadas:{lat:3,lng:4},origen:'guardadas'});
 assert.deepEqual(coordenadasLugar({enlaces:[link('1,2','como-llegar')]}),{coordenadas:{lat:1,lng:2},origen:'enlace'});
 assert.equal(coordenadasLugar({enlaces:[link('1,2'),link('3,4')]}).coordenadas,null);
 assert.equal(coordenadasLugar({enlaces:[link('1,2','ruta-andando')]}).coordenadas,null);
 assert.equal(coordenadasLugar({lat:null,lng:null,enlaces:[link('1,2')]}).coordenadas,null);
});
test('filtro de día incluye alojamientos y coches durante la estancia y conserva la reserva original',()=>{
 const es=[{id:'hotel',entidad:'reserva',tipo:'alojamiento',fecha:'2030-01-01',fechaFin:'2030-01-04',titulo:'Hotel',contratacion:'contratada',lat:28,lng:-17,etapaId:'norte'},{id:'coche',tipo:'coche',fecha:'2030-01-01',fechaFin:'2030-01-04',titulo:'Coche',etapaId:'norte'},{id:'ruta',tipo:'actividad',fecha:'2030-01-02',titulo:'Ruta',lat:28,lng:-17,etapaId:'norte'},{id:'cancelada',tipo:'alojamiento',entidad:'reserva',contratacion:'cancelada',titulo:'Cancelada',fecha:'2030-01-02'},{id:'entrada',entidad:'evento-reserva',titulo:'Entrada',fecha:'2030-01-02'}];
 assert.equal(lugaresViaje(es,[],{jornada:'f:2030-01-02'}).length,3);
 assert.deepEqual(lugaresViaje(es,[],{jornada:'f:2030-01-02',tipo:'alojamiento',clase:'reservas'}).map(x=>x.id),['hotel']);
 assert.equal(lugaresViaje(es,[],{etapa:'sur'}).length,0);
 assert.equal(lugaresViaje(es,[{id:'j',fecha:'2030-01-02'}],{jornada:'j:j'}).length,3);
 assert.equal(lugaresViaje(es,[],{jornada:'f:2030-01-05'}).length,0);
});
test('agrupa lugares coincidentes sin ocultar registros; el encuadre cubre el antimeridiano',()=>{
 const p=(id,lat,lng)=>({id,coordenadas:{lat,lng}});
 assert.equal(agruparPuntos([p('a',1,2),p('b',1,2),p('c',1,3),{id:'d'}]).length,2);
 assert.deepEqual(agruparPuntos([p('a',1,2),p('b',1,2)])[0].map(x=>x.id),['a','b']);
 assert.deepEqual(limitesPuntos([p('a',10,179),p('b',12,-179)]),[[179,10],[181,12]]);
 assert.deepEqual(limitesPuntos([p('a',28,-17)]),[[-17,28],[-17,28]]);
 assert.deepEqual(limitesPuntos([p('a',90,0)]),[[0,85],[0,85]]);
 assert.equal(limitesPuntos([]),null);
});
test('los enlaces generales se validan y deduplican sin tocar los de actividad',()=>{
 const enlaces=prepararEnlacesInteres([{etiqueta:' Tiempo ',url:'https://example.com'},{etiqueta:'Duplicado',url:'https://example.com/'},{etiqueta:'',url:''}]);
 assert.deepEqual(enlaces,[{etiqueta:'Tiempo',url:'https://example.com/'}]);
 assert.throws(()=>prepararEnlacesInteres([{url:'javascript:alert(1)'}]));
 assert.throws(()=>prepararEnlacesInteres([{url:'https://a:b@example.com/'}]));
 assert.deepEqual(enlacesInteresLegibles({}),[]);
 const html=bloqueEnlacesInteres({enlacesInteres:[{url:'https://example.com',etiqueta:'<img onerror=alert(1)>'},{url:'javascript:alert(1)'}]});
 assert.ok(html.includes('&lt;img'));assert.ok(!html.includes('href="javascript:'));
});
test('guardar una ubicación o enlaces generales edita solo campos propios y rechaza revisiones antiguas y borrados',async()=>{
 const mem=new Map();globalThis.localStorage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
 await datos.crearViajeCompleto({id:'demo-mapa',nombre:'Ficticio',etapas:[]},[{id:'hotel',entidad:'reserva',tipo:'alojamiento',titulo:'Hotel ficticio',contratacion:'contratada',fecha:'2030-01-01',localizador:'solo-ficticio',costeReal:100,enlaces:[link('Hotel ficticio')]}]);
 const v=await datos.getViaje('demo-mapa'),prev=(await datos.getElementos(v.id))[0];
 await datos.actualizarCoordenadas(v.id,prev.id,28,-17,revisionDe(prev));
 const e=(await datos.getElementos(v.id))[0];
 assert.equal(e.lat,28);assert.equal(e.lng,-17);assert.equal(e.localizador,prev.localizador);assert.deepEqual(e.enlaces,prev.enlaces);assert.equal(e.costeReal,100);assert.equal(e.contratacion,'contratada');
 await assert.rejects(datos.actualizarCoordenadas(v.id,e.id,1,2,revisionDe(prev)),/ha cambiado/);
 await datos.actualizarCoordenadas(v.id,e.id,null,null,revisionDe(e));
 assert.equal((await datos.getElementos(v.id))[0].lat,null);
 await datos.actualizarViajeParcial(v.id,{enlacesInteres:[{etiqueta:'Tiempo',url:'https://example.com/'}]},revisionDe(v));
 assert.equal((await datos.getViaje(v.id)).enlacesInteres.length,1);
 assert.deepEqual((await datos.getElementos(v.id))[0].enlaces,prev.enlaces);
 await datos.deleteElemento(v.id,e.id);
 await assert.rejects(datos.actualizarCoordenadas(v.id,e.id,1,2,revisionDe(e)),/ha cambiado/);
});
import {fechaPronosticable,urlPronostico,leerPronostico,consultarPronostico,estadoTiempo} from '../js/meteorologia.js';
test('meteorología: horizonte limitado, URL transmite solo fechas, coordenadas y variables; respeta nulos',()=>{
 const fecha='2030-01-15',hoy='2030-01-01',p={lat:28,lng:-17,titulo:'Privado'};
 assert.equal(fechaPronosticable(fecha,hoy),true);
 assert.equal(fechaPronosticable('2030-01-16',hoy),true);
 assert.equal(fechaPronosticable('2030-01-17',hoy),false);
 assert.equal(fechaPronosticable('2029-12-31',hoy),false);
 const u=new URL(urlPronostico(p,fecha));assert.equal(u.hostname,'api.open-meteo.com');assert.ok(!u.href.includes('Privado'));
 assert.throws(()=>urlPronostico({lat:100,lng:1},fecha));
 const r=leerPronostico({daily:{time:[fecha],weather_code:[0],temperature_2m_max:[22]}},fecha);
 assert.equal(r.datos.weather_code,0);assert.equal(r.datos.temperature_2m_min,null);assert.equal(estadoTiempo(0),'Despejado');
 assert.throws(()=>leerPronostico({daily:{time:[fecha]}},fecha),/datos válidos/);
 const m=leerPronostico({hourly:{time:[fecha+'T09:00'],wave_height:[1.2],wave_period:[9],wave_direction:[270]}},fecha,true,'09:30');
 assert.equal(m.datos.wave_height,1.2);
});
test('consulta meteorológica voluntaria, reutilización en memoria y respuesta anterior si falla la actualización',async()=>{
 const p={lat:29,lng:-17},fecha='2030-01-02',hoy='2030-01-01';let llamadas=0;
 const fetcher=async(url,op)=>{llamadas++;assert.equal(op.credentials,'omit');assert.equal(op.referrerPolicy,'no-referrer');return {ok:true,json:async()=>({daily:{time:[fecha],weather_code:[1]}})}};
 const a=await consultarPronostico(p,fecha,{hoy,fetcher});assert.equal(a.datos.weather_code,1);assert.equal(a.antiguo,false);
 await consultarPronostico(p,fecha,{hoy,fetcher});assert.equal(llamadas,1);
 const b=await consultarPronostico(p,fecha,{hoy,forzar:true,fetcher:async()=>{throw Error('offline');}});assert.equal(b.antiguo,true);assert.equal(b.consultado,a.consultado);
 await assert.rejects(consultarPronostico(p,'2030-02-01',{hoy,fetcher}),/15 días/);
 assert.equal(llamadas,1);
});
import {construirIntercambio,prepararPropuesta,prepararImportacionLibre} from '../js/intercambio.js';
import {validarBoceto} from '../js/importar.js';
test('los cambios IA admiten coordenadas juntas y no alteran campos omitidos, también en reservas',()=>{
 const viaje={id:'v-geo',nombre:'Viaje ficticio',etapas:[],fechaInicio:'2030-01-01',fechaFin:'2030-01-03'};
 const hotel={id:'h',titulo:'Hotel',tipo:'alojamiento',entidad:'reserva',estado:'planificado',contratacion:'contratada',fecha:'2030-01-01',localizador:'ficticio'};
 const {ticket,documento}=construirIntercambio(viaje,[hotel],[],{tipo:'actividad',id:'h'},'demog',{ubicacion:true});
 assert.ok(documento.restricciones.camposPermitidos.actividad.includes('lat'));
 assert.equal(documento.contexto.actividades[0].lat,null);
 const proponer=campos=>({formato:'viajes-cambios-v1',viajeId:viaje.id,intercambioId:'demog',operaciones:[{idOperacion:'op1',accion:'editar',tipo:'actividad',id:'h',campos}]});
 const c=prepararPropuesta(ticket,proponer({lat:28,lng:-17}),viaje,[hotel])[0];
 assert.deepEqual(c.despues,{lat:28,lng:-17});assert.equal(c.reserva,true);
 assert.throws(()=>prepararPropuesta(ticket,proponer({lat:28}),viaje,[hotel]),/juntas/);
 assert.throws(()=>prepararPropuesta(ticket,proponer({lat:91,lng:0}),viaje,[hotel]),/no válido/);
 assert.throws(()=>prepararPropuesta(ticket,proponer({lat:null,lng:0}),viaje,[hotel]),/juntas/);
 assert.deepEqual(prepararImportacionLibre(viaje,[hotel],proponer({lat:28,lng:-17}),'otro').cambios[0].despues,{lat:28,lng:-17});
 const sin=construirIntercambio(viaje,[hotel],[],{tipo:'actividad',id:'h'},'demog',{}).ticket;
 assert.throws(()=>prepararPropuesta(sin,proponer({lat:28,lng:-17}),viaje,[hotel]),/no permitido/);
});
test('boceto nuevo conserva coordenadas válidas y avisa si faltan o son inválidas',()=>{
 const b={formato:'boceto-viaje',version:1,viaje:{nombre:'Prueba',fechaInicio:'2030-01-01',fechaFin:'2030-01-02',pais:'ES'},etapas:[],elementos:[{tipo:'actividad',titulo:'A',lat:28,lng:-17},{tipo:'actividad',titulo:'B',lat:95,lng:0},{tipo:'actividad',titulo:'C'}]};
 const r=validarBoceto(b);
 assert.equal(r.elementos[0].lng,-17);
 assert.equal(r.elementos[1].lat,undefined);
 assert.equal(r.elementos[2].lat,undefined);
 assert.ok(r.avisos.some(a=>a.msg.includes('coordenadas')));
});

import {urlDias,leerDias,avisoDia,diasEstancia,consultarDias,buscarLocalidades} from '../js/meteorologia.js';
import {referenciasTiempo} from '../js/vistas/tiempo-resumen.js';
import {leerMapaConfig,guardarMapaConfig} from '../js/mapa-config.js';
import {iconoMapa} from '../js/iconos.js';
test('previsión de 15 fechas, estancia inclusive, sin datos inventados y alertas orientativas',()=>{
 const u=new URL(urlDias({lat:28,lng:-17,titulo:'privado'}));assert.equal(u.searchParams.get('forecast_days'),'15');assert.ok(!u.toString().includes('privado'));
 const dias=leerDias({daily:{time:['2030-01-01','2030-01-02','2030-01-03'],weather_code:[0,65,95],precipitation_sum:[null,21,3]}});
 assert.equal(dias[0].datos.temperature_2m_max,null);assert.equal(avisoDia(dias[0].datos),null);assert.match(avisoDia(dias[1].datos),/intensos/);assert.match(avisoDia(dias[2].datos),/tormenta/);assert.match(avisoDia({weather_code:3,precipitation_sum:20}),/20 mm/);
 assert.equal(diasEstancia(dias,{fechaInicio:'2030-01-02',fechaFin:'2030-01-02'}).length,1);assert.equal(diasEstancia(dias,{fechaInicio:'2030-01-02'},true).length,3);
});
test('deduplica previsión simultánea, busca localidades con coordenadas válidas y elige referencias por etapa',async()=>{
 let llamadas=0;const fetcher=async()=>{llamadas++;return {ok:true,json:async()=>({daily:{time:['2030-01-01'],weather_code:[0]}})}};
 await Promise.all([consultarDias({lat:1,lng:2},{fetcher}),consultarDias({lat:1,lng:2},{fetcher})]);assert.equal(llamadas,1);
 const res=await buscarLocalidades('Ciudad',{fetcher:async()=>({ok:true,json:async()=>({results:[{name:'Ciudad',latitude:1,longitude:2},{name:'Error',latitude:999,longitude:2}]})})});assert.equal(res.length,1);
 const e={id:'a'},ctx={viaje:{ubicacionesTiempo:[{etapaId:'a',nombre:'Ciudad',lat:1,lng:2}]},jornadas:[],elementos:[{id:'h',titulo:'Hotel',tipo:'alojamiento',etapaId:'a',lat:3,lng:4},{id:'b',titulo:'Otro',tipo:'actividad',etapaId:'b',lat:5,lng:6}]};assert.deepEqual(referenciasTiempo(ctx,e).map(p=>p.nombre),['Ciudad','Hotel']);
});
test('Google Maps no tiene proveedor alternativo ni clave por defecto; configuración local e iconos reactivos',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};assert.equal(leerMapaConfig(storage),null);assert.throws(()=>guardarMapaConfig('fake','DEMO_MAP_ID',storage));guardarMapaConfig('clave_ficticia_de_prueba_123','mapa-ficticio',storage);assert.equal(leerMapaConfig(storage).mapId,'mapa-ficticio');guardarMapaConfig('','',storage);assert.equal(leerMapaConfig(storage),null);
 assert.equal(iconoMapa({tipo:'actividad',titulo:'Surf en el norte'}),'ola');assert.equal(iconoMapa({tipo:'actividad',categoria:'senderismo'}),'montana');assert.equal(iconoMapa({tipo:'alojamiento',titulo:'Surf Hotel'}),'cama');assert.equal(iconoMapa({tipo:'comida'}),'cubiertos');
});
