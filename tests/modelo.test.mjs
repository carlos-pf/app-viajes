import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoViaje, ordenarViajes, fechaIsoValida, prepararJornada, separarElementos, revisionDe, cambiosViaje } from '../js/modelo.js';
import * as datos from '../js/datos.js';
import { diasEntre, diasPara, clasificarViaje } from '../js/calculos.js';
import { montar as montarViajes } from '../js/vistas/viajes.js';
import { pintarNavegacion, guardarMovimiento, preferenciaMovimiento, movimientoReducido } from '../js/navegacion.js';
import { montar as montarAjustes } from '../js/vistas/ajustes.js';
import { montar as montarInicio } from '../js/vistas/inicio.js';

// No conectar a Firebase. El almacenamiento es exclusivamente sintético en memoria.
const memory = new Map();
globalThis.localStorage = { getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k) };
const fecha = {fechaInicio:'2030-05-01',fechaFin:'2030-05-03'};
test('fechas exactas prevalecen; cancelación explícita se conserva',()=>{
  assert.equal(estadoViaje({...fecha,tipo:'fechas'},'2030-04-30'),'proximo');
  assert.equal(estadoViaje({...fecha,confirmado:true},'2030-05-01'),'actual');
  assert.equal(estadoViaje({...fecha,confirmado:true},'2030-05-04'),'pasado');
  assert.equal(estadoViaje({...fecha,confirmado:false},'2030-05-04'),'pasado');
  assert.equal(estadoViaje({...fecha,confirmado:true,estadoManual:'cancelado'},'2030-05-04'),'cancelado');
  assert.equal(estadoViaje({...fecha,confirmado:true,estadoManual:'deseo'},'2030-05-04'),'pasado');
  assert.equal(estadoViaje({...fecha,confirmado:true,estadoManual:null},'2030-05-04'),'pasado');
  assert.equal(estadoViaje({nombre:'Solo nombre'},'2030-05-04'),'deseo');
});
test('fechas ausentes, parciales, inválidas y ordenaciones no ocultan viajes',()=>{
  assert.equal(fechaIsoValida('2026-02-31'),false);
  assert.equal(fechaIsoValida('2028-02-29'),true);
  assert.equal(diasPara(null),null);
  assert.deepEqual(diasEntre('2026-02-31','2026-03-05'),[]);
  const registros=[{id:'a',nombre:'Idea'}, {id:'b',fechaInicio:null,nombre:'B'}, {id:'c',...fecha,nombre:'C'}];
  assert.deepEqual(ordenarViajes(registros).map(v=>v.id),['c','b','a']);
  assert.ok(!('fechaInicio' in registros[0]),'el adaptador no modifica el objeto original');
});
test('jornada relativa y multietapa; separación de registros heredados',()=>{
  const jornada=prepararJornada({id:'j-1',orden:0,etapaIds:['etapa-a','etapa-b','etapa-a']});
  assert.equal(jornada.fecha,null); assert.deepEqual(jornada.etapaIds,['etapa-a','etapa-b']);
  assert.throws(()=>prepararJornada({id:'j',orden:1,fecha:'mañana'}));
  assert.throws(()=>prepararJornada({id:'j',orden:-1}));
  assert.throws(()=>prepararJornada({id:'j',orden:1,etapaIds:'a'}));
  const actividad={id:'legacy',tipo:'actividad'};
  assert.deepEqual(separarElementos([jornada,actividad]),{elementos:[actividad],jornadas:[jornada]});
});
test('persistencia local de viaje sin fecha, jornadas, actividad sin asignar y revisión de cambios',async()=>{
  memory.clear();
  await datos.crearViajeCompleto({id:'prueba',nombre:'Viaje ficticio',etapas:[{id:'a',nombre:'A'},{id:'b',nombre:'B'}],notas:{otras:'conservar'}},[]);
  const antes=await datos.getViaje('prueba');
  assert.equal(antes.fechaInicio,null);
  assert.equal((await datos.listViajes()).length,1);
  const rev=revisionDe(antes);
  assert.deepEqual(cambiosViaje(antes,{...antes,nombre:'Nuevo nombre'}),{nombre:'Nuevo nombre'});
  await datos.actualizarViajeParcial('prueba',{nombre:'Nuevo nombre'},rev);
  await assert.rejects(datos.actualizarViajeParcial('prueba',{nombre:'Cambio obsoleto'},rev),/ha cambiado/);
  const despues=await datos.getViaje('prueba');
  assert.equal(despues.nombre,'Nuevo nombre'); assert.equal(despues.notas.otras,'conservar'); assert.equal(despues.versionContenido,1);
  await datos.saveJornada('prueba',{id:'j',orden:1,etapaIds:['a','b']});
  await assert.rejects(datos.saveJornada('prueba',{id:'j2',orden:2,etapaIds:['inexistente']}),/desconocidas/);
  await datos.saveElementosBatch('prueba',[{id:'e',titulo:'Paseo',estado:'sin-asignar',tipo:'actividad',fecha:null}]);
  await datos.saveElementosBatch('prueba',[{id:'e',titulo:'Paseo editado'}]);
  assert.equal((await datos.getElementos('prueba'))[0].estado,'sin-asignar');
  assert.equal((await datos.getElementos('prueba')).length,1);
  assert.equal((await datos.getJornadas('prueba')).length,1);
  let resultado;
  const cancelar=await datos.subscribeViajeFirebase('prueba',(v,els,j)=>resultado={v,els,j});
  assert.equal(resultado.j[0].id,'j'); cancelar();
});
const fakeRoot = () => {
  const nodos=new Map();
  return {querySelector(s){ if(!nodos.has(s)) nodos.set(s,{innerHTML:'',textContent:'',hidden:true,addEventListener(){}}); return nodos.get(s);},nodos};
};
const viajesVista=[
  {id:'curso',nombre:'Viaje activo',estadoManual:'actual',paises:[],etapas:[]},
  {id:'prox',nombre:'Viaje próximo',estadoManual:'proximo',...fecha,paises:[],etapas:[]},
  {id:'idea',nombre:'Sin fechas',confirmado:false,paises:[],etapas:[]},
  {id:'pasado',nombre:'Recuerdo',estadoManual:'pasado',paises:[],etapas:[]},
  {id:'anulado',nombre:'Cancelado',estadoManual:'cancelado',paises:[],etapas:[]},
];
const ctx = {usuario:{displayName:'Prueba'},datos:{listViajes:async()=>viajesVista,getElementos:async()=>[],getMode:()=> 'local'},ir(){}};
test('Inicio muestra solo el viaje activo y saludo personalizado',async()=>{
  const root=fakeRoot();await montarInicio(root,[],ctx);
  assert.equal(root.querySelector('#viajeActivo').hidden,false);
  assert.ok(root.querySelector('#viajeActivo').href.endsWith('/curso/plan/hoy'));
  assert.match(root.querySelector('#viajeActivo').innerHTML,/Viaje activo/);
  assert.match(root.querySelector('#saludo').textContent,/Prueba/);
  const otro=fakeRoot();await montarInicio(otro,[],{...ctx,usuario:{displayName:'Ana'},datos:{...ctx.datos,listViajes:async()=>viajesVista.filter(v=>v.id!=='curso')}});
  assert.match(otro.querySelector('#saludo').textContent,/Ana/);
  assert.match(otro.querySelector('#viajeActivo').innerHTML,/Viaje próximo/);
});
test('Viajes distribuye todos los estados y mantiene cancelados en su sección',async()=>{
  const root=fakeRoot(); await montarViajes(root,[],ctx);
  for (const [id,nombre] of [['actuales','Viaje activo'],['proximos','Viaje próximo'],['pasados','Recuerdo'],['cancelados','Cancelado']]) {
    assert.ok(root.querySelector('#'+id).innerHTML.includes(nombre));
  }
  assert.equal(root.querySelector('#bloqueDeseos').hidden,true);
  assert.equal(root.querySelector('#portalDeseos').hidden,false);
  assert.match(root.querySelector('#cuentaDeseos').textContent,/1 destino/);
  assert.equal(root.querySelector('#estadoLista').hidden,true);
});
test('Viajes muestra error si falla la lectura y modo vacío si no hay registros',async()=>{
  let root=fakeRoot(); await montarViajes(root,[],{...ctx,datos:{...ctx.datos,listViajes:async()=>{throw Error('offline')}}});
  assert.match(root.querySelector('#estadoLista').textContent,/No se han podido/);
  root=fakeRoot(); await montarViajes(root,[],{...ctx,datos:{...ctx.datos,listViajes:async()=>[]}});
  assert.match(root.querySelector('#vacio').innerHTML,/primer viaje/);
});

