"""Genera js/demo-gomera.json (viaje de ejemplo) a partir del JSON de Fuerteventura y La Gomera."""
import io
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
ORIGEN = RAIZ.parent / '202701_Fuerteventura y la Gomera' / 'Descargar el viaje en JSON para Cursor.json'
DESTINO = RAIZ / 'js' / 'demo-gomera.json'

src = json.load(io.open(ORIGEN, encoding='utf-8-sig'))
fuentes = src.get('fuentes', {})

ETAPAS = [
    {'id': 'fue', 'nombre': 'Fuerteventura', 'pais': 'ES', 'fechaInicio': '2027-01-07', 'fechaFin': '2027-01-13',
     'color': '#D9734E', 'resumen': 'Dunas, Lobos, El Cotillo y el sur.'},
    {'id': 'gmz', 'nombre': 'La Gomera', 'pais': 'ES', 'fechaInicio': '2027-01-13', 'fechaFin': '2027-01-17',
     'color': '#7A9A5B', 'resumen': 'Garajonay, Agulo y Valle Gran Rey.'},
]

# Costes estimados de ejemplo (por persona salvo que se indique total).
COSTES = {
    'v01': (95, 'pp'), 'v02': (55, 'pp'), 'v03': (60, 'pp'), 'v04': (60, 'pp'), 'v05': (85, 'pp'),
    'base-norte': (360, 'total'), 'base-sur': (95, 'total'), 'base-este': (80, 'total'), 'gmz-base': (380, 'total'),
    'lobos': (25, 'pp'),
}
COCHES = {
    'fue-coche': ('fue-devolucion', 'Coche de alquiler en Fuerteventura', 210),
    'gmz-furgo': ('gmz-devolucion', 'Furgoneta o coche en La Gomera', 190),
}

FRANJAS = [(12, 'mañana'), (16, 'mediodía'), (20, 'tarde'), (24, 'noche')]


def franja_de(item):
    if item.get('franja'):
        f = item['franja'].lower()
        return {'manana': 'mañana', 'mediodia': 'mediodía'}.get(f, f)
    h = item.get('hora_inicio_local')
    if not h:
        return None
    hora = int(h.split(':')[0])
    return next(f for lim, f in FRANJAS if hora < lim)


def etapa_de(item):
    zona = (item.get('isla_o_zona') or '').lower()
    if 'gomera' in zona:
        return 'gmz'
    if 'fuerteventura' in zona:
        return 'fue'
    fecha = item.get('fecha')
    if fecha:
        return 'gmz' if fecha > '2027-01-13' or (fecha == '2027-01-13' and (item.get('hora_inicio_local') or '') >= '16:00') else 'fue'
    return None


def enlaces_de(item):
    out = []
    if item.get('enlace_mapa'):
        out.append({'etiqueta': 'Mapa', 'url': item['enlace_mapa'], 'clase': 'mapa'})
    for fid in item.get('fuente_ids') or []:
        f = fuentes.get(fid) or {}
        if f.get('url'):
            out.append({'etiqueta': f.get('titulo', 'Enlace').split(':')[0], 'url': f['url'], 'clase': 'web'})
    return out


def descripcion_de(item):
    partes = [item.get('descripcion') or '']
    if item.get('numero_vuelo'):
        partes.append(f"Vuelo {item['numero_vuelo']} · {item.get('aerolinea') or ''}".strip(' ·'))
    if item.get('terminal_salida'):
        partes.append(f"Terminal {item['terminal_salida']}")
    if item.get('distancia_km'):
        extra = f"{item['distancia_km']} km"
        if item.get('desnivel_positivo_m'):
            extra += f" · +{item['desnivel_positivo_m']} m"
        if item.get('dificultad'):
            extra += f" · {item['dificultad']}"
        partes.append(extra)
    if item.get('condicion'):
        partes.append(f"Condición: {item['condicion']}")
    return ' '.join(p for p in partes if p).strip() or None


elementos = []
por_id = {i['id']: i for i in src['items']}
devoluciones = {v[0] for v in COCHES.values()}

