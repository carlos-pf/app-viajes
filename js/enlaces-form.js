// Editor de enlaces del formulario de actividades e ideas. Mantiene el array histórico.
import { $, $$, esc, claseEnlace } from './ui.js';
import { urlSegura } from './biblioteca.js';
import { CATEGORIAS_ENLACE, categoriaEnlaceValida } from './categorias-enlaces.js';
import { icono } from './iconos.js';

export function filaEnlaceHtml(enlace = {}) {
  return `<div class="enlace-fila" data-enlace-fila data-clase="${esc(enlace.clase||'')}" data-url-original="${esc(enlace.url||'')}">
    <label class="campo"><span>Categoría</span><select data-enlace-categoria><option value="" ${!enlace.categoria?'selected':''}>Sin categoría</option>${CATEGORIAS_ENLACE.map(([id,n])=>`<option value="${id}" ${enlace.categoria===id?'selected':''}>${n}</option>`).join('')}</select></label>
    <div class="enlace-nombre"><label class="campo"><span>Nombre (opcional)</span><input data-enlace-nombre value="${esc(enlace.etiqueta || '')}" placeholder="Ej. Parking"></label>
    <button type="button" class="btn btn--fantasma enlace-quitar" data-enlace-quitar aria-label="Quitar enlace">${icono('papelera')}</button></div>
    <label class="campo"><span>URL</span><input data-enlace-url inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(enlace.url || '')}" placeholder="https://..."></label>
    <small data-enlace-error class="enlace-error" role="alert" hidden></small>
  </div>`;
}

export function editorEnlacesHtml(enlaces = []) {
  return `<fieldset class="grupo-form" data-editor-enlaces><legend>${icono('enlace')} Enlaces</legend>
    <div data-enlaces-lista>${(enlaces || []).map(filaEnlaceHtml).join('')}</div>
    <label class="campo"><span>Categoría del nuevo enlace</span><select data-enlace-nueva>${CATEGORIAS_ENLACE.map(([id,n])=>`<option value="${id}">${n}</option>`).join('')}</select></label>
    <button type="button" class="btn btn--fantasma enlace-anadir" data-enlace-anadir>${icono('mas')} Añadir enlace</button>
  </fieldset>`;
}

export function montarEditorEnlaces(form) {
  const editor = $('[data-editor-enlaces]', form);
  const lista = $('[data-enlaces-lista]', editor);
  const anadir = $('[data-enlace-anadir]', editor);
  anadir.onclick = () => {
    const categoria = $('[data-enlace-nueva]', editor)?.value;
    const etiqueta = CATEGORIAS_ENLACE.find(([id])=>id===categoria)?.[1];
    lista.insertAdjacentHTML('beforeend', filaEnlaceHtml({categoria, etiqueta:categoria==='otros'?'':etiqueta}));
    $('[data-enlace-url]', lista.lastElementChild).focus();
  };
  lista.addEventListener('click', ev => {
    const quitar = ev.target.closest('[data-enlace-quitar]');
    if (!quitar) return;
    quitar.closest('[data-enlace-fila]').remove();
    anadir.focus();
  });
  lista.addEventListener('input', ev => {
    const fila = ev.target.closest('[data-enlace-fila]');
    if (fila) mostrarError(fila, '');
  });
  return editor;
}

export function prepararEnlaceFormulario(nombre, direccion, categoria, claseAnterior) {
  const etiqueta = String(nombre || '').trim(), url = String(direccion || '').trim();
  if (!url && (!etiqueta || CATEGORIAS_ENLACE.some(([id,n])=>id===categoria&&n===etiqueta))) return null;
  if (!/^https?:\/\//i.test(url) || !urlSegura(url)) throw Error('Pega una URL válida que empiece por https:// o http://.');
  return { etiqueta: etiqueta || 'Enlace', url, clase: claseAnterior || claseEnlace(url), ...(categoriaEnlaceValida(categoria)?{categoria}:{}) };
}

function mostrarError(fila, mensaje) {
  const error = $('[data-enlace-error]', fila);
  const input = $('[data-enlace-url]', fila);
  error.textContent = mensaje;
  error.hidden = !mensaje;
  if (mensaje) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

export function leerEditorEnlaces(editor) {
  const enlaces = [];
  let primeroInvalido = null;
  for (const fila of $$('[data-enlace-fila]', editor)) {
    const input = $('[data-enlace-url]', fila);
    try {
      const enlace = prepararEnlaceFormulario($('[data-enlace-nombre]', fila).value, input.value, $('[data-enlace-categoria]', fila)?.value, fila.dataset?.urlOriginal===input.value?fila.dataset?.clase||undefined:undefined);
      if (enlace) enlaces.push(enlace);
      mostrarError(fila, '');
    } catch (e) {
      mostrarError(fila, e.message);
      primeroInvalido ||= input;
    }
  }
  if (primeroInvalido) {
    primeroInvalido.focus();
    return null;
  }
  return enlaces;
}
