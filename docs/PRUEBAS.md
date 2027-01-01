# Pruebas automáticas (solo desarrollo)

Requisitos: Node.js 24.12+ y Java 25+ para Firebase CLI 16.0.1. Las dependencias se fijan en package-lock.json. No cambiar las dependencias de ejecución de la web. Desde la raíz del repositorio:

```sh
node --test tests/unit.test.mjs tests/modelo.test.mjs
cd tests
npm ci
npm run test:rules
```

La primera orden no necesita dependencias ni conexión y prueba fechas, franjas, presupuestos e importación con datos ficticios. La orden npm ci instala únicamente herramientas de desarrollo (SDK de pruebas y CLI oficiales), no cambia las librerías de la web. El emulador puede descargar un archivo Java la primera vez; se ejecuta en 127.0.0.1:8089 con proyecto demo-app-viajes-hardening. El script exige FIRESTORE_EMULATOR_HOST local y usa únicamente la propuesta de reglas con UID ficticios, no el backend real.

Cubrir los dos miembros, tercero, sesión anónima, correo no verificado y rutas no autorizadas, con lecturas, listados y CRUD sintéticos. La ejecución elimina solo documentos del emulador de pruebas. No apuntar la app ni los tests a producción. No ejecutar firebase deploy ni firebase init contra el proyecto real.

## Resultado de la revisión inicial (26-12-2026)
- 7/7 pruebas unitarias y 7/7 pruebas de reglas superadas. La máquina de revisión tenía Java 21: se ejecutó el emulador oficial 1.19.8 en localhost con el SDK y biblioteca de pruebas fijados en la versión final. Falta repetir el comando integral con la CLI 16.0.1 y Java 25.
- npm audit: 7 hallazgos moderados en dependencias de desarrollo, ninguno alto ni crítico tras actualizar las tres dependencias directas. No usar la CLI con credenciales de producción para estas pruebas; revisar avisos al actualizar herramientas. No se auditó el SDK/CDN de la app publicada.

Pendientes fuera de estas pruebas: interfaz móvil y offline, pruebas de concurrencia, migraciones, verificación real de los tokens y configuración de seguridad ya publicada. La suite evalúa la propuesta, no certifica que producción use ese conjunto de reglas.

## Previsualización local (fase 7.0)

Desde la raíz, `python tests/test_previsualizacion.py` comprueba la copia aislada mediante HTTP en loopback y un puerto temporal: configuración Firebase vacía, claves locales específicas, ausencia de reglas/ejemplos originales/PWA, cabeceras y acceso a vistas/datos ficticios. No instala dependencias ni usa Firebase. Estas pruebas no sustituyen una revisión visual o de interacción en navegador.

## Bloques 7.1–7.3
Pruebas unitarias: 14/14 superadas (incluye las 7 previas y las 7 nuevas de fechas opcionales, estados, agrupación, jornadas y revisiones); pruebas HTTP de previsualización: 4/4 superadas. Comprobación sintáctica de JavaScript y git diff --check sin errores. No se ha ejecutado la prueba de reglas con el emulador en este incremento (falta Java 25/emulador), ni la revisión visual interactiva en el navegador (binario no disponible). No se ha conectado la app de desarrollo a los datos reales.

## Planificador (7.4)
`node --test tests/unit.test.mjs tests/modelo.test.mjs tests/planificador.test.mjs`: 17/17 pruebas superadas. Incluye combinación de jornadas relativas y días heredados, actividades sin asignar, reservas protegidas, solapamientos y alternativas excluidas del presupuesto. Sigue pendiente prueba interactiva y concurrencia de escrituras Firebase.

## Intercambio de cambios IA (7.5)
`node --test tests/unit.test.mjs tests/modelo.test.mjs tests/planificador.test.mjs tests/intercambio.test.mjs`: 20/20 superadas. Se comprueba exportación privada, ámbito, protección de reservas, versiones, vista previa, idempotencia y recuperación local sin tocar producción. Las transacciones reales, conflictos de varias sesiones, comportamiento offline y UI necesitan pruebas adicionales de emulador/navegador.

