const CODIGOS =
  'AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW'.split(
    ' ',
  );

const nombres = new Intl.DisplayNames(['es'], { type: 'region' });

function bandera(codigo) {
  return String.fromCodePoint(...[...codigo.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export const PAISES = CODIGOS.map((codigo) => ({
  codigo,
  nombre: nombres.of(codigo) || codigo,
  bandera: bandera(codigo),
})).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

const porCodigo = Object.fromEntries(PAISES.map((p) => [p.codigo, p]));

export function pais(codigo) {
  if (!codigo) return null;
  return porCodigo[codigo.toUpperCase()] || { codigo, nombre: codigo, bandera: '' };
}

export function opcionesPaises(seleccionado) {
  return PAISES.map(
    (p) => `<option value="${p.codigo}" ${p.codigo === seleccionado ? 'selected' : ''}>${p.bandera} ${p.nombre}</option>`,
  ).join('');
}