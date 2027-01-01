// Caché exclusiva de recursos estáticos. No almacena respuestas de Auth/Firestore,
// datos de viaje, peticiones arbitrarias, ni archivos descargados.
const CACHE='viajes-v20';
const ASSETS=['./','./index.html','./css/estilos.css','./css/navegacion.css','./css/identidad.css','./js/apariencia.js','./js/inicio-contexto.js','./js/globo-explorar.js','./js/clasificacion-actividad.js','./js/form-actividad.js','./js/catalogo.js','./js/vistas/portada.js','./js/vistas/inicio.js','./vistas/portada.html','./vistas/inicio.html','./img/tierra-blue-marble.webp','./img/portada.jpeg','./js/app.js','./manifest.webmanifest','./icons/icon.svg'];
const scope=new URL(self.registration.scope);
const statico=url=>{
 if(url.origin===scope.origin&&url.pathname.startsWith(scope.pathname)&&!url.search){
  const p=url.pathname.slice(scope.pathname.length);
  return p===''||p==='index.html'||p==='manifest.webmanifest'||/^(js\/[\w-]+(?:\/[\w-]+)*\.js|css\/[\w-]+\.css|vistas\/[\w-]+\.html|icons\/[\w-]+\.(?:png|svg)|img\/destino-[\w-]+\.webp|img\/portada\.jpeg|img\/tierra-blue-marble\.webp)$/.test(p);
 }
 // Solo código público estático del SDK fijado por datos.js; nunca endpoints de datos.
 return url.origin==='https://www.gstatic.com'&&!url.search&&/^\/firebasejs\/10\.14\.1\/firebase-[\w-]+\.js$/.test(url.pathname);
};
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>/^viajes-v\d+$/.test(k)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!statico(new URL(e.request.url)))return;
 e.respondWith(fetch(e.request).then(async res=>{
  if(res.ok&&!res.redirected){const c=await caches.open(CACHE);await c.put(e.request,res.clone()).catch(()=>{});}
  return res;
 }).catch(async()=>{const c=await caches.open(CACHE);return (await c.match(e.request))||Response.error();}));
});