## Biblioteca (7.6)
Se añadieron dos suites Node de biblioteca, pendientes de ejecución por desconexión del entorno. Verificación independiente en JavaScript: ocho comprobaciones lógicas y cinco recorridos con almacenamiento en memoria, incluyendo simulación del identificador hash (no prueba SHA-256 real ni URL del navegador); sintaxis de cuatro módulos mediante análisis JS sin resolución de imports. No se han ejecutado aún la suite Node completa, transacciones del emulador ni revisión visual. No publicar hasta completar las pruebas.

## Logística (7.7)
Verificaciones independientes en JavaScript: ocho comprobaciones lógicas/de almacenamiento sintético (estado/pago, eventos derivados, costes vinculados, protección, separación y referencias) y dos validaciones de extracción; sintaxis de 12 módulos sin resolución de imports. Se añaden pruebas Node de integración local; todavía no ejecutadas por entorno desconectado. No se probaron transacciones remotas, SHA-256 del flujo ni navegador.

## Presupuesto (7.8)
Nueve comprobaciones independientes JavaScript superadas: cero/desconocido, cobertura, unidades, duración opcional, costes cubiertos, balance y validación de propuesta IA. Sintaxis de siete módulos comprobada sin resolver imports. Se añaden dos pruebas Node; pendientes ejecución integral y validación de UI/Firebase por desconexión del entorno.

## Mapas (7.9)
Doce comprobaciones independientes JavaScript superadas: rangos, coordenadas opcionales y borrado, combinación de filtros, exclusiones, antimeridiano, enlaces y prioridad de países (clasificación simulada). Sintaxis de once módulos comprobada sin resolver imports. Se incorporan cuatro pruebas Node; pendientes ejecución de la suite y revisión del mapa en navegador/WebGL, adaptación móvil y fallos de red. No se ha publicado ni modificado Firebase.

## Modo viaje y conexión (7.10)
Diecisiete comprobaciones independientes en JavaScript superadas: agenda, siguiente actividad, estancia, alternativas, marcas por cuenta, copia escapada, localizador voluntario, valoración y exclusión de reservas y siete comprobaciones del filtro de caché estática (sin navegador). Ocho módulos comprobados sintácticamente sin resolver imports. Cuatro pruebas Node añadidas; pendiente ejecutar suite, probar autenticación offline, transacción de valoración, descarga y Service Worker con navegador y emulador. No se toca producción ni las reglas publicadas. El HTML descargado no necesita sesión ni red; se debe descargar de forma voluntaria antes de perder conexión.

## Auditoría transversal (fase 7)
Reejecución independiente de las 37 funciones de prueba de las suites del repositorio mediante un cargador JavaScript de módulos estáticos y aserciones compatibles, con configuración ficticia, almacenamiento en memoria, URL y hash simulados. 37/37 superadas tras actualizar el enlace esperado de Hoy y añadir tres comprobaciones de integración. No equivale a ejecutar Node, su resolución de módulos real, la API URL o Web Crypto reales, ni interacción de navegador. Se comprueba que las reservas derivadas remiten a su registro original y que borrar coordenadas no restaura el valor histórico. El entorno de ejecución continúa desconectado; se verificó el fallo de conexión. Pendientes: Node, HTTP sobre la revisión actual, emulador Firestore, navegador y revisión de propietario.

