"""Pruebas de aislamiento de la previsualización, sin Firebase ni dependencias."""
import functools
import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import servidor_prueba as preview


class PrevisualizacionTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temporal = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.temporal.cleanup)
        preview.preparar_copia(Path(cls.temporal.name))
        cls.server = preview.http.server.ThreadingHTTPServer(
            ('127.0.0.1', 0), functools.partial(preview.Manejador, directory=cls.temporal.name)
        )
        cls.addClassCleanup(cls.server.server_close)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.addClassCleanup(cls.thread.join)
        cls.addClassCleanup(cls.server.shutdown)
        cls.base = f'http://127.0.0.1:{cls.server.server_port}/'

    def leer(self, ruta):
        with urllib.request.urlopen(self.base + ruta, timeout=5) as respuesta:
            self.assertEqual(respuesta.status, 200)
            return respuesta.read().decode('utf-8'), respuesta.headers

    def test_sin_backend_real(self):
        config, _ = self.leer('js/config.js')
        self.assertIn('export const firebaseConfig = {};', config)
        self.assertIn('export const emailsPermitidos = [];', config)
        self.assertIn("STORAGE_KEY = 'viajes-ui-preview-v1'", config)
        self.assertIn("THEME_KEY = 'viajes-ui-preview-theme-v1'", config)

    def test_no_publica_archivos_privados(self):
        for ruta in ('.git/config', 'firestore.rules', 'js/demo-oporto.json', 'js/demo-palma.json', 'sw.js', 'docs/SEGURIDAD.md'):
            with self.subTest(ruta=ruta), self.assertRaises(urllib.error.HTTPError) as error:
                urllib.request.urlopen(self.base + ruta, timeout=5)
            self.assertEqual(error.exception.code, 404)

    def test_vistas_sin_pwa_y_sin_cache(self):
        html, cabeceras = self.leer('')
        self.assertNotIn('navigator.serviceWorker.register', html)
        self.assertIn("worker-src blob:", cabeceras['Content-Security-Policy'])
        self.assertEqual(cabeceras['Cache-Control'], 'no-store')
        for ruta in ('vistas/acceso.html', 'vistas/inicio.html', 'vistas/portada.html', 'css/identidad.css', 'js/inicio-contexto.js', 'vistas/viajes.html', 'vistas/viaje.html', 'vistas/ajustes.html', 'js/vistas/ajustes.js', 'js/app.js'):
            with self.subTest(ruta=ruta):
                self.assertTrue(self.leer(ruta)[0])

    def test_ejemplo_sintetico(self):
        cuerpo, _ = self.leer('js/demo-gomera.json')
        demo = json.loads(cuerpo)
        self.assertEqual(demo['viaje']['id'], 'demo-gomera')
        self.assertIn('ficticio', demo['viaje']['nombre'])
        self.assertTrue(demo['elementos'])
        self.assertEqual(len({e['id'] for e in demo['elementos']}), len(demo['elementos']))


if __name__ == '__main__':
    unittest.main()
