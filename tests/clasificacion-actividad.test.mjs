import test from 'node:test';
import assert from 'node:assert/strict';
import {TIPOS_ACTIVIDAD,claseRegistro,nombreActividad,grupoLogistica,medioTransporte,clasificacionValida,tituloAutomatico,tituloVisible,descripcionUnificada} from '../js/clasificacion-actividad.js';
import {htmlFichaRegistro} from '../js/vistas/editar-registro.js';
import {construirIntercambio,prepararPropuesta,FORMATO} from '../js/intercambio.js';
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

test('transportes y comidas guardan títulos automáticos y descripción única',()=>{
 const t={tipo:'transporte',claseActividad:'transporte',subtipoActividad:'avion',origen:'Madrid',destino:'Fuerteventura',titulo:'Título anterior'};
 assert.equal(tituloAutomatico(t),'Traslado de Madrid a Fuerteventura');
 assert.equal(tituloVisible(t),'Traslado de Madrid a Fuerteventura');
 assert.equal(tituloVisible({tipo:'transporte',medio:'avion',titulo:'T'}),'Avión');
 assert.equal(tituloAutomatico({tipo:'comida',subtipoActividad:'cena',modalidadActividad:'casa'}),'Cena en casa');
 assert.equal(tituloAutomatico({tipo:'comida',subtipoActividad:'cena',modalidadActividad:'restaurante'}),'Cena en restaurante');
 assert.equal(tituloAutomatico({tipo:'comida',subtipoActividad:'comida',modalidadActividad:'picnic'}),'Comida de picnic');
 assert.equal(tituloAutomatico({tipo:'comida',subtipoActividad:'cena'}),'');
 assert.equal(descripcionUnificada({descripcion:'Texto',notas:'Más detalle'}),'Texto\n\nMás detalle');
 assert.equal(descripcionUnificada({descripcion:'Texto\n\nMás detalle',notas:'Más detalle'}),'Texto\n\nMás detalle');
 const r=prepararLogistica({...t,entidad:'reserva',descripcion:'Texto',notas:'Más detalle'});
 assert.equal(r.titulo,'Traslado de Madrid a Fuerteventura');assert.equal(r.notas,null);assert.equal(r.descripcion,'Texto\n\nMás detalle');
});
test('ficha visual agrupa datos y no repite notas ni imprime valores vacíos',()=>{
 const e={id:'a',tipo:'transporte',medio:'avion',titulo:'T',fecha:'2027-01-07',hora:'11:35',ubicacion:'Madrid',reserva:'reservado',descripcion:'Detalle <seguro>',notas:'Más información',costeReal:null};
 const html=htmlFichaRegistro(e,e,{etapas:[],moneda:'EUR'});
 assert.match(html,/ficha-cabecera/);assert.match(html,/Avión/);assert.match(html,/ficha-hora/);
 assert.match(html,/Detalle &lt;seguro&gt;/);assert.match(html,/Más información/);assert.doesNotMatch(html,/Notas prácticas|Sin indicar|Coste real|Localizador/);
});
test('intercambio reclasifica reserva sin cambiar contratación ni enlaces, y genera título',()=>{
 const v={id:'v',nombre:'Viaje ficticio',etapas:[],fechaInicio:'2027-01-01',fechaFin:'2027-01-09'};
 const r={id:'r',entidad:'reserva',tipo:'transporte',titulo:'T',fecha:'2027-01-07',estado:'planificado',contratacion:'contratada',reserva:'reservado',localizador:'PRIVADO',medio:'avion',descripcion:'Texto',notas:'Nota'};
 const objetivo={tipo:'viaje',id:v.id};
 const {ticket,documento}=construirIntercambio(v,[r],[],objetivo,'prueba',{descripcion:true,ubicacion:true,notas:true});
 assert.equal(documento.contexto.actividades[0].medio,'avion');assert.ok(!JSON.stringify(documento).includes('PRIVADO'));
 const raw={formato:FORMATO,intercambioId:'prueba',viajeId:v.id,operaciones:[{idOperacion:'op',accion:'editar',tipo:'actividad',id:r.id,campos:{claseActividad:'transporte',subtipoActividad:'avion',origen:'Madrid',destino:'Fuerteventura',descripcion:'Texto\n\nNota',notas:null}}]};
 const [c]=prepararPropuesta(ticket,raw,v,[r]);
 assert.equal(c.despues.titulo,'Traslado de Madrid a Fuerteventura');assert.equal(c.despues.notas,null);assert.equal(c.reserva,true);
 assert.ok(!Object.hasOwn(c.despues,'contratacion'));assert.ok(!Object.hasOwn(c.despues,'localizador'));
 raw.operaciones[0].campos.tipo='comida';assert.throws(()=>prepararPropuesta(ticket,raw,v,[r]),/contratación/);
});
test('exporta viajes grandes sin ampliar el máximo de escrituras de una propuesta',()=>{
 const v={id:'v',nombre:'Viaje grande',etapas:[]};const filas=Array.from({length:200},(_,i)=>({id:'a'+i,tipo:'actividad',titulo:'Idea '+i,estado:'idea'}));
 const doc=construirIntercambio(v,filas,[],{tipo:'viaje',id:'v'},'grande',{descripcion:true,ubicacion:true,notas:true}).documento;
 assert.equal(doc.contexto.actividades.length,200);
});
