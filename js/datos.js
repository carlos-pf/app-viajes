import {
  firebaseConfig,
  firebaseConfigurado,
  emailsPermitidos,
  STORAGE_KEY,
} from './config.js';
import { normalizarFranja, uuid } from './calculos.js';
import { adaptarViaje, ordenarViajes, mismaRevision, revisionDe, VERSION_ESQUEMA, prepararJornada, separarElementos } from './modelo.js';

let db = null;
let auth = null;
let firebaseReady = false;
const listeners = new Map();

function normalizeElemento(el) {
  if (el.franja) el.franja = normalizarFranja(el.franja);
  for (const k of Object.keys(el)) if (el[k] === undefined) delete el[k];
  return el;
}

// ——— Almacenamiento local ———

function loadLocal() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"viajes":[]}');
  } catch {
    return { viajes: [] };
  }
}

function saveLocal(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function localGetElementos(viajeId) {
  const k = `${STORAGE_KEY}-el-${viajeId}`;
  try {
    return JSON.parse(localStorage.getItem(k) || '[]').map(normalizeElemento);
  } catch {
    return [];
  }
}

function localSetElementos(viajeId, elementos) {
  localStorage.setItem(`${STORAGE_KEY}-el-${viajeId}`, JSON.stringify(elementos));
}

// ——— Firebase ———

export async function initDatos() {
  if (!firebaseConfigurado()) {
    firebaseReady = false;
    return { mode: 'local' };
  }
  const { initializeApp } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js');
  const { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } =
    await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js');
  const { getFirestore, enableIndexedDbPersistence } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );

  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  try {
    await enableIndexedDbPersistence(db);
  } catch {
    /* varias pestañas */
  }
  firebaseReady = true;
  return { mode: 'firebase', auth, signInWithPopup, signOut, onAuthStateChanged, GoogleAuthProvider };
}

export function getMode() {
  return firebaseReady ? 'firebase' : 'local';
}

export function emailPermitido(email) {
  if (!email) return false;
  return emailsPermitidos.map((e) => e.toLowerCase()).includes(email.toLowerCase());
}

export async function listViajes() {
  if (!firebaseReady) {
    return ordenarViajes(loadLocal().viajes);
  }
  const { collection, getDocs } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );
  const snap = await getDocs(collection(db, 'viajes'));
  return ordenarViajes(snap.docs.map((d) => ({ ...d.data(), id: d.id })));
}

export async function getViaje(id) {
  if (!firebaseReady) {
    const v = loadLocal().viajes.find((x) => x.id === id);
    return v ? adaptarViaje(v) : null;
  }
  const { doc, getDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );
  const snap = await getDoc(doc(db, 'viajes', id));
  return snap.exists() ? adaptarViaje({ ...snap.data(), id: snap.id }) : null;
}

async function getRegistros(viajeId) {
  if (!firebaseReady) return localGetElementos(viajeId);
  const { collection, getDocs } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );
  const snap = await getDocs(collection(db, 'viajes', viajeId, 'elementos'));
  return snap.docs.map((d) => normalizeElemento({ ...d.data(), id: d.id }));
}

export async function getElementos(viajeId) {
  return separarElementos(await getRegistros(viajeId)).elementos;
}
export async function getJornadas(viajeId) {
  return separarElementos(await getRegistros(viajeId)).jornadas;
}
export async function saveJornada(viajeId, jornada) {
  const row = prepararJornada({ ...jornada, id: jornada.id || uuid() });
  const viaje = await getViaje(viajeId);
  if (!viaje || row.etapaIds.some(id => !viaje.etapas.some(e => e.id === id))) throw new Error('La jornada contiene etapas desconocidas.');
  return saveElemento(viajeId, row);
}
// Cambios parciales con revisión optimista. Los clientes anteriores conservan sus rutas.
export async function actualizarViajeParcial(id, cambios, revision) {
  const aplicar = actual => {
    if (!actual || !mismaRevision(actual, revision)) throw new Error('El viaje ha cambiado. Cierra y vuelve a abrir la edición para revisar los datos.');
    const patch = JSON.parse(JSON.stringify(cambios));
    delete patch.id;
    return { ...patch, versionEsquema: VERSION_ESQUEMA, versionContenido: revisionDe(actual).version + 1, actualizado: new Date().toISOString() };
  };
  if (!firebaseReady) {
    const data = loadLocal(), i = data.viajes.findIndex(v => v.id === id);
    const patch = aplicar(data.viajes[i]);
    data.viajes[i] = { ...data.viajes[i], ...patch }; saveLocal(data); notify(id); return id;
  }
  const { doc, runTransaction } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const ref = doc(db, 'viajes', id);
  await runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    tx.update(ref, aplicar(snap.exists() ? snap.data() : null));
  });
  notify(id); return id;
}

export async function saveViaje(viaje) {
  const { id, ...rest } = JSON.parse(JSON.stringify(viaje));
  if (!firebaseReady) {
    const data = loadLocal();
    const i = data.viajes.findIndex((v) => v.id === id);
    const row = { ...(i >= 0 ? data.viajes[i] : {}), id, ...rest, actualizado: new Date().toISOString() };
    if (i >= 0) data.viajes[i] = row;
    else data.viajes.push(row);
    saveLocal(data);
    notify(viaje.id);
    return id;
  }
  const { doc, setDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );
  await setDoc(doc(db, 'viajes', id), { ...rest, actualizado: new Date().toISOString() }, { merge: true });
  notify(id);
  return id;
}

