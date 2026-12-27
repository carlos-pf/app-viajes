# Feedback ronda 1 — avance de implementación

Decisiones confirmadas el 27-12-2026: lema «El mundo empieza aquí.»; nomenclatura Por descubrir, Recuerdos y Ajustes; identidad Natural y editorial, Lora y Manrope. Reparación de Logística autorizada y publicada en `main` (commit `e6c216f`). El resto se desarrolla de forma independiente, sin desplegarlo en GitHub Pages hasta autorización.

## Primer incremento (R1-B, R1-C y parte de R1-D)

- Acceso: lema fijo; portada a pantalla completa con fotografía existente y saludo por la cuenta autenticada, enlaces a Viajes, Por descubrir, Biblioteca, Recuerdos y Ajustes; viaje en curso y próximo destacados. Animación breve de entrada y transición de fotografía, con reducción de movimiento.
- Navegación interna: Viajes, Biblioteca, Recuerdos y Ajustes; marca para regresar a portada; sin navegación global en acceso/portada. Se mantiene la ruta histórica `#/mapa`.
- Ajustes: cuenta actual, cierre de sesión protegido, guía de seis pasos de las funcionalidades actuales y preferencia local de movimiento reducido. No se añade nueva configuración de backend.
- Viajes: vistas de en curso, planeados y pasados (los pasados ordenados por fecha de fin descendente); cancelados conservados; enlace independiente a destinos por descubrir, con contador, vista vacía y creación a través del formulario existente. Se usa el modelo de clasificación actual, sin migración ni reescritura de viajes. Recuerdos distingue además países con viajes en curso; si un país ya se visitó, conserva la prioridad de visitado.
- Service worker: revisión de caché para la nueva interfaz. Sin cambios en los endpoints ni permisos.
- Verificación: consultar `docs/PRUEBAS.md`. Pendiente comprobación visual real.

## Siguiente incremento

R1-D/E: galería automática de fotografías locales por región y país, criterio de asignación, modelo de fechas aproximadas/estados, formularios de alta/edición y países. Hasta implementar estos cambios se preservan el selector de estado, las reglas de clasificación, las portadas históricas y los destinos sin fechas existentes. El acceso al plan de hoy sigue operativo hasta la reorganización de General/Día a día en R1-F.
R1-F/G/H/I: agrupar con las próximas rondas de feedback para no rehacer el planificador, las fichas, costes y flujos de IA. Mantener garantías de privacidad y protección de reservas; mapa por direcciones y servicios externos sujetos a evaluación antes de contrataciones o envío de datos.
