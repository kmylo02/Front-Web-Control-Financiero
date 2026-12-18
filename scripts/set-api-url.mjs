// Genera src/environments/environment.prod.ts con la URL de la API de ESTE ambiente.
// Se ejecuta en el build de Docker (ver Dockerfile) con la variable API_URL, que cada ambiente
// de Railway (development / production) define con su propio backend.
//
// Es obligatoria a propósito: sin ella el build saldría apuntando a un backend equivocado y un
// ambiente de pruebas podría escribir datos en producción.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TARGET = fileURLToPath(
  new URL('../src/environments/environment.prod.ts', import.meta.url),
);

/** Devuelve la URL normalizada o lanza un Error con el motivo (nunca incluye credenciales). */
export function validateApiUrl(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new Error(
      'Falta API_URL (por ejemplo https://api.tu-dominio.com/api). ' +
        'Defínela como variable del servicio en Railway para este ambiente.',
    );
  }
  const value = raw.trim();

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error('API_URL no es una URL válida.');
  }

  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal)) {
    throw new Error('API_URL debe usar https:// (http:// solo para localhost).');
  }
  if (url.username || url.password) {
    throw new Error('API_URL no debe llevar usuario ni contraseña.');
  }
  if (url.search || url.hash) {
    throw new Error('API_URL no debe llevar parámetros (?…) ni fragmento (#…).');
  }
  if (url.pathname !== '/api') {
    throw new Error(
      'API_URL debe terminar en /api, sin barra final (por ejemplo https://api.tu-dominio.com/api).',
    );
  }
  return url.origin + url.pathname;
}

export function renderEnvironment(apiUrl) {
  // JSON.stringify garantiza una cadena TypeScript válida aunque el valor tuviera comillas.
  return (
    '// Generado por scripts/set-api-url.mjs durante el build (no editar a mano).\n' +
    'export const environment = {\n' +
    '  production: true,\n' +
    `  apiUrl: ${JSON.stringify(apiUrl)},\n` +
    '};\n'
  );
}

// Solo se ejecuta al llamarlo directamente (no al importarlo desde un test).
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const apiUrl = validateApiUrl(process.env.API_URL);
    writeFileSync(TARGET, renderEnvironment(apiUrl), 'utf8');
    console.log(`environment.prod.ts generado con apiUrl=${apiUrl}`);
  } catch (error) {
    console.error(`set-api-url: ${error.message}`);
    process.exit(1);
  }
}
