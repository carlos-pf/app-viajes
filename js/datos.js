import {fichaIdea,fichaBiblioteca,combinarCatalogo,ideaDesdeActividad,referenciaCatalogo,coincideNombreLugar,claveReferencia} from './catalogo.js';
import {normalizarCoordenadas} from './geo.js';
import {prepararMovimiento,firmaPlan,validarCambioJornada} from './planificador.js';
import {validarValoracion} from './modo-viaje.js';
import {
  firebaseConfig,
  firebaseConfigurado,
  emailsPermitidos,
  STORAGE_KEY,
} from './config.js';
import { prepararLogistica, validarReferenciasLogistica, cambioReservaProtegido } from './logistica.js';
import { BIBLIOTECA_ID, prepararRecomendacion, prepararCaptura, copiarRecomendacion, idImportacionBiblioteca } from './biblioteca.js';
import { construirIntercambio, validarPropuesta, prepararPropuesta, prepararEscrituras, prepararRecuperacion, idsLectura, ticketId, mismoContenido, idPropuestaImportada, prepararImportacionLibre } from './intercambio.js';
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
  if(id===BIBLIOTECA_ID)return null;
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
export async function getPlanInicio(viajeId) {
  return separarElementos(await getRegistros(viajeId));
}
export async function getJornadas(viajeId) {
  return separarElementos(await getRegistros(viajeId)).jornadas;
}
// Se leen los registros de planificación, no documentos ni intercambios técnicos.
const MAX_LECTURAS_PLAN=250;
function contextoPlan(viaje,registros){
 if(!viaje)throw Error('Viaje no encontrado.');
 const {elementos,jornadas}=separarElementos(registros),plan=[...elementos,...jornadas];
 if(plan.length>MAX_LECTURAS_PLAN)throw Error('El viaje supera el límite de esta operación segura (250 registros de planificación).');
 return {viaje,elementos,jornadas,plan,registros,firma:firmaPlan(viaje,plan)};
}
const mismaFirma=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function contextoActual(viajeId){return contextoPlan(await getViaje(viajeId),await getRegistros(viajeId));}
function siguientePlan(viaje){return (Number.isSafeInteger(viaje.revisionPlan)?viaje.revisionPlan:0)+1;}
async function ejecutarPlanRemoto(viajeId,base,extraIds,aplicar){
 const {doc,runTransaction}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
 const viajeRef=doc(db,'viajes',viajeId),ref=id=>doc(db,'viajes',viajeId,'elementos',id);
 const ids=[...new Set([...base.plan.map(e=>e.id),...extraIds])];
 return runTransaction(db,async tx=>{
  const [v,...snaps]=await Promise.all([tx.get(viajeRef),...ids.map(id=>tx.get(ref(id)))]);
  const actual=contextoPlan(v.exists()?adaptarViaje({...v.data(),id:v.id}):null,snaps.filter(x=>x.exists()).map(x=>({...x.data(),id:x.id})));
  if(!mismaFirma(actual.firma,base.firma))throw Error('El plan ha cambiado. Revisa de nuevo la operación.');
  const patches=aplicar(actual);
  for(const p of patches)tx.set(ref(p.id),p.row,{merge:true});
  tx.update(viajeRef,{revisionPlan:siguientePlan(actual.viaje)});
  return patches.length;
 });
}
export async function saveJornada(viajeId,jornada,revision=null){
 const row=prepararJornada({...jornada,id:jornada.id||uuid()});
 const base=await contextoActual(viajeId);
 const aplicar=ctx=>{
  if(row.etapaIds.some(id=>!ctx.viaje.etapas.some(e=>e.id===id)))throw Error('La jornada contiene etapas desconocidas.');
  const existente=ctx.registros.find(x=>x.id===row.id);
  if(existente&&(existente.entidad!=='jornada'||!revision||!mismaRevision(existente,revision)))throw Error('La jornada ha cambiado. Abre otra vez la edición.');
  if(!existente&&revision)throw Error('La jornada ya no existe.');
  validarCambioJornada(existente,row,ctx.jornadas,ctx.elementos);
  return [{id:row.id,row:{...row,versionContenido:revisionDe(existente).version+1,actualizado:new Date().toISOString()}}];
 };
 if(!firebaseReady){
  const v=await getViaje(viajeId),actuales=localGetElementos(viajeId),ctx=contextoPlan(v,actuales);
  const patches=aplicar(ctx),patch=patches[0].row;
  const i=actuales.findIndex(x=>x.id===row.id);
  if(i>=0)actuales[i]={...actuales[i],...patch};else actuales.push(patch);
  localSetElementos(viajeId,actuales);notify(viajeId);return row.id;
 }
 await ejecutarPlanRemoto(viajeId,base,[row.id],aplicar);notify(viajeId);return row.id;
}
export async function previsualizarMovimientoPlan(viajeId,ids,destino){
 const ctx=await contextoActual(viajeId);
 return {...prepararMovimiento(ctx.viaje,ctx.elementos,ctx.jornadas,ids,destino),firma:ctx.firma};
}
export async function aplicarMovimientoPlan(viajeId,preview){
 if(!preview?.firma)throw Error('Primero revisa una vista previa del movimiento.');
 let base=await contextoActual(viajeId);
 const aplicar=ctx=>{
  if(!mismaFirma(ctx.firma,preview.firma))throw Error('El plan ha cambiado. Repite la vista previa.');
  const propuesta=prepararMovimiento(ctx.viaje,ctx.elementos,ctx.jornadas,preview.ids,preview.destino);
  if(!mismaFirma(propuesta.cambios,preview.cambios))throw Error('La vista previa no coincide.');
  const ahora=new Date().toISOString();
  return propuesta.cambios.map(c=>({id:c.id,row:{...c.patch,versionContenido:revisionDe(ctx.elementos.find(e=>e.id===c.id)).version+1,actualizado:ahora}}));
 };
 if(!firebaseReady){
  const v=await getViaje(viajeId),registros=localGetElementos(viajeId);base=contextoPlan(v,registros);
  const patches=aplicar(base),mapa=new Map(patches.map(p=>[p.id,p.row]));
  localSetElementos(viajeId,registros.map(r=>mapa.has(r.id)?{...r,...mapa.get(r.id)}:r));notify(viajeId);return patches.length;
 }
 const n=await ejecutarPlanRemoto(viajeId,base,[],aplicar);notify(viajeId);return n;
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
  if(viaje.id===BIBLIOTECA_ID)throw Error('Identificador reservado.');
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
  if(viajeId===BIBLIOTECA_ID)throw Error('No se puede eliminar la biblioteca como viaje.');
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
  if(viaje.id===BIBLIOTECA_ID)throw Error('Identificador reservado.');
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
    const registros=await getRegistros(viajeId);
    const { elementos, jornadas } = separarElementos(registros);
    onChange(v, elementos, jornadas, registros.filter(e=>['documento','preparativo'].includes(e.entidad)),{completo:true,fromCache:false,pendiente:false,local:true});
  };
  if (!firebaseReady) {
    await emitLocal();
    return subscribeViaje(viajeId, emitLocal);
  }
  const { doc, collection, onSnapshot } = await import(
    'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js'
  );
  let viaje = null, elementos = [], metaViaje=null,metaEls=null,ultimaConfirmacion=null;
  const emitir = () => {
    const separados=separarElementos(elementos);
    if(metaViaje&&metaEls&&!metaViaje.fromCache&&!metaEls.fromCache&&!metaViaje.hasPendingWrites&&!metaEls.hasPendingWrites)ultimaConfirmacion=new Date().toISOString();
    onChange(viaje,separados.elementos,separados.jornadas,elementos.filter(e=>['documento','preparativo'].includes(e.entidad)),{
      completo:!!metaViaje&&!!metaEls,ultimaConfirmacion,
      fromCache:!!(metaViaje?.fromCache||metaEls?.fromCache),
      pendiente:!!(metaViaje?.hasPendingWrites||metaEls?.hasPendingWrites)
    });
  };
  const error=e=>onChange(null,[],[],[],{error:e.message||'No se puede consultar el viaje.'});
  const u1=onSnapshot(doc(db,'viajes',viajeId),{includeMetadataChanges:true},s=>{
    viaje=s.exists()?adaptarViaje({...s.data(),id:s.id}):null;metaViaje=s.metadata;emitir();
  },error);
  const u2=onSnapshot(collection(db,'viajes',viajeId,'elementos'),{includeMetadataChanges:true},s=>{
    elementos=s.docs.map(d=>normalizeElemento({...d.data(),id:d.id}));metaEls=s.metadata;emitir();
  },error);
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
// Intercambios IA: la autorización del export se guarda en la misma ruta privada de elementos.
// No se usa un nuevo permiso ni se envían datos a ningún proveedor de IA.
export async function exportarIntercambio(viajeId,ambito,detalle=false,persistirTicket=true) {
  const [viaje,registros]=await Promise.all([getViaje(viajeId),getRegistros(viajeId)]);
  if(!viaje)throw Error('Viaje no encontrado.');
  const {elementos,jornadas}=separarElementos(registros);
  const {ticket,documento}=construirIntercambio(viaje,elementos,jornadas,ambito,uuid(),detalle);
  if(persistirTicket)await saveElemento(viajeId,{...ticket,autor:auth?.currentUser?.uid||'local'});
  return documento;
}
export async function listarIntercambios(viajeId) {
  return (await getRegistros(viajeId)).filter(e=>e.entidad==='intercambio').sort((a,b)=>(b.actualizado||'').localeCompare(a.actualizado||''));
}
async function obtenerIntercambio(viajeId,id) {
  if(!firebaseReady)return localGetElementos(viajeId).find(e=>e.id===id)||null;
  const {doc,getDoc}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const s=await getDoc(doc(db,'viajes',viajeId,'elementos',id));
  return s.exists()?{...s.data(),id:s.id}:null;
}
export function validarAmbitoIntercambio(ticket,esperado){
  if(esperado&&(!ticket||ticket.ambito?.tipo!==esperado.tipo||ticket.ambito?.id!==esperado.id))throw Error("La propuesta corresponde a otro ámbito.");
}
export async function revisarIntercambio(viajeId,raw,ambito) {
  validarPropuesta(raw);
  if(raw.viajeId!==viajeId)throw Error('La propuesta corresponde a otro viaje.');
  const [ticket,viaje,registros]=await Promise.all([obtenerIntercambio(viajeId,ticketId(raw.intercambioId)),getViaje(viajeId),getRegistros(viajeId)]);
  validarAmbitoIntercambio(ticket,ambito);
  return prepararPropuesta(ticket,raw,viaje,registros);
}
function calcularIntercambio(ticket,viaje,registros,raw,esperados,recuperar,ambito) {
  if(!ticket||ticket.viajeId!==viaje.id||ticket.entidad!=='intercambio')throw Error('Intercambio no encontrado.');
  validarAmbitoIntercambio(ticket,ambito);
  if(!recuperar&&ticket.estado==='aplicado'){
    // Repetición literal: no se vuelven a aplicar altas ni ediciones.
    if(ticket.propuesta===JSON.stringify(raw))return {repetido:true};
    throw Error('Este intercambio ya fue aplicado.');
  }
  const cambios=recuperar?prepararRecuperacion(ticket,viaje,registros):prepararPropuesta(ticket,raw,viaje,registros);
  if(!recuperar&&!mismoContenido(cambios,esperados))throw Error('La vista previa cambió. Revisa de nuevo.');
  const ahora=new Date().toISOString();
  const resultado=prepararEscrituras(cambios,viaje,registros,ahora);
  const meta=recuperar?{estado:'recuperado',recuperado:ahora,autorRecuperacion:auth?.currentUser?.uid||'local'}:
    {estado:'aplicado',historial:resultado.historial,propuesta:JSON.stringify(raw),autorAplicacion:auth?.currentUser?.uid||'local'};
  // El historial y el JSON original comparten documento Firestore (máximo 1 MiB).
  if(!recuperar&&new TextEncoder().encode(JSON.stringify({...ticket,...meta})).length>700000)throw Error('La propuesta es demasiado grande para guardar el historial. Divide los cambios en varios intercambios.');
  return {...resultado,meta:{...meta,actualizado:ahora}};
}
async function ejecutarIntercambio(viajeId,id,raw,esperados,recuperar=false,ambito) {
  if(raw){validarPropuesta(raw);if(raw.viajeId!==viajeId)throw Error('Viaje incorrecto.');}
  const rid=ticketId(id);
  if(!firebaseReady){
    const data=loadLocal(),i=data.viajes.findIndex(v=>v.id===viajeId),registros=localGetElementos(viajeId);
    if(i<0)throw Error('Viaje inexistente.');
    const t=registros.find(e=>e.id===rid);const plan=calcularIntercambio(t,adaptarViaje(data.viajes[i]),registros,raw,esperados,recuperar,ambito);
    if(plan.repetido)return {repetido:true};
    const prevData=JSON.stringify(data),prevEls=JSON.stringify(registros);
    const mapa=new Map(registros.map(r=>[r.id,r]));
    for(const f of plan.filas)mapa.set(f.id,{...mapa.get(f.id),...f.patch,id:f.id});
    mapa.set(rid,{...t,...plan.meta});
    if(plan.patchViaje)data.viajes[i]={...data.viajes[i],...plan.patchViaje};
    try{saveLocal(data);localSetElementos(viajeId,[...mapa.values()]);}
    catch(e){localStorage.setItem(STORAGE_KEY,prevData);localStorage.setItem(STORAGE_KEY+'-el-'+viajeId,prevEls);throw e;}
    notify(viajeId);return {aplicado:true};
  }
  const {doc,runTransaction,serverTimestamp}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const refV=doc(db,'viajes',viajeId), refE=id=>doc(db,'viajes',viajeId,'elementos',id);
  const res=await runTransaction(db,async tx=>{
    const [ts,vs]=await Promise.all([tx.get(refE(rid)),tx.get(refV)]);
    if(!ts.exists()||!vs.exists())throw Error('Intercambio o viaje no encontrado.');
    const t={...ts.data(),id:rid},v=adaptarViaje({...vs.data(),id:viajeId});
    if(t.entidad!=='intercambio'||t.viajeId!==viajeId)throw Error('Intercambio no válido.');
    validarAmbitoIntercambio(t,ambito);
    if(!recuperar&&t.estado==='aplicado'){
      if(t.propuesta===JSON.stringify(raw))return {repetido:true};
      throw Error('Este intercambio ya fue aplicado.');
    }
    const ids=recuperar?[...new Set([...(t.jornadaIds||[]),...(t.historial||[]).filter(c=>c.tipo==='actividad'||c.tipo==='jornada').map(c=>c.id)])]:idsLectura(t,raw);
    const snapshots=await Promise.all(ids.map(e=>tx.get(refE(e))));
    const registros=snapshots.filter(s=>s.exists()).map(s=>normalizeElemento({...s.data(),id:s.id}));
    const plan=calcularIntercambio(t,v,registros,raw,esperados,recuperar,ambito);
    if(plan.repetido)return {repetido:true};
    if(plan.patchViaje)tx.update(refV,plan.patchViaje);
    for(const f of plan.filas)tx.set(refE(f.id),f.patch,{merge:true});
    tx.update(refE(rid),{...plan.meta,fechaServidor:serverTimestamp()});
    return {aplicado:true};
  });
  notify(viajeId);return res;
}
export function aplicarIntercambio(viajeId,raw,esperados,ambito){
  return ejecutarIntercambio(viajeId,raw.intercambioId,raw,esperados,false,ambito);
}
export function recuperarIntercambio(viajeId,id,ambito){return ejecutarIntercambio(viajeId,id,null,null,true,ambito);}

