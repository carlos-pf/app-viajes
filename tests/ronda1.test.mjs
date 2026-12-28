import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {estadoViaje,leerPeriodo,nombrePeriodo,clavePlaneado,ordenarEtapas} from '../js/modelo.js';
import {franjaDesdeHora} from '../js/calculos.js';
import {imagenPortada} from '../js/destinos.js';
import {validarBorrador} from '../js/ia-borrador.js';
import {validarAmbitoIntercambio} from '../js/datos.js';
import {diasDelPlan} from '../js/vistas/viaje-plan.js';
import {tarjetaElemento} from '../js/ui.js';
import {validarBoceto} from '../js/importar.js';
import {REGIONES_ES,regionEtapa,regionesDeViaje} from '../js/regiones-es.js';
import {filaEtapa} from '../js/hojas.js';
import {indicadoresResumen,tarjetasResumen,pintar} from '../js/vistas/viaje-resumen.js';
import {resumenPorRegion} from '../js/vistas/mapa.js';
const root=new URL('../',import.meta.url);
test('todas las fronteras horarias exactas',()=>{for(const [h,f] of [['00:00','noche'],['05:59','noche'],['06:00','mañana'],['11:59','mañana'],['12:00','mediodía'],['14:59','mediodía'],['15:00','tarde'],['20:59','tarde'],['21:00','noche'],['23:59','noche'],['24:00',null]])assert.equal(franjaDesdeHora(h),f);});
test('estados aproximados y claves de orden sin inventar fecha real',()=>{
 assert.deepEqual(leerPeriodo('Otoño de 2028'),{anio:2028,temporada:'otono'});
 assert.equal(nombrePeriodo(2028,'semana-santa'),'Semana Santa de 2028');
 assert.equal(estadoViaje({periodoAproximado:'Verano de 2028'},'2027-01-01'),'proximo');
 assert.ok(clavePlaneado({periodoAproximado:'Invierno de 2028'})<clavePlaneado({periodoAproximado:'Verano de 2028'}));
 assert.deepEqual(ordenarEtapas([{id:'b',fechaInicio:'2028-03-01'},{id:'a',fechaInicio:'2028-01-01'}]).map(e=>e.id),['a','b']);
});
test('12 portadas regionales locales y portada sin accesos adicionales',()=>{
 const imagenes=new Set(['ES','AT','NO','FR','MA','JP','TH','IN','US','BR','ZA','AU'].map(p=>imagenPortada({paises:[p]})));
 assert.equal(imagenes.size,12);for(const img of imagenes)assert.ok(existsSync(new URL(img,root)));
 const html=readFileSync(new URL('vistas/inicio.html',root),'utf8');assert.equal((html.match(/<a /g)||[]).length,2);assert.ok(!html.includes('#/ajustes'));assert.ok(!html.includes('umbral-hoja'));
 const css=readFileSync(new URL('css/navegacion.css',root),'utf8');assert.ok(!css.includes('umbral-hoja'));assert.match(css,/umbral-salida \.inicio-foto/);assert.match(css,/atravesar-umbral/);
});
test('contexto de borradores y ámbito de intercambio no se pueden cruzar',()=>{
 const raw={tipo:'etapa',token:'a',datos:{nombre:'Kioto',pais:'JP',fechaInicio:'2028-04-01',fechaFin:'2028-04-02'}};
 assert.equal(validarBorrador(raw,'etapa','a').nombre,'Kioto');
 assert.throws(()=>validarBorrador(raw,'etapa','b'),/formulario/);
 assert.throws(()=>validarBorrador({...raw,datos:{...raw.datos,id:'otro'}},'etapa','a'),/permitidos/);
 assert.throws(()=>validarBorrador({...raw,datos:{...raw.datos,fechaFin:'2028-03-01'}},'etapa','a'),/invertidas/);
 assert.throws(()=>validarAmbitoIntercambio({ambito:{tipo:'etapa',id:'a'}},{tipo:'etapa',id:'b'}),/ámbito/);
});
test('calendario cronológico y días estimados sin fechas inventadas',()=>{
 const v={fechaInicio:'2028-04-01',fechaFin:'2028-04-03',etapas:[]};
 const dias=diasDelPlan(v,[{id:'j',orden:0,fecha:'2028-04-03',etapaIds:[]}],[]);
 assert.deepEqual(dias.map(x=>x.fecha),['2028-04-01','2028-04-02','2028-04-03']);
 assert.equal(diasDelPlan({etapas:[],duracionEstimada:3},[],[]).length,3);
 assert.ok(diasDelPlan({etapas:[],duracionEstimada:3},[],[]).every(x=>x.fecha===null));
});
test('tarjeta solo consulta y errores invertidos de importación',()=>{
 const html=tarjetaElemento({id:'a',titulo:'Paseo',tipo:'actividad',descripcion:'Larga descripción',hora:'15:00'},{});assert.match(html,/data-accion="ver"/);assert.ok(!html.includes('Larga descripción'));
 const raw={formato:'boceto-viaje',viaje:{nombre:'Prueba',fechaInicio:'2028-01-01',fechaFin:'2028-01-04'},etapas:[{nombre:'A',fechaInicio:'2028-01-03',fechaFin:'2028-01-02'}],elementos:[{titulo:'Paseo',tipo:'actividad',fecha:'2028-01-03',fechaFin:'2028-01-02'}]};
 assert.equal(validarBoceto(raw).avisos.filter(x=>x.tipo==='error').length,2);
});

