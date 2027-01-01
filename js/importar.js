import {datosCatalogo} from './catalogo.js';
import {CAMPOS_CLASIFICACION,clasificacionValida,tituloAutomatico,descripcionUnificada} from './clasificacion-actividad.js';
import {normalizarCoordenadas} from './geo.js';
import {fechaIsoValida,ordenarEtapas} from './modelo.js';
import {regionEtapa} from './regiones-es.js';
import { uuid, normalizarFranja, franjaDesdeHora, parseFecha, toIso } from './calculos.js';

const ETAPA_COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#dc2626', '#0891b2'];

export function extraerJsonDeTexto(texto) {
  const t = texto.trim();
  try {
    return JSON.parse(t);
  } catch {
    const m = t.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (m) return JSON.parse(m[1].trim());
    const start = t.indexOf('{');
    const end = t.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(t.slice(start, end + 1));
    throw new Error('No se encontró JSON válido en el texto.');
  }
}

export function validarBoceto(raw) {
  const avisos = [];
  if (raw.formato !== 'boceto-viaje') avisos.push({ tipo: 'warn', msg: 'Falta formato "boceto-viaje"; se intentará importar igual.' });
  const v = raw.viaje;
  if (!v?.nombre || !v?.fechaInicio || !v?.fechaFin) {
    throw new Error('El boceto necesita viaje.nombre, fechaInicio y fechaFin.');
  }
  if (!fechaIsoValida(v.fechaInicio)||!fechaIsoValida(v.fechaFin)) avisos.push({tipo:'error',msg:'Fechas de viaje no válidas.'});
  if (v.fechaFin < v.fechaInicio) avisos.push({ tipo: 'error', msg: 'La fecha de vuelta es anterior a la de ida.' });
  const etapasIn = raw.etapas || [];
  const claveToId = {};
  const etapas = etapasIn.map((e, i) => {
    const id = e.clave || `etapa-${i}`;
    claveToId[e.clave || id] = id;
    if ((e.fechaInicio&&!fechaIsoValida(e.fechaInicio))||(e.fechaFin&&!fechaIsoValida(e.fechaFin))||(e.fechaInicio && e.fechaFin && e.fechaFin < e.fechaInicio)) {
      avisos.push({ tipo: 'error', msg: `Etapa "${e.nombre}": fechas incoherentes.` });
    }
    const pais=(e.pais || v.pais || '').toUpperCase() || null;
    const region=regionEtapa({pais,ccaa:e.ccaa});
    if(e.ccaa&&!region)avisos.push({tipo:'warn',msg:`Etapa "${e.nombre||id}": comunidad autónoma no válida, se omitirá.`});
    return {
      id,
      nombre: e.nombre || id,
      fechaInicio: e.fechaInicio || null,
      fechaFin: e.fechaFin || null,
      color: ETAPA_COLORS[i % ETAPA_COLORS.length],
      resumen: e.resumen || '',
      pais,
      ...(region?{ccaa:region.codigo}:{}),
    };
  });
  const elementos = [];
  for (const [idx, el] of (raw.elementos || []).entries()) {
    if (!el.tipo || !el.titulo) {
      avisos.push({ tipo: 'warn', msg: `Elemento ${idx + 1}: falta tipo o título, omitido.` });
      continue;
    }
    if((el.fecha&&!fechaIsoValida(el.fecha))||(el.fechaFin&&!fechaIsoValida(el.fechaFin))||(el.fechaFin&&(!el.fecha||el.fechaFin<el.fecha)))avisos.push({tipo:'error',msg:'Fechas incoherentes: '+el.titulo});
    let estado = el.estado || 'idea';
    let fecha = el.fecha || null;
    if (estado === 'planificado' && !fecha) {
      avisos.push({ tipo: 'warn', msg: `"${el.titulo}": planificado sin fecha → se guarda como idea.` });
      estado = 'idea';
      fecha = null;
    }
    if (fecha && (fecha < v.fechaInicio || fecha > v.fechaFin)) {
      avisos.push({ tipo: 'warn', msg: `"${el.titulo}": fecha fuera del viaje → idea sin fecha.` });
      estado = 'idea';
      fecha = null;
    }
    const etapaKey = el.etapa;
    let etapaId = etapaKey ? claveToId[etapaKey] : null;
    if (etapaKey && !etapaId) {
      avisos.push({ tipo: 'warn', msg: `"${el.titulo}": etapa "${etapaKey}" desconocida.` });
    }
    if (fecha && !etapaId && etapas.length) {
      for (const e of etapas) {
        if (e.fechaInicio && e.fechaFin && fecha >= e.fechaInicio && fecha <= e.fechaFin) {
          etapaId = e.id;
          break;
        }
      }
    }
    for (const link of el.enlaces || []) {
      if (link.url && !/^https?:\/\//i.test(link.url)) {
        avisos.push({ tipo: 'warn', msg: `"${el.titulo}": enlace dudoso ${link.url}` });
      }
    }
    let posicion={};
    if(Object.hasOwn(el,'lat')||Object.hasOwn(el,'lng')){
      try{
        if(!Object.hasOwn(el,'lat')||!Object.hasOwn(el,'lng')||![el.lat,el.lng].every(n=>n===null||typeof n==='number'))throw Error('Indica ambos campos numéricos.');
        posicion=normalizarCoordenadas(el.lat,el.lng);
      }catch{avisos.push({tipo:'warn',msg:`"${el.titulo}": coordenadas incompletas o inválidas; el lugar queda pendiente de ubicar.`});}
    }
    const clasificacion=Object.fromEntries(CAMPOS_CLASIFICACION.filter(k=>Object.hasOwn(el,k)).map(k=>[k,el[k]]));
    const estructurada=!!el.claseActividad&&clasificacionValida(el);
    if(el.claseActividad&&!estructurada)avisos.push({tipo:'warn',msg:'Clasificación no válida: '+el.titulo+'. Se conserva el título original.'});
    let catalogo={};try{catalogo=datosCatalogo(el);}catch{avisos.push({tipo:'warn',msg:'Datos de recomendación inválidos: '+el.titulo+'. Se omiten.'});}
    elementos.push({
      ...catalogo,...posicion,...(estructurada?clasificacion:{}),
      id: uuid(),
      tipo: el.tipo,
      estado,
      etapaId,
      fecha,
      fechaFin: el.fechaFin || null,
      franja: franjaDesdeHora(el.hora) || (el.franja ? normalizarFranja(el.franja) : null),
      hora: el.hora || null,
      horaFin: el.horaFin || null,
      titulo: estructurada?(tituloAutomatico({...el,estado})||el.titulo):el.titulo,
      descripcion: descripcionUnificada(el) || null,
      ubicacion: el.ubicacion || null,
      categoria: el.categoria || null,
      notas: null,
      recomendadoPor: el.recomendadoPor || null,
      valoracion: el.valoracion || null,
      coste: el.coste ?? 0,
      costeReal: el.costeReal ?? null,
      unidadCoste: el.unidadCoste || 'pp',
      reserva: el.reserva || (estado === 'reservado' ? 'reservado' : null),
      localizador: el.localizador || null,
      condicional: !!el.condicional,
      pais: (el.pais || etapas.find((e) => e.id === etapaId)?.pais || v.pais || '').toUpperCase() || null,
      origen: el.origen || null,
      destino: el.destino || null,
      medio: el.medio || null,
      enlaces: el.enlaces || [],
    });
  }
  const viaje = {
    id: uuid(),
    nombre: v.nombre,
    fechaInicio: v.fechaInicio,
    fechaFin: v.fechaFin,
    viajeros: v.viajeros || 2,
    moneda: v.moneda || 'EUR',
    portada: ETAPA_COLORS[0],
    estado: 'boceto',
    etapas:ordenarEtapas(etapas),
    paises: [...new Set([v.pais, ...(v.paises || []), ...etapas.map((e) => e.pais)].filter(Boolean).map((p) => p.toUpperCase()))],
    notas: v.notas || {},
    notasDia: v.notasDia || {},
  };
  const resumen = {
    etapas: etapas.length,
    ideas: elementos.filter((e) => e.estado === 'idea').length,
    planes: elementos.filter((e) => e.estado !== 'idea').length,
  };
  return { viaje, elementos, avisos, resumen };
}

