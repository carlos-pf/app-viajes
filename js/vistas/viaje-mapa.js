import {icono,iconoMapa} from '../iconos.js';
import { $, $$, esc, abrirHoja, cerrarHoja, aviso } from '../ui.js';
import { lugaresViaje, enlaceLugar, normalizarCoordenadas } from '../geo.js';
import { diasDelPlan } from './viaje-plan.js';
import { formatoFecha } from '../calculos.js';
import { verRegistro } from './editar-registro.js';
import {leerMapaConfig,guardarMapaConfig} from '../mapa-config.js';
import { montarMapa } from '../mapa-interactivo.js';
import { revisionDe } from '../modelo.js';
import { esFijo } from '../planificador.js';

const CLASES=[['plan','Plan'],['reservas','Reservas'],['ideas','Ideas'],['alternativas','Alternativas']];
const TIPOS=[['actividad','Actividades'],['comida','Restaurantes'],['alojamiento','Alojamientos'],['transporte','Transportes'],['coche','Coches'],['entrada','Entradas'],['otro','Otros']];
const etiquetaClase=k=>CLASES.find(c=>c[0]===k)?.[1]||'Plan';
const opciones=(lista,actual,primera)=>'<option value="">'+primera+'</option>'+lista.map(([id,n])=>`<option value="${esc(id)}" ${id===actual?'selected':''}>${esc(n)}</option>`).join('');

function hojaUbicacion(ctx,p){
 const registro=ctx.elementos.find(e=>e.id===p.id);if(!registro)return aviso('El registro ya no está disponible.');
 const c=abrirHoja(`<h2 class="hoja-titulo">Ubicación en el mapa</h2><p><strong>${esc(p.nombre)}</strong></p><p class="suave">Abre el lugar en Google Maps, mantén pulsado el punto exacto y copia sus coordenadas (latitud y longitud). También puedes introducirlas por separado. Deja ambas vacías para quitar el marcador.</p>
 <a class="btn btn--fantasma" href="${esc(enlaceLugar(registro,ctx.viaje.etapas?.find(e=>e.id===registro.etapaId)?.nombre||''))}" target="_blank" rel="noopener noreferrer">${icono('pin')} Buscar lugar en Maps</a>
 <form class="form"><label class="campo"><span>Coordenadas copiadas (opcional)</span><input name="par" placeholder="28.12345, -14.12345" autocomplete="off"></label>
 <div class="fila2"><label class="campo"><span>Latitud</span><input name="lat" inputmode="decimal" value="${esc(p.coordenadas?.lat??'')}"></label><label class="campo"><span>Longitud</span><input name="lng" inputmode="decimal" value="${esc(p.coordenadas?.lng??'')}"></label></div>
 <p role="alert" class="form-error" hidden></p><div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button><button type="submit" class="btn">Guardar ubicación</button></div></form>`);
 const f=$('form',c),error=$('[role=alert]',c),btn=$('[type=submit]',f);
 f.elements.par.oninput=()=>{const v=f.elements.par.value.split(',');if(v.length===2){f.elements.lat.value=v[0].trim();f.elements.lng.value=v[1].trim();}};
 f.onsubmit=async ev=>{ev.preventDefault();error.hidden=true;try{
  if(f.elements.par.value.trim()&&f.elements.par.value.split(',').length!==2)throw Error('Pega latitud y longitud separadas por una coma.');
  const pos=normalizarCoordenadas(f.elements.lat.value.trim(),f.elements.lng.value.trim());
  if(esFijo(registro)&&!confirm('Este registro es una reserva confirmada. Solo cambia el marcador de la aplicación, no la reserva. ¿Continuar?'))return;
  btn.disabled=true;await ctx.datos.actualizarCoordenadas(ctx.viaje.id,registro.id,pos.lat,pos.lng,revisionDe(registro));cerrarHoja();aviso('Ubicación guardada');
 }catch(e){error.hidden=false;error.textContent=e.message;}finally{btn.disabled=false;}};
}