test('19 comunidades y ciudades, siete fotos regionales y compatibilidad histórica',()=>{
 assert.equal(REGIONES_ES.length,19);
 assert.equal(new Set(REGIONES_ES.map(r=>r.codigo)).size,19);
 const imgs=new Set(REGIONES_ES.map(r=>imagenPortada({paises:['ES'],etapas:[{pais:'ES',ccaa:r.codigo}]})));
 assert.equal(imgs.size,7);for(const img of imgs){assert.ok(existsSync(new URL(img,root)));const b=readFileSync(new URL(img,root));assert.equal(b.toString('ascii',8,12),'WEBP');}
 assert.equal(imagenPortada({paises:['ES'],etapas:[]}),imagenPortada({paises:['ES'],etapas:[{pais:'ES'}]}));
 assert.equal(regionEtapa({pais:'FR',ccaa:'ES-AR'}),null);
 assert.equal(regionEtapa({pais:'ES',ccaa:'ES-ZZ'}),null);
 assert.equal(imagenPortada({paises:['FR'],etapas:[{pais:'FR',ccaa:'ES-AR'}]}),imagenPortada({paises:['FR']}));
 const etapas=[{pais:'ES',ccaa:'ES-CN',fechaInicio:'2028-04-04'},{pais:'ES',ccaa:'ES-IB',fechaInicio:'2028-04-01'},{pais:'ES',ccaa:'ES-AN'}];
 assert.equal(imagenPortada({paises:['FR','ES'],etapas}),'img/destino-es-baleares.webp');
 assert.match(filaEtapa({pais:'FR'}),/data-ccaa hidden/);assert.match(filaEtapa({pais:'FR'}),/name="et_ccaa" disabled/);
 assert.doesNotMatch(filaEtapa({pais:'ES'}),/data-ccaa hidden/);assert.match(filaEtapa({pais:'ES',ccaa:'ES-CN'}),/value="ES-CN" selected/);
});
test('resumen: cuenta atrás, duración inclusiva, gastos del grupo y alerta única',()=>{
 const v={id:'v',fechaInicio:'2028-04-04',fechaFin:'2028-04-08',viajeros:2,moneda:'EUR',presupuestoV1:{categorias:{Restaurantes:{estado:'parcial',importe:60,modo:'grupo'}}}};
 const els=[{id:'e',tipo:'alojamiento',estado:'planificado',costeReal:100,unidadCoste:'total',reserva:'por-reservar'},{id:'a',estado:'archivado',reserva:'por-reservar'},{id:'c',contratacion:'cancelada',estado:'descartado',reserva:'por-reservar'}];
 const x=indicadoresResumen(v,els,[],'2028-04-01');
 assert.deepEqual(x,{inicio:3,duracion:5,estimada:false,real:100,previsto:160,parcial:true,pendientes:1,errorPresupuesto:false});
 const html=tarjetasResumen(v,els,[],'2028-04-01');
 assert.ok(html.indexOf('días hasta el viaje')<html.indexOf('días de viaje'));
 assert.equal((html.match(/Gastos totales/g)||[]).length,1);assert.match(html,/Previsión parcial/);assert.match(html,/por reservar/);
 assert.doesNotMatch(tarjetasResumen(v,[],[],'2028-04-04'),/por reservar|hasta el viaje/);
 assert.equal(indicadoresResumen({...v,estadoManual:'cancelado'},els,[],'2028-04-01').inicio,null);
 const sin=indicadoresResumen({duracionEstimada:4,periodoAproximado:'Verano de 2028'},[],[],'2028-04-01');
 assert.equal(sin.inicio,null);assert.equal(sin.duracion,4);assert.ok(sin.estimada);assert.equal(sin.real,null);assert.equal(sin.previsto,null);
 assert.equal(indicadoresResumen(v,[{id:'x',tipo:'actividad',estado:'planificado',costeReal:0}],[],'2028-04-01').real,0);
 const cont={innerHTML:'',querySelector:()=>({})};pintar(cont,{viaje:{...v,etapas:[{nombre:'Tenerife',pais:'ES',ccaa:'ES-CN'}],notas:{clima:'Templado'}},elementos:els});
 assert.match(cont.innerHTML,/La ruta/);assert.match(cont.innerHTML,/Canarias/);assert.match(cont.innerHTML,/Notas prácticas/);assert.match(cont.innerHTML,/nota-icono/);assert.doesNotMatch(cont.innerHTML,/Dónde dormimos|Transporte y|>planes<|>ideas<|>etapas</);
});
test('regiones importadas solo dentro de España y recuerdos sin duplicados',()=>{
 const raw={tipo:'etapa',token:'t',datos:{pais:'ES',ccaa:'ES-CN',nombre:'Tenerife'}};
 assert.equal(validarBorrador(raw,'etapa','t').ccaa,'ES-CN');
 assert.throws(()=>validarBorrador({...raw,datos:{...raw.datos,pais:'PT'}},'etapa','t'),/comunidad autónoma/);
 assert.throws(()=>validarBorrador({...raw,datos:{...raw.datos,ccaa:'ES-ZZ'}},'etapa','t'),/comunidad autónoma/);
 const doc={formato:'boceto-viaje',viaje:{nombre:'Prueba',pais:'ES',fechaInicio:'2028-04-01',fechaFin:'2028-04-04'},etapas:[{nombre:'Canarias',pais:'ES',ccaa:'ES-CN'},{nombre:'Portugal',pais:'PT',ccaa:'ES-CN'}]};
 const r=validarBoceto(doc);assert.equal(r.viaje.etapas[0].ccaa,'ES-CN');assert.equal(r.viaje.etapas[1].ccaa,undefined);assert.ok(r.avisos.some(a=>a.msg.includes('comunidad autónoma')));
 const v={id:'a',estadoManual:'pasado',etapas:[{pais:'ES',ccaa:'ES-CN'},{pais:'ES',ccaa:'ES-CN'},{pais:'ES',ccaa:'ES-AR'},{pais:'ES'},{pais:'PT',ccaa:'ES-IB'}]};
 assert.equal(regionesDeViaje(v).length,2);
 const grupos=resumenPorRegion([v,{...v,id:'b',estadoManual:'cancelado'}]);
 assert.deepEqual(Object.keys(grupos).sort(),['ES-AR','ES-CN']);assert.equal(grupos['ES-CN'].viajes.length,1);assert.equal(grupos['ES-CN'].estado,'viajado');
});

