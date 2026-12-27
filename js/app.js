// Arranque y navegación entre vistas.
// Cada vista = vistas/<nombre>.html (estructura) + js/vistas/<nombre>.js (comportamiento).
//   #/acceso            → pantalla de inicio de sesión
//   #/inicio            → portada con la foto
//   #/viajes            → lista de viajes
//   #/viaje/<id>/<sub>  → ficha del viaje (sub: resumen, plan, logistica, ideas, costes)
//   #/importar          → importar boceto / Excel
//   #/mapa              → mapamundi 3D
import { firebaseConfigurado } from './config.js';
import * as datos from './datos.js';
import { aviso, esc } from './ui.js';
import { aplicarMovimiento, preferenciaMovimiento, pintarNavegacion } from './navegacion.js';

const raiz = document.getElementById('app');
const ctx = { usuario: null, auth: null, datos, ir };
let desmontar = null;
let vistaActual = null;

function ir(hash) {
  if (location.hash === hash) navegar();
  else location.hash = hash;
}

function leerRuta() {
  const [nombre = 'inicio', ...params] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { nombre, params };
}

const plantillas = {};
async function plantilla(nombre) {
  if (!plantillas[nombre]) plantillas[nombre] = await fetch(`vistas/${nombre}.html`).then((r) => r.text());
  return plantillas[nombre];
}

async function navegar() {
  let { nombre, params } = leerRuta();
  if (!ctx.usuario && nombre !== 'acceso') nombre = 'acceso';
  if (ctx.usuario && nombre === 'acceso') nombre = 'inicio';
  const permitidas = ['acceso', 'inicio', 'viajes', 'viaje', 'importar', 'mapa', 'biblioteca', 'ajustes'];
  if (!permitidas.includes(nombre)) nombre = 'inicio';

  pintarNavegacion(nombre, !!ctx.usuario);
  try {
    desmontar?.();
    desmontar = null;
    const [html, modulo] = await Promise.all([plantilla(nombre), import(`./vistas/${nombre}.js`)]);
    const entrada = ctx.transicion || 'fundido';
    ctx.transicion = null;
    raiz.className = `app vista-${nombre}`;
    raiz.innerHTML = `<section class="vista entra-${entrada}">${html}</section>`;
    vistaActual = nombre;
    window.scrollTo(0, 0);
    desmontar = (await modulo.montar(raiz.firstElementChild, params, ctx)) || null;
  } catch (e) {
    console.error(e);
    raiz.innerHTML = `<div class="error-carga"><p>No se ha podido cargar la pantalla.</p><pre>${esc(e.message)}</pre></div>`;
  }
}

async function iniciar() {
  aplicarMovimiento(preferenciaMovimiento());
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
      else if (vistaActual === 'acceso' || !vistaActual) ir(leerRuta().nombre === 'acceso' ? '#/inicio' : location.hash || '#/inicio');
    });
  } else {
    if (sessionStorage.getItem('viajes-prueba')) ctx.usuario = { displayName: '', local: true };
    navegar();
  }
}

iniciar().catch((e) => {
  console.error(e);
  raiz.innerHTML = `<div class="error-carga"><p>Error al iniciar.</p><pre>${esc(e.message)}</pre></div>`;
});