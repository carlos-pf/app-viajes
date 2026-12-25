# Guía de instalación de la app de viajes

Esta guía está pensada para hacerla **sin saber programar**. Todo se hace con el ratón, desde el navegador (Chrome o Edge), y con el Bloc de notas de Windows. No hay que instalar ningún programa.

Tiempo aproximado: **45-60 minutos** la primera vez. Solo se hace una vez.

> Las pantallas de Google y GitHub cambian de vez en cuando. Si un botón no se llama exactamente igual que aquí, busca uno con un nombre parecido en el mismo sitio. Si la web te sale en inglés, al lado de cada botón tienes también su nombre en inglés entre paréntesis.

---

## Antes de empezar: qué vamos a montar y por qué

La app tiene tres piezas. Piensa en ellas como en una tienda:

| Pieza | Qué es, en sencillo | Para qué la necesitamos |
|-------|---------------------|-------------------------|
| **La carpeta `app-viajes`** | Los "planos" de la app: unos archivos de texto que dicen cómo se ven y cómo funcionan las pantallas. | Es la app en sí. Ya está hecha y la tienes en tu ordenador. |
| **GitHub** (con su servicio **GitHub Pages**) | Un "local" en internet donde se pone la app para que se pueda abrir desde cualquier móvil con una dirección web. | Sin esto, la app solo existe en tu ordenador y el móvil no puede abrirla. Es gratis. |
| **Firebase** (de Google) | El "almacén" donde se guardan los viajes, con un "portero" que solo deja entrar a vuestras dos cuentas de Google. | Para que lo que apunta uno lo vea el otro en su móvil, y para que nadie más pueda verlo. Es gratis. |

El orden de la guía es este:

1. **Parte 1. Subir la app a internet (GitHub).** Al terminar ya podrás abrirla en el móvil, aunque los datos se guardarán solo en cada teléfono.
2. **Parte 2. Crear el almacén compartido (Firebase).**
3. **Parte 3. Conectar las dos cosas.** A partir de aquí, los dos veis los mismos viajes.
4. **Parte 4. Instalar la app en el móvil** como si fuera una aplicación más.

Al final tienes una sección de **problemas frecuentes**.

### Qué necesitas tener a mano

- Una **cuenta de Google** (Gmail) para cada uno. Son las que usaréis para entrar en la app.
- El **correo exacto** de esas dos cuentas, por ejemplo `carlos.perez@gmail.com`.
- Unos 45 minutos sin prisas.

> Recomendación: hazlo, si puedes, desde un ordenador personal y no desde el del trabajo. Son webs normales y no instalan nada, pero así separas lo personal de lo de la empresa.

---

## Parte 1. Subir la app a internet con GitHub

**Para qué sirve:** GitHub guarda los archivos de la app y, con su opción "Pages", los convierte en una página web con dirección propia (algo como `https://tunombre.github.io/app-viajes/`). Esa dirección es la que abriréis en el móvil.

### Paso 1.1. Crear una cuenta en GitHub

