# Instrucciones de trabajo — App de Viajes

## Contexto
Aplicación web estática/PWA para organizar viajes compartidos; repositorio `carlos-pf/app-viajes`.
Comunicar en castellano, con pasos claros, explicando decisiones y limitaciones.

## Antes de cambiar
- Leer README.md, SETUP.md, este archivo y la documentación pertinente.
- Identificar la rama y el estado del repositorio; revisar el código y las convenciones existentes.
- Cambios pequeños, mantenibles y comprobables; no introducir dependencias de ejecución sin justificar.
- Mantener la interfaz coherente, accesible y adaptable; considerar carga, error y ausencia de datos.
- No eliminar funciones ni refactorizar fuera del alcance sin acordarlo.

## Firebase y datos
- Revisar reglas **publicadas** y las versionadas: no asumir que coinciden.
- Revisar autenticación, permisos, consultas, índices, costes, compatibilidad y migraciones.
- No debilitar la seguridad para resolver errores; no modificar ni borrar datos reales sin autorización.
- No publicar correos, UID reales, claves privadas, tokens, exportaciones de viajes ni otros datos personales.
- No usar producción para pruebas; usar datos sintéticos y un proyecto de emulador con prefijo demo-.
- No desplegar reglas, infraestructura ni cambiar el plan de facturación sin autorización específica.

## Git y verificación
- No hacer push, merge, cambios remotos ni despliegues sin autorización expresa; trabajar en rama independiente cuando se autorice.
- No modificar main sin permiso; GitHub Pages puede publicar automáticamente.
- Ejecutar las comprobaciones pertinentes de docs/PRUEBAS.md; distinguir pruebas ejecutadas de las pendientes.
- Dar resumen de archivos, cambios, verificación, riesgos y pasos manuales; documentar cambios relevantes.
- Mantener la arquitectura sencilla: HTML, CSS y módulos JS; las herramientas de pruebas son solo de desarrollo.
