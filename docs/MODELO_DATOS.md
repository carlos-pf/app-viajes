# Modelo de datos de Firestore

Descripción obtenida de js/datos.js, js/importar.js, js/calculos.js y una inspección limitada de los campos en consola. No es un contrato de validación exhaustivo.

## Colecciones
- viajes/{viajeId}: nombre, fechaInicio, fechaFin (strings ISO YYYY-MM-DD o ausentes/nulos según tipo de viaje), viajeros (número), moneda, estado, tipo, portada, paises (array), etapas (array de mapas con id, nombre, fechas, color, resumen y país), notas y notasDia (mapas), actualizado (string ISO).
- viajes/{viajeId}/elementos/{elementoId}: id, tipo, estado, etapaId, fecha, fechaFin, franja, hora, horaFin, titulo, descripcion, ubicacion, categoria, notas, coste, costeReal, unidadCoste, reserva, enlaces (array), y metadatos opcionales de transporte/reservas. Los datos pueden tener campos ausentes o nulos.

## Operaciones
- listViajes: lectura de la colección completa y ordenación en cliente por fechaInicio descendente y nombre; incluye viajes sin fecha.
- getViaje / getElementos: documento individual y subcolección.
- subscribeViajeFirebase: dos listeners, uno por documento y otro por elementos; cancelar al salir de la vista.
- saveViaje/saveElemento: setDoc con merge; actualizado se escribe como fecha ISO del dispositivo.
- crearViajeCompleto y saveElementosBatch usan lotes de hasta 450 escrituras; cada lote es atómico, pero una operación con varios lotes puede quedar incompleta. deleteViaje sigue siendo una operación en varios pasos.
- migrateLocalToFirebase copia viajes locales que no existan y omite los identificadores de ejemplos conocidos. No ejecutar contra datos reales en pruebas.

## Compatibilidad y costes
No se propone migrar ni reescribir los documentos. Las reglas UID propuestas conservan rutas y CRUD para miembros; no imponen campos obligatorios nuevos. Futura validación requerirá inventario de datos y casos de prueba para viajes sin fechas, importaciones y campos opcionales.
Las consultas actuales no necesitan índices compuestos observados. Los listeners implican lecturas; no añadir suscripciones redundantes. El uso del UID en el token evita consultas adicionales de reglas.

## Base evolutiva (bloque 7.1)
- Único dato exigido al crear un viaje: nombre. Fechas exactas, periodo aproximado, duración, países y etapas son opcionales.
- `confirmado` indica confirmación explícita. Los registros antiguos con fechas válidas conservan su cálculo anterior; una fecha por sí sola no confirma un nuevo registro. `estadoManual` puede sobrescribir la clasificación (deseo, proximo, actual, pasado, cancelado).
- Las etapas conservan identificadores estables y pueden no tener fecha. Las jornadas explícitas usan la ruta existente de elementos con `entidad: jornada`, identificador, orden, fecha opcional y etapaIds. Los lectores de actividades excluyen las jornadas. Una actividad puede quedar sin asignar.
- `versionEsquema` identifica el formato; `versionContenido` y `actualizado` permiten verificar la revisión antes de guardar una edición parcial del viaje mediante transacción. No hay migración masiva ni escritura por adaptación en lectura. Esta protección no cubre aún todas las ediciones de elementos y clientes antiguos.
- Las reglas publicadas revisadas admiten estas rutas; no se modifican. La UI de jornadas relativas, el historial y la recuperación se completarán en fases posteriores. Probar concurrencia, lotes grandes y clientes antiguos antes de publicar.

## Intercambio IA (7.5)
En `viajes/{viajeId}/elementos/ia-ticket-{uuid}` se guarda un registro técnico `entidad: intercambio`: formato, alcance, referencias autorizadas, revisiones y estado. Se excluye de las listas de actividades; la PWA anterior no conoce este discriminador, por lo que no publicar la fase sin validar transición de clientes. El archivo externo no es autoridad: al confirmar se relee el ticket, viaje y registros referenciados dentro de una transacción. Máximo 30 operaciones por propuesta, 150 referencias exportadas por tipo; no hay nuevos índices ni colecciones. El coste de lecturas depende del alcance exportado y se recomienda acotarlo. Historial registra solo campos afectados, autor de aplicación, revisión posterior y fecha; una recuperación no elimina altas sino que las retira. No se repiten altas si se reenvía exactamente la propuesta aplicada. Se rechazan conflictos y recuperación con cambios posteriores.
El protocolo permite operaciones básicas de viaje, etapa, jornada y actividad; prohíbe modificación de reservas fijas y no exporta notas/enlaces/localizadores/documentos. Los títulos y fechas siguen siendo privados y deben revisarse antes de compartir; descripción/ubicación son opt-in. Las operaciones de presupuesto, biblioteca, reservas y preparativos se añadirán mediante adaptadores de sus módulos. No hay integración automática con un proveedor IA.

## Biblioteca compartida (7.6)
Ruta reservada `viajes/__biblioteca_v1__/elementos/{id}`; padre técnico `entidad: biblioteca` sin fechas, excluido del listado y protegido contra borrado de viaje. Registros `recomendacion`, `captura` y `biblioteca-importacion`. Las reglas de miembros existentes cubren la ruta; no se han modificado. La biblioteca local de prueba no se migra automáticamente a producción. Cada copia conserva `origenRecomendacionId`, tiene ID propio y no sincroniza modificaciones. Archivar no borra el original. Importaciones de hasta 30 altas con marca SHA-256 de la selección normalizada; repetir exactamente la selección evita duplicados, otras selecciones pueden generar coincidencias avisadas. Revisiones de edición y copias usan transacciones en Firebase. Coste de lectura proporcional al número de recomendaciones; sin nuevas dependencias, índices ni archivos binarios. Pendiente validar seguridad y concurrencia con emulador y transición de clientes antiguos.

## Logística (7.7)
Nuevos discriminadores `reserva`, `documento`, `preparativo`, `logistica-importacion` bajo la ruta existente. Las reservas siguen disponibles a los lectores de actividades heredados; documentos/preparativos se separan de los costes y agenda. La reserva tiene estado de contratación y pago independiente, fechas, localizador privado, coste real opcional y referencias a actividades/jornadas/etapas. Una reserva de alojamiento genera entrada/salida de agenda en lectura (no se guardan ni cuentan como gastos); si cubre el coste de sus actividades y el importe de ese campo es conocido, el total excluye los importes de las actividades cubiertas. Un documento o preparativo puede vincularse a reservas; no se suben archivos binarios. La edición de compromisos contratados exige confirmación, no modifica proveedores. Importación de altas JSON de hasta 20 registros, revisión selectiva y marca de idempotencia; no importa localizadores ni confirma contratación/pago. No se cambian reglas ni datos anteriores. Pendiente verificar integración, permisos, concurrencia y transiciones con clientes antiguos.
