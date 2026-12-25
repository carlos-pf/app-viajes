import { $, esc, banderas } from '../ui.js';
import { icono } from '../iconos.js';
import { clasificarViaje, diasPara, rangoFechas, paisesDeViaje } from '../calculos.js';

function saludo(nombre) {
  const h = new Date().getHours();
  const base = h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  return nombre ? `${base}, ${nombre}` : base;
}

export async function montar(root, _params, ctx) {
  const nombre = (ctx.usuario?.displayName || '').split(' ')[0];
  $('#saludo', root).textContent = saludo(nombre);

  const salir = $('#btnSalir', root);
  salir.innerHTML = icono('salir');
  salir.onclick = async () => {
    if (!confirm('¿Cerrar sesión?')) return;
    sessionStorage.removeItem('viajes-prueba');
    if (ctx.auth) await ctx.auth.signOut(ctx.auth.auth);
    ctx.usuario = null;
    ctx.ir('#/acceso');
  };

  const irAViajes = () => {
    if (root.classList.contains('sale-arriba')) return;
    root.classList.add('sale-arriba');
    ctx.transicion = 'abajo';
    setTimeout(() => ctx.ir('#/viajes'), 420);
  };
  $('#btnSubir', root).onclick = irAViajes;

  let y0 = null;
  const ini = (e) => (y0 = e.touches[0].clientY);
  const fin = (e) => {
    if (y0 !== null && y0 - e.changedTouches[0].clientY > 50) irAViajes();
    y0 = null;
  };
  const rueda = (e) => e.deltaY > 25 && irAViajes();
  const tecla = (e) => (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') && irAViajes();
  root.addEventListener('touchstart', ini, { passive: true });
  root.addEventListener('touchend', fin);
  window.addEventListener('wheel', rueda, { passive: true });
  window.addEventListener('keydown', tecla);

  try {
    const viajes = await ctx.datos.listViajes();
    const vivos = viajes
      .filter((v) => ['proximo', 'actual'].includes(clasificarViaje(v)))
      .sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));
    const v = vivos[0];
    if (v) {
      const d = diasPara(v.fechaInicio);
      const cuando = d > 1 ? `Faltan ${d} días` : d === 1 ? 'Mañana empieza' : 'Estáis de viaje';
      const p = $('#proximo', root);
      p.href = `#/viaje/${v.id}/resumen`;
      p.innerHTML = `<span class="proximo-etiqueta">${icono('avion')}${cuando}</span>
        <strong>${banderas(paisesDeViaje(v))} ${esc(v.nombre)}</strong>
        <small>${rangoFechas(v.fechaInicio, v.fechaFin)}</small>`;
      p.hidden = false;
    }
  } catch {
    /* sin conexión: la portada funciona igual */
  }

  return () => {
    window.removeEventListener('wheel', rueda);
    window.removeEventListener('keydown', tecla);
  };
}