/** Preparar únicamente altas: no sustituye el viaje ni modifica registros existentes. */
export function prepararAltasBoceto(previa,destino,existentes=[]){
  if(!destino||!previa||previa.avisos.some(a=>a.tipo==='error'))throw Error('Corrige los errores del boceto antes de importar.');
  const clave=e=>JSON.stringify([e.titulo,e.fecha||null]);
  const vistos=new Set(existentes.map(clave)),filas=[],avisos=[];
  let omitidos=0;
  for(const el of previa.elementos){
    const origen=previa.viaje.etapas.find(e=>e.id===el.etapaId);
    const etapa=origen&&destino.etapas.find(e=>e.nombre===origen.nombre);
    if(origen&&!etapa)avisos.push(`"${el.titulo}": no existe una etapa con ese nombre; queda sin etapa.`);
    const fuera=el.fecha&&((destino.fechaInicio&&el.fecha<destino.fechaInicio)||(destino.fechaFin&&(el.fecha>destino.fechaFin||(el.fechaFin&&el.fechaFin>destino.fechaFin))));
    const row={...el,etapaId:etapa?.id||null,...(fuera?{fecha:null,fechaFin:null,estado:'idea'}:{})};
    if(fuera)avisos.push(`"${el.titulo}": fuera de las fechas del viaje; se añadirá como idea sin fecha.`);
    const k=clave(row);
    if(vistos.has(k)){omitidos++;continue;}
    vistos.add(k);filas.push(row);
  }
  return {filas,omitidos,avisos};
}

