import {ideaDesdeActividad,fichaIdea,referenciaCatalogo,coincideNombreLugar,fuentesCatalogo,textoFuentes} from './catalogo.js';
// Formularios que se abren desde abajo (editar actividad, añadir al plan, viaje...).
import { FRANJAS } from './config.js';
import { esFijo } from './planificador.js';
import { tieneFechas, revisionDe, cambiosViaje, VERSION_ESQUEMA, TEMPORADAS, leerPeriodo, nombrePeriodo, ordenarEtapas } from './modelo.js';
import * as datos from './datos.js';
import { diasEntre, formatoFecha, inferirEtapaId, normalizarFranja, franjaDesdeHora, uuid } from './calculos.js';
import { opcionesPaises, PAISES, pais } from './paises.js';
import { $, $$, esc, abrirHoja, cerrarHoja, aviso, estadoReserva } from './ui.js';
import { editorEnlacesHtml, montarEditorEnlaces, leerEditorEnlaces } from './enlaces-form.js';
import { imagenPortada } from './destinos.js';
import { REGIONES_ES, regionEtapa } from './regiones-es.js';
import { montarBorradorIA } from './ia-borrador.js';
import { icono } from './iconos.js';
import {htmlClasificacion,montarClasificacion,selectorVisual} from './form-actividad.js';
import {TIPOS_ALOJAMIENTO,descripcionUnificada,tituloAutomatico,usaTituloAutomatico} from './clasificacion-actividad.js';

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

