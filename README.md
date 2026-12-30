# App de viajes en pareja

Una web para el móvil donde los dos planificáis los viajes: etapas, ideas, plan día a día por franjas (mañana, mediodía, tarde, noche), transportes, alojamientos y presupuesto. Lo que apunta uno lo ve el otro al momento.

## Para empezar

**Sigue la guía [SETUP.md](SETUP.md).** Explica paso a paso, sin necesidad de saber programar, cómo:

1. Subir la app a internet (GitHub) para abrirla desde el móvil.
2. Crear el almacén compartido y privado (Firebase, de Google).
3. Conectar las dos cosas para que los dos veáis los mismos viajes.
4. Instalar la app en el móvil como un icono más.

Todo es gratuito y se hace desde el navegador.

## Qué hay en esta carpeta

No necesitas abrir casi ninguno de estos archivos. Los únicos que tendrás que editar con el Bloc de notas son **`js/config.js`** y **`firestore.rules`**, y la guía explica exactamente qué cambiar.

| Archivo o carpeta | Qué es |
|-------------------|--------|
| `SETUP.md` | La guía de instalación. |
| `index.html` | La página principal de la app. |
| `css/estilos.css` | El aspecto visual: colores, tamaños, modo oscuro. |
| `js/config.js` | **Tu configuración**: datos de Firebase y correos permitidos. |
| `js/app.js` | Las pantallas y los botones. |
| `js/datos.js` | La parte que guarda y lee los viajes en Firebase. |
| `js/calculos.js` | Las cuentas: días, etapas y costes. |
| `js/importar.js` | La lectura de bocetos de Copilot y de Excel antiguos. |
| `js/demo-oporto.json` | El viaje de ejemplo de Oporto que se ve en el modo de prueba. |
| `plantillas/instrucciones-copilot.md` | El texto que se le pega a Copilot para que prepare un viaje. |
| `plantillas/boceto-ejemplo.json` | Un ejemplo del archivo que devuelve Copilot. |
| `firestore.rules` | **Las reglas de seguridad** que se pegan en Firebase. |
| `manifest.webmanifest`, `sw.js`, `icons/` | Permiten instalar la app en el móvil y usarla sin cobertura. |
| `scripts/` | Herramienta interna para regenerar el viaje de ejemplo. No hace falta subirla. |

## Crear un viaje con recomendaciones (Copilot)

1. En la app: **+ Nuevo viaje → Desde boceto de Copilot → Copiar instrucciones**.
2. En Copilot, pega esas instrucciones y, debajo, las fechas del viaje y las recomendaciones (texto del WhatsApp, o adjunta el Word o el PDF).
3. Copia la respuesta de Copilot y pégala en la app, en el recuadro **O pegar texto / JSON**.
4. Pulsa **Vista previa**, revisa los avisos y pulsa **Crear viaje**.

## Mapa del viaje, enlaces útiles y tiempo
- **Mapa:** Google Maps, pendiente de configuración de una clave web e ID de mapa de producción. Filtra por día, etapa, tipo o planificación, con iconos según actividad. Los lugares sin coordenadas aparecen debajo: pulsa **Ubicar** y guarda las coordenadas del lugar exacto. Los cambios ChatGPT admiten lat/lng verificados. No se modifican reservas ni horarios al ubicar.
- **Logística → Enlaces de interés:** guarda enlaces generales (surf, senderos, previsión, guías, restaurantes). Los enlaces de cada actividad siguen en su ficha.
- **Resumen → Tiempo meteorológico:** previsión Open-Meteo de hasta 15 días locales; filtra por etapa, localidad y días de estancia o todos los días disponibles. Selecciona una localidad si faltan coordenadas. Alertas orientativas ante lluvia y tormenta.
- **Surf:** en la ficha puedes consultar el oleaje regional y abrir Surf-Forecast; confirma la playa real o introduce sus coordenadas. No es una evaluación de seguridad.
- Google Maps requiere activación separada acordada con el propietario; mientras tanto funcionan filtros, listado y enlaces. Ver [configuración y costes](docs/GOOGLE_MAPS.md). La previsión requiere internet y se usa el servicio público para uso no comercial. Sin cambios de infraestructura ni facturación de Firebase.
