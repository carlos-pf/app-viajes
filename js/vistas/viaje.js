// Ficha del viaje. Cada subpestaña vive en su propio archivo: js/vistas/viaje-<sub>.js
import { $, $$, esc, abrirHoja, cerrarHoja, aviso } from '../ui.js';
import { icono } from '../iconos.js';
import { hojaLogistica } from './logistica-form.js';
import { hojaIntercambio } from './viaje-intercambio.js';
import { hojaViaje, hojaElemento } from '../hojas.js';
import { clasificarViaje, diasPara, rangoFechas, diasEntre } from '../calculos.js';
import { exportarViajeJson, exportarCsv } from '../importar.js';
import { portadaClase, portadaEstilo } from './viajes.js';
import {leerModo,guardarModo} from '../modo-viaje.js';
import { ETIQUETAS_VIAJE } from '../modelo.js';

const SUBS = ['resumen', 'plan', 'mapa', 'ideas', 'logistica', 'costes'];
const modulos = {};

function descargar(nombre, contenido) {
  const a = document.createElement('a'), mime=nombre.endsWith('.csv')?'text/csv':'application/json';
  const url=URL.createObjectURL(new Blob([contenido], { type: mime+';charset=utf-8' }));
  a.href=url;
  a.download=nombre;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

const estadoTexto=v=>ETIQUETAS_VIAJE[clasificarViaje(v)];
export async function montar(root, params, app) {
  const [rawId, subInicial, foco] = params; const id = decodeURIComponent(rawId || '');
  const modo=leerModo(localStorage,app.usuario,id);
  const ctx = { ...app,modo,estadoDatos:{completo:false}, viaje: null, elementos: [], jornadas: [], logistica: [], focoHoy: foco === 'hoy'||subInicial==='hoy'||modo.activo, filtros: {}, sub: foco==='hoy'||subInicial==='hoy'?'plan':SUBS.includes(subInicial)?subInicial:modo.activo?'plan':'resumen' };
  const cont = $('#contenido', root);
  let limpiarSub=null,subPintada=null,generacion=0,activo=true;

  $('#btnVolver', root).innerHTML = icono('atras');
  $('#btnVolver', root).onclick = () => app.ir('#/viajes');
  $('#btnMenu', root).innerHTML = icono('editar');
  $('#btnMenu', root).onclick = () => { if (ctx.viaje) menu(ctx); };
  $('#btnExportar',root).innerHTML=icono('bajar');
  $('#btnExportar',root).onclick=()=>{if(ctx.viaje)menu(ctx,true);};
  $('#fab', root).innerHTML = icono('mas');

  const pintarHero = () => {
    const v = ctx.viaje;
    const hero = $('#hero', root);
    hero.className = `ficha-hero ${portadaClase(v)}`;
    hero.setAttribute('style', portadaEstilo(v));
    $('#heroEstado', root).innerHTML = `<span>${estadoTexto(v)}</span>`;
    $('#heroNombre', root).textContent = v.nombre;
    $('#heroEtapas',root).textContent=(v.etapas||[]).map(e=>e.nombre).filter(Boolean).join(' → ');
    $('#heroFechas',root).textContent=rangoFechas(v.fechaInicio,v.fechaFin)||v.periodoAproximado||'Sin fechas';
    const dias=diasEntre(v.fechaInicio,v.fechaFin).length, etapas=(v.etapas||[]).length;
    $('#heroEstadisticas',root).textContent=[dias?dias+(dias===1?' día':' días'):'',etapas?etapas+(etapas===1?' etapa':' etapas'):''].filter(Boolean).join(' · ');
  };

  ctx.pintar = async () => {
    if (!ctx.viaje||!activo) return;
    const n=++generacion,sub=ctx.sub;
    $$('#subpestanas button', root).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sub===ctx.sub)));
    pintarHero();
    $('#btnMenu',root).disabled=false;
    $('#btnExportar',root).disabled=!ctx.estadoDatos.completo;
    const modoBtn=$('#modoViaje',root);modoBtn.textContent=ctx.modo.activo?'Desactivar modo viaje':'Activar modo viaje';modoBtn.setAttribute('aria-pressed',String(ctx.modo.activo));
    modoBtn.hidden=clasificarViaje(ctx.viaje)!=='actual';
    const meta=ctx.estadoDatos;$('#estadoDatos',root).textContent=[meta.error?'Error de sincronización':!meta.completo?'Cargando información…':meta.fromCache?'Copia de caché · puede estar incompleta':'',meta.pendiente?'Cambios pendientes de sincronizar':''].filter(Boolean).join(' · ');
    $$('#subpestanas button', root).forEach((b) => b.classList.toggle('activa', b.dataset.sub === ctx.sub));
    const tab=$('[data-sub='+ctx.sub+']',root),nav=$('#subpestanas',root);if(tab&&typeof nav.scrollTo==='function')nav.scrollTo({left:Math.max(0,tab.offsetLeft-nav.offsetLeft-tab.clientWidth),behavior:'instant'});
    const fab = $('#fab', root);
    fab.innerHTML=icono('mas')+' '+({ideas:'Añadir idea',logistica:'Añadir reserva',plan:'Añadir actividad',resumen:'Añadir actividad'}[ctx.sub]||'Añadir');
    fab.hidden = ['costes','mapa'].includes(ctx.sub) || clasificarViaje(ctx.viaje)==='cancelado';
    fab.onclick = () => {
      if(ctx.sub==='plan'&&ctx.planSeleccion){const j=ctx.planSeleccion;return hojaElemento(ctx,{estado:'planificado',fecha:j.fecha||null,jornadaId:j.id||null,etapaId:j.etapaIds?.[0]||null});}
      if(ctx.sub==='plan')return hojaElemento(ctx,{estado:'sin-asignar'});
      if(ctx.sub==='logistica')return hojaLogistica(ctx,{entidad:'reserva',tipo:'transporte'});
      const base = { ideas: { estado: 'idea' }, logistica: { tipo: 'transporte', estado: 'planificado', fecha: ctx.viaje.fechaInicio } };
      hojaElemento(ctx, base[ctx.sub] || { estado: ctx.viaje.fechaInicio ? 'planificado' : 'sin-asignar', fecha: ctx.viaje.fechaInicio });
    };
    modulos[sub] ||= await import(`./viaje-${sub}.js`);
    if(!activo||n!==generacion||ctx.sub!==sub)return;
    if(sub===subPintada&&limpiarSub?.actualizar){limpiarSub.actualizar();return;}
    limpiarSub?.();limpiarSub=null;
    const scroll = window.scrollY;
    limpiarSub=modulos[sub].pintar(cont, ctx)||null;subPintada=sub;
    window.scrollTo({top:scroll,behavior:'instant'});
    if(sub==='plan'){
      if(ctx.focoHoy){ctx.focoHoy=false;ctx.irDiaPlan?.(ctx.diaHoyPlan,'auto');}
      if(ctx.planFoco){const clave=ctx.planFoco;ctx.planFoco=null;ctx.irDiaPlan?.(clave,'auto');}
      if(ctx.volverCalendario){ctx.volverCalendario=false;cont.querySelector('.plan-etapas')?.scrollIntoView({block:'start',behavior:'auto'});}
    }
  };

  ctx.cambiarSub=sub=>{ctx.sub=sub;history.replaceState(null,'',`#/viaje/${encodeURIComponent(id)}/${sub}`);ctx.pintar();};
  ctx.guardarModo=preferencia=>{guardarModo(localStorage,app.usuario,id,preferencia);ctx.modo=preferencia;};
  $('#modoViaje',root).onclick=()=>{try{ctx.guardarModo({...ctx.modo,activo:!ctx.modo.activo});ctx.focoHoy=ctx.modo.activo;ctx.cambiarSub('plan');}catch(e){aviso(e.message);}};
  const iconos={resumen:'libro',plan:'calendario',mapa:'mapa',ideas:'idea',logistica:'maleta',costes:'cartera'};
  $$('#subpestanas button',root).forEach(b=>b.insertAdjacentHTML('afterbegin',icono(iconos[b.dataset.sub])));
  $$('#subpestanas button', root).forEach(
    (b) =>
      (b.onclick = () => {
        ctx.sub = b.dataset.sub;
        history.replaceState(null, '', `#/viaje/${id}/${ctx.sub}`);
        ctx.pintar();
        const tope = $('#subpestanas', root).offsetTop;
        if (window.scrollY > tope) window.scrollTo({ top: tope, behavior: 'smooth' });
      }),
  );

  const cancelar = await app.datos.subscribeViajeFirebase(id, (v, els, jornadas, logistica,meta={completo:true}) => {
    if(!activo)return;
    ctx.estadoDatos=meta;
    if(meta.error){limpiarSub?.();limpiarSub=null;generacion++;ctx.viaje=null;$('#btnMenu',root).disabled=$('#btnExportar',root).disabled=true;ctx.elementos=[];ctx.jornadas=[];ctx.logistica=[];cerrarHoja();$('#hero',root).removeAttribute('style');for(const id of ['heroNombre','heroEstado','heroFechas','heroEtapas','heroEstadisticas'])$('#'+id,root).textContent='';$('#estadoDatos',root).textContent='Error de sincronización';cont.innerHTML='<div class="estado-visual" role="alert">'+icono('alerta')+'<p>No ha sido posible consultar el viaje. Revisa tu conexión y tus permisos.</p><button class="btn">Reintentar</button></div>';cont.querySelector('button').onclick=()=>app.ir(location.hash);$('#fab',root).hidden=true;return;}
    if (!v) {if(meta.completo){cont.innerHTML='<div class="estado-visual">'+icono('maleta')+'<p>No encontramos el viaje o no está disponible sin conexión.</p><button class="btn">Reintentar</button></div>';cont.querySelector('button').onclick=()=>app.ir(location.hash);}return;}
    ctx.viaje = v;
    ctx.elementos = els || [];
    ctx.jornadas = jornadas || [];
    ctx.logistica = logistica || [];
    ctx.pintar();
  });

  setTimeout(() => {
    if (activo&&!ctx.viaje&&!ctx.estadoDatos.error&&!ctx.estadoDatos.completo) {cont.innerHTML = `<div class="estado-visual" role="status">${icono('alerta')}<p>El viaje está tardando en cargarse. Revisa la conexión.</p><button class="btn">Reintentar</button></div>`;cont.querySelector('button').onclick=()=>app.ir(location.hash);}
  }, 4000);

  return () => {activo=false;generacion++;limpiarSub?.();cancelar?.();};
}