// Importación independiente de la exportación. La revisión no escribe nada.
 // Identidad por contenido canónico: pegar el mismo JSON dos veces no duplica altas.
function revisarReciboAnterior(ticket,raw){
  if(!ticket||!['aplicado','recuperado'].includes(ticket.estado))return false;
  let anterior;
  try{anterior=JSON.parse(ticket.propuesta);}catch{return false;}
  if(mismoContenido(anterior,raw))return true;
  // Una propuesta antigua pudo confirmarse parcialmente. No repetir esas operaciones.
  if(anterior?.operaciones?.length&&anterior.operaciones.some(op=>raw.operaciones.some(n=>mismoContenido(n,op))))
    throw Error('Esta propuesta contiene operaciones ya confirmadas en un intercambio anterior. Pide una nueva propuesta solo con los cambios pendientes.');
  return false;
}
export async function revisarImportacionIA(viajeId,raw,ambito){
  validarPropuesta(raw);
  if(raw.viajeId!==viajeId)throw Error('La propuesta corresponde a otro viaje.');
  const id=await idPropuestaImportada(raw),rid=ticketId(id),[viaje,registros]=await Promise.all([getViaje(viajeId),getRegistros(viajeId)]);
  if(!viaje)throw Error('Viaje no encontrado.');
  const recibo=registros.find(e=>e.id===rid),legado=registros.find(e=>e.id===ticketId(raw.intercambioId)&&e.entidad==='intercambio');
  if(recibo?.estado==='aplicado')return {repetido:true};
  if(recibo?.estado==='recuperado')throw Error('Esta propuesta se deshizo. Genera una nueva para volver a aplicarla.');
  if(revisarReciboAnterior(legado,raw))return {repetido:true};
  const origen=legado?.ambito||ambito||{tipo:'viaje',id:viajeId};
  const revision=prepararImportacionLibre(viaje,registros,raw,id,origen);
  return {...revision,original:raw,exportacionAnterior:!!legado};
}
export async function aplicarImportacionIA(viajeId,revision,indices){
  if(!revision||revision.repetido||!Array.isArray(indices)||!indices.length||new Set(indices).size!==indices.length||
    indices.some(i=>!Number.isInteger(i)||i<0||i>=revision.cambios.length))throw Error('Selecciona al menos un cambio válido.');
  const original=revision.original;
  validarPropuesta(original);
  if(original.viajeId!==viajeId)throw Error('La propuesta corresponde a otro viaje.');
  const id=await idPropuestaImportada(original),rid=ticketId(id),legadoId=ticketId(original.intercambioId);
  // Solo contiene las operaciones seleccionadas; la identidad corresponde al JSON original.
  const raw={...revision.normal,operaciones:indices.map(i=>revision.normal.operaciones[i])};
  const esperados=indices.map(i=>revision.cambios[i]),ticket=revision.ticket;
  if(ticket.id!==rid||ticket.viajeId!==viajeId||ticket.intercambioId!==raw.intercambioId)throw Error('Revisa de nuevo la propuesta.');
  const calcular=(recibo,legado,viaje,registros)=>{
    if(recibo?.estado==='aplicado')return {repetido:true};
    if(recibo?.estado==='recuperado')throw Error('Esta propuesta se deshizo. Genera una nueva para volver a aplicarla.');
    if(recibo)throw Error('Identificador de importación ocupado. Genera una propuesta nueva.');
    if(revisarReciboAnterior(legado,original))return {repetido:true};
    const plan=calcularIntercambio(ticket,viaje,registros,raw,esperados,false,ticket.ambito);
    // Solo se persiste el historial al completar las escrituras. No se toca el ticket antiguo.
    return {...plan,recibo:{...ticket,...plan.meta,autor:auth?.currentUser?.uid||'local'}};
  };
  if(!firebaseReady){
    const data=loadLocal(),i=data.viajes.findIndex(v=>v.id===viajeId),registros=localGetElementos(viajeId);
    if(i<0)throw Error('Viaje inexistente.');
    const plan=calcular(registros.find(e=>e.id===rid),registros.find(e=>e.id===legadoId&&e.entidad==='intercambio'),adaptarViaje(data.viajes[i]),registros);
    if(plan.repetido)return {repetido:true};
    const prevData=JSON.stringify(data),prevEls=JSON.stringify(registros),mapa=new Map(registros.map(r=>[r.id,r]));
    for(const f of plan.filas)mapa.set(f.id,{...mapa.get(f.id),...f.patch,id:f.id});
    mapa.set(rid,plan.recibo);
    if(plan.patchViaje)data.viajes[i]={...data.viajes[i],...plan.patchViaje};
    try{saveLocal(data);localSetElementos(viajeId,[...mapa.values()]);}
    catch(e){localStorage.setItem(STORAGE_KEY,prevData);localStorage.setItem(STORAGE_KEY+'-el-'+viajeId,prevEls);throw e;}
    notify(viajeId);return {aplicado:true,total:plan.filas.length+(plan.patchViaje?1:0)};
  }
  const {doc,runTransaction,serverTimestamp}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const refV=doc(db,'viajes',viajeId),refE=e=>doc(db,'viajes',viajeId,'elementos',e);
  const res=await runTransaction(db,async tx=>{
    const ids=[...new Set([rid,legadoId,...idsLectura(ticket,raw)])];
    const [vs,...snapshots]=await Promise.all([tx.get(refV),...ids.map(e=>tx.get(refE(e)))]);
    if(!vs.exists())throw Error('Viaje no encontrado.');
    const registros=snapshots.filter(s=>s.exists()).map(s=>normalizeElemento({...s.data(),id:s.id}));
    const plan=calcular(registros.find(e=>e.id===rid),registros.find(e=>e.id===legadoId&&e.entidad==='intercambio'),adaptarViaje({...vs.data(),id:viajeId}),registros);
    if(plan.repetido)return {repetido:true};
    if(plan.patchViaje)tx.update(refV,plan.patchViaje);
    for(const f of plan.filas)tx.set(refE(f.id),f.patch,{merge:true});
    tx.set(refE(rid),{...plan.recibo,fechaServidor:serverTimestamp()});
    return {aplicado:true,total:plan.filas.length+(plan.patchViaje?1:0)};
  });
  notify(viajeId);return res;
}

