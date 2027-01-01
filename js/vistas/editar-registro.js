import {textoFuentes,claveReferencia} from '../catalogo.js';
import {tarjetaCatalogo} from '../form-actividad.js';
import {esSurf,icono,iconoMapa} from '../iconos.js';
import {tipoActividad,medioTransporte,tituloVisible,descripcionUnificada} from '../clasificacion-actividad.js';
import {formatoFecha,formatoEuros} from '../calculos.js';
import {hojaElemento,hojaAnadirAlViaje} from '../hojas.js';
import {hojaLogistica} from './logistica-form.js';
import {aviso,abrirHoja,esc,$,enlacesHtml,distintivoReserva, cerrarHoja} from '../ui.js';

// Los eventos derivados no son documentos editables: abrir su reserva original.
export function resolverRegistroEditable(elementos,registro){
 if(!registro)return null;
 if(registro.entidad==='evento-reserva')return elementos.find(e=>e.id===registro.reservaOrigenId&&e.entidad==='reserva')||null;
 return elementos.find(e=>e.id===registro.id)||null;
}
export function editarRegistro(ctx,registro){
 const e=resolverRegistroEditable(ctx.elementos||[],registro);
 if(!e)return aviso('Este registro ya no está disponible.');
 if(e.entidad==='reserva')return hojaLogistica(ctx,e);
 return hojaElemento(ctx,e);
}


