import { icono } from './iconos.js';

const rutas = [['inicio','Inicio','casa'],['viajes','Viajes','maleta'],['biblioteca','Biblioteca','libro'],['mapa','Recuerdos','globo']];
const CLAVE_MOVIMIENTO = 'viajes-movimiento-v1';

export function preferenciaMovimiento() {
  try { return localStorage.getItem(CLAVE_MOVIMIENTO)==='reducido' ? 'reducido' : 'dispositivo'; }
  catch { return 'dispositivo'; }
}
export function aplicarMovimiento(valor) {
  document.documentElement.dataset.movimiento=valor==='reducido'?'reducido':'dispositivo';
}
export function guardarMovimiento(valor) {
  aplicarMovimiento(valor);
  try { localStorage.setItem(CLAVE_MOVIMIENTO,valor==='reducido'?'reducido':'dispositivo'); return true; }
  catch { return false; }
}
export function movimientoReducido() {
  return document.documentElement.dataset.movimiento==='reducido' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function pintarNavegacion(nombre,sesion) {
  const nav = document.getElementById('navegacionPrincipal');
  const cabecera = document.getElementById('cabeceraPortal');
  const interna = !!sesion && !['portada','acceso'].includes(nombre);
  nav.hidden = cabecera.hidden = !interna;
  document.body.classList.toggle('con-navegacion',interna);
  if (!interna) { document.body.classList.toggle('en-inicio',false);nav.innerHTML=cabecera.innerHTML=''; return; }
  const activa = ['viaje','importar'].includes(nombre) ? 'viajes' : nombre;
  const marca = `<a class="enlace-portada" href="#/inicio" aria-label="Ir a Inicio">${icono('brujula')}<span>Viajes</span></a>`;
  cabecera.hidden=nombre==='inicio';
  document.body.classList.toggle('en-inicio',nombre==='inicio');
  const ajustes='<a href="#/ajustes" class="ajustes-nav" '+(nombre==='ajustes'?'aria-current="page" ':'')+'aria-label="Ajustes">'+icono('ajustes')+'<span>Ajustes</span></a>';
  cabecera.innerHTML=marca+ajustes;
  nav.innerHTML = `<div class="nav-marca">${marca}</div><div class="nav-enlaces">${rutas.map(([ruta,etiqueta,ico])=>`<a href="#/${ruta}" ${activa===ruta?'aria-current="page"':''}>${icono(ico)}<span>${etiqueta}</span></a>`).join('')}</div><div class="nav-secundaria">${ajustes}</div>`;
}
