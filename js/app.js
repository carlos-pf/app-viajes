import {
  firebaseConfigurado,
  FRANJAS,
  TIPOS,
  THEME_KEY,
  emailsPermitidos,
} from './config.js';
import {
  formatoFecha,
  diasEntre,
  clasificarViaje,
  diasPara,
  elementosPorDiaYFranja,
  etapasEnDia,
  inferirEtapaId,
  totalesViaje,
  normalizarFranja,
  uuid,
} from './calculos.js';
import * as datos from './datos.js';
import {
  extraerJsonDeTexto,
  validarBoceto,
  convertirGomeraJson,
  importarExcelWorkbook,
  exportarViajeJson,
  exportarCsv,
} from './importar.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const state = {
  user: null,
  view: 'login',
  viajeId: null,
  viaje: null,
  elementos: [],
  tab: 'resumen',
  etapaFilter: null,
  search: '',
  unsub: null,
  firebaseUi: null,
};

const main = $('#main');
const topbar = $('#topbar');
const tabbar = $('#tabbar');
const sheet = $('#sheet');
const sheetContent = $('#sheetContent');

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  setTimeout(() => {
    t.hidden = true;
  }, 2800);
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function tipoIcon(t) {
  const m = { actividad: '◎', comida: '◉', transporte: '✈', alojamiento: '⌂', coche: '◈', otro: '·' };
  return m[t] || '·';
}

function applyTheme() {
  const t = localStorage.getItem(THEME_KEY) || 'light';
  document.documentElement.dataset.theme = t === 'dark' ? 'dark' : 'light';
}

function toggleTheme() {
  const cur = localStorage.getItem(THEME_KEY) || 'light';
  localStorage.setItem(THEME_KEY, cur === 'dark' ? 'light' : 'dark');
  applyTheme();
}

async function init() {
  applyTheme();
  $('#btnTheme').onclick = toggleTheme;
  state.firebaseUi = await datos.initDatos();

  if (datos.getMode() === 'local') {
    const demo = await fetch('js/demo-oporto.json').then((r) => r.json());
    await datos.seedDemoIfEmpty(demo);
  }

  if (firebaseConfigurado() && state.firebaseUi) {
    const { onAuthStateChanged, signInWithPopup, signOut, GoogleAuthProvider } = state.firebaseUi;
    $('#btnGoogle')?.remove();
    onAuthStateChanged(state.firebaseUi.auth, async (user) => {
      if (user && !datos.emailPermitido(user.email)) {
        await signOut(state.firebaseUi.auth);
        toast('Correo no autorizado. Edita config.js y firestore.rules.');
        state.user = null;
      } else {
        state.user = user;
        if (user && datos.getMode() === 'firebase') await datos.migrateLocalToFirebase();
      }
      route();
    });
    window.signInGoogle = () =>
      signInWithPopup(state.firebaseUi.auth, new GoogleAuthProvider());
    window.signOutApp = () => signOut(state.firebaseUi.auth);
  } else {
    state.user = { email: 'local', displayName: 'Modo local' };
    route();
  }

  $('#btnBack').onclick = () => {
    if (state.view === 'trip') {
      leaveTrip();
      state.view = 'list';
      route();
    }
  };

  $$('#tabbar .tab').forEach((btn) => {
    btn.onclick = () => {
      state.tab = btn.dataset.tab;
      $$('#tabbar .tab').forEach((b) => b.classList.toggle('active', b === btn));
      renderTripTab();
    };
  });
}

function route() {
  const needsAuth = firebaseConfigurado();
  if (needsAuth && !state.user) {
    state.view = 'login';
  } else if (state.view === 'trip' && state.viajeId) {
    /* keep */
  } else if (state.view !== 'import' && state.view !== 'new') {
    state.view = 'list';
  }
  topbar.hidden = state.view === 'login';
  tabbar.hidden = state.view !== 'trip';
  $('#btnBack').hidden = state.view !== 'trip';
  $('#topbarTitle').textContent =
    state.view === 'trip' ? state.viaje?.nombre || 'Viaje' : 'Viajes';
  if (state.view === 'login') renderLogin();
  else if (state.view === 'list') renderList();
  else if (state.view === 'trip') renderTripTab();
  else if (state.view === 'import') renderImport();
  else if (state.view === 'new') renderNewMenu();
}

