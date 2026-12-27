// Portadas locales, ilustraciones generadas de regiones (no fotografías de lugares exactos).
import {regionEtapa} from './regiones-es.js';
import {ordenarEtapas} from './modelo.js';
const grupos={
 mediterraneo:'ES IT GR CY MT HR AL ME MC SM VA TR',
 alpes:'AT CH DE SI SK CZ PL HU RO BG BA RS XK MK LI',
 nordico:'NO SE FI IS DK EE LV LT',
 atlantico:'PT FR GB IE BE NL LU AD',
 desierto:'MA DZ TN LY EG JO IL PS SA OM AE QA KW BH IQ IR YE SY LB',
 'asia-oriental':'JP CN KR KP TW MN HK MO',
 'asia-tropical':'TH VN KH LA MM MY SG ID PH BN TL',
 'asia-meridional':'IN LK NP BT BD PK MV AF',
 norteamerica:'US CA',
 latinoamerica:'MX AR BR CL PE BO CO EC UY PY VE GY SR GF CR PA NI HN SV GT BZ CU DO HT JM BS AG BB DM GD KN LC VC TT',
 sabana:'ZA KE TZ UG BW NA ZW ZM MW MZ AO CD CG CM NG GH SN ET RW BI BF BJ CF TD DJ ER GA GM GN GQ GW LR ML MR NE SC SL SO SS SD ST SZ TG CV KM MG MU',
 oceania:'AU NZ FJ FM KI MH NR PW PG SB TO TV VU WS'
};
const porPais=Object.fromEntries(Object.entries(grupos).flatMap(([region,paises])=>paises.split(' ').map(p=>[p,region])));
export function regionPortada(v={}) {
 const regional=ordenarEtapas(v.etapas||[]).map(regionEtapa).find(Boolean);
 if(regional)return regional.portada;
 const pais=[...(v.paises||[]),...(v.etapas||[]).map(e=>e.pais)].find(x=>typeof x==='string'&&x.trim());
 return porPais[pais?.toUpperCase()]||'atlantico';
}
export const imagenPortada=v=>'img/destino-'+regionPortada(v)+'.webp';