export function opcionesViaje(exportar=false) {
  return exportar ? [
    ['json','bajar','Descargar copia','Archivo JSON con todo el viaje'],
    ['csv','documento','Descargar para Excel','Archivo CSV']
  ] : [
    ['editar','editar','Editar manualmente','Fechas, etapas y notas prácticas'],
    ['ia','documento','Editar con ChatGPT','Reorganizar el plan o añadir ideas'],
    ['borrar','papelera','Eliminar viaje','No se puede deshacer']
  ];
}

function menu(ctx,exportar=false) {
  const c = abrirHoja(`
    <h2 class="hoja-titulo">${exportar?'Exportar viaje':'Editar viaje'}</h2>
    <div class="menu-opciones">${opcionesViaje(exportar).map(([op,ico,titulo,detalle])=>`
      <button type="button" class="opcion ${op==='borrar'?'opcion--peligro':''}" data-op="${op}">${icono(ico)}<span><strong>${titulo}</strong><small>${detalle}</small></span></button>`).join('')}</div>
    <div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cerrar</button></div>`);
  $$('[data-op]',c).forEach(b=>b.onclick=async()=>{
    const op=b.dataset.op;
    if(op==='editar')return hojaViaje(ctx.viaje,{ctx});
    if(op==='ia')return hojaIntercambio(ctx);
    cerrarHoja();
    if(op==='json')descargar(ctx.viaje.nombre+'.json',exportarViajeJson(ctx.viaje,[...ctx.elementos,...ctx.jornadas,...ctx.logistica]));
    if(op==='csv')descargar(ctx.viaje.nombre+'.csv',exportarCsv(ctx.elementos,ctx.viaje));
    if(op==='borrar'&&confirm(`¿Eliminar "${ctx.viaje.nombre}" y todo su contenido?`)){
      try{await ctx.datos.deleteViaje(ctx.viaje.id);aviso('Viaje eliminado');ctx.ir('#/viajes');}
      catch(e){aviso(e.message||'No se pudo eliminar el viaje.');}
    }
  });
}