export async function deleteViaje(viajeId) {
  if (!firebaseReady) {
    const data = loadLocal();
    data.viajes = data.viajes.filter((v) => v.id !== viajeId);
    saveLocal(data);
    localStorage.removeItem(`${STORAGE_KEY}-el-${viajeId}`);
    return;
  }
  const { doc, deleteDoc, collection, getDocs } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );
  const els = await getDocs(collection(db, 'viajes', viajeId, 'elementos'));
  await Promise.all(els.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(db, 'viajes', viajeId));
}

export async function saveElemento(viajeId, el) {
  const id = el.id || uuid();
  const row = normalizeElemento({ ...el, id, actualizado: new Date().toISOString() });
  if (!firebaseReady) {
    const list = localGetElementos(viajeId);
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) list[i] = { ...list[i], ...row };
    else list.push(row);
    localSetElementos(viajeId, list);
    notify(viajeId);
    return id;
  }
  const { doc, setDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );
  await setDoc(doc(db, 'viajes', viajeId, 'elementos', id), row, { merge: true });
  notify(viajeId);
  return id;
}

export async function deleteElemento(viajeId, elementoId) {
  if (!firebaseReady) {
    localSetElementos(
      viajeId,
      localGetElementos(viajeId).filter((e) => e.id !== elementoId),
    );
    notify(viajeId);
    return;
  }
  const { doc, deleteDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );
  await deleteDoc(doc(db, 'viajes', viajeId, 'elementos', elementoId));
  notify(viajeId);
}

// Agrupa escrituras y conserva los identificadores. Grandes importaciones se dividen en lotes.
export async function saveElementosBatch(viajeId, elementos) {
  const rows = elementos.map(el => normalizeElemento({ ...el, id: el.id || uuid(), actualizado: new Date().toISOString() }));
  if (!firebaseReady) {
    const mapa = new Map(localGetElementos(viajeId).map(el=>[el.id,el]));
    for (const row of rows) mapa.set(row.id,{...mapa.get(row.id),...row});
    localSetElementos(viajeId,[...mapa.values()]); notify(viajeId); return;
  }
  const { doc, writeBatch } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  let guardados=0;
  try {
    for(let i=0;i<rows.length;i+=450) {
      const lote=writeBatch(db), parte=rows.slice(i,i+450);
      for(const row of parte) lote.set(doc(db,'viajes',viajeId,'elementos',row.id),row,{merge:true});
      await lote.commit(); guardados+=parte.length;
    }
  } catch(e) { throw new Error('No se completó el guardado ('+guardados+' de '+rows.length+' elementos confirmados). Revisa antes de reintentar.',{cause:e}); }
  notify(viajeId);
}
export async function crearViajeCompleto(viaje, elementos) {
  const id = viaje.id || uuid();
  const rows=elementos.map(el=>normalizeElemento({...el,id:el.id||uuid(),actualizado:new Date().toISOString()}));
  if (!firebaseReady) {
    await saveViaje({...viaje,id}); await saveElementosBatch(id,rows); return id;
  }
  const {doc,writeBatch}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const {id: _id, ...rest}=JSON.parse(JSON.stringify(viaje));
  const lote=writeBatch(db);
  lote.set(doc(db,'viajes',id),{...rest,actualizado:new Date().toISOString()},{merge:true});
  for(const row of rows.slice(0,449)) lote.set(doc(db,'viajes',id,'elementos',row.id),row,{merge:true});
  await lote.commit();
  if(rows.length>449) await saveElementosBatch(id,rows.slice(449));
  notify(id); return id;
}

export function subscribeViaje(viajeId, cb) {
  listeners.set(viajeId, cb);
  return () => listeners.delete(viajeId);
}

function notify(viajeId) {
  const cb = listeners.get(viajeId);
  if (cb) cb();
}

export async function subscribeViajeFirebase(viajeId, onChange) {
  const emitLocal = async () => {
    const v = await getViaje(viajeId);
    const { elementos, jornadas } = separarElementos(await getRegistros(viajeId));
    onChange(v, elementos, jornadas);
  };
  if (!firebaseReady) {
    await emitLocal();
    return subscribeViaje(viajeId, emitLocal);
  }
  const { doc, collection, onSnapshot } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );
  let viaje = null;
  let elementos = [];
  const emit = () => { const separados = separarElementos(elementos); onChange(viaje, separados.elementos, separados.jornadas); };
  const u1 = onSnapshot(doc(db, 'viajes', viajeId), (s) => {
    viaje = s.exists() ? adaptarViaje({ ...s.data(), id: s.id }) : null;
    emit();
  });
  const u2 = onSnapshot(collection(db, 'viajes', viajeId, 'elementos'), (snap) => {
    elementos = snap.docs.map((d) => normalizeElemento({ ...d.data(), id: d.id }));
    emit();
  });
  return () => {
    u1();
    u2();
  };
}

export async function seedDemoIfEmpty(demoPayload) {
  const list = await listViajes();
  if (list.length > 0) return false;
  const { viaje, elementos } = demoPayload;
  await crearViajeCompleto(viaje, elementos.map(normalizeElemento));
  return true;
}

export async function migrateLocalToFirebase() {
  if (!firebaseReady) return;
  const data = loadLocal();
  for (const v of data.viajes) {
    if (['demo-oporto', 'demo-gomera', 'demo-palma'].includes(v.id)) continue;
    const els = localGetElementos(v.id);
    const existing = await getViaje(v.id);
    if (!existing) await crearViajeCompleto(v, els);
  }
}