function renderLogin() {
  main.innerHTML = `
    <div class="hero-login">
      <h1>Vuestros viajes</h1>
      <p class="muted">Plan compartido, ideas y etapas en el móvil.</p>
      ${
        firebaseConfigurado()
          ? `<button type="button" class="btn block" onclick="signInGoogle()">Entrar con Google</button>
             <p class="muted" style="margin-top:16px">Solo: ${emailsPermitidos.join(', ')}</p>`
          : `<p class="aviso">Firebase no configurado. Los datos se guardan solo en este navegador.</p>
             <button type="button" class="btn block" id="btnLocal">Continuar en modo local</button>`
      }
      <p class="muted" style="margin-top:24px"><a href="SETUP.md">Guía de montaje</a> (archivo en la carpeta del proyecto)</p>
    </div>`;
  $('#btnLocal')?.addEventListener('click', () => {
    state.user = { email: 'local' };
    state.view = 'list';
    route();
  });
}

async function renderList() {
  const viajes = await datos.listViajes();
  const grupos = { proximo: [], actual: [], pasado: [] };
  for (const v of viajes) grupos[clasificarViaje(v)].push(v);

  const card = (v) => {
    const cls = clasificarViaje(v);
    const extra =
      cls === 'proximo'
        ? `Faltan ${diasPara(v.fechaInicio)} días`
        : cls === 'actual'
          ? 'En curso'
          : 'Finalizado';
    return `<button type="button" class="card-trip" data-id="${v.id}" style="--accent:${v.portada || '#1d4ed8'}">
      <h3>${escapeHtml(v.nombre)}</h3>
      <div class="muted">${formatoFecha(v.fechaInicio)} – ${formatoFecha(v.fechaFin)} · ${extra}</div>
      <div class="muted">${(v.etapas || []).map((e) => e.nombre).join(' · ') || 'Sin etapas'}</div>
    </button>`;
  };

  main.innerHTML = `
    <div class="stats-grid">
      <div class="stat"><span class="muted">Viajes</span><strong>${viajes.length}</strong></div>
      <div class="stat"><span class="muted">Modo</span><strong>${datos.getMode() === 'firebase' ? 'Nube' : 'Local'}</strong></div>
    </div>
    ${firebaseConfigurado() ? `<button type="button" class="btn ghost sm" style="margin-top:12px" onclick="signOutApp()">Cerrar sesión</button>` : ''}
    <p class="section-title">Próximos</p>
    <div class="cards">${grupos.proximo.map(card).join('') || '<p class="empty">Ninguno</p>'}</div>
    <p class="section-title">En curso</p>
    <div class="cards">${grupos.actual.map(card).join('') || '<p class="empty">—</p>'}</div>
    <p class="section-title">Pasados</p>
    <div class="cards">${grupos.pasado.map(card).join('') || '<p class="empty">—</p>'}</div>
    <button type="button" class="btn block" style="margin-top:20px" id="btnNuevo">+ Nuevo viaje</button>
  `;

  $$('.card-trip').forEach((b) =>
    b.addEventListener('click', () => openTrip(b.dataset.id)),
  );
  $('#btnNuevo').onclick = () => {
    state.view = 'new';
    route();
  };
}

function renderNewMenu() {
  topbar.hidden = false;
  $('#btnBack').hidden = false;
  $('#topbarTitle').textContent = 'Nuevo viaje';
  main.innerHTML = `
    <div class="cards">
      <button type="button" class="btn secondary block" id="nCero">Desde cero</button>
      <button type="button" class="btn secondary block" id="nBoceto">Desde boceto de Copilot</button>
      <button type="button" class="btn secondary block" id="nExcel">Desde Excel (viaje anterior)</button>
    </div>`;
  $('#btnBack').onclick = () => {
    state.view = 'list';
    route();
  };
  $('#nCero').onclick = () => openSheetNuevoViaje();
  $('#nBoceto').onclick = () => {
    state.view = 'import';
    state.importMode = 'boceto';
    route();
  };
  $('#nExcel').onclick = () => {
    state.view = 'import';
    state.importMode = 'excel';
    route();
  };
}

async function openTrip(id) {
  state.viajeId = id;
  state.view = 'trip';
  state.tab = 'resumen';
  state.etapaFilter = null;
  state.search = '';
  if (state.unsub) state.unsub();
  state.unsub = await datos.subscribeViajeFirebase(id, (v, e) => {
    state.viaje = v;
    state.elementos = e;
    if (state.view === 'trip') renderTripTab();
  });
  route();
}

function leaveTrip() {
  if (state.unsub) {
    state.unsub();
    state.unsub = null;
  }
  state.viajeId = null;
  state.viaje = null;
  state.elementos = [];
}