test('edición y exportación son opciones independientes',async()=>{
 const {opcionesViaje}=await import('../js/vistas/viaje.js');
 assert.deepEqual(opcionesViaje().map(o=>o[0]),['editar','ia','borrar']);
 assert.deepEqual(opcionesViaje(true).map(o=>o[0]),['json','csv']);
 const html=readFileSync(new URL('vistas/viaje.html',root),'utf8');
 assert.match(html,/id="btnExportar" aria-label="Exportar viaje"/);
 assert.match(html,/id="btnMenu" aria-label="Editar viaje"/);
});

test('plan continuo: cada fecha enlaza con su jornada y el filtro se aplica a ambas partes',async()=>{
 const {pintar:plan,irADia}=await import('../js/vistas/viaje-plan.js');
 const viaje={id:'v',fechaInicio:'2028-04-01',fechaFin:'2028-04-03',etapas:[
  {id:'a',nombre:'Isla A',fechaInicio:'2028-04-01',fechaFin:'2028-04-02',color:'#123456'},
  {id:'b',nombre:'Isla B',fechaInicio:'2028-04-03',fechaFin:'2028-04-03',color:'#654321'}]};
 const ctx={viaje,jornadas:[{id:'j',orden:0,fecha:'2028-04-03',etapaIds:['b'],nombre:'Última jornada'}],elementos:[
 {id:'a1',tipo:'actividad',estado:'planificado',titulo:'Paseo',fecha:'2028-04-01',hora:'10:00'},
 {id:'b1',tipo:'actividad',estado:'planificado',titulo:'Museo',jornadaId:'j',fecha:'2028-04-02'},
 {id:'s',tipo:'actividad',estado:'sin-asignar',titulo:'Pendiente'}],filtros:{},modo:{activo:false}};
 const nodos=new Map(),eventos=[];let html='';
 const crear=(attr,val)=>({dataset:{[attr]:val},focus:o=>eventos.push(['focus',val,o]),scrollIntoView:o=>eventos.push(['scroll',val,o]),setAttribute(){},removeAttribute(){}});
 const cont={get innerHTML(){return html;},set innerHTML(s){html=s;nodos.clear();
  for(const [sel,key] of [['data-dia','dia'],['data-jornada','jornada'],['data-etapa','etapa']]){
   const arr=[...s.matchAll(new RegExp(sel+'="([^"]*)"','g'))].map(m=>crear(key,m[1]));nodos.set('['+sel+']',arr);
  }
  for(const id of ['irSinAsignar','crearSinAsignar','nuevaJornada','moverActividades'])nodos.set('#'+id,[{}]);
 },querySelector(s){return nodos.get(s)?.[0]||null;},querySelectorAll(s){return nodos.get(s)||[];}};
 let cerrar;ctx.pintar=()=>{cerrar?.();cerrar=plan(cont,ctx);};ctx.pintar();
 assert.doesNotMatch(html,/data-vista|diaElegido|Plan general|Día a día/);
 const fechas=cont.querySelectorAll('[data-dia]').map(x=>x.dataset.dia),jornadas=cont.querySelectorAll('[data-jornada]').map(x=>x.dataset.jornada);
 assert.deepEqual(fechas,['f:2028-04-01','f:2028-04-02','j:j']);assert.deepEqual(jornadas,fechas);
 assert.ok(html.indexOf('cal-mes')<html.indexOf('plan-dias'));assert.match(html,/Última jornada/);
 assert.equal((html.match(/data-id="b1"/g)||[]).length,1);assert.match(html,/Actividades sin asignar \(1\)/);
 const original=html;assert.equal(ctx.irDiaPlan('j:j','auto'),true);assert.equal(html,original);assert.equal(ctx.planSeleccion.id,'j');
 assert.deepEqual(eventos,[['focus','j:j',{preventScroll:true}],['scroll','j:j',{block:'start',behavior:'auto'}]]);
 assert.equal(irADia(cont,'ausente','auto'),false);
 cont.querySelectorAll('[data-etapa]').find(x=>x.dataset.etapa==='b').onclick();
 assert.deepEqual(cont.querySelectorAll('[data-dia]').map(x=>x.dataset.dia),['j:j']);
 assert.deepEqual(cont.querySelectorAll('[data-jornada]').map(x=>x.dataset.jornada),['j:j']);assert.doesNotMatch(html,/Paseo/);
 cerrar();
});