## Planificador: movimiento múltiple y revisión de jornadas
41/41 funciones de prueba del repositorio superadas en el comprobador independiente con almacenamiento/configuración sintéticos, URL/hash simulados (no Node). Cuatro casos añadidos: movimiento/orden y avisos, protección de fijos y reservas vinculadas, guardado local atómico y rechazo por revisión/reenvío, actividad ya hecha fuera de «siguiente». Se debe verificar todavía la transacción real, las carreras de dos clientes, costes de lectura y la UI. En Firestore se lee el conjunto actual del plan y se relee dentro de la transacción (máximo 250 registros de planificación, 40 actividades por movimiento) más el viaje; se actualiza revisión del plan para serializar jornadas, movimientos y reservas editadas por clientes nuevos. Ediciones e inserciones ajenas no coordinadas, clientes anteriores y cambios directos de Firestore no tienen garantía plena de detección de inserciones concurrentes. No se toca producción.

## Documentación sin conexión y auditoría de rutas
42/42 funciones de prueba (excepto las del emulador) superadas con el comprobador independiente y los mismos mocks. Se verifica selección individual de documentos, exclusión de archivados, escapado de texto, inclusión del sello de última confirmación. Los 14 archivos de plantilla y módulo de las siete rutas principales existen en GitHub. Se han añadido tres pruebas al conjunto del emulador, de biblioteca/rutas permitidas, dos clientes con la misma revisión de plan y transacción denegada; solo se comprobó su sintaxis, no se ejecutaron. El comando existente `npm run test:rules` usa el proyecto local ficticio y las reglas candidatas `security/firestore.uid.rules`, NO las reglas publicadas. El test de concurrencia reproduce el patrón transaccional, no ejecuta el adaptador de Firebase del navegador. La rama no tiene ejecuciones GitHub Actions de push registradas para el commit d1eb818; no se ha creado ni activado infraestructura de CI.


## Feedback de usuario: reparación de Logística

Base publicada `a14a321`. La vista llamaba a `forEach` sobre un solo nodo en vez de sobre la colección de botones. Se reprodujo el TypeError con una prueba de integración sintética antes de aplicar el parche. Dos regresiones nuevas comprueban el enlace de los manejadores de alta y edición, incluidas reservas heredadas, documentación y preparativos. La suite Node completa pasa 44/44; el aislamiento HTTP 4/4 y la sintaxis de JavaScript sin errores. Las pruebas utilizan registros ficticios y no inicializan Firebase. Falta validar la apertura y el guardado en un navegador con datos ficticios; esta corrección no modifica reglas ni datos de Firebase.

## Ronda 1 de feedback — portada, navegación y ajustes

- Reparación de Logística publicada en main (`e6c216f`), GitHub Pages terminó satisfactoriamente (run 52139753412). 44/44 pruebas Node en la base de producción; validación Android pendiente.
- Incremento de desarrollo: `cd tests && npm test` con 50/50 pruebas; `python3 tests/test_previsualizacion.py` con 4/4 pruebas HTTP aisladas; sintaxis JS con `node --check` en los módulos y service worker. Se comprueba el perfil y saludo de cuentas sintéticas, navegación independiente, guía, preferencias locales/reducidas, destinos separados sin lecturas de elementos, cancelados conservados y estado en curso del mapamundi.
- Intento de navegador Chromium local fallido al arrancar: falta el binario real. No se verificaron renderizado, interacción Android/desktop/tableta, cartografía WebGL, fuentes remotas ni actualización de PWA. No se han ejecutado pruebas de reglas ni contra producción. Sin cambios en Firebase, su esquema o las reglas.
- Recorrido manual pendiente: abrir portada con ambas cuentas, verificar acceso a los cuatro espacios y volver con la marca, entrar a Por descubrir (incluido vacío), crear un destino sin fecha, comprobar Viajes y Recuerdos, probar guía/guardar preferencia/reabrir/cerrar sesión. En Logística, alta y edición en un viaje ficticio; revisar botones y formularios, ancho, scroll y teclado en Android.

## Ajuste de edición, exportación y plan continuo

