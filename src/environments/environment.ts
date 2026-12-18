// Entorno de desarrollo (`ng serve`, `ng test`): apunta al backend local.
// El build de producción reemplaza este archivo por environment.prod.ts (ver angular.json).
// No apuntar aquí a la API de producción: las pruebas locales escribirían datos reales.
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
};
