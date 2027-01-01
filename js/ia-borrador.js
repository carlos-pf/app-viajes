import {CAMPOS_CLASIFICACION,clasificacionValida,instruccionesClasificacion} from './clasificacion-actividad.js';
import {esc,$} from './ui.js';
import {fechaIsoValida,TEMPORADAS} from './modelo.js';
import {PAISES} from './paises.js';
import {REGIONES_ES,regionEtapa} from './regiones-es.js';
import {uuid} from './calculos.js';
import {extraerJsonDeTexto} from './importar.js';
const campos={
 viaje:['nombre','paises','fechaInicio','fechaFin','anio','temporada','duracionEstimada','etapas'],
 etapa:['nombre','pais','ccaa','fechaInicio','fechaFin'],
 actividad:['titulo','tipo','pais','fecha','fechaFin','hora','horaFin','franja','ubicacion','descripcion',...CAMPOS_CLASIFICACION]
};
const codigos=new Set(PAISES.map(p=>p.codigo));
export function validarBorrador(raw,tipo,token){
 if(!Object.hasOwn(campos,tipo)||!raw||raw.tipo!==tipo||raw.token!==token||Object.keys(raw).some(k=>!['tipo','token','datos'].includes(k)))throw Error('Esta propuesta no corresponde a este formulario.');
 const validar=(d,t)=>{
  if(!d||typeof d!=='object'||Array.isArray(d)||Object.keys(d).some(k=>!campos[t].includes(k)))throw Error('La propuesta contiene campos no permitidos.');
  for(const [k,v] of Object.entries(d)){
   if(k==='etapas'){if(!Array.isArray(v)||v.length>30)throw Error('Etapas no válidas.');v.forEach(x=>validar(x,'etapa'));}
   else if(k==='paises'){if(!Array.isArray(v)||!v.length||v.some(x=>!codigos.has(x)))throw Error('Países no válidos.');}
   else if(k==='pais'){if(!codigos.has(v))throw Error('País no válido.');}
   else if(k==='ccaa'){if(!regionEtapa(d))throw Error('La comunidad autónoma solo es válida en una etapa española.');}
   else if(k.startsWith('fecha')){if(!fechaIsoValida(v))throw Error('Fecha no válida.');}
   else if(k.startsWith('hora')){if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v))throw Error('Hora no válida.');}
   else if(k==='anio'){if(!Number.isInteger(v)||v<1900||v>2199)throw Error('Año no válido.');}
   else if(k==='duracionEstimada'){if(!Number.isInteger(v)||v<1||v>3660)throw Error('Duración no válida.');}
   else if(k==='temporada'){if(!TEMPORADAS.some(x=>x[0]===v))throw Error('Temporada no válida.');}
   else if(k==='tipo'){if(!['actividad','comida','transporte','alojamiento','coche','otro'].includes(v))throw Error('Tipo no válido.');}
   else if(k==='franja'){if(!['mañana','mediodía','tarde','noche'].includes(v))throw Error('Franja no válida.');}
   else if(typeof v!=='string'||!v.trim()||v.length>3000)throw Error('Texto no válido.');
  }
  if(t==='actividad'&&!clasificacionValida(d))throw Error('Tipo, subtipo o modalidad de actividad no válidos.');
  const inicio=d.fechaInicio||d.fecha;
  if(inicio&&d.fechaFin&&d.fechaFin<inicio)throw Error('Fechas invertidas.');
  if(t==='viaje'&&((!!d.fechaInicio!==!!d.fechaFin)||(!!d.anio!==!!d.temporada)))throw Error('Completa ambos extremos del periodo.');
  if(d.hora&&d.horaFin&&d.horaFin<=d.hora&&!(d.fechaFin>inicio))throw Error('Horas invertidas.');
  return d;
 };
 return validar(raw.datos,tipo);
}
export function montarBorradorIA(cont,tipo,contexto,aplicar){
 if(!cont)return;
 const token=uuid(),doc={tipo,token,contexto,camposPermitidos:campos[tipo],...(tipo==='actividad'?{clasificacion:instruccionesClasificacion()}:{}),...(tipo!=='actividad'?{comunidadesEspana:REGIONES_ES.map(({codigo,nombre})=>({codigo,nombre}))}:{}),instrucciones:'Devuelve únicamente JSON con tipo, token y datos. Usa solo los campos permitidos. Fechas AAAA-MM-DD, horas HH:mm, países ISO alfa-2. Las etapas españolas pueden incluir ccaa (código de comunidadesEspana); nunca en otros países. En etapas de un viaje usa los mismos campos que en un borrador de etapa. Para actividades usa la clasificación facilitada; en transporte indica origen y destino, y en los demás casos nombreLugar cuando se conozca. No inventes datos privados.'};
 cont.innerHTML=`<details class="form-detalles"><summary>ChatGPT · preparar ${tipo}</summary><p class="suave">Exporta este contexto, revisa la respuesta y aplícala al borrador. Nada se guarda hasta pulsar Guardar.</p><textarea readonly rows="4" data-contexto>${esc(JSON.stringify(doc,null,2))}</textarea><button type="button" class="btn btn--fantasma btn--sm" data-descarga>Descargar contexto</button><label class="campo"><span>Importar archivo JSON</span><input type="file" data-archivo accept=".json,.txt,application/json,text/plain"></label><label class="campo"><span>O pega la propuesta</span><textarea rows="4" data-respuesta></textarea></label><button type="button" class="btn btn--fantasma btn--sm" data-revisar>Revisar</button><pre class="ia-previa" data-previa hidden></pre><p role="status" data-error></p><button type="button" class="btn btn--sm" data-aplicar disabled>Aplicar al borrador</button></details>`;
 const respuesta=$('[data-respuesta]',cont),vista=$('[data-previa]',cont),error=$('[data-error]',cont),boton=$('[data-aplicar]',cont);
 let propuesta=null;const limpiar=()=>{propuesta=null;vista.hidden=true;boton.disabled=true;error.textContent='';};
 respuesta.oninput=limpiar;
 $('[data-archivo]',cont).onchange=async e=>{limpiar();const f=e.target.files[0];if(!f)return;if(f.size>1000000){error.textContent='Archivo demasiado grande.';return;}respuesta.value=await f.text();};
 $('[data-descarga]',cont).onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='borrador-'+tipo+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 $('[data-revisar]',cont).onclick=()=>{limpiar();try{if(respuesta.value.length>1000000)throw Error('Texto demasiado largo.');propuesta=validarBorrador(extraerJsonDeTexto(respuesta.value),tipo,token);vista.textContent=JSON.stringify(propuesta,null,2);vista.hidden=false;boton.disabled=false;}catch(e){error.textContent=e.message;}};
 boton.onclick=()=>{if(!propuesta)return;aplicar(propuesta);limpiar();error.textContent='Propuesta aplicada al formulario. Revisa antes de guardar.';};
}
