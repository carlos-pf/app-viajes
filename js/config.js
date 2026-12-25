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
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

// 2) CORREOS QUE PUEDEN ENTRAR EN LA APP
//    Vuestras cuentas de Google, en minúsculas y separadas por coma.
//    Tienen que ser LOS MISMOS que pongas en el archivo firestore.rules.
export const emailsPermitidos = ['correo1@ejemplo.com', 'correo2@ejemplo.com'];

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