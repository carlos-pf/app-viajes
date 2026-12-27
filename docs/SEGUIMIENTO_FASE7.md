# Seguimiento de fase 7

Rama de desarrollo: `desarrollo-ui`. No es la versión publicada. Base `main`: `5383bbe`. El plan de ChatGPT (v1.5) continúa siendo la referencia de alcance; este seguimiento técnico refleja los commits posteriores. No se han editado registros reales, reglas publicadas, infraestructura ni facturación.

| Bloque | Evidencia en GitHub | Implementado / verificado | Pendiente |
|---|---|---|---|
| 7.0 | 33e46bc | Servidor de prueba aislado; 7 Node / 4 HTTP inicialmente; apertura confirmada por propietario | Previsualización web aislada, aceptación móvil y escritorio |
| 7.1–7.3 | 87029f5 | Modelo compatible, navegación, paletas/fuentes, Inicio y Viajes; 14 Node / 4 HTTP | Concurrencia real, emulador, selección visual y aceptación |
| 7.4 | ac9232b | General/Jornadas/Día, asignación, solapamientos, protección de reservas; 17 Node | Movimiento/reordenamiento múltiple con revisión implementado en revisión posterior; transacción real, concurrencia y UI pendientes |
| 7.5 | 7c5c4c1 | Exportación acotada, importación parcial, revisiones, vista previa, transacción, historial, recuperación; 20 Node / 4 HTTP | Transacciones concurrentes y emulador, UI |
| 7.6 | 0d25901 | Biblioteca, captura, filtros, copia independiente, importación sin duplicar, archivo | Node, hash/URL reales, emulador, UI |
| 7.7 | 9162189 | Reservas, documentación texto/enlace, preparativos, vínculos y costes | Node, concurrencia, emulador, UI; adjuntos remotos no incorporados; descarga de documentos de texto disponible |
| 7.8 | 40084be | Costes reales opcionales, presupuesto, cierre e intercambio acotado | Node, emulador, UI |
| 7.9 | 41d6c6d | Mapas de viaje y biblioteca, recomendaciones por país, coordenadas opcionales | Node, WebGL, móvil, errores de red |
| 7.10 | d8f95bf | Modo individual, Hoy, agenda y valoraciones, descarga HTML explícita, filtro de caché estática | Node, Firebase offline, revisión visual; mapas y archivos remotos offline no incluidos; texto de documentos seleccionados disponible |

## Auditoría integral
42/42 funciones de prueba comprobadas con cargador independiente, configuración y almacenamiento sintéticos, URL/crypto simulados. Se corrigieron ruta Hoy, rutas de edición de reservas y coordenadas históricas. No se considera una ejecución Node ni validación del navegador. La ejecución del entorno sigue desconectada. La meteorología no se integra por ahora; no se añadieron dependencias ni servicios externos de pago.

## Antes de cerrar fase 7
- Ejecutar `cd tests && npm test` con las dependencias e instalación autorizada existentes; ejecutar pruebas de aislamiento HTTP y comprobación de sintaxis/estática.
- Usar únicamente el proyecto emulador ficticio para reglas, transacciones, dos clientes, conflictos, recuperación y sincronización. No usar Firebase de producción.
- Probar previsualización aislada con datos sintéticos, móvil y escritorio, carga/errores/ausencia de datos, WebGL/offline, y los flujos principales.
- Revisar y elegir identidad visual con propietario. No publicar ni fusionar con main sin autorización.
- Registrar cualquier diferencia entre lo implementado y el alcance del plan, y actualizar el archivo de plan en ChatGPT cuando se recupere su entorno de escritura.

La fase 7 permanece **en curso**, no cerrada.

### Revisión del planificador
Añadido movimiento de varias actividades flexibles con selección ordenada, destino y vista previa, advertencias, conservación de IDs y horarios, bloqueo de compromisos fijos, control de versión y operación atómica. Guardado de jornada y reservas actualizadas coordinan la revisión del plan. Las inserciones de clientes anteriores o cambios directos ajenos a la revisión no están plenamente cubiertos; falta emulador real. El orden manual se aplica dentro de la misma hora (o actividades sin hora), no altera las horas ni las reservas.

### Revisión offline y seguridad
La copia HTML incluye opcionalmente los documentos de texto elegidos uno a uno (referencias a enlaces no descargan el archivo remoto), y última confirmación observada del servidor si existe. El usuario recibe una advertencia de privacidad al descargar o salir en dispositivos compartidos. Se añaden tres casos al emulador sintético; todavía no ejecutados. Todas las rutas principales tienen módulo y plantilla. No se crean acciones, servicios o infraestructura adicionales.