62/62 pruebas Node (tres nuevas: separación de opciones, renderizado continuo con filtros y scroll/foco simulado, y formatos IA/deduplicación de altas), cuatro pruebas HTTP sintéticas y comprobación sintáctica de los módulos y service worker. Se preserva la suite del protocolo versionado. No se ha ejecutado un navegador Android real ni una sesión Firebase de producción; comprobar manualmente navegación por calendario, scroll del día, filtro, ambos menús y revisión de una propuesta ficticia. El ejecutable Chromium local no está instalado.

## Corrección de enlaces de actividades e ideas (30-12-2026)

La ficha y la agenda muestran todos los enlaces válidos, incluidos varios de Google Maps, con sus nombres y URL originales; «Cómo llegar» busca el lugar del registro independientemente de los enlaces guardados y se omite si duplicaría uno. El formulario tiene un apartado Enlaces con nombre opcional y URL por fila, alta, eliminación y validación visible; el guardado usa el mismo array de objetos (`etiqueta`, `url`, `clase`) y no migra documentos. Formularios de reserva y biblioteca no modificados. Se mantiene la validación HTTP(S), sin credenciales, y el escapado de texto/URL.

68/68 pruebas Node (6 regresiones de renderizado, validación, acciones del editor simulado y persistencia local de enlaces), 4/4 pruebas HTTP de previsualización aislada y sintaxis JS. Chromium local no disponible; no se ha probado Android real, Firestore ni el emulador. Comprobar abriendo una actividad con varios enlaces guardados, revisando sus botones en la ficha y añadiendo/quitando un enlace en edición. No hace falta volver a guardar los enlaces válidos para que aparezcan. Sin cambios en Firebase, reglas, datos reales o dependencias.

## Intercambio por día, enlaces y avisos de reservas (30-12-2026)

Suite de desarrollo: 74 pruebas unitarias superadas y 4 pruebas HTTP de previsualización superadas. Se verifican el ámbito de día virtual, jornadas con registros heredados, descripción/notas/enlaces, validación de URL y categorías, deduplicación, confirmación informativa de reservas, persistencia y recuperación local. La revisión de navegador no pudo ejecutarse porque el binario Chromium no está instalado. Pendiente comprobar la interacción móvil y sincronización Firebase con permisos publicados. Sin conexión a producción ni cambios de reglas.

## Importación IA independiente y corrección de vista previa (30-12-2026)

78/78 pruebas Node (cuatro regresiones nuevas) y 4/4 pruebas HTTP aisladas. Casos: JSON antiguo de nueve actividades desde otra ficha, edición posterior a exportación, confirmación sin ticket, otra propuesta con ID exterior reutilizado, selección parcial, recibo idempotente con claves reordenadas, comparación de enlaces reordenados entre lectura y confirmación, conflicto real, recuperación, reserva confirmada y validación de referencias/campos. Sintaxis de módulos JS y service worker. Pruebas exclusivamente sintéticas en memoria; no se ha ejecutado Android, navegador con Firebase real ni el emulador. Comprobar manualmente exportar una vez, pegar la propuesta en un día, revisar y confirmar; debe regresar al plan actualizado. Volver a pegar la misma propuesta debe indicar que ya se aplicó. Sin cambios en reglas ni datos reales.

## Google Maps, enlaces generales, coordenadas IA y meteorología (30-12-2026)
- Pruebas JavaScript: filtros de día, etapa, estancia, categorías, puntos agrupados, antimeridiano y validación de coordenadas; enlaces y edición parcial sin alterar reservas; intercambio IA con coordenadas; horizonte, datos nulos, deduplicación, búsqueda de localidades, alertas, iconos y configuración local. No usar credenciales reales.
- Pruebas HTTP de previsualización aislada, con Firebase deshabilitado y datos ficticios. Sintaxis JS y service worker. El servidor permite previsión y geocodificación de localidades, y Google Maps solo en ejecución explícita con `--google-demo` (para simular SDK en pruebas; no se proporciona clave ni facturación).
- Recorrido manual: abrir Resumen, seleccionar etapa y localidad, pasar de estancia a 15 días; verificar alertas/fechas y estado sin conexión. Logística, alta/edición/borrado de enlaces. Mapa, comprobar modo pendiente, filtros, editar punto, abrir ficha y verificar icono tras cambio. Surf desde ficha con coordenadas de la playa y confirmación. Probar importaciones IA. Activación Google real pendiente de clave y facturación autorizada, además de pruebas con dos cuentas reales de Firebase y móvil físico; no se modifican reglas ni datos de producción.
- Prueba de interfaz reproducible: `python scripts/servidor_prueba.py --google-demo` y, en otra terminal, `python tests/test_viajes_browser.py` (Playwright y Chromium de desarrollo; `CHROMIUM_PATH` si se usa un binario instalado). Navegador móvil simulado, servicios externos interceptados con respuestas sintéticas. No requiere instalar dependencias en la aplicación. Comprueba los flujos de Resumen, Logística, Mapa pendiente/SDK simulado, actualización reactiva y surf.

