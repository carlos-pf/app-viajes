# Arquitectura y operación

Referencia: revisión inicial de main (ecfadd1), 26-12-2026. Consultar el estado actual antes de implementar.

## Componentes
- GitHub Pages: publica la web estática. index.html carga CSS, SheetJS y js/app.js.
- js/app.js: inicia Firebase y el router por fragmento de URL; carga HTML desde vistas/ y módulos desde js/vistas/. Controla sesión y migración local.
- js/config.js: parámetros públicos de conexión, lista de acceso de interfaz, constantes.
- js/datos.js: CRUD, suscripciones Firestore e IndexedDB, alternativa localStorage y migración local.
- js/modelo.js: adaptación compatible de documentos, estados, jornadas y revisiones.
- js/navegacion.js y css/navegacion.css: rutas principales, navegación adaptativa y preferencias de aspecto.
- js/calculos.js: fechas, franjas, etapas, costes por persona y agrupaciones.
- js/importar.js: importación JSON/Excel y exportación JSON/CSV.
- sw.js y manifest.webmanifest: instalación PWA y caché. El arranque completamente sin red no está garantizado: las dependencias externas no se precachean.

## Entorno actual verificado
- Firebase Authentication: Google como único proveedor habilitado; dos cuentas registradas.
- Firestore: base (default) en europe-southwest1, tiempo real activo, índices automáticos de colección y ningún manual observado.
- Plan Spark. Protección contra eliminación completa habilitada el 26-12-2026; no protege contra borrado de documentos.
- GitHub Pages: despliegue exitoso del commit ecfadd1 y pantalla de acceso verificada. La configuración de protección de main queda por confirmar.
- No hay compilación frontend obligatoria; se sirve por HTTP (no file://).

## Desarrollo
Trabajar en ramas, probar con datos sintéticos y usar emulador para reglas. No iniciar sesión en la app de producción como prueba automatizada: puede migrar viajes locales al backend. No descargar ni copiar datos reales a GitHub.
Consultar [MODELO_DATOS](MODELO_DATOS.md), [SEGURIDAD](SEGURIDAD.md) y [PRUEBAS](PRUEBAS.md).

### Previsualización de interfaz
Desde la raíz de la rama de desarrollo, ejecutar `python scripts/servidor_prueba.py`
y abrir `http://127.0.0.1:8092`. Entrar en modo prueba, abrir Viajes y cargar el
viaje de ejemplo. Los datos son ficticios; no utilizar reservas ni documentos reales.
El servidor prepara una copia temporal de los archivos web, omite la configuración
real, los ejemplos originales y el registro de la PWA. El navegador usa claves
diferentes para sus datos locales. Reiniciar el servidor tras modificar código y
recargar la página. No utilizar `python -m http.server` directamente sobre el
repositorio configurado para producción. La previsualización no valida la sincronización
de Firebase ni la experiencia sin conexión, que se comprobarán por separado.

## Navegación y primeras pantallas (7.2–7.3)
Inicio, Viajes, Biblioteca y Mapamundi comparten barra lateral en escritorio y barra inferior en pantallas pequeñas. La Biblioteca enlaza a las ideas existentes como transición, no implementa todavía la biblioteca global. El mapamundi reutiliza el mapa y concentra estadísticas. Inicio conserva la foto y el acceso al viaje actual o próximo; Viajes agrupa por estado y permite abrir cancelados. Desde el selector de apariencia se pueden probar dos paletas y tres parejas tipográficas; la opción inicial es provisional, la preferencia es local al navegador. No se añaden dependencias de ejecución.

### Planificador (7.4)
Las tres vistas General, Jornadas y Día comparten un conjunto de jornadas explícitas y días virtuales heredados. Las actividades enlazadas tienen precedencia sobre su fecha previa; las alternativas se excluyen del plan activo y del coste. Se conserva la coherencia de fechas de una jornada con actividades o reservas que tienen fecha propia. Los compromisos sin fecha propia pueden acompañar al día tras confirmación. La comprobación de conflictos es local y no garantiza ausencia de concurrencia; la UI no desplaza reservas automáticamente.

### Ajustes de feedback: plan y edición

El calendario y las jornadas se renderizan conjuntamente en orden cronológico con filtros compartidos. Las fechas desplazan al artículo enlazado y respetan la preferencia de movimiento; el plan conserva el modo viaje en la jornada actual. El menú Editar con ChatGPT unifica las entradas JSON de intercambio y de altas, usando los adaptadores ya existentes; se mantienen la revisión protegida por ámbito y la confirmación de altas. La descarga de datos está separada. No se cambian rutas de Firestore.

## Importación iterativa con ChatGPT

La exportación y la importación son independientes: el usuario puede conservar una conversación y pegar un JSON de cambios desde cualquier acceso contextual del mismo viaje. La revisión prepara los cambios sobre la información vigente y la confirmación los aplica en una transacción junto con su recibo idempotente. El hash canónico evita duplicidades al reenviar el mismo JSON y la comparación estructural evita falsos conflictos por el orden de claves. El historial conserva recuperación y avisos, oculta exportaciones pendientes y la ficha se cierra al confirmar correctamente. El boceto de altas sigue separado del protocolo de cambios. Sin modificaciones de reglas de Firestore.

## Mapa interior, enlaces de interés y previsión
- Google Maps JavaScript API y Advanced Markers con ID de mapa. Carga diferida al abrir Mapa, solo si hay configuración local (clave web restringida e ID). No se activa facturación en este incremento. Sin MapLibre ni proveedor alternativo; mientras falta configuración se mantienen listado, filtros y enlaces. Mapamundi no cambia. Ver [GOOGLE_MAPS.md](GOOGLE_MAPS.md).
- Puntos de los registros existentes; los filtros, iconos, agrupación por coordenadas y edición de fichas se resuelven en memoria. Al llegar una actualización de datos mientras se está en Mapa se reutiliza el mapa y se recomputan los marcadores. Las coordenadas son explícitas, no se geocodifican automáticamente nombres ni centros de cámara. No se modifican reservas al ubicar. El mapa no calcula ni guarda rutas, no descarga cartografía offline.
- Enlaces de interés compartidos dentro de Logística, independientes de los enlaces de ficha. Se guardan con revisión optimista, sin colecciones ni consultas nuevas.
- Resumen: Open-Meteo Forecast, 15 fechas locales, petición y caché en memoria de una hora por coordenadas; deduplicación de peticiones simultáneas. Preferencia por localidad elegida y guardada, o primer alojamiento con coordenadas verificadas, luego actividad. Se puede elegir otro lugar de la etapa; geocodificación Open-Meteo solo mediante búsqueda explícita de localidades con confirmación, no POI. La previsión usa coordenadas, no títulos de actividades. Filtro estancia/todo el horizonte. Avisos de tormenta, lluvia intensa según código WMO o acumulación ≥20 mm, umbral provisional, no avisos oficiales ni cambios automáticos.
- Surf: Open-Meteo Marine bajo petición, confirma coordenadas costeras, muestra altura significativa, periodo y dirección del oleaje, enlace externo Surf-Forecast; nunca se interpreta como condiciones seguras. Fuentes: [Forecast](https://open-meteo.com/en/docs), [Marine](https://open-meteo.com/en/docs/marine-weather-api), [Geocoding](https://open-meteo.com/en/docs/geocoding-api). Servicio en línea para uso personal; sin scraping. No se cambia Firebase ni sus reglas.
