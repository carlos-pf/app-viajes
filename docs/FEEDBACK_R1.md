# Feedback ronda 1 — implementación consolidada

Fuente: primera pestaña de Plantilla_feedback_App_Viajes(1).xlsx (10 apartados revisados y conclusiones). Las rondas 2 y 3 no tienen feedback cumplimentado. La última instrucción sustituye la propuesta anterior de portada con varios accesos. Identidad Natural y editorial, Lora + Manrope; lema «El mundo empieza aquí.»; Por descubrir, Recuerdos y Ajustes.

| ID | Cambio incorporado |
| --- | --- |
| 1.1 | Lema de acceso elegido, saludo adaptado a la cuenta Google; portada con dos hojas de puerta animadas y transición al entrar en Viajes; respeta movimiento reducido. |
| 1.2 | Identidad visual aprobada conservada; 12 imágenes inspiracionales regionales generadas y precargadas. No representan necesariamente lugares exactos. |
| 1.3 | Cuatro secciones internas, sin navegación en portada; Ajustes y guía interactiva actualizada. |
| 1.4 | Portada minimalista: foto, saludo, lema, Viajes y, si existe, viaje en curso o siguiente. |
| 1.5 | En curso, Planeados y Pasados en orden; Por descubrir como portal separado; portada automática determinada por el primer país. Cancelados conservados fuera de las cuatro categorías activas. |
| 1.6 | País obligatorio, búsqueda múltiple, adición desde etapas, aviso, rangos válidos, temporada/año, prioridad de fechas exactas, duración opcional, etapas ordenadas y detalles opcionales en alta y edición. |
| 1.7 | Cabecera con etapas, sin pestaña Hoy; Plan general calendario coloreado con día actual destacado, día a día enlazado, fichas de lectura y edición separadas. Franja automática según hora. Campos internos simplificados sin borrar valores existentes. |
| 1.8 | Mapa por coordenadas sustituido por estado en preparación; enlaces individuales Cómo llegar; Ideas usa fichas; Logística conserva la reparación y suma iconos/detalle; Costes diferencia real, estimación y no aplica sin doble conteo. |
| 1.9 | Transiciones, fichas compactas, formularios agrupados, controles de años y temporadas, iconos en subpestañas, foco y reducción de movimiento. |
| 1.10 | CSS adaptativo, rejilla de calendario, controles accesibles, márgenes y diálogos sin desbordamiento horizontal. Verificación visual en dispositivo real pendiente. |

Conclusiones: Recuerdos utiliza los estados acordados, con prioridad de viaje en curso si hay varias visitas al mismo país y una categoría secundaria para recomendaciones sin viaje. ChatGPT en creación usa un contexto de borrador con token, previsualización y validación de campos; al editar usa el protocolo de intercambio persistente y ámbito fijo, con comprobación en revisión y transacción. No envía datos automáticamente ni aplica cambios sin confirmación. Las experiencias pasadas adicionales bajo el globo corresponden a una futura versión.

## Compatibilidad y alcance

- Se conservan jornadas, órdenes, reservas, coordenadas, costes históricos y demás datos internos; se omiten controles de edición que el feedback pide retirar. El día sin fecha puede personalizarse para asociar actividades. La agenda avanzada del modo viaje se integra en el detalle del día actual, sin una pestaña independiente.
- Las fechas exactas prevalecen frente al antiguo indicador confirmado. Puede cambiar la clasificación visible de viajes antiguos sin alterar sus documentos. Se mantienen cancelaciones y estados manuales históricos sin fechas completas.
- Sin cambios en reglas de Firebase, credenciales, configuración, dependencias externas ni migraciones de datos. El mapa por direcciones es una mejora futura y no requiere contratar servicios ahora.
- Las comprobaciones automatizadas se ejecutan con datos sintéticos: `cd tests && npm test`, comprobación sintáctica de módulos JS, `python3 -m unittest discover -s tests -p test_previsualizacion.py`. No equivalen a probar la sesión privada de los dos usuarios ni a validar visualmente un Android real.