/** Crear o editar una actividad, idea, vuelo, alojamiento... */
export function hojaElemento(ctx, parcial = {}, {abrirCatalogo=false}={}) {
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
    id:parcial.id||uuid(),
  };
  if (el.estado === 'reservado') el.estado = 'planificado';
  const esIdea = el.estado === 'idea';
  const legado=['alojamiento','coche'].includes(el.tipo)||el.tipo==='entrada';

  const c = abrirHoja(`
    <h2 class="hoja-titulo">${legado?(existe?'Editar '+(el.tipo==='alojamiento'?'alojamiento':'reserva'):'Nueva reserva'):existe?'Editar actividad':esIdea?'Nueva idea':'Añadir actividad'}</h2>
    <form id="fEl" class="form">
      ${htmlClasificacion(el,legado)}
      <div id="actividadResto" ${legado?'':'hidden'}>
      ${el.tipo==='alojamiento'?'<fieldset id="tipoAlojamientoLegacy"><legend>Tipo de alojamiento</legend>'+selectorVisual(TIPOS_ALOJAMIENTO,el.tipoAlojamiento||'','Tipo de alojamiento')+'<input type="hidden" name="tipoAlojamiento" value="'+esc(el.tipoAlojamiento||'')+'"></fieldset>':''}
      <label class="campo"><span>Nombre ${legado?'':'(editable)'}</span><input name="titulo" required maxlength="200" value="${esc(el.titulo)}" placeholder="Ej. Ruta por el Garajonay"></label>
      <fieldset class="grupo-form"><legend>${icono('brujula')} Ubicación</legend>
      <div class="fila2"><label class="campo"><span>País</span><select name="pais"><option value="">Elige país</option>${opcionesPaises(el.pais)}</select></label>
      <label class="campo"><span>Etapa</span><select name="etapaId">${opcionesEtapas(viaje, el.etapaId)}</select></label></div>
      <label class="campo"><span>Dirección o lugar</span><input name="ubicacion" value="${esc(el.ubicacion || '')}" placeholder="Calle, pueblo o nombre del sitio"></label>
      </fieldset>
      <fieldset class="grupo-form"><legend>${icono('calendario')} Cuándo</legend>
      <div class="fila2"><label class="campo"><span>Fecha</span><input type="date" name="fecha" value="${esc(el.fecha || '')}"></label>
      <label class="campo"><span>Hasta (opcional)</span><input type="date" name="fechaFin" value="${esc(el.fechaFin || '')}"></label></div>
      <div class="fila2"><label class="campo"><span>Hora inicial</span><input type="time" name="hora" value="${esc(el.hora || '')}"></label>
      <label class="campo"><span>Hora final</span><input type="time" name="horaFin" value="${esc(el.horaFin || '')}"></label></div>
      <label class="campo" id="franjaManual"><span>Momento del día (sin hora exacta)</span><select name="franja"><option value="">Sin horario</option>${FRANJAS.map(f=>`<option ${f===el.franja?'selected':''}>${f}</option>`).join('')}</select></label><small id="franjaAuto" role="status"></small></fieldset>
      <details class="form-detalles"><summary>${icono('documento')} Descripción y enlaces</summary><label class="campo"><span>Descripción</span><textarea name="descripcion" rows="4">${esc(descripcionUnificada(el))}</textarea></label>${editorEnlacesHtml(el.enlaces)}</details>
      <details class="form-detalles"><summary>${icono('cartera')} Reserva y coste (opcional)</summary>
      <fieldset><legend>Reserva</legend>${selectorVisual(RESERVAS.map(([id,nombre],i)=>({id,nombre,icono:['check','reloj','maleta'][i]})),estadoReserva(el)||'','Reserva')}<input type="hidden" name="reserva" value="${esc(estadoReserva(el)||'')}"></fieldset>
      <label class="campo" id="actividadLocalizador"><span>Localizador</span><input name="localizador" value="${esc(el.localizador||'')}"></label>
      <div class="fila2"><label class="campo"><span>Coste real</span><input type="number" min="0" step="0.01" name="costeReal" value="${esc(el.costeReal??'')}"></label>
      <label class="campo"><span>Por</span><select name="unidadCoste">${opciones([['pp','persona'],['total','total']],el.unidadCoste)}</select></label></div>
      <label class="campo"><span>Recomendado por</span><input name="recomendadoPor" value="${esc(el.recomendadoPor||'')}"></label></details>
      ${esIdea?`<details class="form-detalles"><summary>${icono('pin')} Información de la recomendación</summary>
      <label class="campo"><span>Zona / isla</span><input name="zona" maxlength="200" value="${esc(el.zona||'')}"></label>
      <label class="campo"><span>Procedencia</span><select name="fuenteTipo">${opciones([['','Sin indicar'],['personal','Recomendación personal'],['lista','Lista guardada'],['ia','Sugerencia IA'],['otra','Otra']],fuentesCatalogo(el)[0]?.tipo||'')}</select></label>
      <label class="campo"><span>Nombre de la fuente</span><input name="fuenteNombre" value="${esc(fuentesCatalogo(el)[0]?.nombre||'')}"></label>
      <label class="campo"><span>Tipo de cocina (si procede)</span><input name="cocina" value="${esc(el.cocina||'')}"></label>
      <label class="campo"><span>Precio orientativo por persona (si consta)</span><input name="precioOrientativo" value="${esc(el.precioOrientativo||'')}"></label>
      <label class="campo"><span>Horarios conocidos</span><input name="horarios" value="${esc(el.horarios||'')}"></label></details>`:''}
      ${existe?'':'<div id="iaActividad"></div>'}
      </div>
      <div class="hoja-botones">
        ${existe ? `<button type="button" class="btn btn--fantasma" id="fIA">ChatGPT</button><button type="button" class="btn btn--peligro" id="fBorrar">${icono('papelera')}Eliminar</button>` : ''}
        <button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button>
        <span id="actividadGuardar" ${legado?'':'hidden'}><button type="submit" class="btn">Guardar</button></span>
      </div>
    </form>`);

  const form = $('#fEl', c);
  const clasificacion=montarClasificacion(form,el,{legado,existente:existe||!!parcial.titulo,ctx,abrirCatalogo});
  $$('#tipoAlojamientoLegacy [data-op]',form).forEach(b=>b.onclick=()=>{form.elements.tipoAlojamiento.value=b.dataset.op;$$('#tipoAlojamientoLegacy [data-op]',form).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));});
  const reservaPanel=form.elements.reserva.closest('fieldset');
  if(reservaPanel){const pintarReserva=()=>{reservaPanel.querySelectorAll('[data-op]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.op===form.elements.reserva.value)));$('#actividadLocalizador',form).hidden=form.elements.reserva.value!=='reservado'&&!el.localizador;};
   reservaPanel.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>{form.elements.reserva.value=b.dataset.op;pintarReserva();});pintarReserva();
   form.addEventListener('click',()=>pintarReserva());}
  const editorEnlaces = montarEditorEnlaces(form);
  vincularRango(form.fecha,form.fechaFin);
  const ajustarFranja=()=>{const f=franjaDesdeHora(form.hora.value);$('#franjaManual',c).hidden=!!f;$('#franjaAuto',c).textContent=f?'Momento del día: '+f:'';};
  form.hora.addEventListener('input',ajustarFranja);ajustarFranja();
  if(!existe)montarBorradorIA($('#iaActividad',c),'actividad',{viaje:viaje.nombre,etapas:(viaje.etapas||[]).map(e=>({nombre:e.nombre,pais:e.pais})),fecha:el.fecha||null},d=>{
    const mapa={titulo:'titulo',tipo:'tipo',pais:'pais',fecha:'fecha',fechaFin:'fechaFin',hora:'hora',horaFin:'horaFin',franja:'franja',ubicacion:'ubicacion',descripcion:'descripcion'};
    for(const [k,n] of Object.entries(mapa))if(k in d)form.elements[n].value=d[k]??'';
    clasificacion.aplicar(d);vincularRango(form.fecha,form.fechaFin);ajustarFranja();
  });
  form.etapaId.onchange = () => {
    const et = (viaje.etapas || []).find((e) => e.id === form.etapaId.value);
    if (et?.pais) form.pais.value = et.pais;
  };

  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(form);
    const fecha=f.get('fecha')||null;
    const j=(ctx.jornadas||[]).find(x=>x.id===el.jornadaId);
    const jornadaId=el.jornadaId&&((j?.fecha||null)===fecha)?el.jornadaId:null;
    let estado=el.estado;
    const metadata=clasificacion.datos(),auto=!legado&&usaTituloAutomatico(metadata);
    const titulo=auto?tituloAutomatico({...metadata,estado:el.estado}):f.get('titulo').trim();
    if (!titulo) return aviso(auto?'Completa el origen y el destino o el tipo de comida.':'Escribe un nombre.');
    if (titulo.length>200) return aviso('El nombre generado es demasiado largo. Acorta los nombres de los lugares.');
    if (estado === 'planificado' && !fecha && !jornadaId) estado = 'sin-asignar';
    if (estado === 'sin-asignar' && (fecha || jornadaId)) estado = 'planificado';
    if (!fecha && f.get('fechaFin')) return aviso('Indica primero la fecha inicial.');
    if (fecha && f.get('fechaFin') && f.get('fechaFin') < fecha) return aviso('La fecha final es anterior al inicio.');
    const enlaces = leerEditorEnlaces(editorEnlaces);
    if (!enlaces) return;
    const costeReal = f.get('costeReal');
    const row = {
      ...el,
      ...metadata,
      ...(el.tipo==='alojamiento'&&f.get('tipoAlojamiento')?{tipoAlojamiento:f.get('tipoAlojamiento')}:{}),
      titulo,
      tipo: legado?el.tipo:(metadata.claseActividad?f.get('tipo'):existe?el.tipo:f.get('tipo')),
      estado,
      pais: f.get('pais') || null,
      etapaId: f.get('etapaId') || (fecha?inferirEtapaId(viaje,fecha):null),
      fecha, jornadaId, horaFin:f.get('horaFin')||null,
      fechaFin: f.get('fechaFin') || null,
      franja: franjaDesdeHora(f.get('hora')) || (f.get('franja') ? normalizarFranja(f.get('franja')) : null),
      hora: f.get('hora') || null,
      ubicacion: f.get('ubicacion').trim() || (metadata.claseActividad==='comida'&&metadata.modalidadActividad==='restaurante'&&!metadata.nombreLugar?metadata.localidad:null) || null,
      descripcion: f.get('descripcion').trim() || null,
      notas: null,
      reserva: f.get('reserva') || null,
      localizador: f.get('localizador').trim() || null,
      costeReal: costeReal === '' ? null : Number(costeReal),
      unidadCoste: f.get('unidadCoste'),
      enlaces,
      recomendadoPor: metadata.recomendadoPor??(f.get('recomendadoPor').trim() || null),
    };
    if(esIdea&&f.has('zona')){
      row.zona=f.get('zona').trim()||null;for(const k of ['cocina','precioOrientativo','horarios'])row[k]=f.get(k).trim()||null;
      const tipo=f.get('fuenteTipo'),nombre=f.get('fuenteNombre').trim(),prev=fuentesCatalogo(el);
      row.fuentes=nombre&&tipo?[{tipo,nombre},...prev.slice(1)]:prev;
      // Una idea de restaurante no necesita momento, fecha ni reserva.
      if(row.claseActividad==='comida'&&row.modalidadActividad==='restaurante'&&!row.subtipoActividad)row.reserva=null;
    }
    const opcionRest=clasificacion.restaurante?.();
    if(opcionRest?.seleccion){
      const links=opcionRest.seleccion.enlaces||[];
      row.enlaces=[...row.enlaces,...links.filter(l=>l.clase!=='reserva'&&!row.enlaces.some(x=>x.url===l.url))];
      row.fuentes=fuentesCatalogo(opcionRest.seleccion);
    }
    if(row.tipo==='comida'&&row.modalidadActividad==='restaurante'&&!row.nombreLugar&&row.reserva==='reservado'&&!el.reserva)return aviso('Elige el restaurante antes de confirmar la reserva.');
    if (row.hora && row.horaFin && row.horaFin<=row.hora && !(row.fechaFin>row.fecha)) return aviso('La hora final debe ser posterior a la inicial.');
    if (existe && (esFijo(original)||ctx.elementos.some(r=>r.entidad==='reserva'&&r.actividadIds?.includes(original.id)&&esFijo(r))) &&
        !confirm('Vas a modificar un compromiso fijo. Este cambio no modifica la contratación con el proveedor. ¿Continuar?')) return;
    const boton=form.querySelector('[type=submit]');boton.disabled=true;
    try {
      if(opcionRest?.nuevo){
        const idea=ideaDesdeActividad(row,viaje,uuid()),ficha=fichaIdea(idea,viaje);
        const existente=(await datos.getElementos(viaje.id)).find(e=>e.estado==='idea'&&coincideNombreLugar(fichaIdea(e,viaje),ficha));
        const elegida=existente||idea;
        Object.assign(row,referenciaCatalogo(fichaIdea(elegida,viaje)));
        await datos.saveElementosBatch(viaje.id,[...(existente?[]:[idea]),row]);
      }else await datos.saveElemento(viaje.id, row);
      cerrarHoja(); aviso('Guardado');
    } catch (e) { aviso(e.message || 'No se ha podido guardar.'); } finally {boton.disabled=false;}
  };

  $('#fIA',c)?.addEventListener('click',async()=>{const {hojaIntercambio}=await import('./vistas/viaje-intercambio.js');hojaIntercambio(ctx,{tipo:'actividad',id:el.id});});
  $('#fBorrar', c)?.addEventListener('click', async () => {
    if (!confirm(esFijo(el)?'Esta reserva está confirmada o marcada como fija. Eliminarla de la agenda no cancela la contratación. ¿Continuar?':'¿Eliminar este elemento?')) return;
    await datos.deleteElemento(viaje.id, el.id);
    cerrarHoja();
    aviso('Eliminado');
  });
}