test('Por descubrir separa los destinos aspiracionales sin consultar sus elementos',async()=>{
  const root=fakeRoot();
  await montarViajes(root,['deseos'],{...ctx,datos:{...ctx.datos,getElementos:async()=>{throw Error('lectura innecesaria')}}});
  assert.equal(root.querySelector('#tituloViajes').textContent,'Por descubrir');
  assert.match(root.querySelector('#deseos').innerHTML,/Sin fechas/);
  assert.equal(root.querySelector('#bloqueProximos').hidden,true);
  assert.equal(root.querySelector('#bloqueCancelados').hidden,true);
  assert.equal(root.querySelector('#volverViajes').hidden,false);
});
test('Inicio usa el nombre de cada cuenta y un saludo genérico sin nombre',async()=>{
  for(const [displayName,nombre] of [['  Alex Prueba','Alex'],['Mar Prueba','Mar'],['','']]){
    const root=fakeRoot();await montarInicio(root,[],{...ctx,usuario:{displayName}});
    const saludo=root.querySelector('#saludo').textContent;
    assert.equal(saludo.includes(','),!!nombre);
    if(nombre)assert.ok(saludo.endsWith(nombre));
  }
});
test('Ajustes personaliza el perfil y recorre la guía sin conexión',()=>{
  const root=fakeRoot();montarAjustes(root,[],ctx);
  assert.equal(root.querySelector('#perfilNombre').textContent,'Prueba');
  assert.match(root.querySelector('#guiaProgreso').textContent,/Paso 1 de 6/);
  assert.equal(root.querySelector('#guiaAnterior').disabled,true);
  root.querySelector('#guiaSiguiente').onclick();
  assert.match(root.querySelector('#guiaTitulo').textContent,/plan/);
  root.querySelector('#guiaAnterior').onclick();
  assert.match(root.querySelector('#guiaProgreso').textContent,/Paso 1/);
});

