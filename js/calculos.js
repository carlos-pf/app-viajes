import {grupoLogistica} from './clasificacion-actividad.js';
import { fuentesCoste } from './logistica.js';
import { FRANJAS } from './config.js';
import { fechaIsoValida, estadoViaje } from './modelo.js';

export function normalizarFranja(f) {
  if (!f) return null;
  const s = String(f)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');
  if (s.includes('mediodia')) return 'mediodía';
  if (s.includes('manana')) return 'mañana';
  if (s.includes('noche')) return 'noche';
  if (s.includes('tarde')) return 'tarde';
  return 'tarde';
}

export function franjaDesdeHora(h) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(h||''))) return null;
  const hour=Number(h.slice(0,2));
  if(hour>=6&&hour<12)return 'mañana';
  if(hour>=12&&hour<15)return 'mediodía';
  if(hour>=15&&hour<21)return 'tarde';
  return 'noche';
}

export function parseFecha(iso) {
  if (!fechaIsoValida(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toIso(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function hoyIso() {
  return toIso(new Date());
}

export function formatoFecha(iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  const dt = parseFecha(iso);
  if (!dt) return '';
  return dt.toLocaleDateString('es-ES', opts);
}

export function rangoFechas(a, b) {
  const da = parseFecha(a);
  const db = parseFecha(b);
  if (!da || !db) return '';
  const mismoAnio = da.getFullYear() === db.getFullYear();
  const fa = da.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', ...(mismoAnio ? {} : { year: 'numeric' }) });
  const fb = db.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  return `${fa} – ${fb}`;
}

export function diasEntre(inicio, fin) {
  const a = parseFecha(inicio);
  const b = parseFecha(fin);
  if (!a || !b || b < a) return [];
  const out = [];
  const cur = new Date(a);
  while (cur <= b) {
    out.push(toIso(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

export function nochesEntre(inicio, fin) {
  const a = parseFecha(inicio);
  const b = parseFecha(fin);
  if (!a || !b) return 1;
  return Math.max(1, Math.round((b - a) / 86400000));
}

export function etapasEnDia(viaje, fecha) {
  return (viaje?.etapas || []).filter(
    (e) => e.fechaInicio && e.fechaFin && fecha >= e.fechaInicio && fecha <= e.fechaFin,
  );
}

export function etapaPorFecha(viaje, fecha) {
  const en = etapasEnDia(viaje, fecha);
  if (en.length) return en[en.length - 1];
  return viaje?.etapas?.[0] || null;
}

export function inferirEtapaId(viaje, fecha) {
  return etapaPorFecha(viaje, fecha)?.id ?? null;
}

export function paisesDeViaje(viaje) {
  const set = new Set(viaje?.paises || []);
  for (const e of viaje?.etapas || []) if (e.pais) set.add(e.pais);
  return [...set];
}

function num(n) {
  const x = Number(n);
  return Number.isFinite(x) ? x : 0;
}

function cuenta(el) {
  return el && !['idea','descartado','alternativa','archivado'].includes(el.estado)&&!['documento','preparativo','evento-reserva'].includes(el.entidad);
}

function totalGrupo(el, viaje, campo) {
  const viajeros = Math.max(1, num(viaje?.viajeros) || 2);
  const coste = num(el[campo]);
  return el.unidadCoste === 'pp' ? coste * viajeros : coste;
}

/**
 * Coste por persona de un elemento en una fecha concreta.
 * campo: 'coste' (estimado) o 'costeReal'.
 */
export function costeEnFechaPP(el, viaje, fecha, campo = 'coste') {
  if (!cuenta(el) || !num(el[campo])) return 0;
  const viajeros = Math.max(1, num(viaje?.viajeros) || 2);
  if (el.tipo === 'alojamiento' && el.fecha && el.fechaFin) {
    if (fecha < el.fecha || fecha >= el.fechaFin) return 0;
    return totalGrupo(el, viaje, campo) / viajeros / nochesEntre(el.fecha, el.fechaFin);
  }
  if (el.tipo === 'coche' && el.fecha && el.fechaFin) {
    if (fecha < el.fecha || fecha > el.fechaFin) return 0;
    return totalGrupo(el, viaje, campo) / viajeros / (diasEntre(el.fecha, el.fechaFin).length || 1);
  }
  if (el.fecha !== fecha) return 0;
  return el.unidadCoste === 'pp' ? num(el[campo]) : num(el[campo]) / viajeros;
}

/** Coste total por persona de un elemento durante todo el viaje. */
export function costeElementoPP(el, viaje, campo = 'coste') {
  if (!cuenta(el) || !num(el[campo])) return 0;
  const viajeros = Math.max(1, num(viaje?.viajeros) || 2);
  return totalGrupo(el, viaje, campo) / viajeros;
}

const CATEGORIAS_GASTO = {
  actividad: 'Actividades',
  entrada: 'Actividades',
  comida: 'Restaurantes',
  transporte: 'Transporte',
  coche: 'Transporte',
  alojamiento: 'Alojamiento',
  otro: 'Otros',
};

export function categoriaGasto(el) {
  return CATEGORIAS_GASTO[el.tipo] || 'Otros';
}

/** Totales por persona: global, por categoría, por etapa y por día. */
export function totalesViaje(elementos, viaje, campo = 'coste') {
  const porCategoria = {};
  const porEtapa = {};
  const porDia = {};
  let total = 0;
  const dias = diasEntre(viaje.fechaInicio, viaje.fechaFin);
  for (const d of dias) porDia[d] = 0;

  for (const el of fuentesCoste(elementos,campo)) {
    const pp = costeElementoPP(el, viaje, campo);
    if (!pp) continue;
    total += pp;
    const cat = categoriaGasto(el);
    porCategoria[cat] = (porCategoria[cat] || 0) + pp;
    const etapa = el.etapaId || (el.fecha ? inferirEtapaId(viaje, el.fecha) : null) || 'sin-etapa';
    porEtapa[etapa] = (porEtapa[etapa] || 0) + pp;
    for (const d of dias) porDia[d] += costeEnFechaPP(el, viaje, d, campo);
  }
  return { total, porCategoria, porEtapa, porDia, dias };
}

/** 'deseo' (aspiracional, sin fechas), 'proximo', 'actual' o 'pasado'. */
export function clasificarViaje(viaje) {
  return estadoViaje(viaje, hoyIso());
}

export function diasPara(fechaIso, hoy=hoyIso()) {
  if(!fechaIso || !parseFecha(fechaIso) || !parseFecha(hoy)) return null;
  return Math.round((Date.parse(fechaIso+'T00:00:00Z')-Date.parse(hoy+'T00:00:00Z'))/86400000);
}
export function etiquetaCuentaViaje(viaje,hoy=hoyIso()){
  const estado=estadoViaje(viaje,hoy),dias=diasPara(viaje.fechaInicio,hoy);
  return estado==='actual'?'En curso':estado==='proximo'&&dias===1?'Mañana':estado==='proximo'&&dias>1?'En '+dias+' días':'Planeado';
}
/** Estimación de partidas históricas, no coste real ni previsión de gasto restante. */
export function estimacionPartidas(elementos,viaje){
  const pp=totalesViaje(elementos,viaje,'coste').total;
  return pp>0?{pp,total:pp*Math.max(1,num(viaje?.viajeros)||2)}:null;
}
export function textoEstimacion(estimacion,moneda){
  return estimacion?'Estimación de partidas · '+formatoEuros(estimacion.pp,moneda)+' pp':'';
}

export function elementosPorFranja(elementos, fecha) {
  const porFranja = Object.fromEntries(FRANJAS.map((f) => [f, []]));
  for (const e of elementos) {
    if (['idea','descartado','alternativa'].includes(e.estado)) continue;
    if (e.fecha !== fecha) continue;
    if (e.tipo === 'alojamiento' && e.fechaFin) continue;
    const fr = franjaDesdeHora(e.hora) || normalizarFranja(e.franja) || 'tarde';
    porFranja[fr].push(e);
  }
  for (const fr of FRANJAS) {
    porFranja[fr].sort(
      (a, b) => (a.hora || '99').localeCompare(b.hora || '99') || (a.orden ?? 0) - (b.orden ?? 0),
    );
  }
  return porFranja;
}

export function alojamientoDeNoche(elementos, fecha) {
  return elementos.find(
    (e) =>
      e.tipo === 'alojamiento' &&
      !['idea','descartado','alternativa','archivado'].includes(e.estado) && e.contratacion!=='cancelada' &&
      e.fecha &&
      e.fechaFin &&
      fecha >= e.fecha &&
      fecha < e.fechaFin,
  );
}

export function porReservar(elementos) {
  return elementos.filter((e) => e.reserva === 'por-reservar' && !['idea','descartado','alternativa'].includes(e.estado)&&!!grupoLogistica(e));
}

export function formatoEuros(n, moneda = 'EUR') {
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: moneda, maximumFractionDigits: 0 }).format(n || 0);
}

export function uuid() {
  return crypto.randomUUID();
}