/** Pasar una idea al plan: elegir día y franja (o una hora exacta). */
export function hojaAnadirAlViaje(ctx, el) {
  const { viaje } = ctx;
  if(el.estado==='idea'){
   const original=el;
   // New instance, never consume the catalogue card. Restaurant ideas need a meal moment.
   el={...el,id:undefined,...referenciaCatalogo(fichaIdea(original,viaje)),...(el.claseActividad==='comida'&&!el.subtipoActividad?{titulo:el.nombreLugar||el.titulo}:{}),reserva:null,localizador:null,costeReal:null,fecha:null,fechaFin:null};
  }
  const dias = diasEntre(viaje.fechaInicio, viaje.fechaFin);
  const etapa = (viaje.etapas || []).find((e) => e.id === el.etapaId);
  const enEtapa = (d) => !etapa?.fechaInicio || (d >= etapa.fechaInicio && d <= etapa.fechaFin);
  if (!dias.length || ctx.jornadas?.length) {
    const opcionesDia=[...(ctx.jornadas||[]).map((j,i)=>({...j,etiqueta:j.nombre||'Día '+(i+1)})),...dias.filter(d=>!(ctx.jornadas||[]).some(j=>j.fecha===d)).map(d=>({fecha:d,id:null,etiqueta:formatoFecha(d)}))];
    if(!opcionesDia.length)return hojaElemento(ctx,{...el,estado:'sin-asignar',fecha:null,jornadaId:null});
    const c=abrirHoja(`<h2 class="hoja-titulo">Añadir al plan</h2><p>${esc(el.titulo)}</p><label class="campo"><span>Día</span><select id="ideaDia">${opcionesDia.map((j,i)=>`<option value="${i}">${esc(j.etiqueta)}${j.fecha?' · '+esc(j.fecha):''}</option>`).join('')}<option value="-1">Sin asignar</option></select></label><div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button><button type="button" class="btn" id="ideaContinuar">Continuar</button></div>`);
    $('#ideaContinuar',c).onclick=()=>{const j=opcionesDia[Number($('#ideaDia',c).value)];hojaElemento(ctx,{...el,estado:j?'planificado':'sin-asignar',fecha:j?.fecha||null,jornadaId:j?.id||null,etapaId:el.etapaId||j?.etapaIds?.[0]||null});};return;
  }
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
    if(el.claseActividad==='comida'&&!el.subtipoActividad)return hojaElemento(ctx,{...el,estado:'planificado',fecha:dia,franja:franjaDesdeHora(hora)||franja,hora,etapaId:el.etapaId||inferirEtapaId(viaje,dia)});
    await datos.saveElemento(viaje.id, {
      ...el,
      estado: 'planificado',
      fecha: dia,
      franja: franjaDesdeHora(hora) || franja,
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
      const copia={...el,id:undefined,...referenciaCatalogo(fichaIdea(el,ctx.viaje)),reserva:null,localizador:null,costeReal:null,estado:'planificado',fecha,franja:franjaDesdeHora(el.hora)||franja,etapaId:el.etapaId||etapaId};
      if(el.claseActividad==='comida'&&!el.subtipoActividad)return hojaElemento(ctx,copia);
      await datos.saveElemento(ctx.viaje.id,copia);
      cerrarHoja();
      aviso('Añadido al plan');
    }),
  );
}

