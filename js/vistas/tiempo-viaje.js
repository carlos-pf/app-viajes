import { $, esc, abrirHoja } from '../ui.js';
import { lugaresViaje,normalizarCoordenadas } from '../geo.js';
import { fechaPronosticable, consultarPronostico, estadoTiempo } from '../meteorologia.js';
export function hojaTiempoViaje(ctx,j,{actividadId=null,marInicial=false}={}){
 const puntos=lugaresViaje(ctx.elementos,ctx.jornadas,{jornada:j.clave}).filter(p=>p.coordenadas);
 const haySurf=marInicial||puntos.some(p=>/\bsurf\b/i.test(p.nombre));
 const c=abrirHoja(`<h2 class="hoja-titulo">${marInicial?'Pronóstico de surf':'Tiempo del día'}</h2><p class="suave">Previsión aproximada para el lugar que selecciones. Solo se consulta al pulsar el botón; se envían las coordenadas y fecha al proveedor público, no información de reservas.</p>
 ${!fechaPronosticable(j.fecha)?'<p>La fecha queda fuera del periodo de previsión (hoy y 15 días siguientes).</p>':!puntos.length&&!marInicial?'<p>Primero guarda la ubicación de alguna actividad o alojamiento en el mapa del viaje.</p>':`<form class="form"><label class="campo"><span>Lugar de referencia</span><select name="punto">${marInicial?'<option value="manual">Introducir coordenadas de la playa</option>':''}${puntos.map((p,i)=>`<option value="${i}" ${p.id===actividadId?'selected':''}>${esc(p.nombre)}${p.origen==='enlace'?' · revisar ubicación':''}</option>`).join('')}</select></label>
 ${haySurf?`<label class="check"><input type="checkbox" name="mar" ${marInicial?'checked':''}> Consultar oleaje en un punto de surf</label><div id="tiempoMar" ${marInicial?'':'hidden'}><label class="campo"><span>Coordenadas de playa (si has elegido entrada manual)</span><input name="latlng" placeholder="28.12345, -14.12345" autocomplete="off"></label><label class="campo"><span>Hora local aproximada</span><input type="time" name="hora" value="${esc(ctx.elementos.find(e=>e.id===actividadId)?.hora||'09:00')}"></label><label class="check"><input type="checkbox" name="confirmar"> Confirmo que el punto elegido es una playa o zona de mar, no una escuela o alojamiento.</label></div>`:''}
 <button class="btn" type="submit">Consultar previsión</button></form><div id="tiempoResultado" role="status"></div>`}
 ${marInicial?'<p><a href="https://www.surf-forecast.com/" target="_blank" rel="noopener noreferrer">Consultar también Surf-Forecast (buscar playa)</a></p>':''}<p class="suave">Fuente: <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> (CC BY 4.0). La previsión no garantiza condiciones seguras ni sustituye los avisos locales.</p><div class="hoja-botones"><button class="btn btn--fantasma" type="button" data-cerrar>Cerrar</button></div>`);
 const f=$('form',c);if(!f)return;
 const salida=$('#tiempoResultado',c),btn=$('[type=submit]',f);
 if(f.elements.mar)f.elements.mar.onchange=()=>{$('#tiempoMar',c).hidden=!f.elements.mar.checked;};
 f.onsubmit=async ev=>{ev.preventDefault();let p=puntos[Number(f.elements.punto.value)];const mar=!!f.elements.mar?.checked;
 if(mar&&!f.elements.confirmar.checked){salida.textContent='Confirma que las coordenadas corresponden al punto de surf.';return;}
 btn.disabled=true;salida.textContent='Consultando…';
 try{
  if(f.elements.punto.value==='manual'){const partes=f.elements.latlng.value.split(',');if(partes.length!==2)throw Error('Indica las coordenadas de la playa separadas por coma.');const pos=normalizarCoordenadas(partes[0].trim(),partes[1].trim());if(pos.lat===null)throw Error('Indica coordenadas válidas.');p={nombre:'Playa seleccionada',coordenadas:pos};}if(!p)throw Error('Selecciona el lugar de consulta.');
  const r=await consultarPronostico(p.coordenadas,j.fecha,{mar,hora:f.elements.hora?.value||'09:00'}),d=r.datos;
  const n=(v,u)=>v===null?'Sin datos':`${v.toLocaleString('es-ES')}${u}`;
  salida.innerHTML=`<article class="bloque bloque--plano"><h3>${esc(p.nombre)}</h3>${mar?`<p>Oleaje regional a las ${esc(r.momento.slice(11))} (${esc(r.zona)})</p><p><strong>${n(d.wave_height,' m')}</strong> · periodo ${n(d.wave_period,' s')} · dirección de procedencia ${n(d.wave_direction,'°')}</p><p class="suave">La altura significativa del oleaje del modelo no equivale a la altura de las olas al romper en la playa. Consultad la escuela, marea y avisos locales.</p>`:`<p><strong>${esc(estadoTiempo(d.weather_code))}</strong> · ${n(d.temperature_2m_min,' °C')} – ${n(d.temperature_2m_max,' °C')}</p><p>Probabilidad máxima de precipitación: ${n(d.precipitation_probability_max,'%')} · viento máximo: ${n(d.wind_speed_10m_max,' km/h')}</p>`}
 <p class="suave">${r.antiguo?'Copia anterior; no se ha podido actualizar. ':''}Consultado: ${esc(new Date(r.consultado).toLocaleString('es-ES'))}</p></article>`;
 }catch(e){salida.textContent=e.message;}finally{btn.disabled=false;}
 };
}
