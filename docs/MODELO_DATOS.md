# Modelo de datos de Firestore

Descripción obtenida de js/datos.js, js/importar.js, js/calculos.js y una inspección limitada de los campos en consola. No es un contrato de validación exhaustivo.

## Colecciones
- viajes/{viajeId}: nombre, fechaInicio, fechaFin (strings ISO YYYY-MM-DD o ausentes/nulos según tipo de viaje), viajeros (número), moneda, estado, tipo, portada, paises (array), etapas (array de mapas con id, nombre, fechas, color, resumen y país), notas y notasDia (mapas), actualizado (string ISO).
- viajes/{viajeId}/elementos/{elementoId}: id, tipo, estado, etapaId, fecha, fechaFin, franja, hora, horaFin, titulo, descripcion, ubicacion, categoria, notas, coste, costeReal, unidadCoste, reserva, enlaces (array), y metadatos opcionales de transporte/reservas. Los datos pueden tener campos ausentes o nulos.

## Operaciones
- listViajes: colección viajes ordenada por fechaInicio descendente; los documentos sin ese campo no aparecen.
- getViaje / getElementos: documento individual y subcolección.
- subscribeViajeFirebase: dos listeners, uno por documento y otro por elementos; cancelar al salir de la vista.
- saveViaje/saveElemento: setDoc con merge; actualizado se escribe como fecha ISO del dispositivo.
- crearViajeCompleto, saveElementosBatch y deleteViaje contienen escrituras individuales: una interrupción puede producir un estado parcial.
- migrateLocalToFirebase copia viajes locales que no existan y omite demo-oporto. No ejecutar contra datos reales en pruebas.

## Compatibilidad y costes
No se propone migrar ni reescribir los documentos. Las reglas UID propuestas conservan rutas y CRUD para miembros; no imponen campos obligatorios nuevos. Futura validación requerirá inventario de datos y casos de prueba para viajes sin fechas, importaciones y campos opcionales.
Las consultas actuales no necesitan índices compuestos observados. Los listeners implican lecturas; no añadir suscripciones redundantes. El uso del UID en el token evita consultas adicionales de reglas.