test('La navegación queda oculta en acceso/portada y activa las cuatro secciones internas',()=>{
  const nav={hidden:true,innerHTML:''}, cabecera={hidden:true,innerHTML:''};
  const cuerpo={conNav:false};
  const original=globalThis.document;
  globalThis.document={getElementById:id=>id==='navegacionPrincipal'?nav:cabecera,body:{classList:{toggle:(clase,valor)=>{cuerpo.conNav=valor;}}}};
  try {
    for(const [ruta,sesion] of [['acceso',false],['inicio',true]]) {
      pintarNavegacion(ruta,sesion);assert.equal(nav.hidden,true);assert.equal(cabecera.hidden,true);assert.equal(cuerpo.conNav,false);
    }
    pintarNavegacion('viaje',true);
    assert.equal(nav.hidden,false);assert.equal(cabecera.hidden,false);assert.equal(cuerpo.conNav,true);
    assert.match(nav.innerHTML,/href="#\/viajes" aria-current="page"/);
    for(const nombre of ['Viajes','Biblioteca','Recuerdos','Ajustes'])assert.ok(nav.innerHTML.includes(nombre));
    assert.match(cabecera.innerHTML,/href="#\/inicio"/);
    pintarNavegacion('ajustes',true);assert.match(nav.innerHTML,/href="#\/ajustes" aria-current="page"/);
  } finally {globalThis.document=original;}
});
test('Preferencia de movimiento se guarda localmente y respeta el sistema',()=>{
  const d=globalThis.document,w=globalThis.window;
  globalThis.document={documentElement:{dataset:{}}};globalThis.window={matchMedia:()=>({matches:false})};
  try {
    assert.equal(guardarMovimiento('reducido'),true);assert.equal(preferenciaMovimiento(),'reducido');assert.equal(movimientoReducido(),true);
    guardarMovimiento('dispositivo');assert.equal(movimientoReducido(),false);
    globalThis.window.matchMedia=()=>({matches:true});assert.equal(movimientoReducido(),true);
  } finally {globalThis.document=d;globalThis.window=w;memory.delete('viajes-movimiento-v1');}
});
