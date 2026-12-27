import { $, esc, banderas } from '../ui.js';
import { icono } from '../iconos.js';
import { clasificarViaje, diasPara, rangoFechas, paisesDeViaje } from '../calculos.js';
import { mostrarAspecto } from '../navegacion.js';

function saludo(nombre) {
  const h=new Date().getHours();
  const base=h<6?'Buenas noches':h<13?'Buenos días':h<20?'Buenas tardes':'Buenas noches';
  return nombre ? base + ', ' + nombre : base;
}
export async function montar(root,_params,ctx) {
  $('#saludo',root).textContent=saludo((ctx.usuario?.displayName || '').split(' ')[0]);
  const aspecto=$('#btnAspecto',root); aspecto.innerHTML=icono('editar'); aspecto.onclick=mostrarAspecto;
  const salir=$('#btnSalir',root); salir.innerHTML=icono('salir');
  salir.onclick=async()=>{ if (!confirm('¿Cerrar sesión? Si este dispositivo es compartido, recuerda que cerrar sesión no borra la caché sin conexión ni las copias descargadas.')) return; sessionStorage.removeItem('viajes-prueba'); if (ctx.auth) await ctx.auth.signOut(ctx.auth.auth); ctx.usuario=null; ctx.ir('#/acceso'); };
  const aviso=$('#inicioEstado',root); aviso.hidden=false; aviso.textContent='Cargando viajes…';
  try {
    const viajes=await ctx.datos.listViajes();
    aviso.hidden=true;
    const enCurso=viajes.filter(v=>clasificarViaje(v)==='actual').sort((a,b)=>String(a.fechaInicio||'').localeCompare(String(b.fechaInicio||'')))[0];
    const proximo=viajes.filter(v=>clasificarViaje(v)==='proximo').sort((a,b)=>String(a.fechaInicio||'9999').localeCompare(String(b.fechaInicio||'9999')))[0];
    if (enCurso) {
      const enlace=$('#hoy',root); enlace.href=`#/viaje/${encodeURIComponent(enCurso.id)}/hoy`;
      enlace.innerHTML=`<span class="proximo-etiqueta">${icono('calendario')}Hoy · ${esc(enCurso.nombre)}</span><strong>Consultar el plan de hoy</strong>`;
      enlace.hidden=false;
    }
    if (proximo) {
      const d=diasPara(proximo.fechaInicio), p=$('#proximo',root);
      p.href=`#/viaje/${encodeURIComponent(proximo.id)}/resumen`;
      p.innerHTML=`<span class="proximo-etiqueta">${icono('avion')}${d===1?'Mañana empieza':d>1?'Faltan '+d+' días':'Próximo viaje'}</span><strong>${banderas(paisesDeViaje(proximo))} ${esc(proximo.nombre)}</strong><small>${esc(rangoFechas(proximo.fechaInicio,proximo.fechaFin)||'Fechas por definir')}</small>`;
      p.hidden=false;
    }
  } catch { aviso.hidden=false; aviso.textContent='No se han podido consultar los viajes. Puedes abrir Viajes para intentarlo de nuevo.'; }
}