// Biblioteca compartida en ruta privada existente.

 export async function listarBiblioteca(){return (await getRegistros(BIBLIOTECA_ID)).filter(e=>['recomendacion','captura'].includes(e.entidad));}
 // Lecturas acotadas mediante el índice simple estado; no se leen documentos de reserva.
 export async function listarCatalogo(viajeActual=null,pais=null,{incluirBiblioteca=true}={}){
  const viajes=(await listViajes()).filter(v=>!pais||v.id===viajeActual||!(v.paises||[]).length||v.paises.includes(pais)||v.etapas?.some(e=>e.pais===pais));
  const fichas=[],visitados=[],errores=[];
  if(incluirBiblioteca)try{fichas.push(...(await listarBiblioteca()).filter(e=>e.entidad==='recomendacion'&&e.estado!=='archivado').map(fichaBiblioteca));}catch{errores.push('No se pudo consultar la biblioteca.');}
  // Solo cargar las ideas y las visitas confirmadas; no leer ni exportar reservas.
  for(let i=0;i<viajes.length;i+=8)await Promise.all(viajes.slice(i,i+8).map(async v=>{
   try{
    let rows;
    if(!firebaseReady)rows=localGetElementos(v.id).filter(r=>['idea','hecho'].includes(r.estado));
    else{const {collection,getDocs,query,where}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
     const snap=await getDocs(query(collection(db,'viajes',v.id,'elementos'),where('estado','in',['idea','hecho'])));rows=snap.docs.map(d=>({...d.data(),id:d.id}));}
    fichas.push(...rows.filter(r=>r.estado==='idea'&&(!r.entidad||r.entidad==='actividad')).map(r=>fichaIdea(r,v)));
    visitados.push(...rows.filter(r=>r.estado==='hecho'&&(!r.entidad||r.entidad==='actividad')));
   }catch{errores.push('No se pudieron consultar todas las ideas de viajes.');}
  }));
  return {fichas:combinarCatalogo(fichas,visitados),ideas:fichas.filter(r=>r.viajeOrigenId),visitados,errores:[...new Set(errores)]};
 }
 // Guardar una actividad concreta como idea reutilizable; no copiar datos contractuales.
 export async function guardarComoIdea(viajeId,actividad){
  const viaje=await getViaje(viajeId);if(!viaje)throw Error('Viaje no disponible.');
  const actuales=await getElementos(viajeId),original=actuales.find(e=>e.id===actividad.id);
  if(!original||original.estado==='idea')throw Error('Actividad no disponible.');
  if(claveReferencia(original))return {existente:true};
  const idea=ideaDesdeActividad(original,viaje,uuid());
  const coincidencia=actuales.find(e=>e.estado==='idea'&&coincideNombreLugar(fichaIdea(e,viaje),fichaIdea(idea,viaje)));
  const destino=coincidencia||idea;
  const patch={id:original.id,...referenciaCatalogo(fichaIdea(destino,viaje))};
  // El lote es atómico para la nueva idea y la referencia; no sobrescribe otras propiedades.
  await saveElementosBatch(viajeId,[...(coincidencia?[]:[idea]),patch]);return {existente:!!coincidencia};
 }
 export async function guardarBiblioteca(raw,revision=null){
  const id=raw.id||uuid();
  const row=raw.entidad==='captura'?prepararCaptura(raw):prepararRecomendacion(raw);
  const preparar=actual=>{
   if(actual&&(!revision||!mismaRevision(actual,revision)))throw Error('El registro ha cambiado. Abre de nuevo la edición.');
   if(!actual&&revision)throw Error('El registro ya no existe.');
   if(actual&&actual.entidad!==row.entidad)throw Error('Tipo de registro incompatible.');
   return {...row,id,versionContenido:revisionDe(actual).version+1,actualizado:new Date().toISOString()};
  };
  if(!firebaseReady){
   const rows=localGetElementos(BIBLIOTECA_ID),i=rows.findIndex(e=>e.id===id);
   const patch=preparar(rows[i]);if(i>=0)rows[i]={...rows[i],...patch};else rows.push(patch);
   localSetElementos(BIBLIOTECA_ID,rows);notify(BIBLIOTECA_ID);return id;
  }
  const {doc,runTransaction}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const parent=doc(db,'viajes',BIBLIOTECA_ID),ref=doc(db,'viajes',BIBLIOTECA_ID,'elementos',id);
  await runTransaction(db,async tx=>{
   const [p,s]=await Promise.all([tx.get(parent),tx.get(ref)]);
   if(p.exists()&&p.data().entidad!=='biblioteca')throw Error('Ruta reservada ocupada.');
   const patch=preparar(s.exists()?s.data():null);
   if(!p.exists())tx.set(parent,{entidad:'biblioteca',versionEsquema:1});
   tx.set(ref,patch,{merge:true});
  });
  notify(BIBLIOTECA_ID);return id;
 }
 export async function importarBiblioteca(filas,capturaId=null){
  if(!Array.isArray(filas)||!filas.length||filas.length>30)throw Error('Selecciona entre 1 y 30 recomendaciones.');
  const rows=filas.map(r=>prepararRecomendacion({...r,capturaId}));
  const id=await idImportacionBiblioteca(rows);
  const altas=rows.map((r,i)=>({...r,id:id+'-'+i,versionContenido:1,actualizado:new Date().toISOString()}));
  if(!firebaseReady){
   const registros=localGetElementos(BIBLIOTECA_ID);
   if(registros.some(e=>e.id===id))return {repetido:true};
   if(capturaId&&!registros.some(e=>e.id===capturaId&&e.entidad==='captura'))throw Error('Captura no encontrada.');
   localSetElementos(BIBLIOTECA_ID,[...registros,...altas,{id,entidad:'biblioteca-importacion',cantidad:altas.length}]);
   notify(BIBLIOTECA_ID);return {aplicado:true};
  }
  const {doc,runTransaction}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const parent=doc(db,'viajes',BIBLIOTECA_ID),ref=i=>doc(db,'viajes',BIBLIOTECA_ID,'elementos',i);
  const resultado=await runTransaction(db,async tx=>{
   const [p,marca,...resto]=await Promise.all([tx.get(parent),tx.get(ref(id)),...(capturaId?[tx.get(ref(capturaId))]:[]),...altas.map(a=>tx.get(ref(a.id)))]);
   if(p.exists()&&p.data().entidad!=='biblioteca')throw Error('Ruta reservada ocupada.');
   if(marca.exists())return {repetido:true};
   if(capturaId){const c=resto.shift();if(!c.exists()||c.data().entidad!=='captura')throw Error('Captura no encontrada.');}
   if(resto.some(s=>s.exists()))throw Error('Hay registros de esta importación. Revisa antes de repetir.');
   if(!p.exists())tx.set(parent,{entidad:'biblioteca',versionEsquema:1});
   for(const a of altas)tx.set(ref(a.id),a);
   tx.set(ref(id),{entidad:'biblioteca-importacion',cantidad:altas.length,actualizado:new Date().toISOString()});
   return {aplicado:true};
  });
  notify(BIBLIOTECA_ID);return resultado;
 }
 export async function incorporarRecomendacion(recId,viajeId,modo,jornadaId=null,momento=null){
  if(viajeId===BIBLIOTECA_ID)throw Error('Selecciona un viaje.');
  const id=uuid();
  if(!firebaseReady){
   const rec=localGetElementos(BIBLIOTECA_ID).find(r=>r.id===recId),viaje=await getViaje(viajeId),jornada=(await getJornadas(viajeId)).find(j=>j.id===jornadaId);
   if(!viaje||!rec)throw Error('Viaje o recomendación no disponible.');
   return saveElemento(viajeId,copiarRecomendacion(rec,viaje,jornada,modo,id,momento));
  }
  const {doc,runTransaction}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  await runTransaction(db,async tx=>{
   const refV=doc(db,'viajes',viajeId),refR=doc(db,'viajes',BIBLIOTECA_ID,'elementos',recId),refE=i=>doc(db,'viajes',viajeId,'elementos',i);
   const [v,r,j]=await Promise.all([tx.get(refV),tx.get(refR),...(modo==='jornada'&&jornadaId?[tx.get(refE(jornadaId))]:[])]);
   if(!v.exists()||!r.exists()||v.data().entidad==='biblioteca')throw Error('Viaje o recomendación no disponible.');
   const row=copiarRecomendacion({...r.data(),id:r.id},adaptarViaje({...v.data(),id:v.id}),j?.exists()?{...j.data(),id:j.id}:null,modo,id,momento);
   tx.set(refE(id),{...row,versionContenido:1,actualizado:new Date().toISOString()});
  });
  notify(viajeId);return id;
 }
 export async function incorporarIdeaCatalogo(rec,viajeId,modo,jornadaId=null,momento=null){
  if(!rec?.viajeOrigenId||!rec?.ideaOrigenId)throw Error('Idea no disponible.');
  const origen=await getViaje(rec.viajeOrigenId),actual=(await getElementos(rec.viajeOrigenId)).find(e=>e.id===rec.ideaOrigenId&&e.estado==='idea');
  const destino=await getViaje(viajeId);
  if(!origen||!actual||!destino)throw Error('La idea o el viaje ya no están disponibles.');
  const ficha=fichaIdea(actual,origen),jornada=(await getJornadas(viajeId)).find(j=>j.id===jornadaId);
  const fila={...copiarRecomendacion(ficha,destino,jornada,modo,uuid(),momento),...referenciaCatalogo(ficha)};
  if(modo==='idea'&&origen.id===destino.id)throw Error('Esta idea ya pertenece al viaje.');
  return saveElemento(viajeId,fila);
 }
 export async function subscribeBiblioteca(cb){
  if(!firebaseReady){cb(await listarBiblioteca());return subscribeViaje(BIBLIOTECA_ID,async()=>cb(await listarBiblioteca()));}
  const {collection,onSnapshot}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  return onSnapshot(collection(db,'viajes',BIBLIOTECA_ID,'elementos'),s=>cb(s.docs.map(d=>({...d.data(),id:d.id})).filter(e=>['recomendacion','captura'].includes(e.entidad))),e=>cb(null,e));
 }


 export async function getLogistica(viajeId){return (await getRegistros(viajeId)).filter(e=>['documento','preparativo'].includes(e.entidad));}
 export async function guardarLogistica(viajeId,raw,revision=null,confirmado=false){
  if(viajeId===BIBLIOTECA_ID)throw Error('Selecciona un viaje.');
  const id=raw.id||uuid(),row=prepararLogistica(raw);
  const refs=[...new Set([...row.actividadIds,...row.jornadaIds,...(row.reservaIds||[])])];
  const preparar=(actual,viaje,registros)=>{
   if(!viaje)throw Error('Viaje no encontrado.');
   if(actual&&(!revision||!mismaRevision(actual,revision)))throw Error('El registro cambió. Abre de nuevo la edición.');
   if(!actual&&revision)throw Error('Registro no encontrado.');
   if(actual&&actual.entidad!==row.entidad)throw Error('Tipo de registro incompatible.');
   if(cambioReservaProtegido(actual,row)&&!confirmado)throw Error('Confirma los cambios del compromiso fijo.');
   validarReferenciasLogistica(row,viaje,registros);
   return {...row,id,versionContenido:revisionDe(actual).version+1,actualizado:new Date().toISOString()};
  };
  if(!firebaseReady){
   const viaje=await getViaje(viajeId),registros=localGetElementos(viajeId),i=registros.findIndex(e=>e.id===id);
   const patch=preparar(registros[i],viaje,registros);
   if(i>=0)registros[i]={...registros[i],...patch};else registros.push(patch);
   localSetElementos(viajeId,registros);notify(viajeId);return id;
  }
  const {doc,runTransaction}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const v=doc(db,'viajes',viajeId),ref=i=>doc(db,'viajes',viajeId,'elementos',i);
  await runTransaction(db,async tx=>{
   const [vs,actual,...otros]=await Promise.all([tx.get(v),tx.get(ref(id)),...refs.map(i=>tx.get(ref(i)))]);
   const patch=preparar(actual.exists()?actual.data():null,vs.exists()?adaptarViaje({...vs.data(),id:vs.id}):null,otros.filter(s=>s.exists()).map(s=>({...s.data(),id:s.id})));
   tx.set(ref(id),patch,{merge:true});
   if(row.entidad==='reserva')tx.update(v,{revisionPlan:siguientePlan(vs.data())});
  });
  notify(viajeId);return id;
 }


 export async function importarLogistica(viajeId,raws){
  if(viajeId===BIBLIOTECA_ID||!Array.isArray(raws)||!raws.length||raws.length>20)throw Error('Selecciona hasta 20 registros.');
  const rows=raws.map(r=>prepararLogistica({...r,actividadIds:[],jornadaIds:[],etapaIds:[],reservaIds:[],...(r.entidad==='reserva'?{contratacion:'pendiente',pago:null,localizador:null,fijo:false,cubrirCoste:false}:{})}));
  const marca='log-'+await idImportacionBiblioteca(rows),altas=rows.map((r,i)=>({...r,id:marca+'-'+i,versionContenido:1,actualizado:new Date().toISOString()}));
  if(!firebaseReady){
   if(!await getViaje(viajeId))throw Error('Viaje no encontrado.');
   const registros=localGetElementos(viajeId);if(registros.some(e=>e.id===marca))return {repetido:true};
   localSetElementos(viajeId,[...registros,...altas,{id:marca,entidad:'logistica-importacion',cantidad:altas.length}]);
   notify(viajeId);return {aplicado:true};
  }
  const {doc,runTransaction}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const v=doc(db,'viajes',viajeId),ref=i=>doc(db,'viajes',viajeId,'elementos',i);
  const res=await runTransaction(db,async tx=>{
   const [vs,m,...otros]=await Promise.all([tx.get(v),tx.get(ref(marca)),...altas.map(r=>tx.get(ref(r.id)))]);
   if(!vs.exists()||vs.data().entidad==='biblioteca')throw Error('Viaje no encontrado.');
   if(m.exists())return {repetido:true};
   if(otros.some(s=>s.exists()))throw Error('Hay registros de esta importación.');
   for(const a of altas)tx.set(ref(a.id),a);
   tx.set(ref(marca),{entidad:'logistica-importacion',cantidad:altas.length,actualizado:new Date().toISOString()});
   return {aplicado:true};
  });
  notify(viajeId);return res;
 }

 // Solo modifica la valoración explícita, no el estado, fecha ni compromiso fijo.
 export async function actualizarValoracion(viajeId,id,valor,revision){
  if(viajeId===BIBLIOTECA_ID||!id||id.includes('/'))throw Error('Actividad no válida.');
  const preparar=actual=>{
   if(!actual||!mismaRevision(actual,revision))throw Error('La actividad ha cambiado. Revisa antes de guardar.');
   return {valoracion:validarValoracion(actual,valor),versionContenido:revisionDe(actual).version+1,actualizado:new Date().toISOString()};
  };
  if(!firebaseReady){
   const registros=localGetElementos(viajeId),i=registros.findIndex(e=>e.id===id),patch=preparar(registros[i]);
   registros[i]={...registros[i],...patch};localSetElementos(viajeId,registros);notify(viajeId);return;
  }
  const {doc,runTransaction}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
  const ref=doc(db,'viajes',viajeId,'elementos',id);
  await runTransaction(db,async tx=>{const snap=await tx.get(ref);tx.update(ref,preparar(snap.exists()?snap.data():null));});
 }


