"""Servidor local para probar la app en modo prueba (sin Firebase, datos solo en este navegador).
Uso: python scripts/servidor_prueba.py   y abrir http://127.0.0.1:8091
"""
import http.server
import re
from functools import partial
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]


class Manejador(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0] == '/js/config.js':
            texto = (RAIZ / 'js' / 'config.js').read_text(encoding='utf-8')
            texto = re.sub(r'apiKey:\s*"[^"]*"', 'apiKey: ""', texto)
            datos = texto.encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript; charset=utf-8')
            self.send_header('Content-Length', str(len(datos)))
            self.end_headers()
            self.wfile.write(datos)
            return
        super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


http.server.ThreadingHTTPServer(('127.0.0.1', 8091), partial(Manejador, directory=str(RAIZ))).serve_forever()
