import {fichaBiblioteca,combinarCatalogo,filtrarCatalogo,textoFuentes,referenciaCatalogo,claveReferencia,fuentesCatalogo,restaurante} from '../catalogo.js';
import {TIPOS_ACTIVIDAD,instruccionesClasificacion,tipoActividad} from '../clasificacion-actividad.js';
import {icono} from '../iconos.js';
import {lugaresBiblioteca,enlaceLugar} from '../geo.js';
import {montarPuntos} from '../mapa-visual.js';
import {$,$$,esc,abrirHoja,cerrarHoja,aviso} from '../ui.js';
import {pais,opcionesPaises} from '../paises.js';
import {revisionDe} from '../modelo.js';
import {clasificarViaje} from '../calculos.js';
import {extraerJsonDeTexto} from '../importar.js';
import {prepararRecomendacion,duplicadosBiblioteca,filtrarBiblioteca,urlSegura,validarImportacionBiblioteca} from '../biblioteca.js';

 const errorBiblioteca=e=>e?.code==='permission-denied'?'Tu cuenta no tiene acceso a la biblioteca. Comprueba que has iniciado sesión con una cuenta autorizada.':e?.code?'No se pudo completar la operación. Revisa la conexión y vuelve a intentarlo.':e?.message||'No se pudo completar la operación.';
 const tipos=[['actividad','Actividad'],['comida','Comida'],['transporte','Transporte'],['alojamiento','Alojamiento'],['otro','Otro']];
 const opts=(arr,s)=>arr.map(([v,t])=>`<option value="${esc(v)}" ${v===s?'selected':''}>${esc(t)}</option>`).join('');
 function hojaRec(ctx,registros,rec={},captura=null){
   const c=abrirHoja(`<h2 class="hoja-titulo">${rec.id?'Editar recomendación':'Nueva recomendación'}</h2><form class="form" id="bibForm">
   <label class="campo"><span>Nombre</span><input name="nombre" required maxlength="200" value="${esc(rec.nombre||'')}"></label>
   <div class="fila2"><label class="campo"><span>Categoría</span><select name="tipo">${opts(tipos,rec.tipo)}</select></label><label class="campo"><span>País (opcional)</span><select name="pais"><option value="">Sin país</option>${opcionesPaises(rec.pais)}</select></label></div>
   <label class="campo"><span>Destino o ciudad</span><input name="destino" value="${esc(rec.destino||'')}"></label><label class="campo"><span>Ubicación</span><input name="ubicacion" value="${esc(rec.ubicacion||'')}"></label>
   <div class="fila2"><label class="campo"><span>Latitud (opcional)</span><input name="lat" type="number" step="any" min="-90" max="90" value="${esc(rec.lat??'')}"></label><label class="campo"><span>Longitud (opcional)</span><input name="lng" type="number" step="any" min="-180" max="180" value="${esc(rec.lng??rec.lon??'')}"></label></div>
   <label class="campo"><span>Descripción</span><textarea name="descripcion" rows="4">${esc(rec.descripcion||captura?.contenido||'')}</textarea></label>
   <details class="form-detalles"><summary>Información adicional</summary><label class="campo"><span>Tipo de cocina (si procede)</span><input name="cocina" value="${esc(rec.cocina||'')}"></label><label class="campo"><span>Precio orientativo por persona</span><input name="precioOrientativo" value="${esc(rec.precioOrientativo||'')}"></label><label class="campo"><span>Horarios conocidos</span><input name="horarios" value="${esc(rec.horarios||'')}"></label></details>
   <label class="campo"><span>Fuente</span><input name="fuente" value="${esc(rec.fuente||'')}"></label><label class="campo"><span>Etiquetas (separadas por comas)</span><input name="etiquetas" value="${esc((rec.etiquetas||[]).join(', '))}"></label>
   <label class="campo"><span>Enlaces (nombre | URL, uno por línea)</span><textarea name="enlaces">${esc((rec.enlaces||[]).map(l=>l.etiqueta+' | '+l.url).join('\n'))}</textarea></label>
   <p role="alert" id="bibError"></p><div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button><button type="submit" class="btn">Guardar</button></div></form>`);
   const form=$('#bibForm',c);
   form.onsubmit=async ev=>{ev.preventDefault();const f=new FormData(form),btn=form.querySelector('[type=submit]');btn.disabled=true;
     try {const row=prepararRecomendacion({...rec,...Object.fromEntries(f),capturaId:captura?.id||rec.capturaId||null,etiquetas:f.get('etiquetas').split(','),enlaces:f.get('enlaces').split('\n').filter(x=>x.trim()).map(linea=>{const [etiqueta,...resto]=linea.split('|');const url=resto.length?resto.join('|').trim():etiqueta.trim();const anterior=rec.enlaces?.find(l=>urlSegura(l.url)===urlSegura(url));return {...anterior,url,etiqueta:resto.length?etiqueta.trim():anterior?.etiqueta||'Enlace'};})});
       const nuevos=await ctx.datos.listarBiblioteca(),coinciden=duplicadosBiblioteca({...row,id:rec.id},nuevos);
       if(coinciden.length&&!confirm('Posibles duplicados: '+coinciden.map(r=>r.nombre).join(', ')+'. ¿Guardar igualmente?'))return;
       await ctx.datos.guardarBiblioteca({...row,id:rec.id},rec.id?revisionDe(rec):null);cerrarHoja();aviso('Recomendación guardada');
     }catch(e){$('#bibError',c).textContent=errorBiblioteca(e);}finally{btn.disabled=false;}
   };
 }
 function hojaCaptura(ctx){
   const c=abrirHoja(`<h2 class="hoja-titulo">Captura rápida</h2><form id="capturaForm" class="form"><label class="campo"><span>Texto o enlace</span><textarea name="contenido" rows="7" required maxlength="12000"></textarea></label><p role="alert" id="capError"></p><div class="hoja-botones"><button type="button" data-cerrar class="btn btn--fantasma">Cancelar</button><button class="btn" type="submit">Guardar en bandeja</button></div></form>`);
   $('#capturaForm',c).onsubmit=async ev=>{ev.preventDefault();const b=ev.target.querySelector('[type=submit]');b.disabled=true;try{await ctx.datos.guardarBiblioteca({entidad:'captura',contenido:new FormData(ev.target).get('contenido')});cerrarHoja();aviso('Captura guardada');}catch(e){$('#capError',c).textContent=errorBiblioteca(e);}finally{b.disabled=false;}};
 }
 function hojaImportar(ctx,captura=null){
   const ejemplo={formato:'biblioteca-propuestas-v1',recomendaciones:[{nombre:'Nombre de la recomendación',tipo:'comida',claseActividad:'comida',modalidadActividad:'restaurante',pais:'ES',destino:'Isla o región',localidad:'Localidad',zona:'Zona',ubicacion:'Dirección conocida',descripcion:'Descripción concisa',fuentes:[{tipo:'personal',nombre:'Nombre de la fuente si consta'}],cocina:'Tipo de cocina',precioOrientativo:'Precio por persona y moneda si consta',enlaces:[{etiqueta:'Información',url:'https://example.com',categoria:'informacion'}]}]};
   const prompt='Extrae recomendaciones separadas de este material. Devuelve únicamente JSON conforme a este ejemplo. No inventes datos; omite todo campo desconocido (incluidos coordenadas, precios y horarios). Usa país ISO alfa-2, localidad, zona, descripción única y fuentes separadas: personal, lista, ia u otra. Una recomendación de restaurante no tiene momento del día ni fecha. No atribuyas a personas sugerencias IA. No repitas registros por cada fuente. Categorías de enlace como-llegar, ruta-andando, informacion, otros. Usa solo enlaces reales, no los del ejemplo. Clasificación: '+JSON.stringify(instruccionesClasificacion())+'.  Máximo 30 recomendaciones. No incluyas datos privados, localizadores ni credenciales.\n'+JSON.stringify(ejemplo,null,2)+(captura?'\nMaterial (revisar antes de compartir):\n'+captura.contenido:'');
   const c=abrirHoja(`<h2 class="hoja-titulo">Importar recomendaciones</h2><label class="campo"><span>Instrucciones para ChatGPT (revisa antes de copiar)</span><textarea rows="6" readonly>${esc(prompt)}</textarea></label><button class="btn btn--fantasma" id="bibCopiar" type="button">Copiar instrucciones</button><label class="campo"><span>Archivo JSON</span><input type="file" id="bibArchivo" accept=".json,.txt"></label><label class="campo"><span>Respuesta JSON o texto</span><textarea rows="6" id="bibEntrada"></textarea></label><button type="button" class="btn" id="bibRevisar">Revisar</button><div id="bibPrevia"></div><p role="alert" id="bibImpError"></p>`);
   const err=$('#bibImpError',c),entrada=$('#bibEntrada',c),previa=$('#bibPrevia',c);let rows=[];
   $('#bibCopiar',c).onclick=async()=>{try{await navigator.clipboard.writeText(prompt);aviso('Instrucciones copiadas');}catch{aviso('Selecciona y copia el texto manualmente');}};
   entrada.oninput=()=>{rows=[];previa.innerHTML='';};
   $('#bibArchivo',c).onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>1000000){err.textContent='Archivo demasiado grande.';return;}try{entrada.value=await f.text();entrada.oninput();}catch(e){err.textContent=errorBiblioteca(e);}};
   $('#bibRevisar',c).onclick=async()=>{err.textContent='';previa.innerHTML='';try{
      if(entrada.value.length>1000000)throw Error('Texto demasiado largo.');
      rows=validarImportacionBiblioteca(extraerJsonDeTexto(entrada.value));const actuales=await ctx.datos.listarBiblioteca();
      previa.innerHTML=rows.map((r,i)=>{const d=duplicadosBiblioteca(r,actuales);return `<section class="bloque"><label class="check"><input type="checkbox" data-imp="${i}" ${d.length?'':'checked'}><strong>${esc(r.nombre)}</strong></label><p>${esc([r.pais,r.destino,r.descripcion].filter(Boolean).join(' · '))}</p>${d.length?`<p>Posible duplicado: ${esc(d.map(x=>x.nombre).join(', '))}. Selecciónalo si deseas mantener ambos.</p>`:''}</section>`;}).join('')+'<button type="button" class="btn" id="bibConfirmar">Confirmar selección</button>';
      $('#bibConfirmar',previa).onclick=async()=>{const btn=$('#bibConfirmar',previa);btn.disabled=true;try{const sel=$$('[data-imp]:checked',previa).map(x=>rows[Number(x.dataset.imp)]);const r=await ctx.datos.importarBiblioteca(sel,captura?.id||null);cerrarHoja();aviso(r.repetido?'Importación ya realizada':'Recomendaciones guardadas');}catch(e){err.textContent=errorBiblioteca(e);btn.disabled=false;}};
    }catch(e){err.textContent=errorBiblioteca(e);}};
 }
 async function hojaIncorporar(ctx,rec){
   const c=abrirHoja(`<h2 class="hoja-titulo">Añadir al viaje</h2><p>${esc(rec.nombre)}</p><p id="bibInError" role="alert">Cargando viajes…</p><form id="bibInForm" class="form" hidden><label class="campo"><span>Viaje</span><select name="viajeId"></select></label><label class="campo"><span>Incorporar como</span><select name="modo"><option value="idea">Idea</option><option value="sin-asignar">Actividad sin asignar</option><option value="jornada">Actividad de una jornada</option></select></label><div id="bibMomento" hidden><label class="campo"><span>Momento de la comida</span><select name="momento"><option value="">Elige momento</option>${opts(tipoActividad('comida').sub.map(x=>[x.id,x.nombre]),null)}</select></label></div><label class="campo" id="bibJornada" hidden><span>Jornada</span><select name="jornadaId"></select></label><div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button><button type="submit" class="btn">Añadir copia</button></div></form>`);
   const err=$('#bibInError',c),form=$('#bibInForm',c),btn=form.querySelector('[type=submit]');
   try{
     const viajes=(await ctx.datos.listViajes()).filter(v=>clasificarViaje(v)!=='cancelado');if(!viajes.length){err.textContent='Crea un viaje antes de incorporar recomendaciones.';return;}
     form.viajeId.innerHTML=opts(viajes.map(v=>[v.id,v.nombre]),null);
     let sec=0;
     const cargar=async()=>{const n=++sec,esJ=form.modo.value==='jornada',esComida=restaurante(rec)&&form.modo.value!=='idea';$('#bibMomento',c).hidden=!esComida;form.momento.required=esComida;$('#bibJornada',c).hidden=!esJ;btn.disabled=esJ;err.textContent='';if(!esJ)return;try{const dias=await ctx.datos.getJornadas(form.viajeId.value);if(n!==sec)return;form.jornadaId.innerHTML=opts(dias.map((j,i)=>[j.id,(j.nombre||'Jornada '+(i+1))+(j.fecha?' · '+j.fecha:'')]),null);btn.disabled=!dias.length;if(!dias.length)err.textContent='Este viaje todavía no tiene jornadas explícitas.';}catch(e){err.textContent=errorBiblioteca(e);}};
     form.viajeId.onchange=cargar;form.modo.onchange=cargar;form.hidden=false;await cargar();
     form.onsubmit=async ev=>{ev.preventDefault();btn.disabled=true;try{const f=new FormData(form),id=f.get('viajeId');const els=await ctx.datos.getElementos(id);if(els.some(e=>claveReferencia(e)===(rec.clave||'bib:'+rec.id))&&!confirm('Ya hay una copia de esta recomendación en el viaje. ¿Añadir otra?'))return;if(rec.viajeOrigenId)await ctx.datos.incorporarIdeaCatalogo(rec,id,f.get('modo'),f.get('jornadaId')||null,f.get('momento')||null);else await ctx.datos.incorporarRecomendacion(rec.id,id,f.get('modo'),f.get('jornadaId')||null,f.get('momento')||null);cerrarHoja();aviso('Copia añadida al viaje');}catch(e){err.textContent=errorBiblioteca(e);}finally{btn.disabled=false;}};
   }catch(e){err.textContent=errorBiblioteca(e);}
 }
 async function montar(root,_params,ctx){
   let registros=[],ideas=[],visitados=[],erroresIdeas=[],vista='destinos',cancelarMapa=null,carga='cargando',paisInicial=_params[0]||'';
   const lista=$('#bibLista',root),estado=$('#bibEstado',root),buscar=$('#bibBuscar',root),paises=$('#bibPais',root),tipo=$('#bibTipo',root),zona=$('#bibZona',root);
   const pintar=()=>{
     cancelarMapa?.();cancelarMapa=null;
     if(carga!=='ok'){lista.innerHTML='';return;}
     const archivo=vista==='archivo',entrada=vista==='entrada';
     const grupos=new Map(),seleccion=archivo?filtrarBiblioteca(registros,{busqueda:buscar.value,pais:paises.value,archivo}):filtrarCatalogo(combinarCatalogo([...registros.filter(r=>r.entidad==='recomendacion'&&r.estado!=='archivado').map(fichaBiblioteca),...ideas],visitados),{busqueda:buscar.value,pais:paises.value,categoria:tipo.value,zona:zona.value});
     const mapaFichas=new Map(seleccion.map(r=>[r.clave||r.id,r]));
     for(const r of seleccion){const k=[pais(r.pais)?.nombre||'Sin país',r.destino].filter(Boolean).join(' · ');if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(r);}
     const tarjeta=r=>`<article class="bloque" data-lugar-bib="${esc(r.clave||r.id)}" tabindex="-1"><div class="registro-fila"><span class="fila-icono">${icono("pin")}</span><h3>${esc(r.nombre)}</h3></div><p class="suave">${esc([r.localidad||r.destino||r.ubicacion,r.cocina,r.precioOrientativo,textoFuentes(r),r.visitado?'Ya visitado':''].filter(Boolean).join(' · '))}</p>${r.descripcion?`<p>${esc(r.descripcion)}</p>`:''}<div class="chips"><a class="chip-enlace" href="${esc(enlaceLugar(r,[r.destino,pais(r.pais)?.nombre].filter(Boolean).join(', ')))}" target="_blank" rel="noopener noreferrer">Abrir en Google Maps</a>${(r.enlaces||[]).filter(l=>urlSegura(l.url)).map(l=>`<a class="chip-enlace" href="${esc(urlSegura(l.url))}" target="_blank" rel="noopener noreferrer">${esc(l.etiqueta||'Enlace')}</a>`).join('')}</div><details class="acciones-registro"><summary>Acciones</summary><div class="hoja-botones">${archivo?'':`<button data-in="${esc(r.clave||r.id)}" class="btn btn--sm" type="button">Añadir al viaje</button>${r.viajeOrigenId?'<a class="btn btn--fantasma btn--sm" href="#/viaje/'+encodeURIComponent(r.viajeOrigenId)+'/ideas">Ver idea original</a>':'<button data-edit="'+esc(r.id)+'" class="btn btn--fantasma btn--sm" type="button">Editar</button>'}`}${r.viajeOrigenId?'':'<button data-archive="'+esc(r.id)+'" class="btn btn--fantasma btn--sm" type="button">'+(archivo?'Restaurar':'Archivar')+'</button>'}</div></details></article>`;
     const capturas=registros.filter(r=>r.entidad==='captura'&&(archivo?r.estado==='archivado':r.estado!=='archivado'));
     lista.innerHTML=entrada||archivo?capturas.map(r=>`<article class="bloque bib-captura"><details><summary><span class="fila-icono">${icono("documento")}</span><span>${esc(r.contenido.slice(0,120))}${r.contenido.length>120?"…":""}</span>${icono("adelante")}</summary><p>${esc(r.contenido)}</p><div class="hoja-botones">${archivo?'':`<button class="btn btn--sm" data-convert="${esc(r.id)}" type="button">Crear recomendación</button><button class="btn btn--fantasma btn--sm" data-ia="${esc(r.id)}" type="button">Extraer con ChatGPT</button>`}<button class="btn btn--fantasma btn--sm" data-archive="${esc(r.id)}" type="button">${archivo?'Restaurar':'Archivar captura'}</button></div></details></article>`).join(''):'';
     if(!entrada)lista.innerHTML+=[...grupos].map(([k,rs])=>`<section class="bloque bloque--plano"><h2 class="bloque-titulo">${esc(k)}</h2>${rs.map(tarjeta).join('')}</section>`).join('');
     if(vista==='mapa'){
      const puntos=lugaresBiblioteca(seleccion.map(r=>({...r,id:r.clave||r.id})));
      lista.innerHTML='<section class="bloque"><div class="mapa-viaje-globo" id="bibMapa"></div><p class="suave">'+puntos.filter(x=>x.coordenadas).length+' con coordenadas · '+puntos.filter(x=>!x.coordenadas).length+' sin coordenadas</p></section>'+lista.innerHTML;
      cancelarMapa=montarPuntos($('#bibMapa',lista),puntos,p=>{const el=$$('[data-lugar-bib]',lista).find(x=>x.dataset.lugarBib===p.id);el?.scrollIntoView({block:'center',behavior:'smooth'});el?.focus({preventScroll:true});});
     }
     if(!lista.innerHTML)lista.innerHTML='<div class="estado-visual">'+icono('libro')+'<p>No hay resultados en esta selección. Prueba otro filtro o guarda una recomendación.</p></div>';
     const get=id=>registros.find(r=>r.id===id);
     $$('[data-in]',lista).forEach(b=>b.onclick=()=>hojaIncorporar(ctx,mapaFichas.get(b.dataset.in)));
     $$('[data-edit]',lista).forEach(b=>b.onclick=()=>hojaRec(ctx,registros,get(b.dataset.edit)));
     $$('[data-convert]',lista).forEach(b=>b.onclick=()=>hojaRec(ctx,registros,{},get(b.dataset.convert)));
     $$('[data-ia]',lista).forEach(b=>b.onclick=()=>hojaImportar(ctx,get(b.dataset.ia)));
     $$('[data-archive]',lista).forEach(b=>b.onclick=async()=>{const r=get(b.dataset.archive);b.disabled=true;try{await ctx.datos.guardarBiblioteca({...r,estado:archivo?(r.entidad==='captura'?'pendiente':'activo'):'archivado'},revisionDe(r));aviso(archivo?'Restaurado':'Archivado');}catch(e){aviso(errorBiblioteca(e));}finally{b.disabled=false;}});
   };
   buscar.oninput=pintar;paises.onchange=pintar;tipo.onchange=pintar; zona.oninput=pintar;
   $$('[data-bib]',root).forEach(b=>b.onclick=()=>{vista=b.dataset.bib;$$('[data-bib]',root).forEach(x=>{x.classList.toggle('sel',x===b);x.setAttribute('aria-pressed',String(x===b));});pintar();});
   $('#bibNueva',root).onclick=()=>hojaRec(ctx,registros);$('#bibCapturar',root).onclick=()=>hojaCaptura(ctx);$('#bibImportar',root).onclick=()=>hojaImportar(ctx);
   ctx.datos.listViajes().then(vs=>$('#bibliotecaViajes',root).innerHTML=vs.map(v=>`<p><a href="#/viaje/${encodeURIComponent(v.id)}/ideas">${esc(v.nombre)}</a></p>`).join('')||'<p class="suave">Sin viajes todavía.</p>').catch(()=>$('#bibliotecaViajes',root).textContent='No se pudieron cargar los viajes.');
   try{const c=await ctx.datos.listarCatalogo(null,null,{incluirBiblioteca:false});ideas=c.ideas;visitados=c.visitados;erroresIdeas=c.errores;}catch{erroresIdeas=['No se pudieron leer las ideas de otros viajes.'];}
   const cancelar=await ctx.datos.subscribeBiblioteca((rs,e)=>{if(e){carga=ideas.length?'ok':'error';registros=[];cancelarMapa?.();cancelarMapa=null;lista.innerHTML='';estado.innerHTML='<div class="estado-visual" role="alert">'+icono('alerta')+'<p>'+ (e.code==='permission-denied'?errorBiblioteca(e):'No se pudo cargar la biblioteca. Revisa la conexión.')+'</p><button class="btn">Reintentar</button></div>';estado.querySelector('button').onclick=()=>ctx.ir(location.hash);if(ideas.length)pintar();return;}carga='ok';registros=rs;estado.textContent=erroresIdeas.join(' ');const sel=paisInicial||paises.value;paisInicial='';const ps=[...new Set([...rs,...ideas].map(r=>r.pais).filter(Boolean))].sort();paises.innerHTML='<option value="">Todos</option>'+opts(ps.map(p=>[p,pais(p)?.nombre||p]),sel);paises.value=ps.includes(sel)?sel:'';pintar();});
   return ()=>{cancelarMapa?.();cancelar?.();};
 }

export {montar};