function renderTripTab() {
  if (!state.viaje) return;
  $$('#tabbar .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));
  if (state.tab === 'resumen') renderResumen();
  else if (state.tab === 'itinerario') renderItinerario();
  else if (state.tab === 'ideas') renderIdeas();
  else if (state.tab === 'logistica') renderLogistica();
  else if (state.tab === 'mas') renderMas();
  renderFab();
}

function renderFab() {
  document.querySelector('.fab')?.remove();
  if (state.tab === 'ideas') {
    const fab = document.createElement('button');
    fab.className = 'fab';
    fab.type = 'button';
    fab.textContent = '+';
    fab.title = 'Nueva idea';
    fab.onclick = () => openSheetElemento({ estado: 'idea' });
    document.body.appendChild(fab);
  }
}

function etapasPills(onChange) {
  const v = state.viaje;
  const pills = [
    `<button type="button" class="pill ${!state.etapaFilter ? 'active' : ''}" data-e="">Todas</button>`,
    ...(v.etapas || []).map(
      (e) =>
        `<button type="button" class="pill ${state.etapaFilter === e.id ? 'active' : ''}" data-e="${e.id}" style="${state.etapaFilter === e.id ? `background:${e.color};border-color:${e.color}` : ''}">${escapeHtml(e.nombre)}</button>`,
    ),
  ].join('');
  setTimeout(() => {
    $$('.pill[data-e]').forEach((p) =>
      p.addEventListener('click', () => {
        state.etapaFilter = p.dataset.e || null;
        onChange();
      }),
    );
  }, 0);
  return `<div class="pills">${pills}</div>`;
}

function renderResumen() {
  const v = state.viaje;
  const t = totalesViaje(state.elementos, v);
  const cats = Object.entries(t.porCategoria).filter(([, n]) => n > 0);
  const totalCat = cats.reduce((s, [, n]) => s + n, 0) || 1;
  let gradient = '';
  let acc = 0;
  const colors = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#dc2626'];
  cats.forEach(([label, val], i) => {
    const pct = (val / totalCat) * 100;
    gradient += `${colors[i % colors.length]} ${acc}% ${acc + pct}%, `;
    acc += pct;
  });
  gradient = gradient.replace(/, $/, '') || '#e2e8f0 0% 100%';

  const bar = v.etapas?.length
    ? `<div class="etapas-bar">${v.etapas
        .map((e, i) => {
          const dias = diasEntre(e.fechaInicio || v.fechaInicio, e.fechaFin || v.fechaFin).length;
          const total = diasEntre(v.fechaInicio, v.fechaFin).length || 1;
          return `<span style="width:${(dias / total) * 100}%;background:${e.color || colors[i % colors.length]}"></span>`;
        })
        .join('')}</div>`
    : '';

  const prox = state.elementos
    .filter((e) => e.estado !== 'idea' && e.estado !== 'descartado' && e.fecha >= new Date().toISOString().slice(0, 10))
    .sort((a, b) => (a.fecha + (a.hora || '') > b.fecha + (b.hora || '') ? 1 : -1))[0];

  main.innerHTML = `
    <p class="muted">${formatoFecha(v.fechaInicio)} – ${formatoFecha(v.fechaFin)} · ${v.viajeros} viajeros · ${v.estado}</p>
    ${bar}
    <div class="stat" style="margin-top:12px">
      <span class="muted">Presupuesto estimado (por persona)</span>
      <strong>${t.totalPP.toFixed(0)} ${v.moneda}</strong>
      <div class="chart-donut" style="background:conic-gradient(${gradient})"></div>
      <div class="chart-legend">${cats.map(([l, n], i) => `<div><span>${l}</span><span>${n.toFixed(0)} € (${((n / totalCat) * 100).toFixed(0)}%)</span></div>`).join('')}</div>
    </div>
    ${
      prox
        ? `<p class="section-title">Siguiente</p>
           <div class="item-card"><strong>${escapeHtml(prox.titulo)}</strong>
           <span class="muted">${formatoFecha(prox.fecha)} ${prox.franja || ''}</span></div>`
        : ''
    }
    <p class="section-title">Etapas</p>
    <div class="cards">
      ${(v.etapas || [])
        .map((e) => {
          const pp = t.porEtapa[e.id] || 0;
          return `<div class="item-card" style="border-left:4px solid ${e.color}">
            <strong>${escapeHtml(e.nombre)}</strong>
            <span class="muted">${e.fechaInicio ? formatoFecha(e.fechaInicio) + ' – ' + formatoFecha(e.fechaFin) : 'Sin fechas'}</span>
            <span>${pp.toFixed(0)} ${v.moneda} pp · ${state.elementos.filter((x) => x.etapaId === e.id && x.estado === 'idea').length} ideas</span>
          </div>`;
        })
        .join('')}
    </div>`;
}

function renderItinerario() {
  const v = state.viaje;
  let dias = diasEntre(v.fechaInicio, v.fechaFin);
  if (state.etapaFilter) {
    const e = v.etapas.find((x) => x.id === state.etapaFilter);
    if (e?.fechaInicio) dias = dias.filter((d) => d >= e.fechaInicio && d <= e.fechaFin);
  }
  const q = state.search.toLowerCase();
  main.innerHTML = `
    ${etapasPills(() => renderItinerario())}
    <div class="search-bar"><input type="search" id="qItin" placeholder="Buscar en el plan…" value="${escapeHtml(state.search)}" /></div>
  `;
  const wrap = document.createElement('div');
  for (const d of dias) {
    const etapasD = etapasEnDia(v, d);
    const h = document.createElement('div');
    h.className = 'dia-header';
    h.textContent = `${formatoFecha(d, { weekday: 'long', day: 'numeric', month: 'long' })}`;
    if (etapasD.length > 1) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'Traslado';
      h.appendChild(document.createTextNode(' '));
      h.appendChild(badge);
    }
    wrap.appendChild(h);
    const porFranja = elementosPorDiaYFranja(state.elementos, d);
    for (const fr of FRANJAS) {
      const items = porFranja[fr].filter((e) => !q || e.titulo.toLowerCase().includes(q));
      const blk = document.createElement('div');
      blk.className = 'franja-block';
      blk.innerHTML = `<div class="franja-label">${fr}</div>`;
      const list = document.createElement('div');
      list.className = 'cards';
      if (!items.length) {
        list.innerHTML = `<button type="button" class="btn ghost sm" data-d="${d}" data-fr="${fr}">+ Desde ideas</button>`;
      } else {
        list.innerHTML = items.map((e) => itemCardHtml(e, true)).join('');
      }
      blk.appendChild(list);
      wrap.appendChild(blk);
    }
  }
  main.appendChild(wrap);
  $('#qItin').oninput = (ev) => {
    state.search = ev.target.value;
    renderItinerario();
  };
  $$('[data-d]').forEach((b) =>
    b.addEventListener('click', () => openSheetDesdeIdeas(b.dataset.d, b.dataset.fr)),
  );
  bindItemCards();
}

