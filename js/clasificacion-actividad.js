// Clasificación de presentación, compatible con los tipos de almacenamiento de V1.
const op=(id,nombre,icono)=>({id,nombre,icono});
export const TIPOS_ACTIVIDAD=[
 {id:'transporte',nombre:'Transporte',icono:'avion',tipo:'transporte',sub:[op('avion','Avión','avion'),op('ferry','Ferry','barco'),op('tren','Tren','tren'),op('bus','Autobús','bus'),op('taxi','Taxi','taxi'),op('coche','Coche propio','coche'),op('otros','Otros','mas')]},
 {id:'comida',nombre:'Comida',icono:'cubiertos',tipo:'comida',sub:[op('desayuno','Desayuno','taza'),op('almuerzo','Almuerzo','cubiertos'),op('comida','Comida','cubiertos'),op('merienda','Merienda','taza'),op('cena','Cena','luna')],mod:[op('casa','Casa / alojamiento','casa'),op('restaurante','Restaurante / bar','cubiertos'),op('picnic','Picnic / bocadillo','bolsa'),op('otros','Otros','mas')]},
 {id:'visita',nombre:'Visita',icono:'museo',tipo:'actividad',sub:[op('pueblo','Pueblo / ciudad','casa'),op('monumento','Monumento','museo'),op('museo','Museo','museo'),op('mirador','Mirador','camara'),op('playa','Playa','sol'),op('naturaleza','Espacio natural','montana'),op('otros','Otros','mas')],mod:[op('libre','Por libre','brujula'),op('guiado','Tour guiado / free tour','usuario')]},
 {id:'deporte',nombre:'Deporte',icono:'montana',tipo:'actividad',sub:[op('senderismo','Senderismo','montana'),op('surf','Surf','ola'),op('snorkel','Snorkel','ola'),op('buceo','Buceo','gota'),op('ciclismo','Ciclismo','bici'),op('kayak','Kayak','barco'),op('otros','Otros','mas')],mod:[op('libre','Por libre','brujula'),op('organizado','Clase / actividad organizada','usuario')]},
 {id:'experiencia',nombre:'Experiencia',icono:'estrella',tipo:'actividad',sub:[op('excursion','Excursión','brujula'),op('espectaculo','Espectáculo','estrella'),op('degustacion','Degustación','cubiertos'),op('taller','Taller','editar'),op('evento','Evento','calendario'),op('bienestar','Bienestar','sol'),op('otros','Otros','mas')]},
 {id:'compras',nombre:'Compras',icono:'bolsa',tipo:'otro',sub:[op('supermercado','Supermercado','bolsa'),op('mercado','Mercado','casa'),op('comercio','Comercio','bolsa'),op('otros','Otros','mas')]},
 {id:'tiempo-libre',nombre:'Tiempo libre',icono:'sol',tipo:'otro',sub:[op('descanso','Descanso','cama'),op('paseo','Paseo','ruta'),op('tiempo-libre','Tiempo libre','sol'),op('otros','Otros','mas')]},
 {id:'otros',nombre:'Otros',icono:'mas',tipo:'otro',sub:[]},
];
export const TIPOS_ALOJAMIENTO=[op('hotel','Hotel','cama'),op('apartamento','Apartamento','casa'),op('casa','Casa','casa'),op('camping','Camping','montana'),op('otros','Otros','mas')];
export const tipoActividad=id=>TIPOS_ACTIVIDAD.find(t=>t.id===id);
const norm=v=>String(v||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function medioTransporte(e={}){
 const q=tipoActividad('transporte').sub;
 if(e.claseActividad==='transporte'&&q.some(s=>s.id===e.subtipoActividad))return e.subtipoActividad;
 if(q.some(s=>s.id===norm(e.medio)))return norm(e.medio);
 const t=norm([e.medio,e.categoria,e.titulo].filter(Boolean).join(' '));
 if(/\b(vuelo|avion|flight|aerolinea)\b/.test(t))return 'avion';
 if(/\b(ferry|ferri|barco|ferris)\b/.test(t))return 'ferry';
 if(/\b(tren|rail|ferrocarril)\b/.test(t))return 'tren';
 if(/\b(taxi|uber|cabify)\b/.test(t))return 'taxi';
 if(/\b(bus|autobus|guagua|autocar)\b/.test(t))return 'bus';
 if(/\b(coche|auto|carro|automovil|vehiculo)\b/.test(t))return 'coche';
 return null;
}
export function claseRegistro(e={}){
 if(tipoActividad(e.claseActividad)?.tipo===e.tipo)return e.claseActividad;
 if(e.tipo==='transporte'||e.tipo==='comida')return e.tipo;
 const t=norm([e.categoria,e.titulo].filter(Boolean).join(' '));
 if(e.tipo==='actividad'){
  if(/\b(surf|senderismo|snorkel|buceo|ciclismo|kayak)\b/.test(t))return 'deporte';
  if(/\b(excursion|espectaculo|degustacion|taller|evento)\b/.test(t))return 'experiencia';
  return 'visita';
 }
 if(e.tipo==='entrada')return 'experiencia';
 return 'otros';
}
export function iconoClasificado(e={}){
 const c=tipoActividad(e.claseActividad);
 if(c&&c.tipo===e.tipo)return c.sub.find(s=>s.id===e.subtipoActividad)?.icono||c.icono;
 if(e.tipo==='transporte')return tipoActividad('transporte').sub.find(s=>s.id===medioTransporte(e))?.icono;
 return null;
}
export function nombreActividad(d={}){
 const c=tipoActividad(d.claseActividad),s=c?.sub.find(s=>s.id===d.subtipoActividad);
 const nombre=String(d.nombreLugar||'').trim(),origen=String(d.origen||'').trim(),destino=String(d.destino||'').trim();
 if(!c)return '';
 if(c.id==='transporte'){
  const prefijo={avion:'Vuelo',ferry:'Ferry',tren:'Tren',bus:'Autobús',taxi:'Taxi',coche:'En coche'}[medioTransporte(d)]||'Traslado';
  return origen&&destino?prefijo+' de '+origen+' a '+destino:'';
 }
 if(c.id==='comida'){
  if(d.estado==='idea'&&d.modalidadActividad==='restaurante'&&!s)return nombre;
  if(!s)return '';
  const localidad=String(d.localidad||'').trim();
  return s.nombre+(d.modalidadActividad==='casa'?' en casa':d.modalidadActividad==='picnic'?' de pícnic'+(nombre?' en '+nombre:''):nombre?' en '+nombre:d.modalidadActividad==='restaurante'?' en '+(localidad||'restaurante'):localidad?' en '+localidad:'');
 }
 if(c.id==='visita')return nombre?(d.modalidadActividad==='guiado'?'Tour guiado por ':'Visita a ')+nombre:'';
 if(c.id==='deporte')return s?(s.id==='senderismo'?'Ruta de senderismo':d.modalidadActividad==='organizado'?'Actividad de '+s.nombre.toLowerCase():s.nombre)+(nombre?' · '+nombre:''):'';
 if(c.id==='compras')return nombre?'Compra en '+nombre:s?'Compra en '+s.nombre.toLowerCase():'';
 if(c.id==='experiencia'||c.id==='tiempo-libre')return s?s.nombre+(nombre?' · '+nombre:''):'';
 return nombre;
}
// El título de los transportes y comidas estructurados deriva de sus campos, no se edita.
export const usaTituloAutomatico=e=>['transporte','comida','compras'].includes(e?.claseActividad||e?.tipo);
export function tituloAutomatico(e={}){
 const clase=e.claseActividad||e.tipo;
 if(!usaTituloAutomatico(e))return '';
 if(clase==='comida'&&e.estado==='idea'&&e.modalidadActividad==='restaurante'&&!e.subtipoActividad)return String(e.nombreLugar||'').trim();
 if(clase==='comida'&&(!tipoActividad('comida').sub.some(s=>s.id===e.subtipoActividad)||!tipoActividad('comida').mod.some(m=>m.id===e.modalidadActividad)))return '';
 return nombreActividad({...e,claseActividad:clase});
}
export function tituloVisible(e={}){
 const auto=tituloAutomatico(e);
 if(auto)return auto;
 const t=String(e.titulo||'').trim();
 if(t.length>1)return t;
 return (e.tipo==='transporte'?tipoActividad('transporte').sub.find(s=>s.id===medioTransporte(e))?.nombre:tipoActividad(e.claseActividad||e.tipo)?.nombre)||t||'Actividad sin nombre';
}
export function descripcionUnificada(e={}){
 const d=String(e.descripcion||'').trim(),n=String(e.notas||'').trim();
 if(!n||d===n||d.split(/\n\s*\n/).some(parte=>parte.trim()===n))return d;
 return [d,n].filter(Boolean).join('\n\n');
}
export const CAMPOS_CLASIFICACION=['claseActividad','subtipoActividad','modalidadActividad','nombreLugar','origen','destino','localidad'];
export function clasificacionValida(e={}){
 const c=tipoActividad(e.claseActividad);
 if(!e.claseActividad)return !e.subtipoActividad&&!e.modalidadActividad;
 if(!c||e.tipo&&e.tipo!==c.tipo)return false;
 return (!e.subtipoActividad||c.sub.some(s=>s.id===e.subtipoActividad))&&(!e.modalidadActividad||c.mod?.some(s=>s.id===e.modalidadActividad))&&['nombreLugar','origen','destino','localidad'].every(k=>e[k]==null||typeof e[k]==='string'&&e[k].length<=200);
}
export function requiereReserva(e){return e.entidad==='reserva'||['reservado','por-reservar'].includes(e.reserva)||['pendiente','contratada'].includes(e.contratacion)||e.estado==='reservado';}
// Los traslados históricos ambiguos no se reclasifican ni se escriben; las reservas explícitas se mantienen.
export function grupoLogistica(e){
 if(!e||['alternativa','descartado','archivado'].includes(e.estado)||e.estado==='idea'&&!requiereReserva(e)||e.contratacion==='cancelada')return null;
 if(e.tipo==='alojamiento'||e.tipo==='coche')return e.tipo;
 if(e.tipo==='transporte'){
  const m=medioTransporte(e);
  if(e.entidad==='reserva')return 'transporte';
  if(m==='coche')return null;
  if(m||requiereReserva(e))return 'transporte';
  // No asumir que un traslado sin medio es un vuelo; preservar conexiones ambiguas que no son claramente locales.
  return /\b(traslado|transporte|desplazamiento|hasta|trayecto)\b/.test(norm(e.titulo))?null:'transporte';
 }
 if(e.tipo==='comida')return requiereReserva(e)&&(!e.modalidadActividad||e.modalidadActividad==='restaurante'||e.entidad==='reserva'||e.reserva==='reservado')?'comida':null;
 if(e.tipo==='entrada'||(e.tipo==='actividad'&&requiereReserva(e)))return requiereReserva(e)?'entrada':null;
 return requiereReserva(e)?(e.entidad==='reserva'?'otro':'entrada'):null;
}
export function instruccionesClasificacion(){
 return TIPOS_ACTIVIDAD.map(t=>({claseActividad:t.id,tipo:t.tipo,subtipoActividad:t.sub.map(s=>s.id),...(t.mod?{modalidadActividad:t.mod.map(s=>s.id)}:{})}));
}