test('ChatGPT: una entrada reconoce cambios y bocetos sin cruzar ámbitos ni duplicar ideas',async()=>{
 const {interpretarRespuestaIA}=await import('../js/vistas/viaje-intercambio.js');
 const {prepararAltasBoceto}=await import('../js/importar.js');
 const ambito={tipo:'viaje',id:'v'},v={id:'v',fechaInicio:'2028-04-02',fechaFin:'2028-04-04',etapas:[{id:'a',nombre:'Isla A'}]};
 const raw={formato:'boceto-viaje',viaje:{nombre:'Prueba',fechaInicio:'2028-04-01',fechaFin:'2028-04-05'},etapas:[{clave:'a',nombre:'Isla A'},{clave:'b',nombre:'Isla B'}],elementos:[
 {titulo:'Ya existe',tipo:'actividad',estado:'idea'},
 {titulo:'Nueva',tipo:'actividad',estado:'planificado',fecha:'2028-04-03',etapa:'a'},
 {titulo:'Nueva',tipo:'actividad',estado:'planificado',fecha:'2028-04-03',etapa:'a'},
 {titulo:'Fuera',tipo:'actividad',estado:'planificado',fecha:'2028-04-01',etapa:'b'}
 ]};
 const previa=interpretarRespuestaIA(JSON.stringify(raw),ambito);
 assert.equal(previa.tipo,'boceto');
 const {filas,omitidos,avisos}=prepararAltasBoceto(previa.previa,v,[{titulo:'Ya existe',fecha:null}]);
 assert.equal(omitidos,2);assert.equal(filas.length,2);
 assert.equal(filas[0].etapaId,'a');assert.equal(filas[1].estado,'idea');assert.equal(filas[1].fecha,null);assert.equal(filas[1].etapaId,null);
 assert.ok(avisos.some(x=>x.includes('fuera de las fechas')));
 assert.throws(()=>interpretarRespuestaIA(JSON.stringify(raw),{tipo:'jornada',id:'j'}),/viaje completo/);
 assert.throws(()=>interpretarRespuestaIA('{"formato":"desconocido"}',ambito),/Formato no reconocido/);
 assert.throws(()=>interpretarRespuestaIA('{"operaciones":[]}',ambito),/Formato no reconocido/);
 assert.equal(interpretarRespuestaIA('{"formato":"viajes-cambios-v1","operaciones":[]}',ambito).tipo,'cambios');
 assert.throws(()=>prepararAltasBoceto({...previa.previa,avisos:[{tipo:'error'}]},v,[]),/Corrige/);
});
