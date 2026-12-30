import test from 'node:test';
import assert from 'node:assert/strict';
import {enlacesHtml,claseEnlace,urlMapa} from '../js/ui.js';
import {editorEnlacesHtml,prepararEnlaceFormulario,leerEditorEnlaces,montarEditorEnlaces} from '../js/enlaces-form.js';

const parking={etiqueta:'Parking',url:'https://maps.app.goo.gl/parking-test',clase:'mapa'};
const ruta={etiqueta:'Ruta a pie',url:'https://maps.app.goo.gl/ruta-test',clase:'mapa'};
const web={etiqueta:'Información',url:'https://example.com/info?a=1&b=2',clase:'web'};
const actividad={id:'a',tipo:'actividad',titulo:'Paseo',ubicacion:'Playa de prueba',enlaces:[parking,ruta,web]};

test('se muestran todos los enlaces guardados, conservando nombre y destino, y Cómo llegar busca el lugar',()=>{
 const html=enlacesHtml(actividad,{});
 assert.equal((html.match(/<a /g)||[]).length,4);
 for(const l of [parking,ruta,web])assert.ok(html.includes(l.etiqueta));
 assert.ok(html.includes('href="'+parking.url+'"'));
 assert.ok(html.includes('href="'+ruta.url+'"'));
 assert.ok(html.includes('https://example.com/info?a=1&amp;b=2'));
 assert.match(html,/query=Playa%20de%20prueba/);
 assert.equal(urlMapa(actividad,{}),parking.url);
 assert.match(html,/Cómo llegar/);
 const sinAutomatico=enlacesHtml(actividad,{}, {conMapa:false});
 assert.equal((sinAutomatico.match(/<a /g)||[]).length,3);
 assert.doesNotMatch(sinAutomatico,/Cómo llegar/);
});

test('enlaces de mapa de transporte o sin dirección no se ocultan ni duplican; la búsqueda automática se conserva sin mapa',()=>{
 for(const a of [{...actividad,tipo:'transporte'},{...actividad,ubicacion:null}]){
  const html=enlacesHtml(a,{});
  assert.equal((html.match(/<a /g)||[]).length,3);
  assert.match(html,/Parking/);assert.match(html,/Ruta a pie/);
 }
 assert.match(enlacesHtml({...actividad,enlaces:[]},{}),/Cómo llegar/);
 const url='https://www.google.com/maps/search/?api=1&query=Playa%20de%20prueba';
 const html=enlacesHtml({...actividad,enlaces:[{etiqueta:'Mi destino',url,clase:'mapa'}]},{});
 assert.equal((html.match(/<a /g)||[]).length,1);assert.match(html,/Mi destino/);
});

test('el editor conserva los enlaces existentes, permite nombres opcionales y rechaza direcciones inseguras',()=>{
 const html=editorEnlacesHtml([parking,ruta,web]);
 assert.equal((html.match(/data-enlace-fila data-clase=/g)||[]).length,3);
 assert.match(html,/value="Parking"/);assert.match(html,/value="Ruta a pie"/);
 assert.ok(html.includes('value="'+parking.url+'"'));
 assert.match(html,/value="https:\/\/example.com\/info\?a=1&amp;b=2"/);
 assert.match(html,/Añadir enlace/);assert.match(html,/type="button".*data-enlace-quitar/);
 assert.deepEqual(prepararEnlaceFormulario(' Parking ',parking.url),parking);
 assert.deepEqual(prepararEnlaceFormulario('Ruta a pie',ruta.url),ruta);
 assert.deepEqual(prepararEnlaceFormulario('','https://example.com'),{etiqueta:'Enlace',url:'https://example.com',clase:'web'});
 assert.equal(prepararEnlaceFormulario('',''),null);
 for(const url of ['', 'not a URL','javascript:alert(1)','https://user:pass@example.com','file:///tmp/test'])
  assert.throws(()=>prepararEnlaceFormulario('Nombre',url),/URL válida/);
 for(const url of [parking.url,'https://www.google.es/maps/place/Example','https://maps.google.com/?q=test','https://goo.gl/maps/example'])
  assert.equal(claseEnlace(url),'mapa');
 assert.equal(claseEnlace('https://example.com'), 'web');
});

