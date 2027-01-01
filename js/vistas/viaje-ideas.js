import {TIPOS_ACTIVIDAD} from '../clasificacion-actividad.js';
import {categoriaCatalogo,normalCatalogo,textoFuentes} from '../catalogo.js';
import {tipoActividad,tituloVisible} from '../clasificacion-actividad.js';
// Subpestaña Ideas: banco de ideas por etapa (cada idea guarda país + etapa).
import { $, $$, esc, tarjetaElemento, vacio } from '../ui.js';
import { icono } from '../iconos.js';
import {verRegistro} from './editar-registro.js';
import { pais } from '../paises.js';
import { hojaElemento, hojaAnadirAlViaje } from '../hojas.js';

const categorias={actividad:'Actividades',comida:'Gastronomía',entrada:'Entradas',alojamiento:'Alojamientos',transporte:'Transportes',coche:'Coche',otro:'Otros'};
function agruparIdeas(lista,viaje){
 const grupos=new Map();for(const e of lista){const k=tipoActividad(e.claseActividad)?.nombre||e.categoria||categorias[e.tipo]||'Otros';if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(e);}
 return [...grupos].map(([k,els])=>`<div class="ideas-grupo"><h3>${esc(k.slice(0,1).toUpperCase()+k.slice(1))} · ${els.length}</h3><div class="lista-act">${els.map(el=>tarjetaElemento(el,viaje,{modo:'idea'})).join('')}</div></div>`).join('');
}
export function pintar(cont, ctx) {
  const { viaje, elementos } = ctx;
  const busca = normalCatalogo(ctx.filtros.ideasBusca || ''),cat=ctx.filtros.ideasCategoria||'',zona=ctx.filtros.ideasZona||'';
  const ideas = elementos.filter(
    (e) => e.estado === 'idea' && (!cat||categoriaCatalogo(e)===cat)&&(!zona||e.etapaId===zona)&&(!busca || normalCatalogo([tituloVisible(e),e.descripcion,e.ubicacion,e.localidad,e.zona,textoFuentes(e)].join(' ')).includes(busca)),
  );

  const grupos = [...(viaje.etapas || []), { id: null, nombre: 'Sin etapa' }]
    .map((et) => ({ et, lista: ideas.filter((e) => (e.etapaId || null) === et.id) }))
    .filter((g) => g.lista.length);

  cont.innerHTML = `
    <div class="buscador">${icono('brujula')}<input id="busca" type="search" placeholder="Buscar ideas..." value="${esc(ctx.filtros.ideasBusca || '')}"></div>
    <div class="catalogo-filtros" aria-label="Filtros de ideas"><div class="catalogo-chips">${[['','Todas'],['restaurante','Restaurantes'],...TIPOS_ACTIVIDAD.filter(x=>x.id!=='comida').map(x=>[x.id,x.nombre])].map(([id,n])=>`<button class="chip ${cat===id?'sel':''}" type="button" data-idea-cat="${esc(id)}" aria-pressed="${cat===id}">${esc(n)}</button>`).join('')}</div>
    <div class="catalogo-chips">${[['','Todas las etapas'],...viaje.etapas.map(e=>[e.id,e.nombre])].map(([id,n])=>`<button class="chip ${zona===id?'sel':''}" type="button" data-idea-zona="${esc(id)}" aria-pressed="${zona===id}">${esc(n)}</button>`).join('')}</div></div>
    ${
      grupos.length
        ? grupos
            .map(
              ({ et, lista }) => `<section class="bloque bloque--plano">
          <h2 class="bloque-titulo" style="--c:var(--atlantico)"><span class="punto-etapa"></span>${esc(et.nombre)} <span class="contador">${lista.length}</span></h2>
          ${agruparIdeas(lista,viaje)}
        </section>`,
            )
            .join('')
        : vacio(busca||cat||zona ? 'Ninguna idea coincide con la búsqueda.' : 'Guardad aquí recomendaciones y sitios que os apetezcan. Luego, con un botón, pasan al plan.', 'idea')
    }`;

  $$('[data-idea-cat]',cont).forEach(b=>b.onclick=()=>{ctx.filtros.ideasCategoria=b.dataset.ideaCat;pintar(cont,ctx);});
  $$('[data-idea-zona]',cont).forEach(b=>b.onclick=()=>{ctx.filtros.ideasZona=b.dataset.ideaZona;pintar(cont,ctx);});
  const input = $('#busca', cont);
  input.oninput = () => {
    ctx.filtros.ideasBusca = input.value;
    pintar(cont, ctx);
    const nuevo = $('#busca', cont);
    nuevo.focus();
    // El tipo search admite selección en navegadores compatibles.
    try{nuevo.setSelectionRange(nuevo.value.length,nuevo.value.length);}catch{}
  };
  $$('.act', cont).forEach((card) => {
    const el = elementos.find((x) => x.id === card.dataset.id);

    $('[data-accion="ver"]', card).onclick = () => verRegistro(ctx, el);
  });
}