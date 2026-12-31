"""Revisión visual completa con datos sintéticos, sin Firebase.
Servidor: python scripts/servidor_prueba.py
Ejecutar: python tests/test_identidad_browser.py
CHROMIUM_PATH opcional; capturas en carpeta temporal o CAPTURAS_IDENTIDAD.
"""
import os
import tempfile
from pathlib import Path
from urllib.parse import urlparse
from datetime import date, timedelta
from playwright.sync_api import sync_playwright

dest=Path(os.environ.get('CAPTURAS_IDENTIDAD') or tempfile.mkdtemp(prefix='viajes-identidad-'))
dest.mkdir(parents=True,exist_ok=True)
hoy=date.today()
inicio=str(hoy+timedelta(days=7))
fin=str(hoy+timedelta(days=11))
viaje={'id':'identidad-ficticia','nombre':'Viaje ficticio a Canarias','fechaInicio':inicio,'fechaFin':fin,'paises':['ES'],'etapas':[{'id':'norte','nombre':'Primera etapa','fechaInicio':inicio,'fechaFin':fin,'pais':'ES','ccaa':'ES-CN'}]}
elementos=[
 {'id':'a','titulo':'Paseo de prueba','tipo':'actividad','estado':'planificado','etapaId':'norte','fecha':inicio,'hora':'09:00','ubicacion':'Una ubicación ficticia con nombre suficientemente largo para comprobar que no queda truncado'},
 {'id':'b','titulo':'Actividad alternativa','tipo':'actividad','estado':'idea','etapaId':'norte'},
 {'id':'c','titulo':'Alojamiento ficticio','tipo':'alojamiento','estado':'planificado','etapaId':'norte','fecha':inicio,'fechaFin':fin,'costeReal':160,'lat':28.1,'lng':-17.1},
]
rutas=[('portada','#/portada','#entrarInicio'),('inicio','#/inicio','.inicio-foto-viaje'),
 ('viajes','#/viajes','.tarjeta-viaje'),('biblioteca','#/biblioteca','#bibLista'),
 ('recuerdos','#/mapa','#paisesLista'),('ajustes','#/ajustes','.ajustes-perfil')]
rutas += [(sub,'#/viaje/identidad-ficticia/'+sub,sel) for sub,sel in [
 ('resumen','#heroNombre'),('plan','.plan-etapas'),('mapa','#mapaEstado'),('ideas','.lista-act'),
 ('logistica','#logImportar'),('costes','.totales')]]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
 for ancho in [320,390,430]:
  errors=[]
  page=b.new_page(viewport={'width':ancho,'height':844},device_scale_factor=1,has_touch=True,is_mobile=True)
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.route('**/*',lambda r:r.continue_() if urlparse(r.request.url).hostname=='127.0.0.1' else r.abort())
  page.goto('http://127.0.0.1:8092')
  page.get_by_text('Entrar (modo prueba)').click()
  page.wait_for_selector('#entrarInicio')
  page.evaluate('''async ([v,es])=>{const d=await import('/js/datos.js');await d.crearViajeCompleto(v,es);}''',[viaje,elementos])
  for nombre,ruta,sel in rutas:
   page.evaluate('(ruta)=>location.hash=ruta',ruta)
   page.wait_for_selector(sel)
   if nombre in ['biblioteca','recuerdos']:page.wait_for_timeout(300)
   if nombre=='portada':page.wait_for_selector('#portadaContador')
   else:assert page.locator('#navegacionPrincipal').is_visible(),nombre
   page.wait_for_timeout(500)
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),(ancho,nombre,'desbordamiento horizontal')
   page.screenshot(path=str(dest/f'{ancho}-{nombre}.png'),full_page=True,animations='disabled')
  assert not errors,errors
  page.close()
 b.close()
print('Capturas disponibles en',dest)