/** Importar JSON de La Gomera (Descargar el viaje en JSON para Cursor.json) */
export function convertirGomeraJson(raw) {
  const v = raw.viaje || raw;
  const etapas = (v.destinos || ['La Gomera']).map((nombre, i) => ({
    id: nombre.toLowerCase().replace(/\s+/g, '-'),
    nombre,
    fechaInicio: v.fecha_inicio || v.fechaInicio,
    fechaFin: v.fecha_fin || v.fechaFin,
    color: ETAPA_COLORS[i % ETAPA_COLORS.length],
    resumen: '',
  }));
  const clave = Object.fromEntries(etapas.map((e) => [e.nombre, e.id]));
  const elementos = (raw.items || []).map((it) => {
    const zona = it.isla_o_zona || it.isla || '';
    let etapaId = etapas[0]?.id;
    for (const e of etapas) {
      if (zona.toLowerCase().includes(e.nombre.toLowerCase().split(' ')[0])) etapaId = e.id;
    }
    const estadoMap = { propuesto: 'planificado', idea: 'idea', condicional: 'idea', pendiente: 'idea' };
    return {
      id: uuid(),
      tipo: mapTipoGomera(it.tipo),
      estado: estadoMap[it.estado] || (it.fecha ? 'planificado' : 'idea'),
      etapaId,
      fecha: it.fecha || null,
      franja: franjaDesdeHora(it.hora_inicio_local) || (it.franja ? normalizarFranja(it.franja) : null),
      hora: it.hora_inicio_local || null,
      horaFin: it.hora_fin_local || null,
      titulo: it.titulo,
      descripcion: it.descripcion || null,
      ubicacion: it.ubicacion || zona,
      notas: it.estado,
      coste: it.coste_eur || 0,
      unidadCoste: 'pp',
      enlaces: [],
    };
  });
  const viaje = {
    id: uuid(),
    nombre: v.titulo || v.nombre || 'Viaje importado',
    fechaInicio: v.fecha_inicio || v.fechaInicio,
    fechaFin: v.fecha_fin || v.fechaFin,
    viajeros: v.viajeros_planificados || 2,
    moneda: v.moneda || 'EUR',
    portada: ETAPA_COLORS[1],
    estado: 'boceto',
    etapas:ordenarEtapas(etapas),
    notasDia: {},
  };
  return validarBoceto({
    formato: 'boceto-viaje',
    version: 1,
    viaje: {
      nombre: viaje.nombre,
      fechaInicio: viaje.fechaInicio,
      fechaFin: viaje.fechaFin,
      viajeros: viaje.viajeros,
      moneda: viaje.moneda,
    },
    etapas: viaje.etapas.map((e) => ({
      clave: e.id,
      nombre: e.nombre,
      fechaInicio: e.fechaInicio,
      fechaFin: e.fechaFin,
      ...(e.pais?{pais:e.pais}:{}),
      ...(e.ccaa?{ccaa:e.ccaa}:{}),
    })),
    elementos: elementos.map((e) => ({ ...e, etapa: e.etapaId })),
  });
}

