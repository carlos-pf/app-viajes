import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, orderBy } from 'firebase/firestore';

const projectId = 'demo-app-viajes-hardening';
const host = '127.0.0.1', port = 8089;
const member1 = 'uid-prueba-miembro-1', member2 = 'uid-prueba-miembro-2';
let env;
const trip = 'viajes/viaje-sintetico';
const element = trip + '/elementos/elemento-sintetico';
const sample = { nombre:'Prueba sintética', fechaInicio:'2030-05-01', fechaFin:'2030-05-03', viajeros:2 };
const sampleElement = { titulo:'Visita sintética', tipo:'actividad', coste:12, estado:'planificado' };
function member(uid, verified = true) {
  return env.authenticatedContext(uid, {email_verified:verified}).firestore();
}
before(async () => {
  // Nunca se acepta un proyecto real ni un emulador remoto.
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, host + ':' + port, 'Ejecuta npm run test:rules desde tests/');
  env = await initializeTestEnvironment({
    projectId, firestore:{host,port,rules:await readFile(new URL('../security/firestore.uid.rules',import.meta.url),'utf8')}
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(),trip),sample);
    await setDoc(doc(ctx.firestore(),element),sampleElement);
  });
});
after(async()=>{ await env?.cleanup(); });
for (const uid of [member1,member2]) {
  test('miembro autorizado: lectura, listado, creación, modificación y borrado en ambas rutas (' + uid + ')', async()=>{
    const db = member(uid);
    await assertSucceeds(getDoc(doc(db,trip)));
    await assertSucceeds(getDocs(query(collection(db,'viajes'),orderBy('fechaInicio','desc'))));
    await assertSucceeds(getDocs(collection(db,trip,'elementos')));
    await assertSucceeds(getDoc(doc(db,element)));
    await assertSucceeds(setDoc(doc(db,'viajes/otro-sintetico'),sample));
    await assertSucceeds(setDoc(doc(db,trip,'elementos','otro-sintetico'),sampleElement));
    await assertSucceeds(updateDoc(doc(db,trip),{nombre:'Actualizado'}));
    await assertSucceeds(updateDoc(doc(db,element),{coste:15}));
    await assertSucceeds(deleteDoc(doc(db,element)));
    await assertSucceeds(deleteDoc(doc(db,trip)));
  });
}
for (const [label,context] of [
  ['sin autenticación',()=>env.unauthenticatedContext().firestore()],
  ['UID ajeno verificado',()=>member('uid-prueba-ajeno')],
  ['miembro no verificado',()=>member(member1,false)],
  ['miembro sin claim verificado',()=>env.authenticatedContext(member1).firestore()]
]) {
  test('deniega todas las operaciones: '+label,async()=>{
    const db=context();
    await assertFails(getDoc(doc(db,trip)));
    await assertFails(getDocs(collection(db,'viajes')));
    await assertFails(getDoc(doc(db,element)));
    await assertFails(getDocs(collection(db,trip,'elementos')));
    await assertFails(setDoc(doc(db,'viajes/otro-sintetico'),sample));
    await assertFails(setDoc(doc(db,trip,'elementos','otro-sintetico'),sampleElement));
    await assertFails(updateDoc(doc(db,trip),{nombre:'No permitido'}));
    await assertFails(updateDoc(doc(db,element),{coste:99}));
    await assertFails(deleteDoc(doc(db,element)));
    await assertFails(deleteDoc(doc(db,trip)));
  });
}
test('incluso un miembro no puede acceder a otras rutas',async()=>{
  const db=member(member1);
  await assertFails(getDoc(doc(db,'privado/dato')));
  await assertFails(setDoc(doc(db,'privado/dato'),{valor:1}));
  await assertFails(setDoc(doc(db,trip,'otros','dato'),{valor:1}));
});