test('se escapan las etiquetas y se omiten las URL inseguras, también en enlaces antiguos',()=>{
 const html=enlacesHtml({...actividad,enlaces:[{etiqueta:'<script>"',url:'https://example.com',clase:'web'},{etiqueta:'Malicioso',url:'javascript:alert(1)',clase:'mapa'}]},{});
 assert.match(html,/&lt;script&gt;&quot;/);assert.doesNotMatch(html,/javascript:|Malicioso|<script>/);
 assert.doesNotMatch(editorEnlacesHtml([{etiqueta:'"><img src=x>',url:'https://example.com/'}]),/<img src=x>/);
});

function fila(nombre,url){
 const error={hidden:true,textContent:''};
 const input={value:url,atributos:{},setAttribute(k,v){this.atributos[k]=v;},removeAttribute(k){delete this.atributos[k];},focus(){this.enfocado=true;}};
 const nodos={'[data-enlace-nombre]':{value:nombre},'[data-enlace-url]':input,'[data-enlace-error]':error};
 return {querySelector:s=>nodos[s],input,error,removed:false,remove(){this.removed=true;}};
}

test('leer el editor con dos mapas, añadir, quitar y guardar: no pierde filas ni guarda si hay error',()=>{
 const filas=[fila(parking.etiqueta,parking.url),fila(ruta.etiqueta,ruta.url)];
 const eventos={};
 const lista={get lastElementChild(){return filas.at(-1);},insertAdjacentHTML(pos,html){assert.equal(pos,'beforeend');assert.match(html,/data-enlace-url/);filas.push(fila('',''));},addEventListener(k,f){eventos[k]=f;}};
 const anadir={focus(){this.enfocado=true;}};
 const editor={querySelector:s=>s==='[data-enlaces-lista]'?lista:anadir,querySelectorAll:()=>filas.filter(f=>!f.removed)};
 assert.equal(montarEditorEnlaces({querySelector:()=>editor}),editor);
 assert.deepEqual(leerEditorEnlaces(editor),[parking,ruta]);
 anadir.onclick();assert.equal(filas.length,3);assert.ok(filas[2].input.enfocado);
 assert.deepEqual(leerEditorEnlaces(editor),[parking,ruta]); // Fila vacía no se guarda.
 filas[2].input.value='mal';
 assert.equal(leerEditorEnlaces(editor),null);assert.equal(filas[2].error.hidden,false);assert.equal(filas[2].input.atributos['aria-invalid'],'true');
 filas[2].input.value='https://example.com';
 eventos.input({target:{closest:()=>filas[2]}});
 assert.equal(filas[2].error.hidden,true);
 assert.equal(leerEditorEnlaces(editor).length,3);
 eventos.click({target:{closest:()=>({closest:()=>filas[1]})}});
 assert.ok(anadir.enfocado);
 assert.deepEqual(leerEditorEnlaces(editor),[parking,{etiqueta:'Enlace',url:'https://example.com',clase:'web'}]);
});

test('persistencia local de enlaces: guardar y volver a abrir mantiene las dos URL y sus nombres',async()=>{
 const datos=await import('../js/datos.js');
 const original=globalThis.localStorage;
 const memoria=new Map();
 globalThis.localStorage={getItem:k=>memoria.get(k)??null,setItem:(k,v)=>memoria.set(k,v),removeItem:k=>memoria.delete(k)};
 try {
  await datos.saveElemento('viaje-ficticio',actividad);
  const registros=await datos.getElementos('viaje-ficticio');
  assert.deepEqual(registros[0].enlaces,[parking,ruta,web]);
  const editor=editorEnlacesHtml(registros[0].enlaces);
  assert.match(editor,/Ruta a pie/);
  const ficha=enlacesHtml(registros[0],{});
  assert.ok(ficha.includes(parking.url));assert.ok(ficha.includes(ruta.url));
 } finally {globalThis.localStorage=original;}
});

test('categorías sugeridas, nombre personalizado y enlaces antiguos',()=>{
 const l=prepararEnlaceFormulario('Parking norte',parking.url,'como-llegar');
 assert.deepEqual(l,{...parking,etiqueta:'Parking norte',categoria:'como-llegar'});
 assert.equal(prepararEnlaceFormulario('Ruta andando','','ruta-andando'),null);
 const html=editorEnlacesHtml([l,ruta,web]);
 for(const nombre of ['Cómo llegar','Ruta andando','Información general','Otros'])assert.ok(html.includes(nombre));
 assert.match(html,/value="como-llegar" selected/);
 assert.match(enlacesHtml({...actividad,enlaces:[{...ruta,categoria:'ruta-andando'}]},{}),/Ruta a pie/);
});
