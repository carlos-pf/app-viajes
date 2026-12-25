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