function itemCardHtml(e, plan) {
  const links = (e.enlaces || [])
    .map((l) => `<a class="link-chip" href="${escapeHtml(l.url)}" target="_blank" rel="noopener">${escapeHtml(l.etiqueta)}</a>`)
    .join('');
  return `<article class="item-card" data-id="${e.id}">
    <div class="row">
      <span class="badge">${tipoIcon(e.tipo)} ${e.tipo}</span>
      <strong style="flex:1">${escapeHtml(e.titulo)}</strong>
    </div>
    ${e.descripcion ? `<p class="muted">${escapeHtml(e.descripcion)}</p>` : ''}
    ${links ? `<div class="link-row">${links}</div>` : ''}
    <div class="row" style="gap:6px;flex-wrap:wrap">
      ${plan ? `<button type="button" class="btn ghost sm" data-act="edit">Editar</button>
      <button type="button" class="btn ghost sm" data-act="idea">A ideas</button>` : ''}
      ${!plan ? `<button type="button" class="btn sm" data-act="addtrip">Añadir al viaje</button>
      <button type="button" class="btn ghost sm" data-act="edit">Editar</button>` : ''}
    </div>
  </article>`;
}

function bindItemCards() {
  $$('.item-card[data-id]').forEach((card) => {
    const id = card.dataset.id;
    const el = state.elementos.find((x) => x.id === id);
    card.querySelector('[data-act="edit"]')?.addEventListener('click', () => openSheetElemento(el));
    card.querySelector('[data-act="idea"]')?.addEventListener('click', async () => {
      await datos.saveElemento(state.viajeId, { ...el, estado: 'idea', fecha: null, franja: null });
      toast('Devuelto a ideas');
    });
    card.querySelector('[data-act="addtrip"]')?.addEventListener('click', () => openSheetAnadirAlViaje(el));
  });
}

