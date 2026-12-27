// Formularios que se abren desde abajo (editar actividad, añadir al plan, viaje...).
import { FRANJAS } from './config.js';
import { normalizarCoordenadas } from './geo.js';
import { esFijo } from './planificador.js';
import { tieneFechas, revisionDe, cambiosViaje, VERSION_ESQUEMA } from './modelo.js';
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
  ['sin-asignar', 'Actividad sin asignar'],
  ['alternativa', 'Alternativa (fuera del plan activo)'],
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
  if(parcial.entidad==='reserva'||parcial.entidad==='evento-reserva'){
    const r=parcial.entidad==='evento-reserva'?ctx.elementos.find(e=>e.id===parcial.reservaOrigenId):parcial;
    if(r)import('./vistas/logistica-form.js').then(m=>m.hojaLogistica(ctx,r));return;
  }
  const { viaje } = ctx;
  const original=parcial.id?ctx.elementos.find(x=>x.id===parcial.id):null;
  const existe=!!original;
  const etapaDef = (viaje.etapas || []).find((e) => e.id === parcial.etapaId);
  const el = {
    id: uuid(),
    tipo: 'actividad',
    estado: 'idea',
    titulo: '',
    coste: null,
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
        <label class="campo"><span>País</span><select name="pais"><option value="">Elige país</option>${opcionesPaises(el.pais)}</select></label>
        <label class="campo"><span>Etapa</span><select name="etapaId">${opcionesEtapas(viaje, el.etapaId)}</select></label>
      </div>
      <label class="campo"><span>Jornada</span><select name="jornadaId"><option value="">Sin jornada explícita</option>${(ctx.jornadas || []).map((j,i)=>`<option value="${esc(j.id)}" ${j.id===el.jornadaId?'selected':''}>${esc(j.nombre || 'Jornada '+(i+1))}${j.fecha?' · '+esc(j.fecha):''}</option>`).join('')}</select></label>
      <div class="fila2">
        <label class="campo"><span>Fecha</span><input type="date" name="fecha" value="${el.fecha || ''}" min="${viaje.fechaInicio || ''}" max="${viaje.fechaFin || ''}"></label>
        <label class="campo" data-solo="rango"><span>Hasta</span><input type="date" name="fechaFin" value="${el.fechaFin || ''}"></label>
      </div>
      <div class="fila2">
        <label class="campo"><span>Franja</span><select name="franja"><option value="">—</option>${FRANJAS.map((f) => `<option ${f === el.franja ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
        <label class="campo"><span>Hora</span><input type="time" name="hora" value="${el.hora || ''}"></label>
      </div>
      <div class="fila2"><label class="campo"><span>Hora final</span><input type="time" name="horaFin" value="${esc(el.horaFin || '')}"></label><label class="campo"><span>Orden (sin hora)</span><input type="number" step="1" min="0" name="orden" value="${el.orden ?? ''}"></label></div>
      <label class="check"><input type="checkbox" name="fijo" ${el.fijo?'checked':''}> Compromiso fijo</label>
      <label class="campo"><span>Dirección o lugar</span><input name="ubicacion" value="${esc(el.ubicacion || '')}" placeholder="Calle, pueblo o nombre del sitio"></label>
      <div class="fila2"><label class="campo"><span>Latitud (opcional)</span><input type="number" step="any" min="-90" max="90" name="lat" value="${esc(el.lat??'')}"></label><label class="campo"><span>Longitud (opcional)</span><input type="number" step="any" min="-180" max="180" name="lng" value="${esc((el.lng!==undefined?el.lng:el.lon)??'')}"></label></div>
      <label class="campo"><span>Descripción</span><textarea name="descripcion" rows="3">${esc(el.descripcion || el.notas || '')}</textarea></label>
      <div class="fila2">
        <label class="campo"><span>Reserva</span><select name="reserva">${opciones(RESERVAS, estadoReserva(el) || '')}</select></label>
        <label class="campo"><span>Localizador</span><input name="localizador" value="${esc(el.localizador || '')}"></label>
      </div>
      <div class="fila2">
        <label class="campo"><span>Coste real (opcional)</span><input type="number" min="0" step="0.01" name="costeReal" value="${esc(el.costeReal ?? '')}"></label>
        <label class="campo"><span>Por</span><select name="unidadCoste">${opciones([['pp', 'persona'], ['total', 'total']], el.unidadCoste)}</select></label>
      </div>
      <details><summary>Estimación individual histórica (opcional)</summary><label class="campo"><span>Coste estimado anterior</span><input type="number" min="0" step="0.01" name="coste" value="${esc(el.coste ?? '')}"></label></details>
      <label class="campo"><span>Enlaces <em>(uno por línea: nombre | url)</em></span><textarea name="enlaces" rows="3" placeholder="Reserva | https://...">${esc(enlacesATexto(el.enlaces))}</textarea></label>
      <div class="fila2">
        <label class="campo"><span>Recomendado por</span><input name="recomendadoPor" value="${esc(el.recomendadoPor || '')}"></label>
        <label class="check"><input type="checkbox" name="condicional" ${el.condicional ? 'checked' : ''}> Según el tiempo</label>
      </div>
      <div class="hoja-botones">
        ${existe ? `<button type="button" class="btn btn--fantasma" id="fIA">ChatGPT</button><button type="button" class="btn btn--peligro" id="fBorrar">${icono('papelera')}Eliminar</button>` : ''}
        <button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button>
        <button type="submit" class="btn">Guardar</button>
      </div>
    </form>`);

  const form = $('#fEl', c);
  const actualizarRango = () => {
    const t = form.tipo.value;
    $('[data-solo="rango"]', form).hidden = !(t === 'alojamiento' || t === 'coche');
  };
  form.jornadaId.onchange = () => {
    const j=(ctx.jornadas || []).find(x=>x.id===form.jornadaId.value);
    form.fecha.disabled=!!j;
    if(j) form.fecha.value=j.fecha || '';
  };
  form.jornadaId.onchange();
  form.tipo.onchange = actualizarRango;
  actualizarRango();
  form.etapaId.onchange = () => {
    const et = (viaje.etapas || []).find((e) => e.id === form.etapaId.value);
    if (et?.pais) form.pais.value = et.pais;
  };

  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    const jornadaId=f.get('jornadaId') || null;
    const jornada=(ctx.jornadas || []).find(j=>j.id===jornadaId);
    const fecha = jornada ? jornada.fecha || null : f.get('fecha') || null;
    let estado = f.get('estado');
    if (!f.get('titulo').trim()) return aviso('Escribe un nombre.');
    if (estado === 'planificado' && !fecha && !jornadaId) estado = 'sin-asignar';
    if (estado === 'sin-asignar' && (fecha || jornadaId)) estado = 'planificado';
    if (fecha && f.get('fechaFin') && f.get('fechaFin') < fecha) return aviso('La fecha final es anterior al inicio.');
    let coords;try{coords=normalizarCoordenadas(f.get('lat'),f.get('lng'));}catch(e){return aviso(e.message);}
    const costeReal = f.get('costeReal');
    const row = {
      ...el,
      ...coords,
      titulo: f.get('titulo').trim() || 'Sin título',
      tipo: f.get('tipo'),
      estado,
      pais: f.get('pais') || null,
      etapaId: f.get('etapaId') || null,
      fecha, jornadaId, fijo:!!f.get('fijo'), orden: f.get('orden') === '' ? null : Number(f.get('orden')), horaFin:f.get('horaFin')||null,
      fechaFin: f.get('fechaFin') || null,
      franja: f.get('franja') ? normalizarFranja(f.get('franja')) : null,
      hora: f.get('hora') || null,
      ubicacion: f.get('ubicacion').trim() || null,
      descripcion: f.get('descripcion').trim() || null,
      notas: null,
      reserva: f.get('reserva') || null,
      localizador: f.get('localizador').trim() || null,
      coste: f.get('coste') === '' || f.get('coste') === null ? null : Number(f.get('coste')),
      costeReal: costeReal === '' ? null : Number(costeReal),
      unidadCoste: f.get('unidadCoste'),
      enlaces: textoAEnlaces(f.get('enlaces')),
      recomendadoPor: f.get('recomendadoPor').trim() || null,
      condicional: !!f.get('condicional'),
    };
    if (row.hora && row.horaFin && row.horaFin<=row.hora) return aviso('La hora final debe ser posterior a la inicial.');
    if (existe && (esFijo(original)||ctx.elementos.some(r=>r.entidad==='reserva'&&r.actividadIds?.includes(original.id)&&esFijo(r))) && ['fecha','fechaFin','hora','horaFin','jornadaId','estado'].some(k=>(original[k]??null)!==(row[k]??null)) &&
        !confirm('Vas a modificar un compromiso fijo. Este cambio no modifica la contratación con el proveedor. ¿Continuar?')) return;
    try {
      await datos.saveElemento(viaje.id, row);
      cerrarHoja(); aviso('Guardado');
    } catch (e) { aviso(e.message || 'No se ha podido guardar.'); }
  };

  $('#fIA',c)?.addEventListener('click',async()=>{const {hojaIntercambio}=await import('./vistas/viaje-intercambio.js');hojaIntercambio(ctx,{tipo:'actividad',id:el.id});});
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
  if (!dias.length || ctx.jornadas?.length) return hojaElemento(ctx, { ...el, estado: 'sin-asignar', fecha:null, jornadaId:null });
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

/** Crear o editar un viaje; solo el nombre es obligatorio. */
export function hojaViaje(viaje, { alGuardar, tipo } = {}) {
  const nuevo = !viaje;
  const v = viaje || { etapas: [], paises: [], notas: {}, viajeros: 2, moneda: 'EUR' };
  const confirmado = typeof v.confirmado === 'boolean' ? v.confirmado : !!viaje && v.tipo !== 'deseo' && tieneFechas(v);
  const c = abrirHoja(`
    <h2 class="hoja-titulo">${nuevo ? 'Nuevo viaje' : 'Editar viaje'}</h2>
    <form id="fViaje" class="form">
      <label class="campo"><span>Nombre</span><input name="nombre" required value="${esc(v.nombre || '')}" placeholder="Ej. Japón en primavera"></label>
      <label class="campo"><span>Países (opcional)</span><select name="paises" multiple size="4">${opcionesPaises('')}</select><small>Selecciona uno o varios; también puedes añadirlos desde las etapas.</small></label>
      <details class="form-detalles" ${!nuevo || tipo === 'fechas' ? 'open' : ''}>
        <summary>Fechas y estado</summary>
        <div class="fila2">
          <label class="campo"><span>Ida</span><input type="date" name="ini" value="${esc(v.fechaInicio || '')}"></label>
          <label class="campo"><span>Vuelta</span><input type="date" name="fin" value="${esc(v.fechaFin || '')}"></label>
        </div>
        <div class="fila2">
          <label class="campo"><span>Periodo aproximado</span><input name="periodo" placeholder="Ej. verano de 2027" value="${esc(v.periodoAproximado || '')}"></label>
          <label class="campo"><span>Duración estimada (días)</span><input type="number" min="1" max="3660" step="1" name="duracion" value="${v.duracionEstimada ?? ''}"></label>
        </div>
        <label class="check"><input type="checkbox" name="confirmado" ${confirmado ? 'checked' : ''}> Fechas confirmadas</label>
        <label class="campo"><span>Estado</span><select name="estadoManual">${opciones([['','Automático'],['deseo','En planificación'],['proximo','Próximo'],['actual','En curso'],['pasado','Realizado'],['cancelado','Cancelado']], v.estadoManual || '')}</select></label>
        <small>El estado automático solo avanza si confirmas las fechas. Puedes corregirlo manualmente.</small>
      </details>
      <details class="form-detalles" ${!nuevo ? 'open' : ''}>
        <summary>Etapas y otros detalles</summary>
        <div class="fila2">
          <label class="campo"><span>Viajeros</span><input type="number" min="1" name="viajeros" value="${v.viajeros || 2}"></label>
          <label class="campo"><span>Moneda</span><input name="moneda" value="${esc(v.moneda || 'EUR')}" maxlength="3"></label>
        </div>
        <label class="campo"><span>Foto de portada (enlace opcional)</span><input name="portadaUrl" value="${esc(v.portadaUrl || '')}" placeholder="https://..."></label>
        <p class="etiqueta">Etapas (opcional)</p>
        <div id="etapas">${(v.etapas || []).map(filaEtapa).join('')}</div>
        <button type="button" class="btn btn--fantasma btn--sm" id="addEtapa">${icono('mas')}Añadir etapa</button>
        ${nuevo ? '' : `<p class="etiqueta">Notas prácticas</p>${NOTAS.map(([k,,t]) => `<label class="campo"><span>${t}</span><input name="n_${k}" value="${esc(v.notas?.[k] || '')}"></label>`).join('')}`}
      </details>
      <p class="form-error" id="viajeError" role="alert" hidden></p>
      <div class="hoja-botones">
        <button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button>
        <button type="submit" class="btn">${nuevo ? 'Crear viaje' : 'Guardar'}</button>
      </div>
    </form>`);
  const form = $('#fViaje', c), cont = $('#etapas', c), error = $('#viajeError', c);
  const mostrarError = msg => { error.hidden = false; error.textContent = msg; };
  for (const opt of form.elements.paises.options) opt.selected = (v.paises || []).includes(opt.value);
  const enganchar = () => $$('[data-quitar]', cont).forEach(b => b.onclick = () => b.closest('.etapa-fila').remove());
  enganchar();
  $('#addEtapa', c).onclick = () => { cont.insertAdjacentHTML('beforeend', filaEtapa({}, cont.children.length)); enganchar(); };

  form.onsubmit = async ev => {
    ev.preventDefault(); error.hidden = true;
    const f = new FormData(form), nombre = f.get('nombre').trim(), fi = f.get('ini') || null, ff = f.get('fin') || null;
    if (!nombre) return mostrarError('El nombre es obligatorio.');
    const moneda=(f.get('moneda') || 'EUR').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(moneda)) return mostrarError('Usa un código de moneda de tres letras (ej. EUR).');
    if (fi && ff && ff < fi) return mostrarError('La vuelta es antes que la ida.');
    if (f.get('confirmado') && (!fi || !ff)) return mostrarError('Para confirmar las fechas, indica ida y vuelta.');
    const filas = $$('.etapa-fila', cont).map((fila,i) => {
      const old = v.etapas.find(e => e.id === fila.dataset.id);
      return { ...(old || {}), id: old?.id || uuid(), nombre: $('[name=nombre]', fila).value.trim(),
        pais: $('[name=pais]', fila).value || null, fechaInicio: $('[name=ini]', fila).value || null,
        fechaFin: $('[name=fin]', fila).value || null, color: old?.color || COLORES_ETAPA[i % COLORES_ETAPA.length] };
    });
    if (filas.some(e => e.fechaInicio && e.fechaFin && e.fechaFin < e.fechaInicio)) return mostrarError('Hay una etapa con fechas invertidas.');
    if (filas.some(e => !e.nombre && (e.fechaInicio || e.fechaFin))) return mostrarError('Pon nombre a la etapa que tiene fechas.');
    const etapas = filas.filter(e => e.nombre);
    const notas = { ...(v.notas || {}) };
    if (!nuevo) for (const [k] of NOTAS) notas[k] = (f.get('n_'+k) || '').trim();
    const row = { ...v, id: v.id || uuid(), tipo: fi && ff ? 'fechas' : 'deseo', nombre,
      fechaInicio: fi, fechaFin: ff, confirmado: !!f.get('confirmado'), estadoManual: f.get('estadoManual') || null,
      periodoAproximado: f.get('periodo').trim() || null, duracionEstimada: Number(f.get('duracion')) || null,
      viajeros: Number(f.get('viajeros')) || 2, moneda,
      portadaUrl: f.get('portadaUrl').trim() || null, etapas,
      paises: [...new Set([...f.getAll('paises'), ...filas.map(e=>e.pais)].filter(Boolean))], notas,
      notasDia: v.notasDia || {} };
    if (!nuevo && (fi !== v.fechaInicio || ff !== v.fechaFin) && !confirm('Cambiar las fechas no mueve las actividades o reservas existentes. ¿Mantener sus fechas y actualizar el viaje?')) return;
    const boton = form.querySelector('[type=submit]'); boton.disabled = true;
    try {
      if (!nuevo && v.etapas.some(e => !etapas.some(n => n.id === e.id))) { const eliminadas = v.etapas.filter(e => !etapas.some(n => n.id === e.id)); const registros = [...await datos.getElementos(v.id), ...await datos.getJornadas(v.id)]; if (registros.some(e => eliminadas.some(et => e.etapaId === et.id || e.etapaIds?.includes(et.id)))) return mostrarError('Hay etapas con actividades o jornadas vinculadas. Reasígnalas antes de eliminarlas.'); }
      if (nuevo) await datos.crearViajeCompleto({ ...row, versionEsquema: VERSION_ESQUEMA, versionContenido:1 }, []);
      else await datos.actualizarViajeParcial(row.id, cambiosViaje(v, row), revisionDe(v));
      cerrarHoja(); aviso(nuevo ? 'Viaje creado' : 'Viaje actualizado'); alGuardar?.(row);
    } catch(e) { mostrarError(e.message || 'No se ha podido guardar.'); }
    finally { boton.disabled = false; }
  };
}
