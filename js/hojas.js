// Formularios que se abren desde abajo (editar actividad, añadir al plan, viaje...).
import { FRANJAS } from './config.js';
import * as datos from './datos.js';
import { diasEntre, formatoFecha, inferirEtapaId, normalizarFranja, uuid } from './calculos.js';
import { opcionesPaises } from './paises.js';
import { $, $$, esc, abrirHoja, cerrarHoja, aviso, estadoReserva } from './ui.js';
import { icono } from './iconos.js';

const TIPOS = [
  ['actividad', 'Actividad'],
  ['comida', 'Comida'],
  ['transporte', 'Transporte'],
  ['alojamiento', 'Alojamiento'],
  ['coche', 'Coche'],
  ['otro', 'Otro'],
];

const ESTADOS = [
  ['idea', 'Idea (sin fecha)'],
  ['planificado', 'En el plan'],
  ['hecho', 'Hecho'],
  ['descartado', 'Descartado'],
];

const RESERVAS = [
  ['', 'No necesita reserva'],
  ['por-reservar', 'Por reservar'],
  ['reservado', 'Reservado'],
];

const opciones = (lista, sel) =>
  lista.map(([v, t]) => `<option value="${v}" ${v === (sel ?? '') ? 'selected' : ''}>${t}</option>`).join('');

const opcionesEtapas = (viaje, sel) =>
  `<option value="">Sin etapa</option>` +
  (viaje.etapas || [])
    .map((e) => `<option value="${e.id}" ${e.id === sel ? 'selected' : ''}>${esc(e.nombre)}</option>`)
    .join('');

function enlacesATexto(enlaces = []) {
  return enlaces.map((l) => `${l.etiqueta || ''} | ${l.url}`).join('\n');
}

function textoAEnlaces(txt) {
  return txt
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const partes = l.split('|').map((s) => s.trim());
      const url = partes.length > 1 ? partes[1] : partes[0];
      const etiqueta = partes.length > 1 && partes[0] ? partes[0] : 'Enlace';
      const clase = /maps\.|goo\.gl\/maps|maps\.app/.test(url) ? 'mapa' : /booking|airbnb|reserva/i.test(url) ? 'reserva' : 'web';
      return { etiqueta, url, clase };
    });
}