function renderIdeas() {
  let list = state.elementos.filter((e) => e.estado === 'idea');
  if (state.etapaFilter) list = list.filter((e) => e.etapaId === state.etapaFilter);
  if (state.search) {
    const q = state.search.toLowerCase();
    list = list.filter(
      (e) =>
        e.titulo.toLowerCase().includes(q) ||
        (e.recomendadoPor || '').toLowerCase().includes(q) ||
        (e.notas || '').toLowerCase().includes(q),
    );
  }
  main.innerHTML = `
    ${etapasPills(() => renderIdeas())}
    <div class="search-bar"><input type="search" id="qIdeas" placeholder="Buscar ideas…" value="${escapeHtml(state.search)}" /></div>
    <div class="quick-add">
      <div class="field"><input id="quickTitulo" placeholder="Título rápido o pegar enlace https://…" /></div>
      <button type="button" class="btn sm" id="quickAdd">Añadir idea</button>
    </div>
    <div class="cards" id="ideaList">${list.map((e) => itemCardHtml(e, false)).join('') || '<p class="empty">Sin ideas. Importa un boceto o añade desde aquí.</p>'}</div>
  `;
  $('#qIdeas').oninput = (ev) => {
    state.search = ev.target.value;
    renderIdeas();
  };
  $('#quickAdd').onclick = async () => {
    const raw = $('#quickTitulo').value.trim();
    if (!raw) return;
    let titulo = raw;
    const enlaces = [];
    const urlMatch = raw.match(/https?:\/\/\S+/);
    if (urlMatch) {
      enlaces.push({
        etiqueta: 'Enlace',
        url: urlMatch[0],
        clase: urlMatch[0].includes('maps') ? 'mapa' : 'web',
      });
      titulo = raw.replace(urlMatch[0], '').trim() || 'Nueva idea';
    }
    await datos.saveElemento(state.viajeId, {
      id: uuid(),
      tipo: 'actividad',
      estado: 'idea',
      etapaId: state.etapaFilter || state.viaje.etapas?.[0]?.id,
      titulo,
      enlaces,
    });
    $('#quickTitulo').value = '';
    toast('Idea guardada');
  };
  bindItemCards();
}

function renderLogistica() {
  const items = state.elementos
    .filter((e) => ['transporte', 'alojamiento', 'coche'].includes(e.tipo) && e.estado !== 'idea')
    .sort((a, b) => (a.fecha || '') > (b.fecha || '') ? 1 : -1);
  main.innerHTML = `
    <p class="muted">Vuelos, trenes, hoteles y coches. Los PDF van como enlace en cada ficha.</p>
    <div class="cards">${items.map((e) => itemCardHtml(e, true)).join('') || '<p class="empty">Nada registrado</p>'}</div>
    <button type="button" class="btn secondary block" style="margin-top:12px" id="addLog">+ Añadir transporte / alojamiento</button>
  `;
  bindItemCards();
  $('#addLog').onclick = () => openSheetElemento({ tipo: 'transporte', estado: 'reservado', fecha: state.viaje.fechaInicio });
}

function renderMas() {
  main.innerHTML = `
    <div class="cards">
      <button type="button" class="btn secondary block" id="mImport">Importar boceto / Excel / JSON Gomera</button>
      <button type="button" class="btn secondary block" id="mExportJson">Exportar copia JSON</button>
      <button type="button" class="btn secondary block" id="mExportCsv">Exportar CSV</button>
      <button type="button" class="btn secondary block" id="mEtapas">Editar etapas del viaje</button>
      <button type="button" class="btn ghost block" id="mCopilot">Copiar instrucciones para Copilot</button>
    </div>`;
  $('#mImport').onclick = () => {
    state.view = 'import';
    state.importMode = 'boceto';
    state.importTarget = state.viajeId;
    route();
  };
  $('#mExportJson').onclick = () => downloadFile('viaje.json', exportarViajeJson(state.viaje, state.elementos));
  $('#mExportCsv').onclick = () => downloadFile('viaje.csv', exportarCsv(state.elementos, state.viaje));
  $('#mEtapas').onclick = () => openSheetEtapas();
  $('#mCopilot').onclick = () => copiarInstruccionesCopilot();
}

function downloadFile(name, content) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  a.download = name;
  a.click();
}

async function copiarInstruccionesCopilot() {
  const txt = await fetch('plantillas/instrucciones-copilot.md').then((r) => r.text());
  await navigator.clipboard.writeText(txt);
  toast('Instrucciones copiadas');
}

function openSheet(inner) {
  sheetContent.innerHTML = inner;
  sheet.showModal();
  sheet.querySelector('[data-close]')?.addEventListener('click', () => sheet.close());
}

