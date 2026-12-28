import { $, $$, esc, aviso, banderas } from '../ui.js';
import { icono } from '../iconos.js';
import {opcionesPaises} from '../paises.js';
import { rangoFechas } from '../calculos.js';
import { extraerJsonDeTexto, validarBoceto, convertirGomeraJson, importarExcelWorkbook, prepararAltasBoceto } from '../importar.js';

export async function montar(root, params, ctx) {
  const destinoId = params[0] || null;
  const destino = destinoId ? await ctx.datos.getViaje(destinoId) : null;
  let modo = 'boceto';
  let previa = null, altasPrevia = null;

  $('#btnVolver', root).innerHTML = icono('atras');
  $('#btnVolver', root).onclick = () => ctx.ir(destino ? `#/viaje/${destino.id}/ideas` : '#/viajes');
  if (destino) $('#subtitulo', root).textContent = `Añadir a ${destino.nombre}`;

  const pintarModo = () => {
    $$('#modo button', root).forEach((b) => b.classList.toggle('sel', b.dataset.modo === modo));
    $('#pasoCopilot', root).hidden = modo !== 'boceto';
    $('#campoTexto', root).hidden = modo !== 'boceto';
    $('#archivo', root).accept = modo === 'excel' ? '.xlsx,.xls' : '.json';
    $('#tituloPaso2', root).textContent = modo === 'excel' ? 'Subid el Excel (Vacaciones_*.xlsx)' : '2 · Pegad la respuesta o subid el archivo';
    $('#resultado', root).innerHTML = '';
  };
  $$('#modo button', root).forEach((b) => (b.onclick = () => ((modo = b.dataset.modo), pintarModo())));
  if (destino) $('#modo', root).hidden = true;

  $('#btnInstrucciones', root).onclick = async () => {
    const txt = await fetch('plantillas/instrucciones-copilot.md').then((r) => r.text());
    await navigator.clipboard.writeText(txt);
    aviso('Instrucciones copiadas');
  };

  $('#btnPrevia', root).onclick = async () => {
    previa=null;altasPrevia=null;$('#resultado',root).innerHTML='';
    const archivo = $('#archivo', root).files?.[0];
    const texto = $('#texto', root).value.trim();
    try {
      if (modo === 'excel') {
        if (!archivo) throw new Error('Elegid un archivo Excel.');
        if (!window.XLSX) throw new Error('El lector de Excel aún está cargando; probad en unos segundos.');
        const wb = window.XLSX.read(await archivo.arrayBuffer());
        previa = importarExcelWorkbook(wb, archivo.name.replace(/\.xlsx?$/i, ''));
      } else {
        let raw;
        if (archivo) raw = JSON.parse(await archivo.text());
        else if (texto) raw = extraerJsonDeTexto(texto);
        else throw new Error('Pegad el texto o elegid un archivo.');
        previa = raw.viaje && raw.items && !raw.formato ? convertirGomeraJson(raw) : validarBoceto(raw);
      }
      if(destino&&!previa.avisos.some(a=>a.tipo==='error')){
        const [actual,existentes]=await Promise.all([ctx.datos.getViaje(destino.id),ctx.datos.getElementos(destino.id)]);
        altasPrevia=prepararAltasBoceto(previa,actual,existentes);
      }
      const v = previa.viaje;
      $('#resultado', root).innerHTML = `<section class="bloque bloque--destacado">
        <h2 class="bloque-titulo">${icono('check')}Vista previa</h2>
        <h3>${banderas(v.paises || [])} ${esc(v.nombre)}</h3>
        <p class="suave">${rangoFechas(v.fechaInicio, v.fechaFin)}</p>
        <div class="chips">
          <span class="chip">${icono('ruta')}${previa.resumen.etapas} etapas</span>
          <span class="chip">${icono('calendario')}${previa.resumen.planes} en el plan</span>
          <span class="chip">${icono('idea')}${previa.resumen.ideas} ideas</span>
        </div>
        ${previa.avisos.map((a) => `<p class="aviso-linea">${icono('alerta')}${esc(a.msg)}</p>`).join('')}
        ${altasPrevia?`<p>${altasPrevia.filas.length} elementos nuevos · ${altasPrevia.omitidos} duplicados.</p>${altasPrevia.avisos.map(a=>`<p class="aviso-linea">${icono('alerta')}${esc(a)}</p>`).join('')}`:''}
        ${!destino&&!v.paises?.length?'<label class="campo"><span>País del viaje (obligatorio)</span><select id="paisImportar"><option value="">Selecciona un país</option>'+opcionesPaises('')+'</select></label>':''}
        <button type="button" class="btn btn--bloque" id="btnConfirmar" ${previa.avisos.some(a=>a.tipo==='error')?'disabled':''}>${destino ? 'Añadir a este viaje' : 'Crear viaje'}</button>
      </section>`;
      $('#btnConfirmar', root).onclick = confirmar;
    } catch (e) {
      aviso(e.message || 'No se ha podido leer');
    }
  };

  async function confirmar() {
    if(!previa||previa.avisos.some(a=>a.tipo==='error'))return aviso('Corrige los errores de fechas antes de importar.');
    const { viaje, elementos } = previa;
    const boton = $('#btnConfirmar',root); boton.disabled=true;
    try {
    if (destino) {
      const [actual,existentes]=await Promise.all([ctx.datos.getViaje(destino.id),ctx.datos.getElementos(destino.id)]);
      const {filas}=prepararAltasBoceto(previa,actual,existentes);
      if(!altasPrevia||JSON.stringify(filas)!==JSON.stringify(altasPrevia.filas))return aviso('El viaje ha cambiado. Revisa de nuevo la vista previa.');
      if(filas.length)await ctx.datos.saveElementosBatch(destino.id,filas);
      aviso(`${filas.length} elementos añadidos`);
      ctx.ir(`#/viaje/${destino.id}/ideas`);
    } else {
      if(!viaje.paises?.length){const pais=$('#paisImportar',root)?.value;if(!pais){aviso('Selecciona el país del viaje antes de confirmar.');return;}viaje.paises=[pais];}
      await ctx.datos.crearViajeCompleto({ ...viaje, confirmado: false }, elementos);
      aviso('Viaje creado');
      ctx.ir(`#/viaje/${viaje.id}/resumen`);
    }
    } catch(e) { aviso(e.message || 'No se pudo completar la importación.'); }
    finally { boton.disabled=false; }
  }

  pintarModo();
}