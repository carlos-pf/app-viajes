// Clave web restringida al dominio y a Maps JavaScript API; solo almacenamiento local.
const KEY='viajes.google-maps.v1';
export function leerMapaConfig(storage=globalThis.localStorage){try{const c=JSON.parse(storage.getItem(KEY)||'null');return c&&typeof c.clave==='string'&&c.clave&&typeof c.mapId==='string'&&c.mapId?c:null;}catch{return null;}}
export function guardarMapaConfig(clave,mapId,storage=globalThis.localStorage){clave=clave.trim();mapId=mapId.trim();if(!clave&&!mapId){storage.removeItem(KEY);return;}if(!/^[A-Za-z0-9_-]{20,200}$/.test(clave)||!/^[A-Za-z0-9_-]{3,100}$/.test(mapId)||mapId==='DEMO_MAP_ID')throw Error('Indica una clave web y un ID de mapa de producción válidos.');storage.setItem(KEY,JSON.stringify({clave,mapId}));}
