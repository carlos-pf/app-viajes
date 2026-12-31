import { preferenciaPaleta,guardarPaleta } from '../apariencia.js';
import { $, aviso } from '../ui.js';
import { icono } from '../iconos.js';
import { preferenciaMovimiento, guardarMovimiento } from '../navegacion.js';

const PASOS=[
  ['maleta','Crea vuestro viaje','En Viajes, pulsa Nuevo viaje. Indica un nombre, destinos y las fechas que conozcas. Desde la ficha puedes editar fechas y etapas.','#/viajes','Ir a Viajes'],
  ['calendario','Construye el plan','Abre un viaje y entra en Plan. Añade actividades, asigna días y franjas y revisa los movimientos antes de aplicarlos. Las reservas fijas tienen protección.','#/viajes','Elegir un viaje'],
  ['libro','Guarda ideas para más adelante','En Biblioteca puedes conservar recomendaciones y reutilizarlas en diferentes viajes. En Ideas de cada viaje puedes organizar lo que aún no tiene fecha.','#/biblioteca','Ir a Biblioteca'],
  ['avion','Prepara la logística','En cada viaje, Logística permite consultar y añadir reservas, alojamiento, transporte, documentos y preparativos. En Costes puedes revisar el presupuesto.','#/viajes','Elegir un viaje'],
  ['documento','Planifica con ChatGPT','Al crear o editar un viaje, etapa o actividad, abre ChatGPT desde ese formulario. Exporta el contexto, trabaja con la IA y revisa la propuesta antes de aplicar cambios.','#/viajes','Elegir un viaje'],
  ['globo','Recuerda y sigue descubriendo','En Recuerdos puedes consultar los países vinculados con viajes y recomendaciones. En Por descubrir conservas destinos para el futuro.','#/mapa','Ir a Recuerdos']
];
export function montar(root,_params,ctx) {
  $('#icoPerfil',root).innerHTML=icono('usuario');
  $('#perfilNombre',root).textContent=ctx.usuario?.displayName?.trim() || 'Perfil de viajes';
  $('#perfilEstado',root).textContent=ctx.usuario?.local?'Modo de prueba local':'Sesión de Google';
  root.querySelectorAll('input[name=paleta]').forEach(r=>{r.checked=r.value===preferenciaPaleta();r.onchange=()=>{if(r.checked)$('#paletaEstado',root).textContent=guardarPaleta(r.value)?'Preferencia guardada en este dispositivo.':'Preferencia aplicada solo en esta sesión.';};});
  const selector=$('#movimiento',root); selector.value=preferenciaMovimiento();
  selector.onchange=()=>{ const ok=guardarMovimiento(selector.value); $('#movimientoEstado',root).textContent=ok?'Preferencia guardada.':'Preferencia aplicada solo en esta sesión.'; };
  const salir=$('#btnSalir',root); salir.innerHTML=icono('salir')+' Cerrar sesión';
  salir.onclick=async()=>{
    if(!confirm('¿Cerrar sesión? Cerrar sesión no borra la caché sin conexión ni las copias descargadas.'))return;
    salir.disabled=true;
    try { if(ctx.auth)await ctx.auth.signOut(ctx.auth.auth); sessionStorage.removeItem('viajes-prueba'); ctx.usuario=null; ctx.ir('#/acceso'); }
    catch { aviso('No se ha podido cerrar la sesión. Inténtalo de nuevo.'); salir.disabled=false; }
  };
  let paso=0;
  const anterior=$('#guiaAnterior',root), siguiente=$('#guiaSiguiente',root);
  const pintar=()=>{
    const [ico,titulo,descripcion,ruta,enlace]=PASOS[paso];
    $('#guiaProgreso',root).textContent=`Paso ${paso+1} de ${PASOS.length}`;
    $('#guiaIcono',root).innerHTML=icono(ico);
    $('#guiaTitulo',root).textContent=titulo; $('#guiaTexto',root).textContent=descripcion;
    const link=$('#guiaEnlace',root);link.href=ruta;link.textContent=enlace;
    anterior.disabled=paso===0;siguiente.textContent=paso===PASOS.length-1?'Volver al inicio':'Siguiente';
  };
  anterior.onclick=()=>{if(paso>0){paso--;pintar();}};
  siguiente.onclick=()=>{paso=(paso+1)%PASOS.length;pintar();};pintar();
}
