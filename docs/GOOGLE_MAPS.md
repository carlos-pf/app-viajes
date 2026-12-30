# Activación de Google Maps (pendiente de autorización aparte)

La aplicación usa Google Maps JavaScript API y Advanced Markers. No utiliza Places, Geocoding, Directions ni Street View. Los filtros y marcadores trabajan sobre coordenadas propias; escribir o editar títulos no realiza una consulta comercial. Si falta configuración, se mantiene el listado y los enlaces.

## Antes de activar

1. Acordar con el propietario si se habilita facturación en un proyecto de Google Cloud dedicado a mapas (preferible separado de Firebase). No se ha creado ni activado nada desde esta implementación.
2. Habilitar exclusivamente Maps JavaScript API, crear un ID de mapa de tipo JavaScript y una clave web. En restricciones de aplicación elegir sitios web y permitir únicamente `https://carlos-pf.github.io/app-viajes/*` (si el dominio de publicación cambia, adaptar). La restricción por ruta puede no funcionar en algunos navegadores que envían solo el origen: en tal caso restringir al origen `https://carlos-pf.github.io/*`, revisando el alcance. Restricción de API: Maps JavaScript API. La clave del navegador es pública por naturaleza, no una clave de servicio privada. No pegarla en chats, GitHub ni Firestore.
3. Revisar cuotas del proyecto, limitar uso al valor más bajo compatible (objetivo 50–100 cargas diarias si la cuota diaria es configurable; si solo se ofrece límite por minuto, este no limita el total mensual). Configurar alertas de consumo y presupuesto; **un presupuesto no detiene automáticamente los cargos**. Revisar precios/coordenadas de facturación y alertas antes de activar. Si no se puede establecer un límite adecuado, decidir conjuntamente antes de dar acceso a la clave.
4. Cada dispositivo: en Mapa → Configurar Google Maps, pegar clave web e ID de mapa, guardar. Se conservan en almacenamiento local; para desactivar, borrar ambos campos. Al recargar se aplica la configuración. Probar con dos usuarios/dispositivos y verificar las métricas de cargas y la correcta restricción del dominio.

## Coste y funcionamiento

Según lista oficial consultada el 30/12/2026, Dynamic Maps incluye 10.000 cargas mensuales sin coste y el primer tramo adicional cuesta 7 USD por 1.000 cargas (tarifa estándar global, antes de impuestos; revisar cuenta/región). Una carga de mapa no equivale a una visita de página o a cada marcador. Se instancia el mapa al entrar en la pestaña y los filtros, iconos y cambios de actividades reutilizan esa instancia. Entrar de nuevo o recargar puede contar como una carga nueva. La facturación habilitada es un requisito de Google; no se promete coste cero.

- [Precios](https://developers.google.com/maps/billing-and-pricing/pricing)
- [Facturación y cuotas Maps JavaScript](https://developers.google.com/maps/documentation/javascript/usage-and-billing)
- [Clave y restricciones](https://developers.google.com/maps/documentation/javascript/get-api-key)
- [ID de mapa](https://developers.google.com/maps/documentation/javascript/map-ids/mapid-over)

No se cambia el plan de Firebase. El mapa necesita internet y ningún proveedor garantiza disponibilidad. Las ubicaciones de actividades se añaden manualmente o con coordenadas verificadas por ChatGPT; ni nombres ni enlaces acortados se geocodifican automáticamente en esta versión.
