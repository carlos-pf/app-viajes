// =====================================================================
//  ARCHIVO DE CONFIGURACIÓN: es el único que tienes que editar tú.
//  Instrucciones paso a paso en SETUP.md, parte 3.
//
//  Reglas para no romper nada:
//   - Cambia solo el texto que va ENTRE las comillas simples ' '.
//   - No borres las comillas, las comas ni las llaves { }.
//   - Las líneas que empiezan por // son explicaciones y no hacen nada.
// =====================================================================

// 1) DATOS DE CONEXIÓN CON FIREBASE
//    Cópialos de Firebase: rueda dentada > Configuración del proyecto >
//    General > Tus apps > viajes-web (SETUP.md, paso 2.5).
//    Si los dejas vacíos, la app funciona en "modo local": cada móvil
//    guarda sus propios datos y no se comparten.
//    No son contraseñas: es normal que se vean en una web pública.
export const firebaseConfig = {
  apiKey: "AIzaSyCVX1DbyD8GXAIo-ly4Iv8oDwdZp7gsfEw",
  authDomain: "viajes-pareja-cp.firebaseapp.com",
  projectId: "viajes-pareja-cp",
  storageBucket: "viajes-pareja-cp.firebasestorage.app",
  messagingSenderId: "437745430369",
  appId: "1:437745430369:web:6f700c3666949635bf9f20",
};

// 2) CORREOS QUE PUEDEN ENTRAR EN LA APP
//    Vuestras cuentas de Google, en minúsculas y separadas por coma.
//    Tienen que ser LOS MISMOS que pongas en el archivo firestore.rules.
export const emailsPermitidos = ['carlospintor1997@gmail.com', 'javier.baron.fernandez90@gmail.com'];

// ---------------------------------------------------------------------
//  A partir de aquí no hace falta tocar nada.
// ---------------------------------------------------------------------

export function firebaseConfigurado() {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

export const FRANJAS = ['mañana', 'mediodía', 'tarde', 'noche'];

export const TIPOS = ['actividad', 'comida', 'transporte', 'alojamiento', 'coche', 'otro'];

export const ESTADOS_IDEA = 'idea';
export const ESTADOS_PLAN = ['planificado', 'reservado', 'hecho', 'descartado'];

export const STORAGE_KEY = 'viajes-app-v1';
export const THEME_KEY = 'viajes-theme';