## Identidad visual 31-12-2026 (primera entrega)
- Incluir `npm --prefix tests test` (casos de inicio, cuenta, husos y DST, jornada, contexto, pins, preferencia local) y `python tests/test_previsualizacion.py` (servidor aislado).
- Prueba manual aislada: ejecutar `python scripts/servidor_prueba.py`, entrar en modo prueba, crear/cargar un viaje ficticio, volver a `#/portada`. Verificar salida por gesto y botón, contador hasta la primera actividad (incluida la mañana del día de salida), ausencia de contador sin viaje, Inicio compacto a 390 × 844, panel por gesto y botón, estados actual/planeado/sin fechas/sin viaje, rutas de acciones, lista alternativa y error de globo, movimiento reducido, persistencia de paleta tras recarga y navegación mediante teclado. Comprobar también escritorio y texto ampliado.
- No se ejecutó la parte visual interactiva: Chromium local no tiene binario instalado y el navegador remoto no alcanza el servidor aislado. No se ha comprobado WebGL, animación ni composición real a escala móvil; pendiente de validación por los propietarios tras la publicación autorizada. La textura NASA procede de una copia con origen y procesamiento documentados. No se conectó Firebase ni se cambiaron datos/reglas/facturación.

## Corrección integral de identidad (31-12-2026; pendiente de publicar)
- Cambios visuales en los 12 espacios solicitados: portada, Inicio, Viajes, Biblioteca, Recuerdos, Ajustes, Resumen, Plan, Mapa, Ideas, Logística y Costes. No se toca autenticación, datos, configuración ni reglas de Firebase.
- Identidad compartida en css/identidad.css; conservar img/portada.jpeg intacta. Las imágenes regionales existentes son ilustraciones, no fotos exactas. No se repiten en una misma lista de viajes; se usa una tarjeta neutra cuando se repite el recurso. No hay un catálogo de fotos verificadas de actividades ni de destinos exactos.
- 98 pruebas Node y 4 pruebas HTTP aisladas superadas en la preparación; repetir tras el último cambio. Añadida prueba de recorrido de 12 vistas con tamaños 320, 390 y 430 px en tests/test_identidad_browser.py; usa un viaje ficticio, red externa interceptada, comprueba desbordamiento y guarda capturas para revisión.
- Validación visual bloqueada: el ejecutable Chromium no existe en el entorno; Playwright no pudo descargarlo (HTTP 403) y el navegador remoto no accedió a 127.0.0.1. No considerar el trabajo terminado ni publicar en main hasta ejecutar la revisión visual y corregir cualquier defecto.
- Biblioteca: la suscripción consulta viajes/<id reservado>/elementos. Las reglas versionadas y el diagnóstico previo describen acceso por membresía a los elementos, pero no se ha verificado el permiso real de esa ruta publicada. Mostrar error en español con reintento sin relajar reglas ni crear datos.