// Edición geográfica independiente: no modifica los datos de contratación ni recrea registros borrados.
export async function actualizarCoordenadas(viajeId,id,lat,lng,revision){
 if(viajeId===BIBLIOTECA_ID||!viajeId||viajeId.includes('/')||!id||id.includes('/'))throw Error('Registro no válido.');
 const coords=normalizarCoordenadas(lat,lng);
 const preparar=actual=>{
  if(!actual||!mismaRevision(actual,revision))throw Error('El registro ha cambiado. Abre de nuevo la ubicación.');
  if(actual.entidad&&!['actividad','reserva'].includes(actual.entidad))throw Error('No es un lugar del viaje.');
  return {...coords,versionContenido:revisionDe(actual).version+1,actualizado:new Date().toISOString()};
 };
 if(!firebaseReady){
  const registros=localGetElementos(viajeId),i=registros.findIndex(e=>e.id===id),patch=preparar(registros[i]);
  registros[i]={...registros[i],...patch};localSetElementos(viajeId,registros);notify(viajeId);return;
 }
 const {doc,runTransaction}=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js');
 const ref=doc(db,'viajes',viajeId,'elementos',id);
 await runTransaction(db,async tx=>{const snap=await tx.get(ref);tx.update(ref,preparar(snap.exists()?snap.data():null));});
}
