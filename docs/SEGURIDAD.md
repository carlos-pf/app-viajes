# Seguridad y sincronización de reglas

## Estado
En producción, las reglas publicadas requieren autenticación y permiten leer/escribir viajes y elementos a dos correos autorizados. firestore.rules en la raíz es una plantilla con correos de ejemplo, no una copia operativa. js/config.js contiene la lista de correo del cliente: el filtro cliente no sustituye las reglas. Las direcciones ya expuestas requieren una tarea de privacidad aparte (incluido historial y documentación); no añadir datos personales a esta rama.

## Propuesta no desplegada
security/firestore.uid.rules conserva exactamente las rutas y operaciones autorizadas para los dos miembros, pero comprueba el UID de Authentication y que el correo esté verificado. Solo contiene dos identificadores ficticios de prueba. No copiar a producción tal cual: bloquearía a ambos usuarios reales. No reemplaza firestore.rules raíz. firebase.emulator.json es configuración exclusiva de pruebas, no de producción.
El UID no es una credencial, pero evitamos publicar identificadores reales asociados a personas. La futura configuración real se debe preparar privadamente a partir de Authentication > Usuarios.

## Antes de desplegar (requiere otra autorización)
1. Confirmar los dos UID reales y verificar los tokens de Google (email_verified == true); revisar que cuentas y reglas publicadas sigan coincidiendo. Guardar una copia privada de las reglas activas para rollback.
2. Ejecutar pruebas de emulador con identificadores sintéticos. Probar los casos de ambos miembros, usuario ajeno y sin sesión. Confirmar que no hay otros consumidores de las rutas.
3. Preparar en un entorno privado una copia de la propuesta con ambos UID reales, nunca commitear dicha copia. Verificar los resultados de la zona de pruebas de Firebase antes de publicar; no cambiar datos de producción.
4. Si se autoriza el despliegue, confirmar acceso de las dos cuentas y ausencia de cambios en datos. Si una cuenta queda bloqueada, restaurar la versión activa anterior, no abrir reglas a todos.
5. En una tarea aparte, retirar lista de correos de la interfaz y reemplazar el control por comprobación de autorización compatible; revisar exposición histórica. No activar acceso nuevo desde el cliente sin reglas aplicadas.

## Límites
Las reglas no validan esquema ni distinguen roles: los miembros pueden borrar documentos como antes. Los SDK administrativos/IAM no se rigen por estas reglas. No hay migración, índices nuevos ni lecturas extra del servidor por el cambio de condición. La protección de eliminación completa no reemplaza copias de seguridad.
