import {
  firebaseConfig,
  firebaseConfigurado,
  emailsPermitidos,
  STORAGE_KEY,
} from './config.js';
import { normalizarFranja, uuid } from './calculos.js';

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
    return loadLocal().viajes.sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio));
  }
  const { collection, getDocs, orderBy, query } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );
  const q = query(collection(db, 'viajes'), orderBy('fechaInicio', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function getViaje(id) {
  if (!firebaseReady) {
    const v = loadLocal().viajes.find((x) => x.id === id);
    return v || null;
  }
  const { doc, getDoc } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );
  const snap = await getDoc(doc(db, 'viajes', id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function getElementos(viajeId) {
  if (!firebaseReady) return localGetElementos(viajeId);
  const { collection, getDocs } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );
  const snap = await getDocs(collection(db, 'viajes', viajeId, 'elementos'));
  return snap.docs.map((d) => normalizeElemento({ id: d.id, ...d.data() }));
}

export async function saveViaje(viaje) {
  const { id, ...rest } = JSON.parse(JSON.stringify(viaje));
  if (!firebaseReady) {
    const data = loadLocal();
    const i = data.viajes.findIndex((v) => v.id === id);
    const row = { id, ...rest };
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
    if (i >= 0) list[i] = row;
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

export async function saveElementosBatch(viajeId, elementos) {
  for (const el of elementos) {
    await saveElemento(viajeId, el);
  }
}

export async function crearViajeCompleto(viaje, elementos) {
  const id = viaje.id || uuid();
  await saveViaje({ ...viaje, id });
  if (!firebaseReady) localSetElementos(id, []);
  for (const el of elementos) {
    await saveElemento(id, { ...el, id: el.id || uuid() });
  }
  return id;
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
    const e = await getElementos(viajeId);
    onChange(v, e);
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
  const emit = () => onChange(viaje, elementos);
  const u1 = onSnapshot(doc(db, 'viajes', viajeId), (s) => {
    viaje = s.exists() ? { id: s.id, ...s.data() } : null;
    emit();
  });
  const u2 = onSnapshot(collection(db, 'viajes', viajeId, 'elementos'), (snap) => {
    elementos = snap.docs.map((d) => normalizeElemento({ id: d.id, ...d.data() }));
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
    if (v.id === 'demo-oporto') continue;
    const els = localGetElementos(v.id);
    const existing = await getViaje(v.id);
    if (!existing) await crearViajeCompleto(v, els);
  }
}