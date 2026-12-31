"""Previsualización local con datos ficticios; no conecta con Firebase.

Ejecutar desde el repositorio: python scripts/servidor_prueba.py
Abrir http://127.0.0.1:8092. Reiniciar para cargar cambios de código.
"""
import http.server
import sys
import json
import re
import shutil
import tempfile
from datetime import date, timedelta
from functools import partial
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
PUERTO = 8092


def preparar_copia(destino):
    # No servir el repositorio (.git, reglas, configuración real ni exportaciones).
    for carpeta in ('css', 'icons', 'img', 'js', 'vistas'):
        shutil.copytree(
            RAIZ / carpeta, destino / carpeta,
            ignore=shutil.ignore_patterns('config.js', 'demo-*.json'),
        )
    (destino / 'plantillas').mkdir()
    shutil.copyfile(RAIZ / 'plantillas' / 'instrucciones-copilot.md',
                    destino / 'plantillas' / 'instrucciones-copilot.md')
    # No registrar la PWA: evitar que una caché antigua oculte cambios visuales.
    html = (RAIZ / 'index.html').read_text(encoding='utf-8')
    html = re.sub(r"<script>\s*if \('serviceWorker' in navigator\).*?</script>",
                  '', html, flags=re.S)
    (destino / 'index.html').write_text(html, encoding='utf-8')
    shutil.copyfile(RAIZ / 'manifest.webmanifest', destino / 'manifest.webmanifest')

    config = (RAIZ / 'js' / 'config.js').read_text(encoding='utf-8')
    # Fallar de forma segura si las declaraciones cambian en el futuro.
    reemplazos = {
        'firebaseConfig': (r'export const firebaseConfig\s*=\s*\{[^}]*\};',
                           'export const firebaseConfig = {};'),
        'emailsPermitidos': (r'export const emailsPermitidos\s*=\s*\[[^\]]*\];',
                             'export const emailsPermitidos = [];'),
        'STORAGE_KEY': (r'export const STORAGE_KEY\s*=\s*[^;]+;',
                        "export const STORAGE_KEY = 'viajes-ui-preview-v1';"),
        'THEME_KEY': (r'export const THEME_KEY\s*=\s*[^;]+;',
                      "export const THEME_KEY = 'viajes-ui-preview-theme-v1';"),
    }
    for nombre, (patron, sustitucion) in reemplazos.items():
        config, n = re.subn(patron, sustitucion, config)
        if n != 1:
            raise RuntimeError(f'No se pudo aislar {nombre}; no se inicia el servidor.')
    (destino / 'js' / 'config.js').write_text(config, encoding='utf-8')

    # El botón de ejemplo existente usa este nombre de archivo e identificador.
    inicio = date.today() + timedelta(days=30)
    fin = inicio + timedelta(days=4)
    demo = {
        'viaje': {
            'id': 'demo-gomera', 'nombre': 'La Gomera · viaje ficticio',
            'tipo': 'fechas', 'fechaInicio': inicio.isoformat(),
            'fechaFin': fin.isoformat(), 'viajeros': 2, 'moneda': 'EUR',
            'paises': ['ES'], 'etapas': [
                {'id': 'etapa-demo', 'nombre': 'La Gomera', 'pais': 'ES',
                 'fechaInicio': inicio.isoformat(), 'fechaFin': fin.isoformat(),
                 'color': '#457b70'},
            ],
        },
        'elementos': [
            {'id': 'act-demo', 'tipo': 'actividad', 'estado': 'planificado',
             'etapaId': 'etapa-demo', 'titulo': 'Paseo por el centro',
             'fecha': inicio.isoformat(), 'franja': 'tarde',
             'lat': 28.091, 'lng': -17.11, 'ubicacion': 'Centro de ejemplo'},
            {'id': 'hotel-demo', 'tipo': 'alojamiento', 'estado': 'planificado',
             'etapaId': 'etapa-demo', 'titulo': 'Alojamiento de ejemplo',
             'fecha': inicio.isoformat(), 'fechaFin': fin.isoformat(),
             'coste': 280, 'unidadCoste': 'total', 'lat': 28.097, 'lng': -17.108},
            {'id': 'idea-demo', 'tipo': 'actividad', 'estado': 'idea',
             'titulo': 'Visitar un mirador', 'etapaId': 'etapa-demo'},
        ],
    }
    (destino / 'js' / 'demo-gomera.json').write_text(
        json.dumps(demo, ensure_ascii=False), encoding='utf-8')


class Manejador(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        google = ' https://maps.googleapis.com https://maps.gstatic.com' if '--google-demo' in sys.argv else ''
        self.send_header('Cache-Control', 'no-store')
        # Solo la petición de cartografía pública y los recursos locales.
        self.send_header('Content-Security-Policy',
                         "connect-src 'self' https://cdn.jsdelivr.net https://geocoding-api.open-meteo.com https://api.open-meteo.com https://marine-api.open-meteo.com" + google + "; "
                         "script-src 'self' 'unsafe-inline' https://cdn.sheetjs.com "
                         "https://cdn.jsdelivr.net" + google + "; worker-src blob:")
        super().end_headers()


def main():
    with tempfile.TemporaryDirectory(prefix='viajes-preview-') as temporal:
        preparar_copia(Path(temporal))
        servidor = http.server.ThreadingHTTPServer(
            ('127.0.0.1', PUERTO), partial(Manejador, directory=temporal))
        print(f'Prueba local (sin Firebase): http://127.0.0.1:{PUERTO}', flush=True)
        try:
            servidor.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            servidor.server_close()


if __name__ == '__main__':
    main()
