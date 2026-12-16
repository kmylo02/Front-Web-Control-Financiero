/**
 * Textos de /legal/terminos y /legal/privacidad (DESIGN_HANDOFF §5.2).
 *
 * TODO(legal): es un BORRADOR. Antes de publicar: reemplazar cada [CORCHETE] con los datos
 * reales (razón social, NIT, ciudad, correos, proveedores, plazo de borrado), pasar por
 * revisión legal y poner DRAFT = false. Al publicar una versión nueva, cambiar también
 * CURRENT_TERMS_VERSION / CURRENT_PRIVACY_VERSION en backend/src/legal/legal-versions.ts
 * para que todos los usuarios deban aceptarla de nuevo.
 */
export const LEGAL_DRAFT = true;

export type LegalDocId = 'terminos' | 'privacidad';

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface LegalDoc {
  id: LegalDocId;
  /** Texto de la pestaña y del enlace. */
  label: string;
  title: string;
  sections: LegalSection[];
}

export const LEGAL_VERSION_LINE = 'Versión 1.0 · Vigente desde el [FECHA DE PUBLICACIÓN]';

export const LEGAL_DOCS: Record<LegalDocId, LegalDoc> = {
  terminos: {
    id: 'terminos',
    label: 'Términos y condiciones',
    title: 'Términos y condiciones',
    sections: [
      {
        heading: '1. Aceptación',
        paragraphs: [
          'Estos términos regulan el uso de Control Financiero (la "aplicación"), ofrecida por [RAZÓN SOCIAL O NOMBRE DEL TITULAR], identificado con [NIT / C.C.], con domicilio en [CIUDAD], Colombia. Al crear una cuenta y marcar la casilla de aceptación, declaras que los leíste y los aceptas. Si no estás de acuerdo, no uses la aplicación.',
        ],
      },
      {
        heading: '2. Qué es y qué no es la aplicación',
        paragraphs: [
          'Control Financiero es una herramienta para que registres y organices tus propios ingresos, gastos, pagos programados y presupuestos.',
        ],
        bullets: [
          'No es un banco ni una entidad financiera, y no mueve, guarda ni transfiere dinero.',
          'No se conecta a tus cuentas bancarias: la información la ingresas tú.',
          'No ofrece asesoría financiera, tributaria ni legal. Los totales, saldos y reportes son cálculos informativos basados en los datos que registras.',
        ],
      },
      {
        heading: '3. Tu cuenta',
        bullets: [
          'Debes ser mayor de 18 años y dar información verdadera.',
          'Eres responsable de mantener tu contraseña en secreto y de la actividad que ocurra en tu cuenta. Si sospechas un acceso no autorizado, cambia tu contraseña y escríbenos.',
          'Puedes recuperar el acceso con el enlace que enviamos a tu correo registrado.',
        ],
      },
      {
        heading: '4. Uso permitido',
        paragraphs: [
          'Puedes usar la aplicación para fines personales y legales. No está permitido: intentar acceder a cuentas o datos de otras personas, afectar el funcionamiento del servicio, usarlo para actividades ilícitas, ni copiar o revender la aplicación.',
        ],
      },
      {
        heading: '5. Tu información',
        paragraphs: [
          'Los datos que registras son tuyos. Nos das permiso limitado para guardarlos y procesarlos con el único fin de prestarte el servicio. El tratamiento de tus datos personales se rige por la Política de privacidad.',
        ],
      },
      {
        heading: '6. Disponibilidad y cambios del servicio',
        paragraphs: [
          'Trabajamos para que la aplicación esté disponible, pero puede haber interrupciones por mantenimiento o fallas. Podemos mejorar, cambiar o retirar funciones; si un cambio afecta de forma importante tu uso, te avisaremos con anticipación razonable.',
        ],
      },
      {
        heading: '7. Responsabilidad',
        paragraphs: [
          'La aplicación se ofrece "tal como está". No somos responsables por decisiones que tomes con base en los cálculos de la aplicación, ni por errores derivados de información mal registrada. Nada en estos términos limita los derechos que te reconoce la Ley 1480 de 2011 (Estatuto del Consumidor) cuando sea aplicable.',
        ],
      },
      {
        heading: '8. Cancelación y eliminación de la cuenta',
        paragraphs: [
          'Puedes eliminar tu cuenta cuando quieras desde la configuración o escribiendo a [CORREO DE CONTACTO]. Antes podrás descargar tu información. Podemos suspender cuentas que incumplan estos términos, avisándote el motivo.',
        ],
      },
      {
        heading: '9. Cambios a estos términos',
        paragraphs: [
          'Si modificamos estos términos publicaremos la nueva versión con su fecha y, cuando el cambio sea importante, te pediremos aceptarla de nuevo al ingresar. Guardamos qué versión aceptaste y cuándo.',
        ],
      },
      {
        heading: '10. Ley aplicable y contacto',
        paragraphs: [
          'Estos términos se rigen por las leyes de la República de Colombia. Para cualquier duda escríbenos a [CORREO DE CONTACTO].',
        ],
      },
    ],
  },
  privacidad: {
    id: 'privacidad',
    label: 'Política de privacidad',
    title: 'Política de privacidad',
    sections: [
      {
        heading: '1. Responsable del tratamiento',
        paragraphs: [
          '[RAZÓN SOCIAL O NOMBRE DEL TITULAR], [NIT / C.C.], domicilio en [CIUDAD], Colombia. Correo para temas de datos personales: [CORREO DE DATOS PERSONALES]. Esta política se expide conforme a la Ley 1581 de 2012 y el Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015).',
        ],
      },
      {
        heading: '2. Datos que tratamos',
        bullets: [
          'De identificación y acceso: nombre, correo electrónico y contraseña (guardada cifrada; nadie del equipo puede verla).',
          'Financieros que tú registras: ingresos, gastos, pagos programados, presupuestos y categorías.',
          'Técnicos: fecha y hora de acceso, dirección IP, tipo de dispositivo y navegador, y preferencias como el tema claro u oscuro.',
          'No te pedimos datos sensibles (como salud, origen étnico u orientación política) ni números de tarjetas o cuentas bancarias.',
        ],
      },
      {
        heading: '3. Para qué los usamos',
        bullets: [
          'Crear y proteger tu cuenta, y permitirte recuperar el acceso.',
          'Guardar tu información y mostrarte totales, alertas y reportes.',
          'Enviarte notificaciones que tú configuras (por ejemplo, pagos próximos a vencer).',
          'Atender tus solicitudes y avisarte cambios importantes del servicio.',
          'Mejorar la aplicación con estadísticas agregadas que no te identifican.',
          'No vendemos ni alquilamos tus datos, ni los usamos para publicidad de terceros.',
        ],
      },
      {
        heading: '4. Autorización',
        paragraphs: [
          'Al aceptar esta política en el registro nos autorizas a tratar tus datos para las finalidades anteriores. Guardamos prueba de esa autorización (versión, fecha y dirección IP).',
        ],
      },
      {
        heading: '5. Tus derechos',
        paragraphs: [
          'Como titular puedes: conocer, actualizar y rectificar tus datos; pedir prueba de la autorización; saber cómo los usamos; revocar la autorización o pedir que los eliminemos cuando no exista un deber legal de conservarlos; acceder a ellos gratis; y presentar quejas ante la Superintendencia de Industria y Comercio después de agotar el trámite con nosotros.',
        ],
      },
      {
        heading: '6. Cómo ejercerlos',
        paragraphs: [
          'Escribe a [CORREO DE DATOS PERSONALES] indicando tu nombre, correo de la cuenta y tu solicitud. Respondemos consultas en máximo 10 días hábiles (prorrogables 5 días más, avisándote) y reclamos en máximo 15 días hábiles (prorrogables 8 días más, avisándote).',
        ],
      },
      {
        heading: '7. Seguridad',
        paragraphs: [
          'Usamos conexión cifrada (HTTPS), contraseñas guardadas con algoritmos de cifrado de un solo sentido, acceso restringido a la información y copias de seguridad. Ningún sistema es infalible; si ocurre un incidente que afecte tus datos te avisaremos y lo informaremos a la autoridad cuando corresponda.',
        ],
      },
      {
        heading: '8. Proveedores y transferencias',
        paragraphs: [
          'Usamos proveedores de alojamiento y envío de correo que pueden tener servidores fuera de Colombia: [LISTA DE PROVEEDORES Y PAÍSES]. Solo reciben lo necesario para prestar su servicio y se obligan a protegerlo.',
        ],
      },
      {
        heading: '9. Cuánto tiempo los guardamos',
        paragraphs: [
          'Mientras tu cuenta esté activa. Si la eliminas, borramos tus datos en un plazo máximo de [NÚMERO] días, salvo lo que la ley nos obligue a conservar.',
        ],
      },
      {
        heading: '10. Cookies y almacenamiento local',
        paragraphs: [
          'Usamos almacenamiento del navegador solo para mantener tu sesión y recordar preferencias. No usamos cookies de publicidad.',
        ],
      },
      {
        heading: '11. Cambios a esta política',
        paragraphs: [
          'Publicaremos cualquier cambio con su fecha. Si cambia la finalidad del tratamiento, te pediremos una nueva autorización.',
        ],
      },
    ],
  },
};

export const LEGAL_DOC_LIST: LegalDoc[] = [LEGAL_DOCS.terminos, LEGAL_DOCS.privacidad];

export function isLegalDocId(value: unknown): value is LegalDocId {
  return value === 'terminos' || value === 'privacidad';
}
