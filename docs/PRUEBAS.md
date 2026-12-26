# Pruebas automáticas (solo desarrollo)

Requisitos: Node.js 22+ (recomendado 24 LTS), Java 21 para Firestore Emulator. CLI fijada en 14.27.0 por compatibilidad con Java 21; la versión 16.0.1 requiere Java 25. Revisar actualizaciones de herramientas de desarrollo de forma independiente. Desde la raíz del repositorio:

```sh
node --test tests/unit.test.mjs
cd tests
npm ci
npm run test:rules
```

La primera orden no necesita dependencias ni conexión y prueba fechas, franjas, presupuestos e importación con datos ficticios. La orden npm ci instala únicamente herramientas de desarrollo (SDK de pruebas y CLI oficiales), no cambia las librerías de la web. El emulador puede descargar un archivo Java la primera vez; se ejecuta en 127.0.0.1:8089 con proyecto demo-app-viajes-hardening. El script exige FIRESTORE_EMULATOR_HOST local y usa únicamente la propuesta de reglas con UID ficticios, no el backend real.

Cubrir los dos miembros, tercero, sesión anónima, correo no verificado y rutas no autorizadas, con lecturas, listados y CRUD sintéticos. La ejecución elimina solo documentos del emulador de pruebas. No apuntar la app ni los tests a producción. No ejecutar firebase deploy ni firebase init contra el proyecto real.

Pendientes fuera de estas pruebas: interfaz móvil y offline, pruebas de concurrencia, migraciones, verificación real de los tokens y configuración de seguridad ya publicada. La suite evalúa la propuesta, no certifica que producción use ese conjunto de reglas.
