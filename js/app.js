// Arranque y navegación entre vistas.
// Cada vista = vistas/<nombre>.html (estructura) + js/vistas/<nombre>.js (comportamiento).
//   #/acceso            → pantalla de inicio de sesión
//   #/portada           → portada con la foto
//   #/inicio            → nuestro mundo
//   #/viajes            → lista de viajes
//   #/viaje/<id>/<sub>  → ficha del viaje (sub: resumen, plan, logistica, ideas, costes)
//   #/importar          → importar boceto / Excel
//   #/mapa              → mapamundi 3D
import { firebaseConfigurado } from './config.js';
import * as datos from './datos.js';
import { aviso } from './ui.js';
import { icono } from './iconos.js';
function errorPantalla(texto,reintentar){raiz.innerHTML='<div class="estado-visual" role="alert">'+icono('alerta')+'<p>'+texto+'</p><button class="btn">Reintentar</button></div>';raiz.querySelector('button').onclick=reintentar;}
import { aplicarPaleta,preferenciaPaleta } from './apariencia.js';
import { aplicarMovimiento, preferenciaMovimiento, pintarNavegacion } from './navegacion.js';

const raiz = document.getElementById('app');
const ctx = { usuario: null, auth: null, datos, ir };
let desmontar = null;
let vistaActual = null;
let navegacionId=0;

function ir(hash) {
  if (location.hash === hash) navegar();
  else location.hash = hash;
}

function leerRuta() {
  const [nombre = 'portada', ...params] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { nombre, params };
}

const plantillas = {};
async function plantilla(nombre) {
  if (!plantillas[nombre]) plantillas[nombre] = await fetch(`vistas/${nombre}.html`).then((r) => {if(!r.ok)throw Error('Pantalla no disponible');return r.text();});
  return plantillas[nombre];
}

async function navegar() {
  const id=++navegacionId;
  let { nombre, params } = leerRuta();
  if (!ctx.usuario && nombre !== 'acceso') nombre = 'acceso';
  if (ctx.usuario && nombre === 'acceso') nombre = 'portada';
  const permitidas = ['acceso', 'portada', 'inicio', 'viajes', 'viaje', 'importar', 'mapa', 'biblioteca', 'ajustes'];
  if (!permitidas.includes(nombre)) nombre = 'inicio';

  pintarNavegacion(nombre, !!ctx.usuario);
  try {
    desmontar?.();
    desmontar = null;
    raiz.innerHTML='<div class="estado-visual estado-carga" role="status">Cargando pantalla…</div>';
    const [html, modulo] = await Promise.all([plantilla(nombre), import(`./vistas/${nombre}.js`)]);
    if(id!==navegacionId)return;
    const entrada = ctx.transicion || 'fundido';
    ctx.transicion = null;
    raiz.className = `app vista-${nombre}`;
    raiz.innerHTML = `<section class="vista entra-${entrada}">${html}</section>`;
    vistaActual = nombre;
    window.scrollTo(0, 0);
    const limpiar=(await modulo.montar(raiz.firstElementChild, params, ctx))||null;
    if(id===navegacionId)desmontar=limpiar;else limpiar?.();
  } catch (e) {
    if(id!==navegacionId)return;
    console.error(e);
    errorPantalla('No se ha podido cargar la pantalla. Revisa la conexión.',navegar);
  }
}

async function iniciar() {
  aplicarMovimiento(preferenciaMovimiento());
  aplicarPaleta(preferenciaPaleta());
  const fb = await datos.initDatos();
  window.addEventListener('hashchange', navegar);

  if (firebaseConfigurado() && fb.auth) {
    ctx.auth = fb;
    fb.onAuthStateChanged(fb.auth, async (user) => {
      if (user && !datos.emailPermitido(user.email)) {
        await fb.signOut(fb.auth);
        aviso('Esta cuenta no tiene acceso.');
        ctx.usuario = null;
      } else {
        ctx.usuario = user;
        // La migración existente no debe impedir consultar una sesión ya autenticada sin red.
        if (user && navigator.onLine) await datos.migrateLocalToFirebase().catch(()=>aviso('No se pudo completar la migración local. Revisa la conexión.'));
      }
      if (!ctx.usuario) ir('#/acceso');
      else if (vistaActual === 'acceso' || !vistaActual) ir(leerRuta().nombre === 'acceso' ? '#/portada' : location.hash || '#/portada');
    });
  } else {
    if (sessionStorage.getItem('viajes-prueba')) ctx.usuario = { displayName: '', local: true };
    navegar();
  }
}

iniciar().catch((e) => {
  console.error(e);
  errorPantalla('No se ha podido iniciar la aplicación. Revisa la conexión y vuelve a intentarlo.',()=>location.reload());
});