function mapTipoGomera(t) {
  const m = { vuelo: 'transporte', actividad: 'actividad', comida: 'comida', alojamiento: 'alojamiento' };
  return m[t] || 'actividad';
}

function cellStr(v) {
  if (v == null) return '';
  if (v instanceof Date) return toIso(v);
  return String(v).trim();
}

function fechaDeCelda(v) {
  if (v instanceof Date) return toIso(v);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  return null;
}

/** Convierte libro Excel Vacaciones_* al modelo de la app. Requiere XLSX global (SheetJS). */
export function importarExcelWorkbook(wb, nombreSugerido) {
  const avisos = [];
  const consolidado = wb.Sheets['Consolidado'] || wb.Sheets[wb.SheetNames[0]];
  const XLSX = window.XLSX;
  const get = (ws, addr) => {
    const c = ws[addr];
    return c ? c.v : null;
  };
  const fi = fechaDeCelda(get(consolidado, 'C2'));
  const ff = fechaDeCelda(get(consolidado, 'C3'));
  if(fi&&ff&&(!fechaIsoValida(fi)||!fechaIsoValida(ff)||ff<fi))throw Error('Fechas de ida y vuelta incoherentes en Excel.');
  if (!fi || !ff) throw new Error('No se leyeron Fecha Ida/Vuelta en Consolidado C2/C3.');
  const viajeros = Number(get(consolidado, 'C5')) || 2;

  const etapasMap = new Map();
  const etapas = [];
  function etapaDeUbicacion(u) {
    if (!u) return null;
    const key = String(u).trim().toLowerCase();
    if (!key) return null;
    if (!etapasMap.has(key)) {
      const id = `z-${etapasMap.size}`;
      etapasMap.set(key, id);
      etapas.push({
        id,
        nombre: String(u).trim(),
        fechaInicio: null,
        fechaFin: null,
        color: ETAPA_COLORS[etapas.length % ETAPA_COLORS.length],
        resumen: '',
      });
    }
    return etapasMap.get(key);
  }

  const elementos = [];
  const act = wb.Sheets['Actividades'];
  if (act) {
    const ref = act['!ref'];
    if (ref) {
      const range = XLSX.utils.decode_range(ref);
      for (let r = 4; r <= range.e.r; r++) {
        const fecha = fechaDeCelda(act[XLSX.utils.encode_cell({ r, c: 1 })]?.v);
        const titulo = cellStr(act[XLSX.utils.encode_cell({ r, c: 2 })]?.v);
        if (fecha && titulo) {
          const ubic = cellStr(act[XLSX.utils.encode_cell({ r, c: 4 })]?.v);
          elementos.push({
            id: uuid(),
            tipo: /comida|cena/i.test(titulo) ? 'comida' : 'actividad',
            estado: 'planificado',
            etapaId: etapaDeUbicacion(ubic),
            fecha,
            franja: normalizarFranja(cellStr(act[XLSX.utils.encode_cell({ r, c: 7 })]?.v)),
            titulo,
            descripcion: cellStr(act[XLSX.utils.encode_cell({ r, c: 3 })]?.v) || null,
            ubicacion: ubic || null,
            coste: Number(act[XLSX.utils.encode_cell({ r, c: 8 })]?.v) || 0,
            unidadCoste: 'pp',
            notas: cellStr(act[XLSX.utils.encode_cell({ r, c: 10 })]?.v) || null,
            enlaces: linksFromCells(act, r, [5, 6]),
          });
        }
        const propTit = cellStr(act[XLSX.utils.encode_cell({ r, c: 13 })]?.v);
        if (propTit) {
          const ubicP = cellStr(act[XLSX.utils.encode_cell({ r, c: 15 })]?.v);
          elementos.push({
            id: uuid(),
            tipo: 'actividad',
            estado: 'idea',
            etapaId: etapaDeUbicacion(ubicP),
            titulo: propTit,
            descripcion: cellStr(act[XLSX.utils.encode_cell({ r, c: 14 })]?.v) || null,
            ubicacion: ubicP || null,
            categoria: propTit.split(' ')[0],
            notas: cellStr(act[XLSX.utils.encode_cell({ r, c: 19 })]?.v) || null,
            coste: Number(act[XLSX.utils.encode_cell({ r, c: 18 })]?.v) || 0,
            unidadCoste: 'pp',
            enlaces: linksFromCells(act, r, [16, 17]),
          });
        }
      }
    }
  }

  const rest = wb.Sheets['Restuarantes'] || wb.Sheets['Restaurantes'];
  if (rest) {
    const range = XLSX.utils.decode_range(rest['!ref'] || 'A1');
    for (let r = 4; r <= range.e.r; r++) {
      const fecha = fechaDeCelda(rest[XLSX.utils.encode_cell({ r, c: 1 })]?.v);
      const titulo = cellStr(rest[XLSX.utils.encode_cell({ r, c: 2 })]?.v);
      if (fecha && titulo) {
        const ubic = cellStr(rest[XLSX.utils.encode_cell({ r, c: 3 })]?.v);
        elementos.push({
          id: uuid(),
          tipo: 'comida',
          estado: 'planificado',
          etapaId: etapaDeUbicacion(ubic),
          fecha,
          franja: inferirFranjaComida(rest, r),
          titulo,
          ubicacion: ubic,
          coste: Number(rest[XLSX.utils.encode_cell({ r, c: 6 })]?.v) || 0,
          unidadCoste: 'pp',
          notas: cellStr(rest[XLSX.utils.encode_cell({ r, c: 7 })]?.v),
          enlaces: linksFromCells(rest, r, [5]),
        });
      }
      const prop = cellStr(rest[XLSX.utils.encode_cell({ r, c: 10 })]?.v);
      if (prop) {
        elementos.push({
          id: uuid(),
          tipo: 'comida',
          estado: 'idea',
          etapaId: etapaDeUbicacion(cellStr(rest[XLSX.utils.encode_cell({ r, c: 11 })]?.v)),
          titulo: prop,
          valoracion: cellStr(rest[XLSX.utils.encode_cell({ r, c: 12 })]?.v),
          recomendadoPor: extraerRecomendado(cellStr(rest[XLSX.utils.encode_cell({ r, c: 15 })]?.v)),
          notas: cellStr(rest[XLSX.utils.encode_cell({ r, c: 15 })]?.v),
          coste: Number(rest[XLSX.utils.encode_cell({ r, c: 14 })]?.v) || 0,
          unidadCoste: 'pp',
          enlaces: linksFromCells(rest, r, [13]),
        });
      }
    }
  }

  const trans = wb.Sheets['Transporte'];
  if (trans) {
    for (let r = 4; r <= 20; r++) {
      const fecha = fechaDeCelda(trans[XLSX.utils.encode_cell({ r, c: 1 })]?.v);
      const origen = cellStr(trans[XLSX.utils.encode_cell({ r, c: 2 })]?.v);
      if (!fecha || !origen) continue;
      const destino = cellStr(trans[XLSX.utils.encode_cell({ r, c: 3 })]?.v);
      elementos.push({
        id: uuid(),
        tipo: 'transporte',
        estado: 'reservado',
        etapaId: etapas[0]?.id || null,
        fecha,
        titulo: `${origen} → ${destino}`,
        origen,
        destino,
        medio: cellStr(trans[XLSX.utils.encode_cell({ r, c: 6 })]?.v),
        hora: timeStr(trans[XLSX.utils.encode_cell({ r, c: 4 })]?.v),
        horaFin: timeStr(trans[XLSX.utils.encode_cell({ r, c: 5 })]?.v),
        coste: Number(trans[XLSX.utils.encode_cell({ r, c: 7 })]?.v) || 0,
        unidadCoste: 'pp',
        notas: cellStr(trans[XLSX.utils.encode_cell({ r, c: 8 })]?.v),
        enlaces: [],
      });
    }
    for (let r = 23; r <= 30; r++) {
      const fiA = fechaDeCelda(trans[XLSX.utils.encode_cell({ r, c: 1 })]?.v);
      const ffA = fechaDeCelda(trans[XLSX.utils.encode_cell({ r, c: 2 })]?.v);
      if (fiA&&ffA&&ffA<fiA)throw Error('Fechas de alquiler invertidas en Excel.');
      if (!fiA) continue;
      const alquiler = Number(trans[XLSX.utils.encode_cell({ r, c: 5 })]?.v);
      if (!alquiler) continue;
      elementos.push({
        id: uuid(),
        tipo: 'coche',
        estado: 'reservado',
        etapaId: etapas[0]?.id,
        fecha: fiA,
        fechaFin: ffA || fiA,
        titulo: 'Alquiler coche',
        coste: alquiler,
        unidadCoste: 'total',
        notas: cellStr(trans[XLSX.utils.encode_cell({ r, c: 8 })]?.v),
        enlaces: [],
      });
    }
  }

  const alo = wb.Sheets['Alojamiento'];
  if (alo) {
    for (let r = 1; r <= 20; r++) {
      const nombre = cellStr(alo[XLSX.utils.encode_cell({ r, c: 3 })]?.v);
      const entrada = fechaDeCelda(alo[XLSX.utils.encode_cell({ r, c: 1 })]?.v);
      const salida = fechaDeCelda(alo[XLSX.utils.encode_cell({ r, c: 2 })]?.v);
      const precio = Number(alo[XLSX.utils.encode_cell({ r, c: 7 })]?.v);
      if(entrada&&salida&&salida<entrada)throw Error('Fechas de alojamiento invertidas en Excel.');
      if (nombre && entrada && salida && precio) {
        const ubic = cellStr(alo[XLSX.utils.encode_cell({ r, c: 4 })]?.v);
        elementos.push({
          id: uuid(),
          tipo: 'alojamiento',
          estado: 'reservado',
          etapaId: etapaDeUbicacion(ubic),
          fecha: entrada,
          fechaFin: salida,
          titulo: nombre,
          ubicacion: ubic,
          coste: precio,
          unidadCoste: 'total',
          notas: cellStr(alo[XLSX.utils.encode_cell({ r, c: 8 })]?.v),
          enlaces: [],
        });
      }
    }
  }

  if (!etapas.length) {
    etapas.push({
      id: 'general',
      nombre: 'General',
      fechaInicio: fi,
      fechaFin: ff,
      color: ETAPA_COLORS[0],
      resumen: '',
    });
  }

  const viaje = {
    id: uuid(),
    nombre: nombreSugerido || `Viaje ${fi}`,
    fechaInicio: fi,
    fechaFin: ff,
    viajeros,
    moneda: 'EUR',
    portada: ETAPA_COLORS[0],
    estado: 'planificando',
    etapas:ordenarEtapas(etapas),
    notasDia: {},
  };
  return {
    viaje,
    elementos,
    avisos,
    resumen: {
      etapas: etapas.length,
      ideas: elementos.filter((e) => e.estado === 'idea').length,
      planes: elementos.filter((e) => e.estado !== 'idea').length,
    },
  };
}