// Ficha compartida en Plan, Ideas, Mapa y Logística; solo muestra datos presentes.
export function htmlFichaRegistro(e,vista,viaje,jornadas=[]){
 const clase=tipoActividad(e.claseActividad||e.tipo),sub=clase?.sub.find(s=>s.id===(e.tipo==='transporte'?medioTransporte(e):e.subtipoActividad));
 const restaurantePendiente=e.tipo==='comida'&&e.modalidadActividad==='restaurante'&&!e.nombreLugar&&e.estado!=='idea';
 const categoria=e.tipo==='alojamiento'?'Alojamiento':e.tipo==='coche'?'Vehículo de alquiler':e.tipo==='entrada'?'Entrada / reserva':sub?.nombre||clase?.nombre||'Actividad';
 const fecha=[vista.fecha?formatoFecha(vista.fecha):'',vista.fechaFin&&vista.fechaFin!==vista.fecha?formatoFecha(vista.fechaFin):''].filter(Boolean).join(' – ');
 const hora=[vista.hora,vista.horaFin].filter(Boolean).join(' – ')||vista.franja;
 const etapa=(viaje.etapas||[]).filter(x=>x.id===e.etapaId||e.etapaIds?.includes(x.id)).map(x=>x.nombre).join(' · ');
 const descripcion=descripcionUnificada(e),texto=descripcion===vista.hora?'':descripcion;
 const fila=(ico,etiqueta,valor)=>valor?'<div class="ficha-fila">'+icono(ico)+'<div><dt>'+esc(etiqueta)+'</dt><dd>'+esc(valor)+'</dd></div></div>':'';
 const grupo=(titulo,ico,contenido)=>contenido?'<section class="ficha-grupo"><h3>'+icono(ico)+esc(titulo)+'</h3>'+contenido+'</section>':'';
 const cuando=fecha||hora?'<div class="ficha-cuando">'+[fecha?'<div>'+icono('calendario')+'<span>'+esc(fecha)+'</span></div>':'',hora?'<div class="ficha-hora">'+icono('reloj')+'<strong>'+esc(hora)+'</strong></div>':''].join('')+'</div>':'';
 const donde=fila('pin','Lugar',vista.ubicacion||e.ubicacion||e.localidad)+fila('ruta','Etapa',etapa);
 const reserva=fila('maleta','Proveedor',e.proveedor)+fila('documento','Localizador',e.localizador)+fila('cartera','Coste real',e.costeReal!=null&&e.costeReal!==''?formatoEuros(e.costeReal,viaje.moneda)+(e.unidadCoste==='pp'?' por persona':' total'):'');
 const links=enlacesHtml(e,viaje);
 return '<article class="ficha-actividad"><header class="ficha-cabecera"><div class="ficha-cabecera-meta"><span class="ficha-icono">'+icono(iconoMapa(e))+'</span><span class="ficha-categoria">'+esc(categoria)+'</span>'+distintivoReserva(e)+'</div><h2 class="hoja-titulo">'+esc(tituloVisible(e))+'</h2>'+cuando+'</header>'+
 grupo('Ubicación','pin',donde?'<dl>'+donde+'</dl>':'')+
 (restaurantePendiente?'<button type="button" class="btn btn--fantasma" id="fichaRestaurante">'+icono('libro')+'Elegir restaurante de recomendaciones</button>':'')+
 grupo('Descripción','documento',texto?'<p class="ficha-descripcion">'+esc(texto)+'</p>':'')+
 grupo('Enlaces','enlace',links?'<div class="ficha-enlaces">'+links+'</div>':'')+
 grupo('Reserva y coste','cartera',reserva?'<dl>'+reserva+'</dl>':'')+
 (textoFuentes(e)?'<p class="ficha-origen">'+icono('usuario')+' '+esc(textoFuentes(e))+'</p>':'')+
 (claveReferencia(e)?'<section class="ficha-grupo" id="fichaRecomendacion"><h3>'+icono('libro')+'Recomendación vinculada</h3><div role="status">Cargando…</div></section>':'')+
 (e.estado!=='idea'&&['actividad','comida','otro'].includes(e.tipo)&&!restaurantePendiente&&(e.tipo!=='comida'||e.modalidadActividad==='restaurante'&&e.nombreLugar)&&!claveReferencia(e)?'<button type="button" class="btn btn--fantasma" id="fichaGuardarIdea">'+icono('libro')+'Guardar en recomendaciones</button>':'')+
 (esSurf(e)&&(vista.fecha||jornadas.find(j=>j.id===e.jornadaId)?.fecha)?'<button class="btn btn--fantasma" type="button" id="fichaOleaje">'+icono('ola')+'Consultar oleaje</button>':'')+
 '<div class="ficha-acciones hoja-botones"><button type="button" class="btn btn--fantasma" data-cerrar>Cerrar</button>'+(e.estado==='idea'?'<button type="button" class="btn btn--fantasma" id="fichaAnadir">Añadir al plan</button>':'')+'<button type="button" class="btn" id="fichaEditar">'+icono('editar')+'Editar</button></div></article>';
}
export function verRegistro(ctx,registro){
 const e=resolverRegistroEditable(ctx.elementos||[],registro);
 if(!e)return aviso('Este registro ya no está disponible.');
 const vista=registro.entidad==='evento-reserva'?{...e,...registro}:e;
 const c=abrirHoja(htmlFichaRegistro(e,vista,ctx.viaje,ctx.jornadas||[]));
 $('#fichaOleaje',c)?.addEventListener('click',async()=>{const {hojaTiempoViaje}=await import('./tiempo-viaje.js');const j=ctx.jornadas?.find(x=>x.id===e.jornadaId);hojaTiempoViaje(ctx,{clave:j?'j:'+j.id:'f:'+vista.fecha,fecha:vista.fecha||j?.fecha},{actividadId:e.id,marInicial:true});});
 const vinculada=$('#fichaRecomendacion',c);
 if(vinculada&&ctx.datos?.listarCatalogo)ctx.datos.listarCatalogo(ctx.viaje.id,e.pais).then(({fichas})=>{
   const k=claveReferencia(e),r=fichas.find(x=>x.clave===k||x.referencias?.includes(k));if(vinculada.isConnected)vinculada.innerHTML=r?'<h3>'+icono('libro')+'Recomendación vinculada</h3><div class="registro-fila catalogo-fila">'+tarjetaCatalogo(r)+'</div>':'<p class="suave">La recomendación original no está disponible. Se conservan los datos de esta actividad.</p>';
 }).catch(()=>{vinculada.textContent='No se pudo consultar la recomendación. Puedes seguir viendo el plan.';});
 $('#fichaGuardarIdea',c)?.addEventListener('click',async ev=>{const b=ev.currentTarget;b.disabled=true;try{await ctx.datos.guardarComoIdea(ctx.viaje.id,e);aviso('Guardado en Ideas y Recomendaciones');cerrarHoja();}catch(err){aviso(err.message||'No se pudo guardar.');}finally{b.disabled=false;}});
 $('#fichaRestaurante',c)?.addEventListener('click',()=>e.entidad==='reserva'?editarRegistro(ctx,e):hojaElemento(ctx,e,{abrirCatalogo:true}));
 $('#fichaEditar',c).onclick=()=>editarRegistro(ctx,e);$('#fichaAnadir',c)?.addEventListener('click',()=>hojaAnadirAlViaje(ctx,e));
}