export function pintar(cont,ctx){
 let vivo=true,mapa=null,puntos=[],filtros=ctx.filtros.mapa||={};
 function opcionesActuales(){
 const dias=diasDelPlan(ctx.viaje,ctx.jornadas,ctx.elementos);
 const fechas=dias.filter(j=>j.fecha||j.explicita).map((j,i)=>[j.clave,j.fecha?formatoFecha(j.fecha,{weekday:'short',day:'numeric',month:'short'}):j.nombre||'Día '+(i+1)]);
 const etapas=(ctx.viaje.etapas||[]).map(e=>[e.id,e.nombre]);
 for(const [k,op] of [['etapa',etapas],['jornada',fechas],['tipo',TIPOS],['clase',CLASES]])if(filtros[k]&&!op.some(([id])=>id===filtros[k]))filtros[k]='';
 return {fechas,etapas};
 }
 const {fechas,etapas}=opcionesActuales();
 cont.innerHTML=`<section class="bloque mapa-viaje"><div class="mapa-cabecera"><h2 class="bloque-titulo">${icono('mapa')}Mapa del viaje</h2><button class="btn btn--fantasma btn--sm" id="mapaAjustar" type="button" disabled>${icono('pin')} Ver todos</button></div>
 <div class="mapa-lienzo-wrap"><div id="mapaLienzo" class="mapa-lienzo" aria-label="Mapa interactivo del viaje"></div><div id="mapaEstado" class="mapa-estado" role="status">Cargando cartografía…</div></div><details class="mapa-filtros-panel"><summary>Filtrar lugares</summary><div class="mapa-filtros">
 <label class="campo"><span>Día</span><select data-mapa-filtro="jornada">${opciones(fechas,filtros.jornada,'Todo el viaje')}</select></label>
 <label class="campo"><span>Etapa</span><select data-mapa-filtro="etapa">${opciones(etapas,filtros.etapa,'Todas')}</select></label>
 <label class="campo"><span>Tipo</span><select data-mapa-filtro="tipo">${opciones(TIPOS,filtros.tipo,'Todos')}</select></label>
 <label class="campo"><span>Planificación</span><select data-mapa-filtro="clase">${opciones(CLASES,filtros.clase,'Todo')}</select></label>
 </div></details>
 <p class="mapa-leyenda">${CLASES.map(([k,n])=>`<span class="mapa-leyenda-item mapa-leyenda-${k}"><i></i>${n}</span>`).join('')}</p>
 <button type="button" class="btn-texto" id="mapaConfig">Configurar Google Maps</button>

 <p id="mapaCuenta" class="suave" role="status"></p><div id="mapaSeleccion" hidden></div>
 <div id="mapaLista"></div><details class="mapa-pendientes"><summary id="mapaSinCuenta">Sin ubicación</summary><div id="mapaSinUbicacion"></div></details>
 </section>`;
 const lienzo=$('#mapaLienzo',cont),estado=$('#mapaEstado',cont),ajustar=$('#mapaAjustar',cont),seleccion=$('#mapaSeleccion',cont);
 const lista=($('#mapaLista',cont)),sin=$('#mapaSinUbicacion',cont);
 const fila=p=>`<article class="mapa-lugar"><button class="registro-fila mapa-fila" type="button" data-mapa-ver="${esc(p.id)}"><span class="mapa-lugar-numero">${icono(iconoMapa(p.registro))}</span><span class="registro-texto"><strong>${esc(p.nombre)}</strong><small>${esc([p.ubicacion,etiquetaClase(p.clase)].filter(Boolean).join(' · '))}</small></span>${icono('adelante')}</button></article>`;
 const fichaLugar=p=>{const c=abrirHoja(`<h2 class="hoja-titulo">${esc(p.nombre)}</h2><p class="suave">${esc(p.ubicacion||etiquetaClase(p.clase))}</p><div class="menu-opciones"><button type="button" class="opcion" id="mapaFichaRegistro">${icono('documento')}<span>Ver ficha de actividad</span>${icono('adelante')}</button>${p.coordenadas?`<button class="opcion" type="button" id="mapaFichaCentrar">${icono('mapa')}<span>Ver en mapa</span></button>`:''}<button class="opcion" type="button" id="mapaFichaUbicar">${icono('pin')}<span>${p.coordenadas?'Ajustar ubicación':'Ubicar'}</span></button><a class="opcion" href="${esc(enlaceLugar(p.coordenadas||p.registro,ctx.viaje.etapas?.find(e=>e.id===p.registro.etapaId)?.nombre||''))}" target="_blank" rel="noopener noreferrer">${icono('pin')}<span>Abrir Maps</span></a></div><button class="btn btn--fantasma" data-cerrar>Cerrar</button>`);$('#mapaFichaRegistro',c).onclick=()=>verRegistro(ctx,p.registro);$('#mapaFichaUbicar',c).onclick=()=>hojaUbicacion(ctx,p);$('#mapaFichaCentrar',c)?.addEventListener('click',()=>{cerrarHoja();if(!mapa)return aviso('La cartografía no está disponible. Usa Abrir Maps.');mapa.centrar(p.coordenadas);mostrarSeleccion([p]);lienzo.scrollIntoView({block:'nearest'});});};

 const buscar=id=>puntos.find(p=>p.id===id);
 const mostrarSeleccion=grupo=>{seleccion.hidden=false;seleccion.innerHTML=`<div class="mapa-seleccion"><div class="mapa-cabecera"><strong>${grupo.length>1?'Lugares en este punto':'Lugar seleccionado'}</strong><button class="btn-texto" type="button" id="mapaCerrarSeleccion">Cerrar</button></div>${grupo.map(fila).join('')}</div>`;$('#mapaCerrarSeleccion',seleccion).onclick=()=>{seleccion.hidden=true;};};
 let firma='';
 function actualizar(){
  const {fechas,etapas}=opcionesActuales();
  for(const [k,op,primera] of [['etapa',etapas,'Todas'],['jornada',fechas,'Todo el viaje']])$('[data-mapa-filtro='+k+']',cont).innerHTML=opciones(op,filtros[k],primera);
  puntos=lugaresViaje(ctx.elementos,ctx.jornadas,filtros);
  const con=puntos.filter(p=>p.coordenadas),sinP=puntos.filter(p=>!p.coordenadas);
  $('#mapaCuenta',cont).textContent=`${con.length} en el mapa · ${sinP.length} pendientes de ubicar`;
  lista.innerHTML=con.length?con.map(fila).join(''):'<p class="suave">No hay puntos con coordenadas en esta selección.</p>';
  $('#mapaSinCuenta',cont).textContent=`Sin ubicación (${sinP.length})`;
  sin.innerHTML=sinP.length?sinP.map(fila).join(''):'<p class="suave">Todos los lugares de esta selección están ubicados.</p>';
  sin.parentElement.open=sinP.length>0&&con.length===0;
  seleccion.hidden=true;
  const nueva=JSON.stringify(con.map(p=>[p.id,p.coordenadas]));
  mapa?.actualizar(puntos,nueva!==firma);firma=nueva;
  ajustar.disabled=!mapa||!con.length;
 }
 $$('[data-mapa-filtro]',cont).forEach(b=>b.onchange=()=>{filtros[b.dataset.mapaFiltro]=b.value;actualizar();});
 const click=ev=>{
  const b=ev.target.closest('[data-mapa-ver],[data-mapa-centrar],[data-mapa-ubicacion]');if(!b)return;
  const p=buscar(b.dataset.mapaVer||b.dataset.mapaCentrar||b.dataset.mapaUbicacion);if(!p)return;
  if(b.hasAttribute('data-mapa-ver'))fichaLugar(p);
  if(b.hasAttribute('data-mapa-ubicacion'))hojaUbicacion(ctx,p);
  if(b.hasAttribute('data-mapa-centrar')&&p.coordenadas){if(!mapa)return aviso('La cartografía no está disponible. Usa Abrir Maps.');mapa.centrar(p.coordenadas);mostrarSeleccion([p]);lienzo.scrollIntoView({block:'nearest'});}
 };
 cont.addEventListener('click',click);
 ajustar.onclick=()=>mapa?.ajustar(puntos);
 actualizar();
 let cargando=false;
 const config=leerMapaConfig();
 $('#mapaConfig',cont).onclick=()=>{
  const c=abrirHoja(`<h2 class="hoja-titulo">Google Maps</h2><p>Requiere clave web restringida e ID de mapa. La facturación debe estar autorizada y configurada en Google Cloud antes de usarlo. La clave se queda en este navegador; no se comparte con otros dispositivos.</p><p><a href="https://developers.google.com/maps/documentation/javascript/get-api-key" target="_blank" rel="noopener noreferrer">Configuración oficial</a></p><form class="form"><label class="campo"><span>Clave web</span><input type="password" name="clave" value="${esc(config?.clave||'')}" autocomplete="off"></label><label class="campo"><span>ID de mapa</span><input name="mapId" value="${esc(config?.mapId||'')}" autocomplete="off"></label><p class="suave">Deja ambos campos vacíos para desactivar el mapa. Guardar recarga la aplicación.</p><p role="alert" hidden class="form-error"></p><div class="hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cancelar</button><button type="submit" class="btn">Guardar configuración</button></div></form>`);
  $('form',c).onsubmit=ev=>{ev.preventDefault();const f=ev.currentTarget;try{guardarMapaConfig(f.elements.clave.value,f.elements.mapId.value);location.reload();}catch(e){const error=$('[role=alert]',c);error.hidden=false;error.textContent=e.message;}};
 };
 function errorMapa(){if(!vivo)return;mapa?.destruir();mapa=null;ajustar.disabled=true;estado.hidden=false;estado.innerHTML='<p>Google Maps no está disponible. Revisa la configuración o usa los enlaces de abajo.</p><button class="btn btn--fantasma btn--sm" type="button" id="mapaReintentar">Reintentar</button>';$('#mapaReintentar',estado).onclick=iniciar;}
 window.addEventListener('viajes-mapa-error',errorMapa);
 async function iniciar(){
  if(cargando||!vivo)return;ajustar.disabled=true;
  estado.hidden=false;
  if(!config){estado.innerHTML=icono('mapa')+'<p><strong>Google Maps pendiente de activar</strong></p><p>Consulta los lugares de la lista o ábrelos en Maps.</p>';return;}
  cargando=true;estado.textContent='Cargando Google Maps…';
  try{
   mapa=await montarMapa(lienzo,{...config,activo:()=>vivo,onClick:mostrarSeleccion,puntos});
   if(!vivo){mapa?.destruir();return;}
   estado.hidden=true;mapa.actualizar(puntos);ajustar.disabled=!puntos.some(p=>p.coordenadas);
  }catch{errorMapa();}finally{cargando=false;}
 }
 iniciar();
 const limpiar=()=>{vivo=false;window.removeEventListener('viajes-mapa-error',errorMapa);cont.removeEventListener('click',click);mapa?.destruir();};
 return Object.assign(limpiar,{actualizar});
}
