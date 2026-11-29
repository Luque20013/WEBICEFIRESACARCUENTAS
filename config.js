// ============================================================
//  CONFIGURACIÓN DE "CUENTAS ICEFIRE"
//  Sin Firebase la app funciona igual, pero guarda los datos solo en ESTE celular.
//  Para compartirla entre varios (todos ven las cuentas, el admin edita):
//  crea un proyecto de Firebase NUEVO y pega aquí sus datos (mira LEEME.md).
// ============================================================
window.CUENTAS_CONFIG = {
  // PIN para editar cuando usas la nube. CÁMBIALO. (Es una barrera simple: quien sepa programar puede verlo en el código.)
  pin: '1234',
  // Carpeta de la base de datos donde se guardan las cuentas (si la cambias, cambia también las reglas).
  rootPath: 'cuentas',
  // Datos de tu proyecto de Firebase NUEVO (Realtime Database). Déjalo vacío para usar solo este celular.
  firebase: {
    apiKey: '',
    authDomain: '',
    databaseURL: '',
    projectId: '',
    appId: ''
  }
};