function linksFromCells(ws, r, cols) {
  const XLSX = window.XLSX;
  const out = [];
  const labels = ['Web', 'Mapa', 'Ruta'];
  const clases = ['web', 'mapa', 'mapa'];
  cols.forEach((c, i) => {
    const v = ws[XLSX.utils.encode_cell({ r, c })]?.v;
    const url = typeof v === 'string' && v.startsWith('http') ? v : null;
    if (url) out.push({ etiqueta: labels[i] || 'Enlace', url, clase: clases[i] || 'web' });
  });
  return out;
}

function timeStr(v) {
  if (v instanceof Date) return v.toTimeString().slice(0, 5);
  if (typeof v === 'string' && /\d{1,2}:\d{2}/.test(v)) return v.slice(0, 5);
  return null;
}

function inferirFranjaComida(ws, r) {
  const XLSX = window.XLSX;
  const h = cellStr(ws[XLSX.utils.encode_cell({ r, c: 4 })]?.v).toLowerCase();
  if (h.includes('medio') || h.includes('14') || h.includes('13')) return 'mediodía';
  if (h.includes('noche') || h.includes('21') || h.includes('20')) return 'noche';
  return 'mediodía';
}

function extraerRecomendado(notas) {
  if (!notas) return null;
  const m = notas.match(/Recomendaci[oó]n\s+([^;)]+)/i);
  return m ? m[1].trim() : null;
}

export function exportarViajeJson(viaje, elementos) {
  return JSON.stringify({ viaje, elementos, exportado: new Date().toISOString() }, null, 2);
}

export function exportarCsv(elementos, viaje) {
  const headers = ['tipo', 'estado', 'fecha', 'franja', 'titulo', 'etapaId', 'coste', 'notas'];
  const lines = [headers.join(',')];
  for (const e of elementos) {
    lines.push(
      headers
        .map((h) => `"${String(e[h] ?? '').replace(/"/g, '""')}"`)
        .join(','),
    );
  }
  return lines.join('\n');
}