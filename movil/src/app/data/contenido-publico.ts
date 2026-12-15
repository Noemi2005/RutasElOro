export interface DestacadoPublico {
  readonly etiqueta: string;
  readonly titulo: string;
  readonly descripcion: string;
  readonly icono: string;
  readonly color: 'coral' | 'amarillo' | 'verde' | 'morado' | 'azul' | 'azul-claro';
}

export interface PasoViajePublico {
  readonly numero: string;
  readonly titulo: string;
  readonly descripcion: string;
  readonly color: 'azul-claro' | 'amarillo' | 'verde' | 'coral';
}

export const CONTENIDO_PUBLICO = {
  marca: {
    nombre: 'Rutas de El Oro',
    lema: 'Turismo provincial con reservas reales e itinerario sin conexión',
  },
  navegacion: {
    portada: 'Explorar rutas',
    ingresar: 'Iniciar sesión',
    registrar: 'Crear cuenta',
  },
  portada: {
    lineaSuperior: 'Provincia de El Oro, Ecuador',
    tituloInicio: 'Descubre El Oro',
    tituloCursiva: 'paso a paso',
    subtitulo:
      'Explora manglares, cascadas, patrimonio minero y playas en una guía diseñada para planificar salidas guiadas sin perder datos aunque te quedes sin señal.',
    ctaPrincipal: 'Iniciar sesión',
    ctaSecundario: 'Crear cuenta de visitante',
    etiquetaVisual: 'De la costa de Jambelí al altiplano de Zaruma y Piñas',
    destacadosEncabezado: {
      lineaSuperior: 'Lo que puedes hacer',
      tituloInicio: 'Viaja con',
      tituloCursiva: 'confianza',
      apoyo: 'Cada ruta combina información verificada por operadores locales, cupos reales y respaldo sin conexión.',
    },
    destacados: [
      {
        etiqueta: 'Costa y manglar',
        titulo: 'Isla Jambelí y archipiélagos',
        descripcion: 'Consulta horarios de salida, ubicación exacta en mapa y reseñas verificadas antes de embarcar.',
        icono: 'compass-outline',
        color: 'azul-claro',
      },
      {
        etiqueta: 'Patrimonio y café',
        titulo: 'Zaruma y Piñas',
        descripcion: 'Guarda destinos en tu itinerario personal para consultarlos aunque subas a zonas sin cobertura.',
        icono: 'map-outline',
        color: 'amarillo',
      },
      {
        etiqueta: 'Naturaleza viva',
        titulo: 'Bosque Petrificado de Puyango',
        descripcion: 'Reserva salidas guiadas con cupos actualizados al instante y sin riesgo de sobreventa.',
        icono: 'sparkles-outline',
        color: 'verde',
      },
      {
        etiqueta: 'Reseñas reales',
        titulo: 'Comparte tu experiencia',
        descripcion: 'Escribe reseñas incluso sin conexión; la app las guarda y sincroniza en cuanto recuperes red.',
        icono: 'star-outline',
        color: 'coral',
      },
    ] as readonly DestacadoPublico[],
    pasosEncabezado: {
      lineaSuperior: 'Cómo funciona',
      tituloInicio: 'Tu recorrido en',
      tituloCursiva: 'tres momentos',
      apoyo: 'Un flujo pensado para visitantes, operadores turísticos y administración provincial.',
    },
    pasos: [
      {
        numero: '01',
        titulo: 'Explora por cantón y categoría',
        descripcion:
          'Filtra destinos publicados en Machala, Zaruma, Piñas, Santa Rosa, Pasaje, Arenillas o Huaquillas.',
        color: 'azul-claro',
      },
      {
        numero: '02',
        titulo: 'Guarda tu itinerario offline',
        descripcion: 'Ordena tus visitas y conserva fechas tentativas en tu dispositivo aunque salgas de cobertura.',
        color: 'amarillo',
      },
      {
        numero: '03',
        titulo: 'Reserva salidas verificadas',
        descripcion: 'Confirma tu cupo en línea con respaldo atómico, cancela a tiempo o evalúa la ruta tras asistir.',
        color: 'verde',
      },
    ] as readonly PasoViajePublico[],
    cierre: {
      tituloInicio: '¿Listo para tu próxima',
      tituloCursiva: 'aventura',
      tituloFin: 'en El Oro?',
      descripcion: 'Ingresa con tu cuenta o regístrate como visitante en menos de un minuto.',
      boton: 'Ir a iniciar sesión',
    },
  },
  login: {
    lineaSuperior: 'Bienvenido de vuelta',
    tituloInicio: 'Iniciar',
    tituloCursiva: 'Sesión',
    subtitulo: 'Explora destinos turísticos de El Oro, reserva salidas guiadas y consulta tu itinerario sin conexión.',
    enlacePortada: 'Ver presentación de Rutas de El Oro',
    etiquetaCorreo: 'Correo electrónico',
    placeholderCorreo: 'visitante@gmail.com',
    errorCorreo: 'Ingresa un correo electrónico válido.',
    etiquetaClave: 'Contraseña',
    placeholderClave: 'Ingresa tu contraseña',
    errorClave: 'La contraseña es obligatoria (mínimo 4 caracteres).',
    verClave: 'Mostrar contraseña',
    ocultarClave: 'Ocultar contraseña',
    botonEnviar: 'Iniciar Sesión',
    botonEnviando: 'Ingresando...',
    pieTexto: '¿No tienes cuenta?',
    pieEnlace: 'Regístrate',
    errorGenerico: 'No se pudo iniciar sesión. Verifica tus credenciales.',
    tarjetaLateral: {
      etiqueta: 'Ruta segura',
      titulo: 'Tu itinerario viaja contigo',
      descripcion: 'Accede a tus reservas confirmadas, guarda rutas sin red y sincroniza reseñas al reconectarte.',
    },
  },
  registro: {
    lineaSuperior: 'Únete como visitante',
    tituloInicio: 'Crear',
    tituloCursiva: 'Cuenta',
    subtitulo: 'Regístrate para reservar salidas guiadas y guardar tu itinerario personal por la provincia de El Oro.',
    volverLogin: 'Volver a iniciar sesión',
    etiquetaNombre: 'Nombre completo',
    placeholderNombre: 'Ej. María López',
    errorNombre: 'Ingresa tu nombre (mínimo 2 caracteres).',
    etiquetaCorreo: 'Correo electrónico',
    placeholderCorreo: 'correo@ejemplo.com',
    errorCorreo: 'Ingresa un correo válido.',
    etiquetaClave: 'Contraseña',
    placeholderClave: 'Mínimo 4 caracteres',
    ayudaClave: 'Usa al menos 4 caracteres para proteger tu cuenta.',
    errorClave: 'La contraseña debe tener al menos 4 caracteres.',
    botonEnviar: 'Crear Cuenta',
    botonEnviando: 'Creando cuenta...',
    pieTexto: '¿Ya tienes cuenta?',
    pieEnlace: 'Inicia Sesión',
    errorGenerico: 'No se pudo completar el registro.',
  },
} as const;
