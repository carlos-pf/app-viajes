// Ficha del viaje. Cada subpestaña vive en su propio archivo: js/vistas/viaje-<sub>.js
import { $, $$, esc, banderas, abrirHoja, cerrarHoja, aviso } from '../ui.js';
import { icono } from '../iconos.js';
import { hojaViaje, hojaElemento } from '../hojas.js';
import { clasificarViaje, diasPara, rangoFechas, paisesDeViaje, diasEntre } from '../calculos.js';
import { exportarViajeJson, exportarCsv } from '../importar.js';
import { portadaClase, portadaEstilo } from './viajes.js';
import { pais } from '../paises.js';

const SUBS = ['resumen', 'plan', 'logistica', 'ideas', 'costes'];
const modulos = {};

function descargar(nombre, contenido) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido], { type: 'text/plain;charset=utf-8' }));
  a.download = nombre;
  a.click();
}

function estadoTexto(v) {
  const e = clasificarViaje(v);
  if (e === 'deseo') return 'Por descubrir';
  if (e === 'actual') return 'De viaje ahora';
  if (e === 'pasado') return 'Viaje vivido';
  const d = diasPara(v.fechaInicio);
  return d === 1 ? 'Empieza mañana' : `Faltan ${d} días`;
}

export async function montar(root, params, app) {
  const [id, subInicial] = params;
  const ctx = { ...app, viaje: null, elementos: [], filtros: {}, sub: SUBS.includes(subInicial) ? subInicial : 'resumen' };
  const cont = $('#contenido', root);

  $('#btnVolver', root).innerHTML = icono('atras');
  $('#btnVolver', root).onclick = () => app.ir('#/viajes');
  $('#btnMenu', root).innerHTML = icono('editar');
  $('#btnMenu', root).onclick = () => menu(ctx);
  $('#fab', root).innerHTML = icono('mas');

  const pintarHero = () => {
    const v = ctx.viaje;
    const hero = $('#hero', root);
    hero.className = `ficha-hero ${portadaClase(v)}`;
    hero.setAttribute('style', portadaEstilo(v));
    $('#heroEstado', root).innerHTML = `${banderas(paisesDeViaje(v))} <span>${estadoTexto(v)}</span>`;
    $('#heroNombre', root).textContent = v.nombre;
    $('#heroFechas', root).textContent =
      clasificarViaje(v) === 'deseo'
        ? paisesDeViaje(v).map((p) => pais(p).nombre).join(' · ') || 'Sin fechas'
        : `${rangoFechas(v.fechaInicio, v.fechaFin)} · ${diasEntre(v.fechaInicio, v.fechaFin).length} días`;
  };

  ctx.pintar = async () => {
    if (!ctx.viaje) return;
    const deseo = clasificarViaje(ctx.viaje) === 'deseo';
    $$('#subpestanas button', root).forEach((b) => (b.hidden = deseo && !['resumen', 'ideas'].includes(b.dataset.sub)));
    if (deseo && !['resumen', 'ideas'].includes(ctx.sub)) ctx.sub = 'resumen';
    pintarHero();
    $$('#subpestanas button', root).forEach((b) => b.classList.toggle('activa', b.dataset.sub === ctx.sub));
    const fab = $('#fab', root);
    fab.hidden = ctx.sub === 'costes';
    fab.onclick = () => {
      const base = { ideas: { estado: 'idea' }, logistica: { tipo: 'transporte', estado: 'planificado', fecha: ctx.viaje.fechaInicio } };
      hojaElemento(ctx, deseo ? { estado: 'idea' } : base[ctx.sub] || { estado: 'planificado', fecha: ctx.viaje.fechaInicio });
    };
    modulos[ctx.sub] ||= await import(`./viaje-${ctx.sub}.js`);
    const scroll = window.scrollY;
    modulos[ctx.sub].pintar(cont, ctx);
    window.scrollTo(0, scroll);
  };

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

  const cancelar = await app.datos.subscribeViajeFirebase(id, (v, els) => {
    if (!v) return;
    ctx.viaje = v;
    ctx.elementos = els || [];
    ctx.pintar();
  });

  setTimeout(() => {
    if (!ctx.viaje) cont.innerHTML = `<div class="vacio">${icono('alerta')}<p>No encontramos este viaje.</p></div>`;
  }, 4000);

  return () => cancelar?.();
}

function menu(ctx) {
  const c = abrirHoja(`
    <h2 class="hoja-titulo">${esc(ctx.viaje.nombre)}</h2>
    <div class="menu-opciones">
      <button type="button" class="opcion" data-op="editar">${icono('editar')}<span><strong>Editar viaje</strong><small>Fechas, etapas, portada y notas prácticas</small></span></button>
      <button type="button" class="opcion" data-op="importar">${icono('subir')}<span><strong>Importar ideas</strong><small>Añadir un boceto de Copilot a este viaje</small></span></button>
      <button type="button" class="opcion" data-op="json">${icono('bajar')}<span><strong>Descargar copia</strong><small>Archivo JSON con todo el viaje</small></span></button>
      <button type="button" class="opcion" data-op="csv">${icono('documento')}<span><strong>Descargar para Excel</strong><small>Archivo CSV</small></span></button>
      <button type="button" class="opcion opcion--peligro" data-op="borrar">${icono('papelera')}<span><strong>Eliminar viaje</strong><small>No se puede deshacer</small></span></button>
    </div>
    <div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cerrar</button></div>`);
  $$('[data-op]', c).forEach(
    (b) =>
      (b.onclick = async () => {
        const op = b.dataset.op;
        if (op === 'editar') return hojaViaje(ctx.viaje);
        cerrarHoja();
        if (op === 'importar') ctx.ir(`#/importar/${ctx.viaje.id}`);
        if (op === 'json') descargar(`${ctx.viaje.nombre}.json`, exportarViajeJson(ctx.viaje, ctx.elementos));
        if (op === 'csv') descargar(`${ctx.viaje.nombre}.csv`, exportarCsv(ctx.elementos, ctx.viaje));
        if (op === 'borrar' && confirm(`¿Eliminar "${ctx.viaje.nombre}" y todo su contenido?`)) {
          await ctx.datos.deleteViaje(ctx.viaje.id);
          aviso('Viaje eliminado');
          ctx.ir('#/viajes');
        }
      }),
  );
}