1. Entra en [https://github.com/signup](https://github.com/signup).
2. Escribe tu correo, una contraseña y un **nombre de usuario** (en inglés lo llaman *username*).
   - Elige uno corto y fácil, porque **formará parte de la dirección de la app**. Por ejemplo, si eliges `carlosviajes`, la app estará en `https://carlosviajes.github.io/app-viajes/`.
   - Apúntalo en un papel: lo necesitarás varias veces.
3. Sigue los pasos de verificación (un pequeño puzle y un código que te llega al correo).
4. Si te pregunta por planes de pago, elige el **gratuito** (*Free*).

### Paso 1.2. Crear el "repositorio" (la carpeta en internet)

**Qué es un repositorio:** es simplemente una carpeta dentro de GitHub donde vivirán los archivos de la app.

1. Ya dentro de GitHub, arriba a la derecha verás un botón con el símbolo **+**. Púlsalo y elige **Nuevo repositorio** (*New repository*).
   - Atajo: también puedes ir directamente a [https://github.com/new](https://github.com/new).
2. Rellena la pantalla así:
   - **Nombre del repositorio** (*Repository name*): escribe `app-viajes`, en minúsculas y con el guion.
   - **Descripción** (*Description*): opcional. Por ejemplo, "Nuestros viajes".
   - **Visibilidad**: marca **Público** (*Public*).
     - **Por qué público:** la opción gratuita de GitHub Pages solo funciona con carpetas públicas.
     - **¿Es peligroso?** No. Lo que queda público son los "planos" de la app, no vuestros viajes. Los viajes se guardarán en Firebase, protegidos con vuestras cuentas de Google.
   - **No marques** ninguna de las casillas de abajo (README, .gitignore, licencia).
3. Pulsa el botón verde **Crear repositorio** (*Create repository*), abajo del todo.

### Paso 1.3. Subir los archivos de la app

1. En la pantalla que aparece, busca el enlace **subir un archivo existente** (*uploading an existing file*). Está en una frase del tipo "...or **uploading an existing file**". Haz clic en él.
2. En tu ordenador, abre el **Explorador de archivos** (el icono de la carpeta amarilla de la barra de tareas) y ve a:
   `OneDrive - IQVIA > Desktop > Carlos - Local > 00. Personal > 02. Viajes > app-viajes`
3. **Entra dentro** de la carpeta `app-viajes`. Verás cosas como `css`, `icons`, `js`, `plantillas`, `index.html`, `SETUP.md`...
4. Selecciónalo **todo lo que hay dentro**: haz clic en un archivo cualquiera y pulsa a la vez las teclas **Ctrl** y **A**. Si no se selecciona todo, prueba **Ctrl** y **E**. También puedes pulsar los **tres puntos (...)** de la barra de arriba del Explorador y elegir **Seleccionar todo**.
   - **Importante:** arrastra **el contenido** de la carpeta, no la carpeta `app-viajes` entera. Si arrastras la carpeta, la app quedaría "un nivel más abajo" y la dirección web no funcionaría.
   - Si ves una carpeta llamada `.git` (con un punto delante), **no la arrastres**. Normalmente está oculta y no aparece.
5. **Arrastra** todo lo seleccionado hasta el recuadro de GitHub que dice "Drag files here..." y suelta.
6. Espera a que termine de cargar. Verás la lista de archivos debajo.
7. Baja hasta el final de la página. En el apartado **Commit changes** no hace falta escribir nada. Pulsa el botón verde **Confirmar cambios** (*Commit changes*).
   - **Qué es "commit":** es la forma que tiene GitHub de decir "guardar". Cada vez que subes archivos, se queda guardado un historial por si alguna vez hay que volver atrás.

Cuando termine, verás la lista de archivos de la app en GitHub: `index.html`, la carpeta `js`, etc.

### Paso 1.4. Activar GitHub Pages (convertirlo en página web)

1. Dentro de tu repositorio `app-viajes`, en la fila de pestañas de arriba (Code, Issues, Pull requests...), pulsa **Settings**, la del icono de la rueda dentada, a la derecha del todo.
2. En el menú de la **izquierda**, busca el apartado **Code and automation** y pulsa **Pages**.
3. En **Build and deployment**:
   - **Source** (origen): deja o elige **Deploy from a branch**.
   - **Branch** (rama): en el primer desplegable elige **main** y en el segundo deja **/ (root)**.
   - Pulsa **Save** (guardar).
4. Espera de **1 a 5 minutos** y recarga la página (tecla **F5**).
5. Arriba aparecerá un recuadro con el texto **Your site is live at** y una dirección como `https://carlosviajes.github.io/app-viajes/`.
   - **Apunta esa dirección.** Es la dirección de vuestra app.

### Paso 1.5. Comprobar que funciona

1. Abre esa dirección en el navegador del ordenador o del móvil.
2. Deberías ver la pantalla **"Vuestros viajes"** con un aviso amarillo: *"Firebase no configurado..."*.
3. Pulsa **Continuar en modo local**. Verás un viaje de ejemplo, **Oporto 2026**, sacado de vuestro Excel.

Ahora mismo la app ya funciona, pero **cada teléfono guarda sus propios datos** y no se comparten. Eso lo arreglamos en las partes 2 y 3.

---

## Parte 2. Crear el almacén compartido con Firebase

**Para qué sirve:** Firebase es un servicio gratuito de Google. Usaremos dos cosas suyas:

- **Authentication** (el "portero"): gestiona el botón "Entrar con Google" y comprueba quién eres.
- **Firestore Database** (el "almacén"): una especie de hoja de cálculo en internet donde se guardan los viajes, las ideas y los planes. Cuando uno cambia algo, el otro lo ve al momento.

### Paso 2.1. Crear el proyecto

1. Entra en [https://console.firebase.google.com](https://console.firebase.google.com) con **tu cuenta de Google**.
2. Pulsa **Crear un proyecto** (*Create a project*). Puede aparecer como un recuadro grande con un **+**, o como "Comenzar con un proyecto de Firebase".
3. **Nombre del proyecto:** escribe por ejemplo `viajes-pareja` y pulsa **Continuar**. Si te pide aceptar las condiciones, márcalas.
4. Si te ofrece activar el asistente de IA (Gemini), puedes decir que no y continuar.
5. **Google Analytics:** te preguntará si quieres activarlo. **Desactívalo** con el interruptor; no lo necesitamos (sirve para estadísticas de visitas).
6. Pulsa **Crear proyecto** y espera unos segundos hasta que diga que está listo. Pulsa **Continuar**.

Ahora estás en el **panel del proyecto**. A la izquierda hay un menú lateral; lo usaremos en los siguientes pasos.

### Paso 2.2. Activar el botón "Entrar con Google" (Authentication)

**Para qué sirve:** para que la app pueda pedir "entra con tu cuenta de Google" y saber si eres tú o tu pareja.

1. En el menú de la izquierda, despliega **Compilación** (*Build*). Si no lo ves, pulsa las tres rayitas de arriba a la izquierda para abrir el menú.
   - En algunas versiones nuevas el apartado se llama **Seguridad** (*Security*). Si no encuentras **Compilación**, busca **Authentication** allí.
2. Pulsa **Authentication** y después el botón **Comenzar** (*Get started*).
3. Se abre la pestaña **Método de acceso** (*Sign-in method*). En la lista de proveedores, pulsa **Google**.
4. Activa el interruptor **Habilitar** (*Enable*).
5. En **Correo electrónico de asistencia del proyecto** (*Project support email*), elige tu correo en el desplegable.
6. Pulsa **Guardar** (*Save*). Google debería aparecer ahora como **Habilitado**.

### Paso 2.3. Crear el almacén de datos (Firestore Database)

1. En el menú de la izquierda, dentro de **Compilación** (*Build*) o **Bases de datos** (*Databases*), pulsa **Firestore Database**.
2. Pulsa **Crear base de datos** (*Create database*).
3. Te hará varias preguntas seguidas:
   - **Edición** (si aparece): elige la **Standard** o la opción gratuita que salga por defecto.
   - **ID de la base de datos:** déjalo como está, `(default)`.
   - **Ubicación** (*Location*): es el país donde se guardan físicamente los datos. Elige una de Europa, por ejemplo **europe-southwest1 (Madrid)** o **eur3 (Europa)**.
     - **Ojo: la ubicación no se puede cambiar después.** Elige Europa y no le des más vueltas.
   - **Reglas de seguridad:** elige **Iniciar en modo de producción** (*Start in production mode*). Así la base de datos empieza cerrada a todo el mundo, y en el paso siguiente abrimos la puerta solo a vosotros dos.
4. Pulsa **Crear** (*Create*) y espera unos segundos.

### Paso 2.4. Poner el "portero": las reglas de seguridad

**Para qué sirve:** las reglas son una lista de "quién puede entrar". Vamos a escribir que **solo vuestros dos correos** pueden leer y escribir viajes. Cualquier otra persona, aunque conozca la dirección de la app, no podrá ver nada.

1. Dentro de **Firestore Database**, arriba verás unas pestañas: **Datos**, **Reglas**, **Índices**... Pulsa **Reglas** (*Rules*).
2. Verás un recuadro con texto. Haz clic dentro, pulsa **Ctrl+A** para seleccionarlo todo y la tecla **Supr** para borrarlo.
3. En tu ordenador, abre el archivo `firestore.rules` de la carpeta `app-viajes` con el Bloc de notas:
   - Haz **clic derecho** sobre `firestore.rules` → **Abrir con** → **Bloc de notas**. Si no aparece, pulsa **Elegir otra aplicación** y busca **Bloc de notas**.
4. En el Bloc de notas, **cambia los dos correos de ejemplo** por los vuestros:
   - Busca `'correo1@ejemplo.com'` y `'correo2@ejemplo.com'`.
   - Sustituye solo el texto de dentro de las comillas simples. Deja las comillas `'` y la coma que va entre los dos.
   - Escríbelos **en minúsculas** y exactamente como son, sin espacios.
   - Ejemplo de cómo debe quedar:
     ```text
     'carlos.perez@gmail.com',
     'nombre.pareja@gmail.com'
     ```
5. Guarda el archivo: menú **Archivo** → **Guardar**.
6. Selecciona **todo** el texto del Bloc de notas (menú **Editar** → **Seleccionar todo**), cópialo (**Ctrl+C**), vuelve a Firebase y pégalo en el recuadro de reglas (**Ctrl+V**).
7. Pulsa **Publicar** (*Publish*), arriba del recuadro.
   - Si aparece un aviso en rojo, normalmente es porque falta o sobra una comilla o una coma. Compara con el ejemplo de arriba.

### Paso 2.5. Registrar la app web y copiar sus "datos de conexión"

**Para qué sirve:** Firebase te da unos datos (una especie de "dirección y número de cliente") que la app necesita para saber a qué almacén conectarse.

> Estos datos **no son contraseñas**. Es normal que se vean en una web pública. Lo que protege vuestros viajes son las reglas del paso anterior, no estos datos.

1. Arriba a la izquierda, junto a **Descripción general del proyecto** (*Project overview*), hay un icono de **rueda dentada**. Púlsalo y elige **Configuración del proyecto** (*Project settings*).
2. Estás en la pestaña **General**. Baja hasta el apartado **Tus apps** (*Your apps*).
3. Verás varios iconos redondos (iOS, Android, Web...). Pulsa el que tiene el símbolo **`</>`**, que es "Web".
4. **Sobrenombre de la app** (*App nickname*): escribe `viajes-web`.
   - **No marques** la casilla de **Firebase Hosting**: no la necesitamos, porque la app ya está en GitHub.
5. Pulsa **Registrar app** (*Register app*).
6. Aparecerá un bloque de código. Lo que nos interesa es esta parte:
   ```text
   const firebaseConfig = {
     apiKey: "AIzaSy...",
     authDomain: "viajes-pareja.firebaseapp.com",
     projectId: "viajes-pareja",
     storageBucket: "viajes-pareja.firebasestorage.app",
     messagingSenderId: "1234567890",
     appId: "1:1234567890:web:abcdef123456"
   };
   ```
   **Déjalo abierto** en esta pestaña del navegador; lo copiaremos en la parte 3.
   - Si cierras la pestaña sin querer, puedes volver a verlo en **Configuración del proyecto → General → Tus apps → viajes-web**.
7. Pulsa **Ir a la consola** (*Continue to console*).

### Paso 2.6. Dar permiso a la dirección de la app

**Para qué sirve:** por seguridad, Google solo deja usar el botón "Entrar con Google" desde direcciones web que tú autorices. Hay que decirle que la dirección de GitHub es de confianza.

1. En el menú de la izquierda, vuelve a **Authentication**.
2. Arriba, pulsa la pestaña **Configuración** (*Settings*).
3. En el menú que aparece dentro de esa pestaña, pulsa **Dominios autorizados** (*Authorized domains*).
4. Pulsa **Agregar dominio** (*Add domain*).
5. Escribe **solo** tu parte de GitHub, **sin** `https://` y **sin** `/app-viajes`. Por ejemplo:
   ```text
   carlosviajes.github.io
   ```
6. Pulsa **Agregar** (*Add*).

---

## Parte 3. Conectar la app con Firebase

**Para qué sirve:** ahora la app tiene que saber a qué almacén conectarse y quién puede entrar. Eso se escribe en un solo archivo: `js/config.js`.

### Paso 3.1. Editar `config.js` en tu ordenador

1. En el Explorador de archivos, entra en `app-viajes`, luego en la carpeta `js`.
2. Haz **clic derecho** sobre `config.js` → **Abrir con** → **Bloc de notas**.
3. Verás algo así al principio:
   ```text
   export const firebaseConfig = {
     apiKey: '',
     authDomain: '',
     projectId: '',
     storageBucket: '',
     messagingSenderId: '',
     appId: '',
   };
   ```
4. Rellena **cada línea** con el valor que te dio Firebase en el paso 2.5. Copia el texto que hay **entre las comillas** en Firebase y pégalo **entre las dos comillas simples** `''` de cada línea. Debe quedar así (con tus valores):
   ```text
   export const firebaseConfig = {
     apiKey: 'AIzaSy...',
     authDomain: 'viajes-pareja.firebaseapp.com',
     projectId: 'viajes-pareja',
     storageBucket: 'viajes-pareja.firebasestorage.app',
     messagingSenderId: '1234567890',
     appId: '1:1234567890:web:abcdef123456',
   };
   ```
   - No borres las comillas ni la coma del final de cada línea.
   - Copia los valores enteros: son largos y es fácil dejarse un trozo.
5. Un poco más abajo está la línea de los **correos permitidos**:
   ```text
   export const emailsPermitidos = ['correo1@ejemplo.com', 'correo2@ejemplo.com'];
   ```
   Cambia los dos correos por los vuestros, **los mismos y escritos igual** que en el paso 2.4. Por ejemplo:
   ```text
   export const emailsPermitidos = ['carlos.perez@gmail.com', 'nombre.pareja@gmail.com'];
   ```
6. Guarda (menú **Archivo** → **Guardar**) y cierra el Bloc de notas.

**Por qué hay correos en dos sitios:** en `firestore.rules` (paso 2.4) es el portero del almacén, y es lo que de verdad protege los datos. En `config.js` sirve para que la app te avise con un mensaje claro si entras con una cuenta que no está en la lista. Los dos tienen que coincidir.

### Paso 3.2. Subir el `config.js` actualizado a GitHub

1. Entra en GitHub, en tu repositorio `app-viajes`.
2. Pulsa la carpeta **js** de la lista de archivos.
3. Arriba a la derecha, pulsa **Add file** → **Upload files**.
4. Arrastra tu archivo `config.js` (el de la carpeta `js` de tu ordenador) al recuadro.
   - GitHub sustituirá el antiguo por el nuevo porque tienen el mismo nombre.
5. Pulsa **Commit changes**.
6. Espera **1 o 2 minutos**: GitHub tarda un poco en publicar los cambios.

### Paso 3.3. Probar el acceso

1. Abre la dirección de la app (la del paso 1.4).
   - Si ya la tenías abierta, recarga con **Ctrl+F5** en el ordenador. En el móvil, ciérrala y vuelve a abrirla.
2. Ahora deberías ver el botón **Entrar con Google** en lugar del aviso amarillo.
3. Púlsalo, elige tu cuenta de Google y acepta.
4. Entrarás en **Mis viajes**. Estará vacío: el viaje de ejemplo de Oporto solo existe en el modo local de prueba, a propósito.
5. Crea un viaje de prueba: **+ Nuevo viaje → Desde cero**.
6. **La prueba definitiva:** tu pareja abre la misma dirección en su móvil, entra con **su** cuenta de Google... y debería ver tu viaje de prueba. Si cualquiera de los dos cambia algo, el otro lo verá en pocos segundos.

¡Ya está montada!

---

## Parte 4. Instalar la app en el móvil

**Para qué sirve:** para tener un icono en la pantalla de inicio, como cualquier otra aplicación, y abrirla sin buscar la dirección. No pasa por la tienda de aplicaciones.

### En Android (Chrome)

1. Abre la dirección de la app en **Chrome**.
2. Entra con tu cuenta de Google al menos una vez.
3. Pulsa los **tres puntos ⋮**, arriba a la derecha.
4. Elige **Instalar aplicación** o **Añadir a pantalla de inicio**.
5. Confirma. Aparecerá el icono **Viajes** en tu pantalla.

### En iPhone (Safari)

1. Abre la dirección de la app en **Safari** (tiene que ser Safari, no Chrome).
2. Entra con tu cuenta de Google al menos una vez.
3. Pulsa el botón **Compartir**: un cuadrado con una flecha hacia arriba, abajo en el centro.
4. Baja y elige **Añadir a pantalla de inicio**.
5. Pulsa **Añadir**, arriba a la derecha.

**Sin cobertura:** la app guarda una copia de lo último que has visto. Si te quedas sin datos en un viaje, puedes seguir consultándola, y lo que cambies se enviará cuando vuelvas a tener conexión.

---

## Tareas habituales más adelante

### Añadir a otra persona (por ejemplo, un amigo que viaja con vosotros)

1. Añade su correo en `firestore.rules` (en la lista, separado por una coma) y vuelve a pegar y **Publicar** las reglas en Firebase, como en el paso 2.4.
2. Añade el mismo correo en `config.js`, en `emailsPermitidos`, y súbelo a GitHub como en el paso 3.2.

> Ojo: ahora mismo, cualquier persona de la lista ve **todos** los viajes, no solo uno.

### Actualizar la app cuando haya cambios

Si se modifica algún archivo de la app (por ejemplo, una pantalla nueva), hay que subirlo a GitHub igual que en el paso 3.2, dentro de su carpeta correspondiente (`js`, `css`...), o en la principal si es `index.html`.

- **Cuidado:** si vuelves a subir **todos** los archivos de golpe, revisa que el `config.js` que subes sea el **tuyo**, el que tiene los datos de Firebase rellenos. Si subes uno con los datos vacíos, la app volverá al modo local.

### Hacer una copia de seguridad de un viaje

Dentro del viaje: pestaña **Más** → **Exportar copia JSON**. Se descarga un archivo que puedes guardar en OneDrive.

---

## Problemas frecuentes

| Qué pasa | Por qué suele pasar | Qué hacer |
|----------|---------------------|-----------|
| La dirección de GitHub da **error 404** | Pages aún no ha terminado, o los archivos se subieron dentro de una carpeta. | Espera 5 minutos y recarga. En GitHub, comprueba que `index.html` aparece directamente en la lista principal y no dentro de una carpeta `app-viajes`. Si no, borra el repositorio y repite el paso 1.3 arrastrando **el contenido** de la carpeta. |
| Sigue saliendo el aviso **"Firebase no configurado"** | El `config.js` subido no tiene los datos, o el navegador muestra la versión antigua. | Abre `js/config.js` en GitHub y comprueba que se ven tus datos. Espera 2 minutos y recarga con **Ctrl+F5**. En el móvil, cierra la app del todo y ábrela de nuevo. |
| Al pulsar **Entrar con Google** sale un error con la palabra *unauthorized-domain* | Falta el paso 2.6. | Añade `tunombre.github.io` en **Dominios autorizados**. |
| Sale **"Correo no autorizado"** | El correo con el que entras no coincide con el de `config.js`. | Revisa que esté bien escrito, en minúsculas y sin espacios. Si tienes varias cuentas de Google, comprueba con cuál has entrado. |
| Entras, pero sale **"Error al iniciar"** o no se guarda nada (*permission-denied* o *Missing or insufficient permissions*) | Las reglas no tienen tu correo, o no se pulsó **Publicar**. | Repite el paso 2.4 y comprueba que el correo es idéntico al de tu cuenta de Google. |
| En iPhone, desde el icono de la pantalla de inicio, el botón de Google no hace nada | En iPhone, las ventanas de inicio de sesión a veces no se abren desde las apps instaladas así. | Entra una vez desde **Safari** con la dirección normal; después, el icono ya debería abrir con la sesión iniciada. |
| Tu pareja no ve los viajes que creas tú | Uno de los dos está en **modo local** (sale "Modo: Local" en Mis viajes). | Los dos debéis entrar con **Entrar con Google**. Los viajes creados en modo local no se comparten. |

---

## Anexo: probar la app en el ordenador sin subirla (opcional)

Solo es útil si quieres ver cambios antes de subirlos a GitHub. **No es necesario** para usar la app.

Hacer doble clic en `index.html` **no funciona**: por seguridad, el navegador no deja que la app lea sus propios archivos así. Hace falta un pequeño "servidor" que viene con Python, que ya está instalado en este ordenador.

1. Abre la carpeta `app-viajes` en el Explorador de archivos.
2. Haz clic en la **barra de dirección** de arriba (donde pone la ruta de la carpeta), borra lo que hay, escribe `cmd` y pulsa **Intro**. Se abre una ventana negra.
3. Escribe esto y pulsa **Intro**:
   ```text
   python -m http.server 8080
   ```
4. Abre el navegador y ve a `http://localhost:8080`.
5. Para pararlo, vuelve a la ventana negra y pulsa **Ctrl+C**, o simplemente ciérrala.

> El botón "Entrar con Google" solo funciona aquí si añades `localhost` en **Dominios autorizados** (paso 2.6). Normalmente ya viene añadido.