/** Crear o editar una actividad, idea, vuelo, alojamiento... */
export function hojaElemento(ctx, parcial = {}) {
  const { viaje } = ctx;
  const existe = !!parcial.id && ctx.elementos.some((x) => x.id === parcial.id);
  const etapaDef = (viaje.etapas || []).find((e) => e.id === parcial.etapaId);
  const el = {
    id: uuid(),
    tipo: 'actividad',
    estado: 'idea',
    titulo: '',
    coste: 0,
    costeReal: null,
    unidadCoste: 'pp',
    enlaces: [],
    pais: etapaDef?.pais || viaje.paises?.[0] || '',
    ...parcial,
  };
  if (el.estado === 'reservado') el.estado = 'planificado';
  const esIdea = el.estado === 'idea';

  const c = abrirHoja(`
    <h2 class="hoja-titulo">${existe ? 'Editar' : esIdea ? 'Nueva idea' : 'Nuevo elemento'}</h2>
    <form id="fEl" class="form">
      <label class="campo"><span>Título</span><input name="titulo" required value="${esc(el.titulo)}" placeholder="Ej. Ruta por el Garajonay"></label>
      <div class="fila2">
        <label class="campo"><span>Tipo</span><select name="tipo">${opciones(TIPOS, el.tipo)}</select></label>
        <label class="campo"><span>Estado</span><select name="estado">${opciones(ESTADOS, el.estado)}</select></label>
      </div>
      <div class="fila2">
        <label class="campo"><span>País</span><select name="pais" required><option value="">Elige país</option>${opcionesPaises(el.pais)}</select></label>
        <label class="campo"><span>Etapa</span><select name="etapaId">${opcionesEtapas(viaje, el.etapaId)}</select></label>
      </div>
      <div class="fila2">
        <label class="campo"><span>Fecha</span><input type="date" name="fecha" value="${el.fecha || ''}" min="${viaje.fechaInicio}" max="${viaje.fechaFin}"></label>
        <label class="campo" data-solo="rango"><span>Hasta</span><input type="date" name="fechaFin" value="${el.fechaFin || ''}"></label>
      </div>
      <div class="fila2">
        <label class="campo"><span>Franja</span><select name="franja"><option value="">—</option>${FRANJAS.map((f) => `<option ${f === el.franja ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
        <label class="campo"><span>Hora</span><input type="time" name="hora" value="${el.hora || ''}"></label>
      </div>
      <label class="campo"><span>Dirección o lugar</span><input name="ubicacion" value="${esc(el.ubicacion || '')}" placeholder="Calle, pueblo o nombre del sitio"></label>
      <label class="campo"><span>Descripción</span><textarea name="descripcion" rows="3">${esc(el.descripcion || el.notas || '')}</textarea></label>
      <div class="fila2">
        <label class="campo"><span>Reserva</span><select name="reserva">${opciones(RESERVAS, estadoReserva(el) || '')}</select></label>
        <label class="campo"><span>Localizador</span><input name="localizador" value="${esc(el.localizador || '')}"></label>
      </div>
      <div class="fila3">
        <label class="campo"><span>Coste estimado</span><input type="number" step="0.01" name="coste" value="${el.coste || ''}"></label>
        <label class="campo"><span>Coste real</span><input type="number" step="0.01" name="costeReal" value="${el.costeReal ?? ''}"></label>
        <label class="campo"><span>Por</span><select name="unidadCoste">${opciones([['pp', 'persona'], ['total', 'total']], el.unidadCoste)}</select></label>
      </div>
      <label class="campo"><span>Enlaces <em>(uno por línea: nombre | url)</em></span><textarea name="enlaces" rows="3" placeholder="Reserva | https://...">${esc(enlacesATexto(el.enlaces))}</textarea></label>
      <div class="fila2">
        <label class="campo"><span>Recomendado por</span><input name="recomendadoPor" value="${esc(el.recomendadoPor || '')}"></label>
        <label class="check"><input type="checkbox" name="condicional" ${el.condicional ? 'checked' : ''}> Según el tiempo</label>
      </div>
      <div class="hoja-botones">
        ${existe ? `<button type="button" class="btn btn--peligro" id="fBorrar">${icono('papelera')}Eliminar</button>` : ''}
        <button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button>
        <button type="submit" class="btn">Guardar</button>
      </div>
    </form>`);

  const form = $('#fEl', c);
  const actualizarRango = () => {
    const t = form.tipo.value;
    $('[data-solo="rango"]', form).hidden = !(t === 'alojamiento' || t === 'coche');
  };
  form.tipo.onchange = actualizarRango;
  actualizarRango();
  form.etapaId.onchange = () => {
    const et = viaje.etapas.find((e) => e.id === form.etapaId.value);
    if (et?.pais) form.pais.value = et.pais;
  };

  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    const fecha = f.get('fecha') || null;
    let estado = f.get('estado');
    if (estado !== 'idea' && estado !== 'descartado' && !fecha) {
      aviso('Para meterlo en el plan elige una fecha (o déjalo como idea).');
      return;
    }
    if (estado === 'idea' && !f.get('etapaId') && (viaje.etapas || []).length) {
      aviso('Elige la etapa de la idea.');
      return;
    }
    const costeReal = f.get('costeReal');
    const row = {
      ...el,
      titulo: f.get('titulo').trim() || 'Sin título',
      tipo: f.get('tipo'),
      estado,
      pais: f.get('pais') || null,
      etapaId: f.get('etapaId') || (fecha ? inferirEtapaId(viaje, fecha) : null),
      fecha,
      fechaFin: f.get('fechaFin') || null,
      franja: f.get('franja') ? normalizarFranja(f.get('franja')) : null,
      hora: f.get('hora') || null,
      ubicacion: f.get('ubicacion').trim() || null,
      descripcion: f.get('descripcion').trim() || null,
      notas: null,
      reserva: f.get('reserva') || null,
      localizador: f.get('localizador').trim() || null,
      coste: Number(f.get('coste')) || 0,
      costeReal: costeReal === '' ? null : Number(costeReal),
      unidadCoste: f.get('unidadCoste'),
      enlaces: textoAEnlaces(f.get('enlaces')),
      recomendadoPor: f.get('recomendadoPor').trim() || null,
      condicional: !!f.get('condicional'),
    };
    await datos.saveElemento(viaje.id, row);
    cerrarHoja();
    aviso('Guardado');
  };

  $('#fBorrar', c)?.addEventListener('click', async () => {
    if (!confirm('¿Eliminar este elemento?')) return;
    await datos.deleteElemento(viaje.id, el.id);
    cerrarHoja();
    aviso('Eliminado');
  });
}

/** Pasar una idea al plan: elegir día y franja (o una hora exacta). */
export function hojaAnadirAlViaje(ctx, el) {
  const { viaje } = ctx;
  const dias = diasEntre(viaje.fechaInicio, viaje.fechaFin);
  const etapa = (viaje.etapas || []).find((e) => e.id === el.etapaId);
  const enEtapa = (d) => !etapa?.fechaInicio || (d >= etapa.fechaInicio && d <= etapa.fechaFin);
  let dia = dias.find(enEtapa) || dias[0];
  let franja = el.franja || 'tarde';

  const c = abrirHoja(`
    <h2 class="hoja-titulo">Añadir al viaje</h2>
    <p class="hoja-sub">${esc(el.titulo)}</p>
    <p class="etiqueta">Día ${etapa ? `<em>· resaltados los de ${esc(etapa.nombre)}</em>` : ''}</p>
    <div class="dias-scroll">${dias
      .map(
        (d) => `<button type="button" class="dia-pill ${enEtapa(d) ? 'dia-pill--etapa' : ''}" data-d="${d}">
          <small>${formatoFecha(d, { weekday: 'short' })}</small><strong>${formatoFecha(d, { day: 'numeric' })}</strong><small>${formatoFecha(d, { month: 'short' })}</small></button>`,
      )
      .join('')}</div>
    <p class="etiqueta">Momento del día</p>
    <div class="segmento" id="frPick">${FRANJAS.map((f) => `<button type="button" data-fr="${f}">${f}</button>`).join('')}</div>
    <label class="check"><input type="checkbox" id="chkHora"> Prefiero una hora exacta</label>
    <label class="campo" id="horaWrap" hidden><span>Hora</span><input type="time" id="horaVal" value="${el.hora || '10:00'}"></label>
    <div class="hoja-botones">
      <button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button>
      <button type="button" class="btn" id="confAdd">${icono('calendario')}Añadir al plan</button>
    </div>`);

  const pintarSel = () => {
    $$('.dia-pill', c).forEach((b) => b.classList.toggle('sel', b.dataset.d === dia));
    $$('#frPick button', c).forEach((b) => b.classList.toggle('sel', b.dataset.fr === franja));
  };
  $$('.dia-pill', c).forEach((b) => (b.onclick = () => ((dia = b.dataset.d), pintarSel())));
  $$('#frPick button', c).forEach((b) => (b.onclick = () => ((franja = b.dataset.fr), pintarSel())));
  pintarSel();
  $('.dia-pill.sel', c)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  $('#chkHora', c).onchange = (e) => ($('#horaWrap', c).hidden = !e.target.checked);

  $('#confAdd', c).onclick = async () => {
    const exacta = $('#chkHora', c).checked;
    const hora = exacta ? $('#horaVal', c).value : el.hora || null;
    await datos.saveElemento(viaje.id, {
      ...el,
      estado: 'planificado',
      fecha: dia,
      franja: exacta ? null : franja,
      hora,
      etapaId: el.etapaId || inferirEtapaId(viaje, dia),
    });
    cerrarHoja();
    aviso('Añadido al plan');
  };
}

/** Desde un hueco vacío del plan: elegir una idea o crear algo nuevo. */
export function hojaHueco(ctx, fecha, franja) {
  const etapaId = inferirEtapaId(ctx.viaje, fecha);
  const ideas = ctx.elementos
    .filter((e) => e.estado === 'idea')
    .sort((a, b) => (b.etapaId === etapaId) - (a.etapaId === etapaId));
  const c = abrirHoja(`
    <h2 class="hoja-titulo">${formatoFecha(fecha, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
    <p class="hoja-sub">${franja}</p>
    <button type="button" class="btn btn--bloque" id="hNuevo">${icono('mas')}Crear algo nuevo</button>
    ${ideas.length ? '<p class="etiqueta">O elige una idea</p>' : ''}
    <div class="lista-ideas">${ideas
      .slice(0, 40)
      .map((e) => `<button type="button" class="idea-opcion" data-iid="${e.id}">${icono('idea')}<span>${esc(e.titulo)}</span></button>`)
      .join('')}</div>
    <div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cerrar</button></div>`);
  $('#hNuevo', c).onclick = () => hojaElemento(ctx, { estado: 'planificado', fecha, franja, etapaId });
  $$('[data-iid]', c).forEach((b) =>
    b.addEventListener('click', async () => {
      const el = ctx.elementos.find((x) => x.id === b.dataset.iid);
      await datos.saveElemento(ctx.viaje.id, { ...el, estado: 'planificado', fecha, franja, etapaId: el.etapaId || etapaId });
      cerrarHoja();
      aviso('Añadido al plan');
    }),
  );
}

const COLORES_ETAPA = ['#2E6F95', '#D9734E', '#7A9A5B', '#F2B84B', '#8C6BB1', '#3F8F8A'];

function filaEtapa(e = {}, i = 0) {
  return `<div class="etapa-fila" data-id="${e.id || ''}">
    <span class="etapa-num" style="background:${e.color || COLORES_ETAPA[i % COLORES_ETAPA.length]}">${i + 1}</span>
    <div class="etapa-campos">
      <input name="nombre" placeholder="Nombre (isla, ciudad...)" value="${esc(e.nombre || '')}">
      <select name="pais"><option value="">País</option>${opcionesPaises(e.pais)}</select>
      <div class="fila2"><input type="date" name="ini" value="${e.fechaInicio || ''}"><input type="date" name="fin" value="${e.fechaFin || ''}"></div>
    </div>
    <button type="button" class="btn-icono" data-quitar aria-label="Quitar etapa">${icono('papelera')}</button>
  </div>`;
}

const NOTAS = [
  ['moneda', 'moneda', 'Moneda y pagos'],
  ['enchufes', 'enchufe', 'Enchufes'],
  ['documentacion', 'documento', 'Documentación'],
  ['clima', 'nube', 'Clima'],
  ['idioma', 'usuario', 'Idioma'],
  ['otros', 'info', 'Otros'],
];
export { NOTAS };

/** Crear o editar un viaje. tipo: 'fechas' (con fechas) o 'deseo' (por descubrir, sin fechas). */
export function hojaViaje(viaje, { alGuardar, tipo } = {}) {
  const nuevo = !viaje;
  const v = viaje || { etapas: [{}], notas: {}, viajeros: 2, moneda: 'EUR' };
  let modo = tipo || (v.tipo === 'deseo' ? 'deseo' : 'fechas');
  const c = abrirHoja(`
    <h2 class="hoja-titulo">${nuevo ? 'Nuevo viaje' : 'Editar viaje'}</h2>
    <div class="segmento segmento--ancho" id="tipoViaje">
      <button type="button" data-tipo="fechas">Con fechas</button>
      <button type="button" data-tipo="deseo">Por descubrir</button>
    </div>
    <p class="suave" id="ayudaTipo"></p>
    <form id="fViaje" class="form">
      <label class="campo"><span>Nombre</span><input name="nombre" required value="${esc(v.nombre || '')}" placeholder="Ej. Japón en primavera"></label>
      <div class="fila2" data-solo-fechas>
        <label class="campo"><span>Ida</span><input type="date" name="ini" value="${v.fechaInicio || ''}"></label>
        <label class="campo"><span>Vuelta</span><input type="date" name="fin" value="${v.fechaFin || ''}"></label>
      </div>
      <div class="fila2" data-solo-fechas>
        <label class="campo"><span>Viajeros</span><input type="number" min="1" name="viajeros" value="${v.viajeros || 2}"></label>
        <label class="campo"><span>Moneda</span><input name="moneda" value="${esc(v.moneda || 'EUR')}" maxlength="3"></label>
      </div>
      <label class="campo"><span>Foto de portada <em>(opcional, enlace a una imagen)</em></span><input name="portadaUrl" value="${esc(v.portadaUrl || '')}" placeholder="https://..."></label>
      <p class="etiqueta" id="tituloEtapas">Etapas</p>
      <div id="etapas">${(v.etapas?.length ? v.etapas : [{ pais: v.paises?.[0] }]).map(filaEtapa).join('')}</div>
      <button type="button" class="btn btn--fantasma btn--sm" id="addEtapa">${icono('mas')}Añadir</button>
      ${
        nuevo
          ? ''
          : `<p class="etiqueta">Notas prácticas</p>${NOTAS.map(
              ([k, , t]) => `<label class="campo"><span>${t}</span><input name="n_${k}" value="${esc(v.notas?.[k] || '')}"></label>`,
            ).join('')}`
      }
      <div class="hoja-botones">
        <button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button>
        <button type="submit" class="btn">${nuevo ? 'Crear viaje' : 'Guardar'}</button>
      </div>
    </form>`);
  const form = $('#fViaje', c);
  const cont = $('#etapas', c);

  const pintarModo = () => {
    const deseo = modo === 'deseo';
    $$('#tipoViaje button', c).forEach((b) => b.classList.toggle('sel', b.dataset.tipo === modo));
    $$('[data-solo-fechas]', c).forEach((el) => (el.hidden = deseo));
    $$('.etapa-fila .fila2', cont).forEach((el) => (el.hidden = deseo));
    $('#tituloEtapas', c).textContent = deseo ? 'Países y lugares (nada es obligatorio)' : 'Etapas';
    $('#ayudaTipo', c).textContent = deseo
      ? 'Un viaje soñado: elegid el país y, si queréis, algún sitio. Se pintará en el mapa como "por descubrir". Cuando tengáis fechas, cambiadlo a "Con fechas".'
      : 'Con fechas de ida y vuelta. El itinerario puede estar cerrado o por cerrar.';
  };
  $$('#tipoViaje button', c).forEach((b) => (b.onclick = () => ((modo = b.dataset.tipo), pintarModo())));
  const enganchar = () =>
    $$('[data-quitar]', cont).forEach((b) => (b.onclick = () => b.closest('.etapa-fila').remove()));
  enganchar();
  pintarModo();
  $('#addEtapa', c).onclick = () => {
    cont.insertAdjacentHTML('beforeend', filaEtapa({}, cont.children.length));
    enganchar();
    pintarModo();
  };

  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    const deseo = modo === 'deseo';
    const fi = deseo ? '' : f.get('ini');
    const ff = deseo ? '' : f.get('fin');
    if (!deseo && (!fi || !ff)) return aviso('Poned las fechas de ida y vuelta (o elegid "Por descubrir").');
    if (ff < fi) return aviso('La vuelta es antes que la ida.');
    const filas = $$('.etapa-fila', cont).map((fila, i) => {
      const old = (v.etapas || []).find((e) => e.id === fila.dataset.id);
      return {
        ...(old || {}),
        id: old?.id || uuid(),
        nombre: $('[name=nombre]', fila).value.trim(),
        pais: $('[name=pais]', fila).value || null,
        fechaInicio: deseo ? null : $('[name=ini]', fila).value || fi,
        fechaFin: deseo ? null : $('[name=fin]', fila).value || ff,
        color: old?.color || COLORES_ETAPA[i % COLORES_ETAPA.length],
      };
    });
    const etapas = filas.filter((e) => e.nombre);
    if (!deseo && !etapas.length) return aviso('Añadid al menos una etapa.');
    const notas = { ...(v.notas || {}) };
    if (!nuevo) for (const [k] of NOTAS) notas[k] = (f.get(`n_${k}`) || '').trim();
    const row = {
      ...v,
      id: v.id || uuid(),
      tipo: deseo ? 'deseo' : 'fechas',
      nombre: f.get('nombre').trim(),
      fechaInicio: fi,
      fechaFin: ff,
      viajeros: Number(f.get('viajeros')) || 2,
      moneda: (f.get('moneda') || 'EUR').toUpperCase(),
      portadaUrl: f.get('portadaUrl').trim() || null,
      etapas,
      paises: [...new Set(filas.map((e) => e.pais).filter(Boolean))],
      notas,
      notasDia: v.notasDia || {},
    };
    if (nuevo) await datos.crearViajeCompleto(row, []);
    else await datos.saveViaje(row);
    cerrarHoja();
    aviso(nuevo ? 'Viaje creado' : 'Viaje actualizado');
    alGuardar?.(row);
  };
}
