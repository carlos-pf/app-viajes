"""Prueba opcional de navegador con Playwright, Chromium y datos sintéticos.
Arrancar scripts/servidor_prueba.py --google-demo en 127.0.0.1:8092.
Nunca ejecutarla contra producción: intercepta todos los servicios externos.
CHROMIUM_PATH permite utilizar un navegador Chromium ya instalado.
"""
from playwright.sync_api import sync_playwright
from datetime import date,timedelta
import os
from urllib.parse import urlparse, parse_qs
hoy=date.today();dias=[str(hoy+timedelta(days=i)) for i in range(15)]; errors=[]; counts={'maps':0,'forecast':0,'marine':0,'geocode':0}
mock='''window.google={maps:{importLibrary:async n=>n==='maps'?{Map:class {constructor(el){this.el=el;window.mapLoads=(window.mapLoads||0)+1;window.mockMap=this;el.dataset.mockMap='true';}fitBounds(){}setCenter(){}setZoom(){}}}:{AdvancedMarkerElement:class {constructor(o){this.el=o.content;this.map=o.map;if(this.map)this.map.el.append(this.el)}set map(v){if(v===null)this.el.remove();this._map=v;}get map(){return this._map;}}},event:{addListenerOnce:(m,n,f)=>setTimeout(f,10),clearInstanceListeners:()=>{}}}};window.viajesMapaGoogleListo();'''
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None, args=['--no-sandbox','--no-zygote','--single-process']); page=b.new_page(viewport={'width':390,'height':844});page.on('pageerror',lambda e: errors.append(str(e)))
 def route(r):
  u=r.request.url;host=urlparse(u).hostname
  if host=='127.0.0.1': return r.continue_()
  if host=='api.open-meteo.com':
   counts['forecast']+=1;return r.fulfill(json={'daily':{'time':dias,'weather_code':[0,65,95]+[2]*12,'precipitation_probability_max':[30]*15,'precipitation_sum':[0,22,12]+[0]*12,'temperature_2m_min':[15]*15,'temperature_2m_max':[22]*15,'wind_speed_10m_max':[18]*15}},headers={'Access-Control-Allow-Origin':'*'})
  if host=='geocoding-api.open-meteo.com':
   counts['geocode']+=1;return r.fulfill(json={'results':[{'name':'Localidad ficticia','latitude':28.1,'longitude':-17.2,'country':'España'}]},headers={'Access-Control-Allow-Origin':'*'})
  if host=='marine-api.open-meteo.com':
   counts['marine']+=1;d=parse_qs(urlparse(u).query)['start_date'][0];return r.fulfill(json={'hourly':{'time':[d+'T09:00'],'wave_height':[1.2],'wave_period':[9],'wave_direction':[270]}},headers={'Access-Control-Allow-Origin':'*'})
  if host=='maps.googleapis.com':
   counts['maps']+=1;return r.fulfill(body=mock,content_type='application/javascript')
  return r.abort()
 page.route('**/*',route);page.goto('http://127.0.0.1:8092');page.get_by_text('Entrar (modo prueba)').click();page.wait_for_timeout(300)
 viaje={'id':'demo-v13','nombre':'Prueba ficticia v13','fechaInicio':dias[1],'fechaFin':dias[5],'etapas':[{'id':'norte','nombre':'Etapa norte','fechaInicio':dias[1],'fechaFin':dias[2],'pais':'ES'},{'id':'sur','nombre':'Etapa sur','fechaInicio':dias[3],'fechaFin':dias[5],'pais':'ES'}]}
 els=[{'id':'hotel','titulo':'Hotel ficticio','tipo':'alojamiento','estado':'planificado','etapaId':'norte','fecha':dias[1],'fechaFin':dias[2],'lat':28.1,'lng':-17.1},{'id':'surf','titulo':'Surf ficticio','tipo':'actividad','estado':'planificado','etapaId':'norte','fecha':dias[1],'hora':'09:00','lat':28.2,'lng':-17.2},{'id':'visita','titulo':'Visita ficticia','tipo':'actividad','estado':'planificado','etapaId':'sur','fecha':dias[3]}]
 page.evaluate('''async ([v,es])=>{const d=await import('/js/datos.js');await d.crearViajeCompleto(v,es);location.hash='#/viaje/'+v.id+'/resumen';}''',[viaje,els]);page.get_by_text('Tiempo meteorológico').wait_for();page.locator('.tiempo-dia').first.wait_for();assert page.locator('.tiempo-dia').count()==2;page.locator('.tiempo-dia').first.click();page.get_by_text('Lluvia o chubascos intensos').wait_for();page.get_by_role('button',name='Cerrar',exact=True).click()
 page.locator('#tiempoAjustes').click();page.select_option('#tiempoRango','15');page.locator('#tiempoAplicar').click();page.wait_for_function("document.querySelectorAll('.tiempo-dia').length===15");page.locator('[data-localidad]').last.click();page.locator('input[name=ciudad]').fill('Localidad ficticia');page.get_by_role('button',name='Buscar',exact=True).click();page.get_by_text('Localidad ficticia, España').click();page.wait_for_function("document.querySelectorAll('.tiempo-dia').length===30");page.locator('#tiempoAjustes').click();page.select_option('#tiempoEtapa','sur');page.locator('#tiempoAplicar').click();page.wait_for_function("document.querySelectorAll('.tiempo-dia').length===15");assert counts['geocode']==1
 page.locator('[data-sub=logistica]').click();page.locator('#editarEnlacesInteres').wait_for();page.locator('#editarEnlacesInteres').click();page.locator('[data-interes-nombre]').fill('Surf');page.locator('[data-interes-url]').fill('https://www.surf-forecast.com/');page.get_by_role('button',name='Guardar',exact=True).click();page.locator('a.chip-enlace',has_text='Surf').wait_for();
 page.locator('[data-sub=mapa]').click();page.get_by_text('Google Maps pendiente de activar').wait_for();assert counts['maps']==0;assert '2 en el mapa' in page.locator('#mapaCuenta').inner_text();page.locator('.mapa-filtros-panel').evaluate('(el)=>el.open=true');page.select_option('[data-mapa-filtro=tipo]','alojamiento');assert '1 en el mapa' in page.locator('#mapaCuenta').inner_text();page.select_option('[data-mapa-filtro=tipo]','');page.locator('#mapaConfig').click();page.locator('input[name=clave]').fill('clave_ficticia_de_prueba_123');page.locator('input[name=mapId]').fill('mapa-ficticio');page.get_by_text('Guardar configuración',exact=True).click();page.locator('.mapa-pin').first.wait_for();assert page.locator('.mapa-pin').count()==2;assert page.evaluate('window.mapLoads')==1
 page.locator('.mapa-filtros-panel').evaluate('(el)=>el.open=true');page.select_option('[data-mapa-filtro=tipo]','alojamiento');assert page.locator('.mapa-pin').count()==1;page.select_option('[data-mapa-filtro=tipo]','');assert page.locator('.mapa-pin').count()==2;assert page.evaluate('window.mapLoads')==1
 page.evaluate('''async()=>{const d=await import('/js/datos.js');const m=await import('/js/modelo.js');const v=await d.getViaje('demo-v13');await d.actualizarViajeParcial(v.id,{nombre:'Prueba editada'},m.revisionDe(v));}''');page.get_by_text('Prueba editada',exact=True).first.wait_for();assert page.evaluate('window.mapLoads')==1; assert page.locator('.mapa-pin').count()==2
 page.evaluate('''async()=>{const d=await import('/js/datos.js');const el=(await d.getElementos('demo-v13')).find(x=>x.id==='surf');await d.saveElemento('demo-v13',{...el,titulo:'Surf actualizado',categoria:'surf'});}''');page.locator('.mapa-pin[aria-label="Surf actualizado"]').wait_for();assert page.evaluate('window.mapLoads')==1
 page.locator('.mapa-pin[aria-label="Surf actualizado"]').click();page.locator('#mapaSeleccion [data-mapa-ver=surf]').click();page.get_by_role('button',name='Consultar oleaje').click();page.locator('input[name=confirmar]').check();page.get_by_role('button',name='Consultar previsión').click();page.get_by_text('Oleaje regional a las',exact=False).wait_for();assert '1,2 m' in page.locator('#tiempoResultado').inner_text();assert counts['marine']==1
 assert not errors,errors;print('PASS: Resumen / localidades / 15 días / avisos, enlaces, Google pendiente y SDK simulado (1 carga, filtros y datos reactivos), oleaje. Peticiones:',counts);b.close()