### Segunda revisión visual (31-12-2026)
- Comprobadas 98 pruebas Node y 4 pruebas HTTP en copia aislada; sin tocar Firebase.
- Recorrido visual de las 12 pantallas en Chromium remoto dentro de un viewport de 390 × 844 CSS px, una copia con viajes ficticios y sin configuración Firebase. Previsión por etapa, detalle de día y Plan comprobados. El globo 3D no cargó en la copia y el mapa de Google se mantuvo desactivado; se verificaron sus estados alternativos.
- El binario Chromium local no está disponible; los scripts automatizados Playwright de navegador y el emulador de reglas no se ejecutaron. Se adaptaron los selectores de la prueba de tiempo a la nueva interfaz. No se alteraron las reglas.

### Revisión del azul petróleo y Explorar
- 101 pruebas Node (incluidos calendario civil, estimación por persona/grupo y proyección del globo); 4 pruebas HTTP de previsualización.
- Revisión visual en ancho móvil de 390 × 844 CSS px de las doce pantallas, con datos ficticios aislados: portada, Inicio, Viajes, Biblioteca, Explorar, Ajustes, Resumen, Plan, Mapa, Ideas, Logística y Costes. Revisados también tiempo por etapa y filas del día mediante desplazamiento.
- El navegador remoto no admite WebGL: se verificó la proyección 2D con textura real, etiquetas y controles, no la variante WebGL. Google Maps permanece desactivado en la copia. No se probaron datos o permisos reales de Firebase.

## Clasificación de actividades y logística (01-01-2027)
- 106 pruebas Node y 4 pruebas HTTP aisladas; sintaxis JS y comprobación de diferencias. Incluye nombres, iconos, clasificación histórica, reservas, alojamiento por etapa y compatibilidad IA.
- Revisión interactiva móvil (390 × 844 CSS px): alta ficticia de ferry y cena con reserva, aparición en Logística, alta de alojamiento desde Resumen, selector de visita guiada y generación de título. Se comprobó el formulario compacto de selecciones. Los datos se guardaron únicamente en la copia de prueba aislada.
- Sin cambios de reglas, configuración, dependencias ni datos reales. Pendiente comprobar dos cuentas reales, Android físico y las pruebas automatizadas de navegador (binario local no disponible).

## Detalle de actividad y títulos automáticos (01-01-2027)
- 110 pruebas Node, 4 comprobaciones HTTP de previsualización, sintaxis JS y diferencias. Casos nuevos: título automático/legado, descripción unificada, ficha visual sin campos vacíos, intercambio parcial de una reserva sin cambiar contratación y exportación de 200 actividades.
- Revisión interactiva en móvil simulado (390 × 844 CSS px, viaje ficticio aislado): ficha de vuelo, edición de transporte con título automático, alta de cena sin título manual y comprobación de guardado y ficha. El navegador no se conectó a Firebase. Sin migración, reglas, configuración, dependencias o datos reales modificados. Pendientes Android físico y pruebas de sincronización de cuentas.

### Revisión 2027-01-01: actividades y catálogo
- `npm --prefix tests test`: 114 pruebas superadas (110 existentes, cuatro nuevas de catálogo, nombres, normalización masiva y recuperación). Pruebas sobre memoria/local, no sobre Firestore real.
- Revisadas visualmente las 12 pantallas principales y del viaje a 390 × 844 con datos ficticios. Probado añadir una idea de restaurante, seleccionarla desde una cena y guardar; la sugerencia permanece disponible. No se modificó la portada de Lisboa.
- Propuesta de normalización privada del viaje: 176 operaciones validadas, aplicada y recuperada en memoria con comprobación de fechas, horas, importes, localizadores y reservas confirmadas. El archivo y los datos reales no forman parte del repositorio.
- No se ejecutó el navegador automatizado de Python al faltar el binario Chromium; se sustituyó por revisión interactiva. No se ejecutó el emulador Firestore por falta de dependencias instaladas ni se tocaron reglas, autenticación o datos remotos. Se requiere comprobación de sincronización por los propietarios tras publicar.
