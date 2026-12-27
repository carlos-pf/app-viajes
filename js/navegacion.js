import { icono } from './iconos.js';
import { $, abrirHoja, aviso } from './ui.js';

const rutas = [['inicio','Inicio','casa'],['viajes','Viajes','maleta'],['biblioteca','Biblioteca','idea'],['mapa','Mapamundi','globo']];
const PALETAS = ['natural','exploradora'];
const FUENTES = ['fraunces','playfair','lora'];
const CLAVE_ESTILO = 'viajes-estilo-v1';
const URLS_FUENTE = {
  playfair:'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&display=swap',
  lora:'https://fonts.googleapis.com/css2?family=Lora:wght@400;600;700&family=Manrope:wght@400;500;600;700&display=swap',
};

export function preferenciaVisual() {
  try {
    const p = JSON.parse(localStorage.getItem(CLAVE_ESTILO) || '{}');
    return {paleta:PALETAS.includes(p.paleta) ? p.paleta : 'natural', fuente:FUENTES.includes(p.fuente) ? p.fuente : 'fraunces'};
  } catch { return {paleta:'natural',fuente:'fraunces'}; }
}
export function aplicarVisual(p) {
  const opcion = {paleta:PALETAS.includes(p.paleta)?p.paleta:'natural',fuente:FUENTES.includes(p.fuente)?p.fuente:'fraunces'};
  document.documentElement.dataset.paleta = opcion.paleta;
  document.documentElement.dataset.fuente = opcion.fuente;
  let link = document.getElementById('fuenteComparativa');
  if (URLS_FUENTE[opcion.fuente]) {
    if (!link) { link = document.createElement('link'); link.id='fuenteComparativa'; link.rel='stylesheet'; document.head.append(link); }
    link.href=URLS_FUENTE[opcion.fuente];
  } else link?.remove();
  return opcion;
}
export function mostrarAspecto() {
  const p = preferenciaVisual();
  const c = abrirHoja(`<h2 class="hoja-titulo">Aspecto de la aplicación</h2>
    <p class="hoja-sub">Compara las propuestas visuales. La elección se guarda solo en este dispositivo.</p>
    <label class="campo"><span>Paleta</span><select id="paleta"><option value="natural">Natural y editorial</option><option value="exploradora">Exploradora contemporánea</option></select></label>
    <label class="campo"><span>Tipografía</span><select id="fuente"><option value="fraunces">Fraunces + Inter</option><option value="playfair">Playfair Display + Inter</option><option value="lora">Lora + Manrope</option></select></label>
    <div class="muestra-estilo"><h3>Nuestro próximo destino</h3><p>Un viaje, muchas historias por recordar.</p></div>
    <div class="hoja-botones"><button type="button" class="btn" data-cerrar>Listo</button></div>`);
  const a=$('#paleta',c), f=$('#fuente',c); a.value=p.paleta; f.value=p.fuente;
  const cambiar=()=>{ const opcion=aplicarVisual({paleta:a.value,fuente:f.value}); try { localStorage.setItem(CLAVE_ESTILO,JSON.stringify(opcion)); } catch { aviso('Preferencia aplicada solo para esta sesión.'); } };
  a.onchange=cambiar; f.onchange=cambiar;
}
export function pintarNavegacion(nombre,sesion) {
  const nav = document.getElementById('navegacionPrincipal');
  nav.hidden = !sesion;
  document.body.classList.toggle('con-navegacion',!!sesion);
  if (!sesion) { nav.innerHTML=''; return; }
  const activa = ['viaje','importar'].includes(nombre) ? 'viajes' : nombre;
  nav.innerHTML = `<div class="nav-marca">App de viajes</div><div class="nav-enlaces">${rutas.map(([ruta,etiqueta,ico])=>`<a href="#/${ruta}" ${activa===ruta?'aria-current="page"':''}>${icono(ico)}<span>${etiqueta}</span></a>`).join('')}</div>
    <button class="nav-aspecto" type="button" id="navAspecto">${icono('editar')}<span>Aspecto</span></button>`;
  $('#navAspecto',nav).onclick=mostrarAspecto;
}
