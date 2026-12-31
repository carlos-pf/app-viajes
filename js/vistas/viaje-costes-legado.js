// Subpestaña Costes: estimado, real o comparación; por categoría, etapa y día.
import { fuentesCoste } from '../logistica.js';
import { $, esc, vacio } from '../ui.js';
import { icono } from '../iconos.js';
import { totalesViaje, formatoEuros, formatoFecha, costeElementoPP } from '../calculos.js';

const MODOS = [
  ['coste', 'Estimado'],
  ['costeReal', 'Real'],
  ['comparar', 'Comparar'],
];

const ICONO_CAT = { Alojamiento: 'cama', Transporte: 'avion', Actividades: 'brujula', Restaurantes: 'cubiertos', Otros: 'pin' };

function barras(filas, est, real, modo, moneda) {
  const max = Math.max(1, ...filas.map(([k]) => Math.max(est[k] || 0, real[k] || 0)));
  return filas
    .map(([k, etiqueta, color, ico]) => {
      const e = est[k] || 0;
      const r = real[k] || 0;
      const linea = (v, clase) => `<div class="barra"><span class="barra-relleno ${clase}" style="width:${(v / max) * 100}%;${color ? `--c:${color}` : ''}"></span></div>`;
      const valor =
        modo === 'comparar'
          ? `<span class="barra-valor">${formatoEuros(e, moneda)} <small>/ ${formatoEuros(r, moneda)}</small></span>`
          : `<span class="barra-valor">${formatoEuros(modo === 'coste' ? e : r, moneda)}</span>`;
      return `<div class="barra-fila">
        <div class="barra-cabecera">${ico ? icono(ico) : ''}<span>${esc(etiqueta)}</span>${valor}</div>
        ${modo === 'comparar' ? linea(e, 'est') + linea(r, 'real') : linea(modo === 'coste' ? e : r, modo === 'coste' ? 'est' : 'real')}
      </div>`;
    })
    .join('');
}

function diferencia(elementos, viaje, totalReal, sinReal) {
  const conReal = fuentesCoste(elementos,'costeReal').filter((e) => e.costeReal != null && costeElementoPP(e, viaje, 'costeReal'));
  if (!conReal.length) {
    return `<div class="total total--dif"><small>Diferencia</small><strong>—</strong><span>Aún no hay costes reales</span></div>`;
  }
  const estComparable = conReal.reduce((s, e) => s + costeElementoPP(e, viaje, 'coste'), 0);
  const dif = totalReal - estComparable;
  return `<div class="total total--dif"><small>Diferencia</small>
    <strong>${dif > 0 ? '+' : ''}${formatoEuros(dif, viaje.moneda)}</strong>
    <span>en ${conReal.length} elementos con coste real${sinReal ? ` · ${sinReal} pendientes` : ''}</span></div>`;
}

export function pintar(cont, ctx) {
  const { viaje, elementos } = ctx;
  const modo = ctx.filtros.costesModo || 'coste';
  const est = totalesViaje(elementos, viaje, 'coste');
  const real = totalesViaje(elementos, viaje, 'costeReal');
  const viajeros = viaje.viajeros || 2;
  const m = viaje.moneda;

  const conCoste = elementos.filter((e) => costeElementoPP(e, viaje, 'coste') || costeElementoPP(e, viaje, 'costeReal'));
  const sinReal = elementos.filter((e) => costeElementoPP(e, viaje, 'coste') && e.costeReal == null).length;

  const cats = [...new Set([...Object.keys(est.porCategoria), ...Object.keys(real.porCategoria)])]
    .sort((a, b) => (est.porCategoria[b] || 0) - (est.porCategoria[a] || 0))
    .map((k) => [k, k, null, ICONO_CAT[k]]);
  const etapas = (viaje.etapas || []).map((e) => [e.id, e.nombre, e.color, null]);
  if (est.porEtapa['sin-etapa'] || real.porEtapa['sin-etapa']) etapas.push(['sin-etapa', 'Sin etapa', null, null]);

  const campoDia = modo === 'costeReal' ? real.porDia : est.porDia;
  const maxDia = Math.max(1, ...est.dias.map((d) => Math.max(est.porDia[d] || 0, real.porDia[d] || 0)));

  const resumen = (titulo, t, clase) => `<div class="total ${clase}">
      <small>${titulo}</small>
      <strong>${formatoEuros(t.total, m)}</strong>
      <span>por persona · ${formatoEuros(t.total * viajeros, m)} en total</span>
    </div>`;

  cont.innerHTML = `
    <div class="segmento segmento--ancho">${MODOS.map(([k, t]) => `<button type="button" data-modo="${k}" class="${k === modo ? 'sel' : ''}">${t}</button>`).join('')}</div>
    ${
      !conCoste.length
        ? vacio('Añadid el coste estimado (y, cuando lo sepáis, el real) en cada actividad, alojamiento o transporte.', 'cartera')
        : `
    <div class="totales">
      ${modo !== 'costeReal' ? resumen('Estimado', est, 'total--est') : ''}
      ${modo !== 'coste' ? resumen('Real', real, 'total--real') : ''}
      ${modo === 'comparar' ? diferencia(elementos, viaje, real.total, sinReal) : ''}
    </div>

    <section class="bloque">
      <h2 class="bloque-titulo">${icono('cartera')}Por categoría</h2>
      ${barras(cats, est.porCategoria, real.porCategoria, modo, m)}
    </section>

    <section class="bloque">
      <h2 class="bloque-titulo">${icono('ruta')}Por etapa</h2>
      ${barras(etapas, est.porEtapa, real.porEtapa, modo, m)}
    </section>

    <section class="bloque">
      <h2 class="bloque-titulo">${icono('calendario')}Por día <small class="suave">por persona</small></h2>
      <p class="pista-grafico">Desliza para ver todos los días ›</p><div class="grafico-dias" tabindex="0" aria-label="Gráfico desplazable de gastos diarios">${est.dias
        .map((d) => {
          const alto = (v) => `${Math.max(2, (v / maxDia) * 100)}%`;
          const cols =
            modo === 'comparar'
              ? `<span class="col est" style="height:${alto(est.porDia[d])}"></span><span class="col real" style="height:${alto(real.porDia[d])}"></span>`
              : `<span class="col ${modo === 'coste' ? 'est' : 'real'}" style="height:${alto(campoDia[d])}"></span>`;
          return `<div class="dia-col" title="${formatoFecha(d)}: ${formatoEuros(campoDia[d], m)}">
            <small class="dia-col-valor">${Math.round(campoDia[d]) || ''}</small>
            <div class="cols">${cols}</div>
            <small>${formatoFecha(d, { day: 'numeric' })}</small>
          </div>`;
        })
        .join('')}</div>
      <p class="suave nota-pie">El alojamiento se reparte por noche y el coche por día.</p>
    </section>`
    }`;

  $$('[data-modo]', cont).forEach((b) => (b.onclick = () => ((ctx.filtros.costesModo = b.dataset.modo), pintar(cont, ctx))));
}