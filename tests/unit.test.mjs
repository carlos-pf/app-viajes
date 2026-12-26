import test from 'node:test';
import assert from 'node:assert/strict';
import { diasEntre, nochesEntre, normalizarFranja, franjaDesdeHora, costeElementoPP, costeEnFechaPP, totalesViaje } from '../js/calculos.js';
import { extraerJsonDeTexto, validarBoceto } from '../js/importar.js';

const viaje = { fechaInicio: '2030-05-01', fechaFin: '2030-05-03', viajeros: 2, etapas: [] };
const alojamiento = { tipo: 'alojamiento', estado: 'reservado', fecha: '2030-05-01', fechaFin: '2030-05-03', coste: 200, unidadCoste: 'total' };
test('fechas inclusivas, noches y fechas invertidas', () => {
  assert.deepEqual(diasEntre(viaje.fechaInicio, viaje.fechaFin), ['2030-05-01','2030-05-02','2030-05-03']);
  assert.equal(nochesEntre(viaje.fechaInicio, viaje.fechaFin), 2);
  assert.deepEqual(diasEntre(viaje.fechaFin, viaje.fechaInicio), []);
});
test('normalización y franjas horarias', () => {
  assert.equal(normalizarFranja('MAÑANA'), 'mañana');
  assert.equal(normalizarFranja('Mediodia'), 'mediodía');
  assert.equal(franjaDesdeHora('15:00'), 'mediodía');
  assert.equal(franjaDesdeHora('20:00'), 'noche');
});
test('alojamiento total repartido entre viajeros y noches', () => {
  assert.equal(costeElementoPP(alojamiento, viaje), 100);
  assert.equal(costeEnFechaPP(alojamiento, viaje, '2030-05-01'), 50);
  assert.equal(costeEnFechaPP(alojamiento, viaje, '2030-05-03'), 0);
});
test('presupuesto ignora ideas y descartados', () => {
  const comida = { tipo:'comida', estado:'planificado', coste:25, unidadCoste:'pp', fecha:'2030-05-01' };
  const total = totalesViaje([alojamiento, comida, {...comida,estado:'idea'}, {...comida,estado:'descartado'}], viaje);
  assert.equal(total.total,125);
  assert.equal(total.porCategoria.Alojamiento,100);
  assert.equal(total.porDia['2030-05-01'],75);
});
test('extrae JSON de texto y rechaza entrada inválida', () => {
  assert.deepEqual(extraerJsonDeTexto('Texto antes\n```json\n{"a":1}\n```'),{a:1});
  assert.throws(()=>extraerJsonDeTexto('sin JSON'));
});
test('importación conserva estructura y convierte plan sin fecha en idea', () => {
  const r = validarBoceto({ formato:'boceto-viaje', viaje:{nombre:'Prueba sintética',...viaje}, etapas:[], elementos:[{tipo:'actividad', titulo:'Visita', estado:'planificado'}] });
  assert.equal(r.viaje.nombre,'Prueba sintética');
  assert.equal(r.elementos[0].estado,'idea');
  assert.equal(r.elementos[0].fecha,null);
  assert.ok(r.avisos.length);
});
test('importación rechaza viaje sin campos esenciales', () => {
  assert.throws(()=>validarBoceto({formato:'boceto-viaje',viaje:{nombre:'Incompleto'}}));
});
