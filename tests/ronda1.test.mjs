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
 const html=readFileSync(new URL('vistas/inicio.html',root),'utf8');assert.equal((html.match(/<a /g)||[]).length,2);assert.ok(!html.includes('#/ajustes'));assert.match(html,/umbral-hoja--izq/);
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
