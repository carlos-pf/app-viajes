import { FRANJAS } from './config.js';

export function normalizarFranja(f) {
  if (!f) return 'tarde';
  const raw = String(f).toLowerCase();
  const s = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '');
  if (s.includes('manana') || s === 'manana') return 'mañana';
  if (s.includes('mediodia')) return 'mediodía';
  if (s.includes('tarde')) return 'tarde';
  if (s.includes('noche')) return 'noche';
  if (raw.includes('ma')) return 'mañana';
  if (raw.includes('medi')) return 'mediodía';
  return 'tarde';
}

export function parseFecha(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatoFecha(iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  const dt = parseFecha(iso);
  if (!dt) return '';
  return dt.toLocaleDateString('es-ES', opts);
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

export function toIso(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function nochesEntre(inicio, finExcl) {
  const a = parseFecha(inicio);
  const b = parseFecha(finExcl);
  if (!a || !b) return 1;
  const diff = Math.round((b - a) / 86400000);
  return Math.max(1, diff);
}

export function etapaPorFecha(viaje, fecha) {
  if (!viaje?.etapas?.length) return null;
  for (const e of viaje.etapas) {
    if (!e.fechaInicio || !e.fechaFin) continue;
    if (fecha >= e.fechaInicio && fecha <= e.fechaFin) return e;
  }
  return viaje.etapas[0];
}

export function etapasEnDia(viaje, fecha) {
  if (!viaje?.etapas?.length) return [];
  return viaje.etapas.filter(
    (e) => e.fechaInicio && e.fechaFin && fecha >= e.fechaInicio && fecha <= e.fechaFin,
  );
}

export function inferirEtapaId(viaje, fecha) {
  const e = etapaPorFecha(viaje, fecha);
  return e?.id ?? null;
}

function num(n) {
  const x = Number(n);
  return Number.isFinite(x) ? x : 0;
}

/** Coste por persona de un elemento en un contexto de viaje. */
export function costePorPersona(el, viaje) {
  if (!el || el.estado === 'idea' || el.estado === 'descartado') return 0;
  const coste = num(el.coste);
  if (coste === 0) return 0;
  const viajeros = Math.max(1, num(viaje?.viajeros) || 2);
  const u = el.unidadCoste || 'pp';

  if (el.tipo === 'alojamiento' && el.fecha && el.fechaFin) {
    const noches = nochesEntre(el.fecha, el.fechaFin);
    const total = u === 'pp' ? coste * viajeros : coste;
    return total / viajeros / noches;
  }
  if (el.tipo === 'coche' && el.fecha && el.fechaFin) {
    const dias = diasEntre(el.fecha, el.fechaFin).length || 1;
    const total = u === 'pp' ? coste * viajeros : coste;
    return total / viajeros / dias;
  }
  if (u === 'total') return coste / viajeros;
  return coste;
}

/** Coste diario prorrateado de alojamiento/coche que cubre esa fecha. */
export function prorrataDiaria(el, viaje, fecha) {
  if (!el || el.estado === 'idea' || el.estado === 'descartado') return 0;
  const coste = num(el.coste);
  if (coste === 0) return 0;
  const viajeros = Math.max(1, num(viaje?.viajeros) || 2);

  if (el.tipo === 'alojamiento' && el.fecha && el.fechaFin) {
    if (fecha < el.fecha || fecha >= el.fechaFin) return 0;
    const noches = nochesEntre(el.fecha, el.fechaFin);
    const total = el.unidadCoste === 'pp' ? coste * viajeros : coste;
    return total / viajeros / noches;
  }
  if (el.tipo === 'coche' && el.fecha && el.fechaFin) {
    if (fecha < el.fecha || fecha > el.fechaFin) return 0;
    const dias = diasEntre(el.fecha, el.fechaFin).length || 1;
    const total = el.unidadCoste === 'pp' ? coste * viajeros : coste;
    return total / viajeros / dias;
  }
  return 0;
}

export function costeDiaPP(fecha, elementos, viaje) {
  let sum = 0;
  for (const el of elementos) {
    if (el.fecha !== fecha) continue;
    if (el.tipo === 'alojamiento' || el.tipo === 'coche') {
      sum += prorrataDiaria(el, viaje, fecha);
    } else {
      sum += costePorPersona(el, viaje);
    }
  }
  for (const el of elementos) {
    if (el.fecha === fecha) continue;
    if (el.tipo === 'alojamiento' || el.tipo === 'coche') {
      sum += prorrataDiaria(el, viaje, fecha);
    }
  }
  return sum;
}

const CAT_MAP = {
  actividad: 'Actividades',
  comida: 'Restaurantes',
  transporte: 'Transporte',
  alojamiento: 'Alojamiento',
  coche: 'Transporte',
  otro: 'Otros',
};

export function categoriaGasto(el) {
  return CAT_MAP[el.tipo] || 'Otros';
}

export function totalElementoViajePP(el, viaje) {
  if (!el || el.estado === 'idea' || el.estado === 'descartado') return 0;
  const viajeros = Math.max(1, num(viaje?.viajeros) || 2);
  const coste = num(el.coste);
  if (el.tipo === 'alojamiento' || el.tipo === 'coche') {
    const tot = el.unidadCoste === 'pp' ? coste * viajeros : coste;
    return tot / viajeros;
  }
  if (!el.fecha) return 0;
  return costePorPersona(el, viaje);
}

export function totalesViaje(elementos, viaje) {
  const porCat = {};
  const porEtapa = {};
  const dias = diasEntre(viaje.fechaInicio, viaje.fechaFin);
  let total = 0;
  for (const d of dias) total += costeDiaPP(d, elementos, viaje);

  for (const el of elementos) {
    const pp = totalElementoViajePP(el, viaje);
    if (pp === 0) continue;
    const cat = categoriaGasto(el);
    porCat[cat] = (porCat[cat] || 0) + pp;
    if (el.etapaId) porEtapa[el.etapaId] = (porEtapa[el.etapaId] || 0) + pp;
  }

  return { totalPP: total, porCategoria: porCat, porEtapa, dias };
}

export function clasificarViaje(viaje) {
  const hoy = toIso(new Date());
  if (viaje.fechaFin < hoy) return 'pasado';
  if (viaje.fechaInicio > hoy) return 'proximo';
  return 'actual';
}

export function diasPara(fechaIso) {
  const hoy = parseFecha(toIso(new Date()));
  const f = parseFecha(fechaIso);
  return Math.round((f - hoy) / 86400000);
}

export function elementosPorDiaYFranja(elementos, fecha) {
  const porFranja = Object.fromEntries(FRANJAS.map((f) => [f, []]));
  const delDia = elementos.filter(
    (e) => e.fecha === fecha && e.estado !== 'idea' && e.estado !== 'descartado',
  );
  for (const e of delDia) {
    const fr = normalizarFranja(e.franja);
    porFranja[fr].push(e);
  }
  for (const fr of FRANJAS) {
    porFranja[fr].sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0) || (a.hora || '').localeCompare(b.hora || ''));
  }
  return porFranja;
}

export function uuid() {
  return crypto.randomUUID();
}