function openSheetAnadirAlViaje(el) {
  const v = state.viaje;
  const dias = diasEntre(v.fechaInicio, v.fechaFin);
  const destacados = el.etapaId
    ? dias.filter((d) => {
        const e = v.etapas.find((x) => x.id === el.etapaId);
        return e?.fechaInicio ? d >= e.fechaInicio && d <= e.fechaFin : true;
      })
    : dias;
  let selDia = destacados[0] || dias[0];
  let selFr = 'tarde';
  let horaExacta = false;

  const paint = () => {
    openSheet(`<h2>Añadir al viaje</h2>
      <p><strong>${escapeHtml(el.titulo)}</strong></p>
      <label class="muted">Día</label>
      <div class="dias-scroll" id="diasPick">${dias
        .map(
          (d) =>
            `<button type="button" class="dia-pill ${d === selDia ? 'sel' : ''} ${destacados.includes(d) ? 'destaque' : ''}" data-d="${d}">${formatoFecha(d, { weekday: 'short', day: 'numeric' })}</button>`,
        )
        .join('')}</div>
      <label class="muted">Franja</label>
      <div class="franja-pick" id="frPick">${FRANJAS.map(
        (f) => `<button type="button" data-fr="${f}" class="${f === selFr ? 'sel' : ''}">${f}</button>`,
      ).join('')}</div>
      <label><input type="checkbox" id="chkHora" ${horaExacta ? 'checked' : ''}/> Hora exacta</label>
      <div class="field" id="horaWrap" style="display:${horaExacta ? 'block' : 'none'}"><input type="time" id="horaVal" value="10:00"/></div>
      <button type="button" class="btn block" id="confAdd">Confirmar</button>
      <button type="button" class="btn ghost block" data-close>Cerrar</button>`);

    $$('#diasPick .dia-pill').forEach((b) =>
      b.onclick = () => {
        selDia = b.dataset.d;
        paint();
      },
    );
    $$('#frPick button').forEach((b) =>
      b.onclick = () => {
        selFr = b.dataset.fr;
        paint();
      },
    );
    $('#chkHora').onchange = (e) => {
      horaExacta = e.target.checked;
      $('#horaWrap').style.display = horaExacta ? 'block' : 'none';
    };
    $('#confAdd').onclick = async () => {
      const upd = {
        ...el,
        estado: 'planificado',
        fecha: selDia,
        franja: horaExacta ? null : selFr,
        hora: horaExacta ? $('#horaVal').value : el.hora,
        etapaId: inferirEtapaId(v, selDia) || el.etapaId,
      };
      await datos.saveElemento(state.viajeId, upd);
      sheet.close();
      toast('Añadido al plan');
    };
  };
  paint();
}

function openSheetDesdeIdeas(fecha, franja) {
  let ideas = state.elementos.filter((e) => e.estado === 'idea');
  const etId = inferirEtapaId(state.viaje, fecha);
  if (etId) ideas = [...ideas.filter((e) => e.etapaId === etId), ...ideas.filter((e) => e.etapaId !== etId)];
  openSheet(`<h2>Elegir idea</h2>
    <p class="muted">${formatoFecha(fecha)} · ${franja}</p>
    <div class="cards">${ideas
      .slice(0, 30)
      .map(
        (e) =>
          `<button type="button" class="btn secondary block" data-iid="${e.id}">${escapeHtml(e.titulo)}</button>`,
      )
      .join('')}</div>
    <button type="button" class="btn ghost block" data-close>Cerrar</button>`);
  $$('[data-iid]').forEach((b) =>
    b.addEventListener('click', async () => {
      const el = state.elementos.find((x) => x.id === b.dataset.iid);
      await datos.saveElemento(state.viajeId, {
        ...el,
        estado: 'planificado',
        fecha,
        franja: normalizarFranja(franja),
        etapaId: inferirEtapaId(state.viaje, fecha) || el.etapaId,
      });
      sheet.close();
    }),
  );
}