const COLORES_ETAPA = ['#2E6F95', '#D9734E', '#7A9A5B', '#F2B84B', '#8C6BB1', '#3F8F8A'];

export function filaEtapa(e = {}, i = 0) {
  return `<div class="etapa-fila" data-id="${esc(e.id||'')}">
    <span class="etapa-num" style="background:${/^#[0-9a-f]{6}$/i.test(e.color||'')?e.color:COLORES_ETAPA[i%COLORES_ETAPA.length]}">${i+1}</span>
    <div class="etapa-campos"><label class="campo"><span>Nombre de la etapa</span><input name="et_nombre" placeholder="Isla, ciudad…" value="${esc(e.nombre||'')}"></label>
      <label class="campo"><span>País</span><select name="et_pais"><option value="">País</option>${opcionesPaises(e.pais)}</select></label>
      <label class="campo" data-ccaa ${e.pais==='ES'?'':'hidden'}><span>Comunidad o ciudad autónoma (opcional)</span><select name="et_ccaa" ${e.pais==='ES'?'':'disabled'}><option value="">Sin especificar</option>${REGIONES_ES.map(r=>`<option value="${r.codigo}" ${regionEtapa(e)?.codigo===r.codigo?'selected':''}>${esc(r.nombre)}</option>`).join('')}</select></label>
      <div class="fila2"><label class="campo"><span>Inicio</span><input type="date" name="et_ini" value="${esc(e.fechaInicio||'')}"></label><label class="campo"><span>Fin</span><input type="date" name="et_fin" value="${esc(e.fechaFin||'')}"></label></div>
      <div class="ia-etapa"></div>
    </div><button type="button" class="btn-icono" data-quitar aria-label="Quitar etapa">${icono('papelera')}</button>
  </div>`;
}
export function vincularRango(inicio,fin){
  const actualizar=()=>{fin.min=inicio.value||'';inicio.max=fin.value||'';};
  inicio.oninput=actualizar;fin.oninput=actualizar;actualizar();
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

/** Crear o editar un viaje sin modificar automáticamente registros vinculados. */
export function hojaViaje(viaje, { alGuardar, tipo, ctx } = {}) {
  const nuevo=!viaje, v=viaje||{etapas:[],paises:[],notas:{},viajeros:2,moneda:'EUR'};
  const seleccion=new Set([...(v.paises||[]),...(v.etapas||[]).map(e=>e.pais)].filter(Boolean));
  const periodo=leerPeriodo(v.periodoAproximado);
  const modoInicial=v.fechaInicio||v.fechaFin?'exactas':v.periodoAproximado?'aproximadas':'libre';
  const c=abrirHoja(`
    <h2 class="hoja-titulo">${nuevo?'Nuevo viaje':'Editar viaje'}</h2>
    <form id="fViaje" class="form">
      <label class="campo"><span>Nombre</span><input name="nombre" required value="${esc(v.nombre||'')}" placeholder="Ej. Japón en primavera"></label>
      <fieldset class="grupo-form"><legend>${icono('globo')} Países</legend>
        <div id="paisesElegidos" class="chips-filtro"></div>
        <label class="campo"><span>Buscar país</span><input type="search" id="buscarPais" placeholder="Escribe el nombre"></label>
        <div class="pais-opciones" id="paisOpciones">${PAISES.map(p=>`<label class="check" data-pais="${p.codigo}"><input type="checkbox" value="${p.codigo}" ${seleccion.has(p.codigo)?'checked':''}>${esc(p.nombre)}</label>`).join('')}</div>
        <p id="avisoPais" role="status" class="suave"></p><img id="fotoAuto" class="foto-auto" alt="Vista inspiracional del destino">
      </fieldset>
      <fieldset class="grupo-form"><legend>${icono('calendario')} Fechas</legend>
        <div class="opciones-fecha">${[['exactas','Ya tengo fechas'],['aproximadas','Periodo aproximado'],['libre','Aún sin fechas']].map(([k,t])=>`<label class="check"><input type="radio" name="modoFecha" value="${k}" ${modoInicial===k?'checked':''}>${t}</label>`).join('')}</div>
        <div id="fechasExactas" class="fila2"><label class="campo"><span>Ida</span><input type="date" name="ini" value="${esc(v.fechaInicio||'')}"></label><label class="campo"><span>Vuelta</span><input type="date" name="fin" value="${esc(v.fechaFin||'')}"></label></div>
        <div id="fechasAprox" class="fila2"><label class="campo"><span>Año</span><select name="anio"><option value="">Selecciona</option>${Array.from({length:300},(_,i)=>1900+i).map(y=>`<option value="${y}" ${periodo.anio===y?'selected':''}>${y}</option>`).join('')}</select></label><label class="campo"><span>Temporada</span><select name="temporada"><option value="">Selecciona</option>${opciones(TEMPORADAS,periodo.temporada)}</select></label></div>
        <label class="campo" id="duracionWrap"><span>Duración estimada (días, opcional)</span><input type="number" min="1" max="3660" step="1" name="duracion" value="${esc(v.duracionEstimada??'')}"></label>
        ${v.periodoAproximado&&!periodo.temporada?`<small>Periodo anterior: ${esc(v.periodoAproximado)}</small>`:''}
      </fieldset>
      <details class="form-detalles" ${v.etapas.length?'open':''}><summary>${icono('ruta')} Etapas (opcional)</summary><div id="etapas">${v.etapas.map(filaEtapa).join('')}</div><button type="button" class="btn btn--fantasma btn--sm" id="addEtapa">${icono('mas')}Añadir etapa</button></details>
      <details class="form-detalles" ${tipo==='notas'?'open':''}><summary>${icono('info')} Otros detalles (opcional)</summary>
        <fieldset><legend>Intención del viaje</legend>${[['','Automático según las fechas'],['proximo','Planeado aunque no tenga fechas'],['deseo','Por descubrir'],['cancelado','Cancelado'],...(['actual','pasado'].includes(v.estadoManual)?[[v.estadoManual,'Conservar estado previo']]:[])].map(([k,t])=>`<label class="check"><input type="radio" name="estadoManual" value="${k}" ${(v.estadoManual||'')===k?'checked':''}>${t}</label>`).join('')}</fieldset>
        <div class="fila2"><label class="campo"><span>Viajeros</span><input type="number" min="1" name="viajeros" value="${v.viajeros||2}"></label><label class="campo"><span>Moneda</span><input name="moneda" value="${esc(v.moneda||'EUR')}" maxlength="3"></label></div>
        ${NOTAS.map(([k,ico,t])=>`<label class="campo"><span>${icono(ico)} ${t}</span><input name="n_${k}" value="${esc(v.notas?.[k]||'')}"></label>`).join('')}
      </details>
      ${nuevo?'<div id="iaViaje"></div>':ctx?'<button class="btn btn--fantasma" type="button" id="iaViajeExistente">ChatGPT · este viaje</button>':''}
      <p class="form-error" id="viajeError" role="alert" hidden></p>
      <div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button><button type="submit" class="btn">${nuevo?'Crear viaje':'Guardar'}</button></div>
    </form>`);
  const form=$('#fViaje',c),cont=$('#etapas',c),error=$('#viajeError',c), e=form.elements;
  const mostrarError=msg=>{error.hidden=false;error.textContent=msg;};
  // La vista previa se calcula a partir de las etapas aún no guardadas, igual que la ficha final.
  const etapaBorrador=fila=>({pais:$('[name=et_pais]',fila).value,ccaa:$('[name=et_ccaa]',fila).value,fechaInicio:$('[name=et_ini]',fila).value});
  const actualizarFoto=()=>{$('#fotoAuto',c).src=imagenPortada({paises:[...seleccion],etapas:$$('.etapa-fila',cont).map(etapaBorrador)});};
  const actualizarPaises=()=>{
    $('#paisesElegidos',c).innerHTML=[...seleccion].map(k=>`<button type="button" class="chip-filtro sel" data-quitar-pais="${esc(k)}">${esc(pais(k)?.nombre||k)} ×</button>`).join('')||'<small class="suave">Selecciona al menos un país.</small>';
    $$('[data-pais] input',c).forEach(b=>b.checked=seleccion.has(b.value));
    $$('[data-quitar-pais]',c).forEach(b=>b.onclick=()=>{const k=b.dataset.quitarPais;if($$('[name=et_pais]',cont).some(x=>x.value===k)){ $('#avisoPais',c).textContent='Este país está vinculado a una etapa.';return;}seleccion.delete(k);actualizarPaises();});
    actualizarFoto();
  };
  const agregarPais=k=>{if(k&&!seleccion.has(k)){seleccion.add(k);$('#avisoPais',c).textContent=(pais(k)?.nombre||k)+' añadido automáticamente por la etapa.';actualizarPaises();}};
  $$('[data-pais] input',c).forEach(b=>b.onchange=()=>{if(b.checked)seleccion.add(b.value);else if(!$$('[name=et_pais]',cont).some(x=>x.value===b.value))seleccion.delete(b.value);else $('#avisoPais',c).textContent='El país pertenece a una etapa.';actualizarPaises();});
  const normal=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  $('#buscarPais',c).oninput=ev=>$$('[data-pais]',c).forEach(l=>l.hidden=!normal(l.textContent).includes(normal(ev.target.value)));
  actualizarPaises();
  const actualizarModo=()=>{const m=e.modoFecha.value,exactas=m==='exactas',aprox=m==='aproximadas';$('#fechasExactas',c).hidden=!exactas;$('#fechasAprox',c).hidden=!aprox;$('#duracionWrap',c).hidden=exactas;for(const k of ['ini','fin']){e[k].disabled=!exactas;e[k].required=exactas;}for(const k of ['anio','temporada']){e[k].disabled=!aprox;e[k].required=aprox&&!(v.periodoAproximado&&!periodo.temporada&&!e.anio.value&&!e.temporada.value);}e.duracion.disabled=exactas;};
  vincularRango(e.ini,e.fin);$$('[name=modoFecha]',form).forEach(b=>b.onchange=actualizarModo);actualizarModo();
  const engancharFila=fila=>{
    const ini=$('[name=et_ini]',fila),fin=$('[name=et_fin]',fila),p=$('[name=et_pais]',fila),ccaa=$('[name=et_ccaa]',fila);
    vincularRango(ini,fin);
    const actualizarRegion=()=>{const espana=p.value==='ES';$('[data-ccaa]',fila).hidden=!espana;ccaa.disabled=!espana;if(!espana)ccaa.value='';};
    actualizarRegion();p.onchange=()=>{actualizarRegion();agregarPais(p.value);actualizarFoto();};
    ccaa.onchange=actualizarFoto;ini.addEventListener('input',actualizarFoto);
    $('[data-quitar]',fila).onclick=()=>{fila.remove();actualizarFoto();};
    const ia=$('.ia-etapa',fila);
    if(fila.dataset.id&&ctx){ia.innerHTML='<button class="btn btn--fantasma btn--sm" type="button">ChatGPT · esta etapa</button>';ia.firstElementChild.onclick=async()=>{const {hojaIntercambio}=await import('./vistas/viaje-intercambio.js');hojaIntercambio(ctx,{tipo:'etapa',id:fila.dataset.id});};}
    else if(!fila.dataset.id)montarBorradorIA(ia,'etapa',{viaje:e.nombre.value,paises:[...seleccion]},d=>{for(const [k,n] of Object.entries({nombre:'et_nombre',pais:'et_pais',ccaa:'et_ccaa',fechaInicio:'et_ini',fechaFin:'et_fin'}))if(k in d)$('[name='+n+']',fila).value=d[k]??'';actualizarRegion();agregarPais(p.value);vincularRango(ini,fin);actualizarFoto();});
  };
  $$('.etapa-fila',cont).forEach(engancharFila);
  const anadirEtapa=(d={})=>{cont.insertAdjacentHTML('beforeend',filaEtapa(d,cont.children.length));engancharFila(cont.lastElementChild);agregarPais(d.pais);actualizarFoto();};
  $('#addEtapa',c).onclick=()=>anadirEtapa();
  $('#iaViajeExistente',c)?.addEventListener('click',async()=>{const {hojaIntercambio}=await import('./vistas/viaje-intercambio.js');hojaIntercambio(ctx,{tipo:'viaje',id:v.id});});
  if(nuevo)montarBorradorIA($('#iaViaje',c),'viaje',{paises:[],nombre:''},d=>{
    if(d.nombre)e.nombre.value=d.nombre;if(d.paises){d.paises.forEach(k=>seleccion.add(k));actualizarPaises();}
    if(d.fechaInicio&&d.fechaFin){e.modoFecha.value='exactas';e.ini.value=d.fechaInicio;e.fin.value=d.fechaFin;}else if(d.anio&&d.temporada){e.modoFecha.value='aproximadas';e.anio.value=d.anio;e.temporada.value=d.temporada;}
    if(d.duracionEstimada)e.duracion.value=d.duracionEstimada;if(d.etapas)d.etapas.forEach(anadirEtapa);actualizarModo();vincularRango(e.ini,e.fin);
  });
  form.onsubmit=async ev=>{
    ev.preventDefault();error.hidden=true;
    const f=new FormData(form),nombre=f.get('nombre').trim(),modo=e.modoFecha.value,fi=modo==='exactas'?f.get('ini')||null:null,ff=modo==='exactas'?f.get('fin')||null:null;
    if(!nombre)return mostrarError('El nombre es obligatorio.');
    if(modo==='exactas'&&(!fi||!ff||ff<fi))return mostrarError('Indica ida y vuelta válidas.');
    const aprox=modo==='aproximadas'?(nombrePeriodo(f.get('anio'),f.get('temporada'))||(!periodo.temporada&&!f.get('anio')&&!f.get('temporada')?v.periodoAproximado:null)):null;
    if(modo==='aproximadas'&&!aprox)return mostrarError('Indica año y temporada.');
    const moneda=(f.get('moneda')||'EUR').trim().toUpperCase();if(!/^[A-Z]{3}$/.test(moneda))return mostrarError('Usa un código de moneda de tres letras.');
    const filas=$$('.etapa-fila',cont).map((fila,i)=>{
      const old=v.etapas.find(e=>e.id===fila.dataset.id),{ccaa:ccaaAnterior,...resto}=old||{};
      const borrador=etapaBorrador(fila),region=regionEtapa(borrador);
      return {...resto,id:old?.id||uuid(),nombre:$('[name=et_nombre]',fila).value.trim(),pais:borrador.pais||null,
        ...(region?{ccaa:region.codigo}:{}),fechaInicio:borrador.fechaInicio||null,fechaFin:$('[name=et_fin]',fila).value||null,color:old?.color||COLORES_ETAPA[i%COLORES_ETAPA.length]};
    });
    if(filas.some(x=>x.fechaInicio&&x.fechaFin&&x.fechaFin<x.fechaInicio))return mostrarError('Hay una etapa con fechas invertidas.');
    if(filas.some(x=>!x.nombre&&(x.fechaInicio||x.fechaFin||x.pais)))return mostrarError('Pon nombre a todas las etapas rellenadas.');
    const etapas=ordenarEtapas(filas.filter(x=>x.nombre)),paises=[...new Set([...seleccion,...etapas.map(x=>x.pais)].filter(Boolean))];
    if(!paises.length)return mostrarError('Selecciona al menos un país.');
    const notas={...(v.notas||{})};for(const [k] of NOTAS)notas[k]=(f.get('n_'+k)||'').trim();
    const row={...v,id:v.id||uuid(),tipo:fi&&ff?'fechas':'deseo',nombre,fechaInicio:fi,fechaFin:ff,confirmado:!!(fi&&ff),estadoManual:f.get('estadoManual')||null,periodoAproximado:aprox,duracionEstimada:modo==='exactas'?null:Number(f.get('duracion'))||null,viajeros:Number(f.get('viajeros'))||2,moneda,etapas,paises,notas,notasDia:v.notasDia||{}};
    if(!nuevo&&(fi!==v.fechaInicio||ff!==v.fechaFin)&&!confirm('Cambiar las fechas no mueve las actividades o reservas existentes. ¿Mantener sus fechas y actualizar el viaje?'))return;
    const boton=form.querySelector('[type=submit]');boton.disabled=true;
    try{
      if(!nuevo&&v.etapas.some(x=>!etapas.some(n=>n.id===x.id))){const eliminadas=v.etapas.filter(x=>!etapas.some(n=>n.id===x.id));const registros=[...await datos.getElementos(v.id),...await datos.getJornadas(v.id)];if(registros.some(x=>eliminadas.some(et=>x.etapaId===et.id||x.etapaIds?.includes(et.id))))return mostrarError('Hay etapas con actividades o días vinculados. Reasígnalas antes de eliminarlas.');}
      if(nuevo)await datos.crearViajeCompleto({...row,versionEsquema:VERSION_ESQUEMA,versionContenido:1},[]);else await datos.actualizarViajeParcial(row.id,cambiosViaje(v,row),revisionDe(v));
      cerrarHoja();aviso(nuevo?'Viaje creado':'Viaje actualizado');alGuardar?.(row);
    }catch(err){mostrarError(err.message||'No se ha podido guardar.');}finally{boton.disabled=false;}
  };
}