for orden, it in enumerate(src['items']):
    tipo_orig = it['tipo']
    estado_orig = it['estado']
    if it['id'] in devoluciones:
        continue

    el = {
        'id': it['id'],
        'titulo': it['titulo'],
        'fecha': it.get('fecha'),
        'fechaFin': None,
        'franja': franja_de(it),
        'hora': it.get('hora_inicio_local'),
        'horaFin': it.get('hora_fin_local'),
        'ubicacion': it.get('ubicacion'),
        'descripcion': descripcion_de(it),
        'etapaId': etapa_de(it),
        'pais': 'ES',
        'categoria': tipo_orig,
        'enlaces': enlaces_de(it),
        'coste': 0,
        'costeReal': None,
        'unidadCoste': 'pp',
        'reserva': None,
        'condicional': False,
        'orden': it.get('orden_en_dia', orden),
    }

    if tipo_orig in ('vuelo', 'escala', 'transporte'):
        el['tipo'] = 'transporte'
        el['origen'] = it.get('origen_iata')
        el['destino'] = it.get('destino_iata')
    elif tipo_orig in ('restaurante', 'comida'):
        el['tipo'] = 'comida'
    elif tipo_orig == 'alojamiento':
        el['tipo'] = 'alojamiento'
        el['fechaFin'] = it.get('fecha_salida')
        el['franja'] = None
    else:
        el['tipo'] = 'actividad'

    if it['id'] in COCHES:
        dev_id, titulo, coste = COCHES[it['id']]
        dev = por_id[dev_id]
        el.update(tipo='coche', titulo=titulo, fechaFin=dev['fecha'], franja=None,
                  descripcion=(el['descripcion'] or '') + f" Devolución: {dev.get('descripcion') or ''}".rstrip(),
                  coste=coste, unidadCoste='total')

    if estado_orig == 'segun_captura':
        el['estado'] = 'planificado'
        el['reserva'] = 'reservado' if tipo_orig == 'vuelo' else None
    elif estado_orig == 'propuesto':
        el['estado'] = 'planificado'
    elif estado_orig == 'pendiente':
        el['estado'] = 'planificado' if el['fecha'] else 'idea'
        el['reserva'] = 'por-reservar'
    elif estado_orig == 'condicional':
        el['estado'] = 'planificado'
        el['condicional'] = True
    else:
        el['estado'] = 'idea'
        if el['fecha']:
            el['descripcion'] = f"Alternativa para el {el['fecha'][8:]}/{el['fecha'][5:7]}. " + (el['descripcion'] or '')
        el['fecha'] = None
        el['franja'] = None
        el['hora'] = None

    if it['id'] in COSTES:
        el['coste'], el['unidadCoste'] = COSTES[it['id']]
    if el['coste']:
        el['descripcion'] = ((el['descripcion'] or '') + ' [Coste de ejemplo]').strip()

    if tipo_orig in ('restaurante', 'comida') and el['estado'] == 'planificado' and not el['coste']:
        el['coste'] = 28
        el['descripcion'] = ((el['descripcion'] or '') + ' [Coste de ejemplo]').strip()

    elementos.append(el)

viaje = {
    'id': 'demo-gomera',
    'nombre': 'Fuerteventura y La Gomera',
    'fechaInicio': src['viaje']['fecha_inicio'],
    'fechaFin': src['viaje']['fecha_fin'],
    'viajeros': 2,
    'moneda': 'EUR',
    'estado': 'planificando',
    'paises': ['ES'],
    'etapas': ETAPAS,
    'notasDia': {d['fecha']: d['titulo'] for d in src['dias']},
    'notas': {
        'moneda': 'Euro. Tarjeta casi en todas partes; algo de efectivo para bares de pueblo.',
        'enchufes': 'Tipo C/F, 230 V, como en la península.',
        'documentacion': 'DNI en vigor para los vuelos. Carnet de conducir para el coche.',
        'clima': 'Enero: 18–22 °C. Viento en Fuerteventura; niebla y frío posibles en Garajonay.',
        'idioma': 'Español.',
        'otros': 'Conexión de 55 min en Gran Canaria el día 13: revisar equipaje.',
    },
}

DESTINO.write_text(json.dumps({'viaje': viaje, 'elementos': elementos}, ensure_ascii=False, indent=1), encoding='utf-8')
print(f'{len(elementos)} elementos -> {DESTINO}')