function openSheetElemento(elPartial) {
  const el = {
    id: elPartial.id || uuid(),
    tipo: 'actividad',
    estado: 'idea',
    titulo: '',
    coste: 0,
    unidadCoste: 'pp',
    enlaces: [],
    ...elPartial,
  };
  openSheet(`<h2>${el.id && state.elementos.find((x) => x.id === el.id) ? 'Editar' : 'Nuevo'}</h2>
    <div class="field"><label>Título</label><input id="fTitulo" value="${escapeHtml(el.titulo)}"/></div>
    <div class="field"><label>Tipo</label><select id="fTipo">${TIPOS.map((t) => `<option ${t === el.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <div class="field"><label>Estado</label><select id="fEstado">
      <option value="idea">idea</option>
      <option value="planificado">planificado</option>
      <option value="reservado">reservado</option>
      <option value="hecho">hecho</option>
      <option value="descartado">descartado</option>
    </select></div>
    <div class="field"><label>Etapa</label><select id="fEtapa"><option value="">—</option>${(state.viaje?.etapas || []).map((e) => `<option value="${e.id}" ${e.id === el.etapaId ? 'selected' : ''}>${escapeHtml(e.nombre)}</option>`).join('')}</select></div>
    <div class="field"><label>Fecha</label><input type="date" id="fFecha" value="${el.fecha || ''}"/></div>
    <div class="field"><label>Franja</label><select id="fFranja"><option value="">—</option>${FRANJAS.map((f) => `<option value="${f}" ${f === el.franja ? 'selected' : ''}>${f}</option>`).join('')}</select></div>
    <div class="field"><label>Notas</label><textarea id="fNotas">${escapeHtml(el.notas || '')}</textarea></div>
    <div class="field"><label>Recomendado por</label><input id="fRec" value="${escapeHtml(el.recomendadoPor || '')}"/></div>
    <div class="field"><label>Coste</label><input type="number" step="0.01" id="fCoste" value="${el.coste || 0}"/></div>
    <div class="field"><label>Enlace (URL)</label><input id="fUrl" value="${escapeHtml(el.enlaces?.[0]?.url || '')}"/></div>
    <button type="button" class="btn block" id="fSave">Guardar</button>
    ${elPartial.id ? `<button type="button" class="btn ghost block" id="fDel">Eliminar</button>` : ''}
    <button type="button" class="btn ghost block" data-close>Cerrar</button>`);
  $('#fEstado').value = el.estado;
  $('#fSave').onclick = async () => {
    const url = $('#fUrl').value.trim();
    const enlaces = url
      ? [{ etiqueta: 'Enlace', url, clase: url.includes('maps') ? 'mapa' : 'web' }]
      : el.enlaces || [];
    const row = {
      ...el,
      titulo: $('#fTitulo').value.trim() || 'Sin título',
      tipo: $('#fTipo').value,
      estado: $('#fEstado').value,
      etapaId: $('#fEtapa').value || null,
      fecha: $('#fFecha').value || null,
      franja: $('#fFranja').value ? normalizarFranja($('#fFranja').value) : null,
      notas: $('#fNotas').value,
      recomendadoPor: $('#fRec').value || null,
      coste: Number($('#fCoste').value) || 0,
      enlaces,
    };
    if (state.viajeId) await datos.saveElemento(state.viajeId, row);
    else toast('Abre un viaje primero');
    sheet.close();
  };
  $('#fDel')?.addEventListener('click', async () => {
    await datos.deleteElemento(state.viajeId, el.id);
    sheet.close();
  });
}

function openSheetNuevoViaje() {
  openSheet(`<h2>Viaje desde cero</h2>
    <div class="field"><label>Nombre</label><input id="nvNombre" placeholder="Oporto 2026"/></div>
    <div class="field"><label>Ida</label><input type="date" id="nvIni"/></div>
    <div class="field"><label>Vuelta</label><input type="date" id="nvFin"/></div>
    <div class="field"><label>Primera etapa</label><input id="nvEtapa" placeholder="Ciudad o zona"/></div>
    <button type="button" class="btn block" id="nvOk">Crear</button>
    <button type="button" class="btn ghost block" data-close>Cerrar</button>`);
  $('#nvOk').onclick = async () => {
    const nombre = $('#nvNombre').value.trim();
    const fi = $('#nvIni').value;
    const ff = $('#nvFin').value;
    if (!nombre || !fi || !ff) return toast('Rellena nombre y fechas');
    const etapaId = uuid();
    const viaje = {
      id: uuid(),
      nombre,
      fechaInicio: fi,
      fechaFin: ff,
      viajeros: 2,
      moneda: 'EUR',
      portada: '#1d4ed8',
      estado: 'planificando',
      etapas: [
        {
          id: etapaId,
          nombre: $('#nvEtapa').value.trim() || 'Etapa 1',
          fechaInicio: fi,
          fechaFin: ff,
          color: '#2563eb',
          resumen: '',
        },
      ],
      notasDia: {},
    };
    await datos.crearViajeCompleto(viaje, []);
    sheet.close();
    state.view = 'list';
    route();
    openTrip(viaje.id);
    toast('Viaje creado');
  };
}

function openSheetEtapas() {
  const etapas = [...(state.viaje.etapas || [])];
  openSheet(`<h2>Etapas</h2>
    <p class="muted">Una línea por etapa: nombre | fecha inicio | fecha fin</p>
    <div class="field"><textarea id="etText" rows="8">${etapas
      .map((e) => `${e.nombre}|${e.fechaInicio || ''}|${e.fechaFin || ''}`)
      .join('\n')}</textarea></div>
    <button type="button" class="btn block" id="etSave">Guardar etapas</button>
    <button type="button" class="btn ghost block" data-close>Cerrar</button>`);
  $('#etSave').onclick = async () => {
    const colors = ['#2563eb', '#059669', '#d97706', '#7c3aed'];
    const lines = $('#etText').value.split('\n').filter((l) => l.trim());
    const parsed = lines.map((line, i) => {
      const [nombre, fi, ff] = line.split('|').map((s) => s.trim());
      const old = etapas[i];
      return {
        id: old?.id || uuid(),
        nombre: nombre || `Etapa ${i + 1}`,
        fechaInicio: fi || null,
        fechaFin: ff || null,
        color: old?.color || colors[i % colors.length],
        resumen: old?.resumen || '',
      };
    });
    await datos.saveViaje({ ...state.viaje, etapas: parsed });
    sheet.close();
    toast('Etapas actualizadas');
  };
}

let importPreview = null;

function renderImport() {
  topbar.hidden = false;
  tabbar.hidden = true;
  $('#btnBack').hidden = false;
  $('#topbarTitle').textContent = 'Importar';
  const mode = state.importMode || 'boceto';
  main.innerHTML = `
    <p class="muted">${mode === 'excel' ? 'Sube Vacaciones_*.xlsx' : 'Pega el JSON de Copilot o sube un archivo .json'}</p>
    <div class="cards">
      <button type="button" class="btn secondary block" id="iCopilot">Copiar instrucciones para Copilot</button>
      <div class="field"><label>Archivo</label><input type="file" id="iFile" accept="${mode === 'excel' ? '.xlsx,.xls' : '.json'}" /></div>
      <div class="field"><label>O pegar texto / JSON</label><textarea id="iPaste" rows="8" placeholder='{ "formato": "boceto-viaje", ... }'></textarea></div>
      <button type="button" class="btn block" id="iPreview">Vista previa</button>
    </div>
    <div id="iResult"></div>
    <button type="button" class="btn ghost block" style="margin-top:12px" id="iBack">Volver</button>`;
  $('#btnBack').onclick = $('#iBack').onclick = () => {
    state.view = state.importTarget ? 'trip' : 'new';
    if (!state.importTarget) state.view = 'list';
    route();
  };
  $('#iCopilot').onclick = () => copiarInstruccionesCopilot();
  $('#iPreview').onclick = () => runImportPreview(mode);
}

async function runImportPreview(mode) {
  const file = $('#iFile').files?.[0];
  const paste = $('#iPaste').value.trim();
  try {
    let result;
    if (mode === 'excel') {
      if (!file) throw new Error('Selecciona un archivo Excel');
      const buf = await file.arrayBuffer();
      const wb = window.XLSX.read(buf);
      result = importarExcelWorkbook(wb, file.name.replace(/\.xlsx?$/i, ''));
    } else {
      let raw;
      if (file) {
        const text = await file.text();
        raw = JSON.parse(text);
      } else if (paste) {
        raw = extraerJsonDeTexto(paste);
      } else throw new Error('Pega JSON o elige archivo');
      if (raw.viaje && raw.items && !raw.formato) result = convertirGomeraJson(raw);
      else result = validarBoceto(raw);
    }
    importPreview = result;
    $('#iResult').innerHTML = `
      <p class="section-title">Vista previa</p>
      <div class="stat"><strong>${escapeHtml(result.viaje.nombre)}</strong>
      <span class="muted">${result.viaje.fechaInicio} – ${result.viaje.fechaFin}</span></div>
      <p>${result.resumen.etapas} etapas · ${result.resumen.ideas} ideas · ${result.resumen.planes} en el plan</p>
      ${result.avisos.map((a) => `<div class="aviso">${escapeHtml(a.msg)}</div>`).join('')}
      <button type="button" class="btn block" id="iConfirm">${state.importTarget ? 'Añadir al viaje actual' : 'Crear viaje'}</button>`;
    $('#iConfirm').onclick = () => confirmImport();
  } catch (e) {
    toast(e.message || 'Error al importar');
  }
}

async function confirmImport() {
  if (!importPreview) return;
  const { viaje, elementos } = importPreview;
  if (state.importTarget) {
    for (const el of elementos) {
      if (el.estado === 'idea' || !state.elementos.some((x) => x.titulo === el.titulo && x.fecha === el.fecha)) {
        await datos.saveElemento(state.importTarget, el);
      }
    }
    toast('Elementos añadidos');
    state.view = 'trip';
    state.importTarget = null;
    route();
  } else {
    await datos.crearViajeCompleto(viaje, elementos);
    toast('Viaje creado');
    state.view = 'list';
    importPreview = null;
    route();
    openTrip(viaje.id);
  }
}

init().catch((e) => {
  main.innerHTML = `<p class="aviso">Error al iniciar: ${escapeHtml(e.message)}</p>`;
  console.error(e);
});