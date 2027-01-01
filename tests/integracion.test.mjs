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
test('Logística conecta todos los botones de reserva y documentación, incluso sin registros',()=>{
 const nuevos=['transporte','alojamiento','coche','comida','entrada','otro'].map(newRes=>({dataset:{newRes}}));
 const otros=['documento'].map(nuevoLog=>({dataset:{nuevoLog}}));
 const importar={};
 // Un elemento DOM individual no implementa forEach; una lista sí es iterable.
 const grupos={'#logImportar':[importar],'[data-new-res]':nuevos,'[data-nuevo-log]':otros};
 const cont={
   innerHTML:'',
   querySelector:s=>grupos[s]?.[0]??null,
   querySelectorAll:s=>grupos[s]??[],
 };
 logistica(cont,{viaje:{id:'ficticio',etapas:[]},elementos:[],logistica:[]});
 for(const b of [importar,...nuevos,...otros])assert.equal(typeof b.onclick,'function');
 assert.match(cont.innerHTML,/Documentación/);
 assert.doesNotMatch(cont.innerHTML,/Preparativos/);
 assert.match(cont.innerHTML,/Restaurantes/);
});
test('Logística conecta edición de reservas nuevas, heredadas, documentos y preparativos',()=>{
 const nuevo={dataset:{newRes:'transporte'}},editar={dataset:{editRes:'r'}},editarLegado={};
 const card={dataset:{id:'l'},querySelector:()=>editarLegado};
 const editarDoc={dataset:{editLog:'d'}},editarPrep={dataset:{editLog:'p'}},toggle={dataset:{toggleLog:'p'}},archivo={dataset:{archLog:'d'}};
 const importar={};
 const grupos={'#logImportar':[importar],'[data-new-res]':[nuevo],'[data-edit-res]':[editar],'.logi[data-id]':[card],'[data-edit-log]':[editarDoc,editarPrep],'[data-toggle-log]':[toggle],'[data-arch-log]':[archivo]};
 const cont={innerHTML:'',querySelector:s=>grupos[s]?.[0]??null,querySelectorAll:s=>grupos[s]??[]};
 const r={...prepararLogistica({entidad:'reserva',titulo:'Hotel de prueba',tipo:'alojamiento'}),id:'r'};
 const l={id:'l',titulo:'Vuelo de prueba',tipo:'transporte',fecha:'2030-01-02'};
 const d={id:'d',entidad:'documento',titulo:'Documento de prueba',estado:'activo'};
 const p={id:'p',entidad:'preparativo',titulo:'Preparativo de prueba',estado:'pendiente'};
 logistica(cont,{viaje:{id:'ficticio',etapas:[],viajeros:2,moneda:'EUR'},elementos:[r,l],logistica:[d,p]});
 for(const b of [editar,editarLegado,editarDoc,editarPrep,toggle,archivo])assert.equal(typeof b.onclick,'function');
 for(const registro of [r,l,d,p])assert.ok(cont.innerHTML.includes(registro.titulo));
});
