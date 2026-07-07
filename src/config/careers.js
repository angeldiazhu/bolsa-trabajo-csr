/**
 * Configuración central de las especialidades del instituto.
 *
 * Este archivo es el primero que debes editar si deseas:
 * - Cambiar el nombre de una carrera.
 * - Agregar o quitar palabras clave de búsqueda.
 * - Cambiar el texto que se muestra en las tarjetas.
 *
 * IMPORTANTE:
 * El campo "id" se usa internamente en la URL y en los filtros.
 * Ejemplo: electronica-industrial genera la ruta #especialidad-electronica-industrial
 */

export const careers = [
  {
    id: 'desarrollo-sistemas',
    name: 'Desarrollo de Sistemas de Información',
    shortName: 'Sistemas',
    icon: '💻',
    description: 'Software, soporte TI, análisis, testing, bases de datos y servicios informáticos.',
    searchQueries: [
      'programador junior',
      'soporte tecnico sistemas',
      'desarrollador software',
      'analista de sistemas'
    ],
    keywords: [
      'programador', 'desarrollador', 'software', 'sistemas', 'soporte tecnico',
      'soporte ti', 'mesa de ayuda', 'base de datos', 'frontend', 'backend', 'python', 'javascript'
    ]
  },
  {
    id: 'contabilidad',
    name: 'Contabilidad',
    shortName: 'Contabilidad',
    icon: '📊',
    description: 'Gestión contable, tributación, facturación, caja, tesorería y finanzas.',
    searchQueries: [
      'asistente contable',
      'auxiliar contable',
      'practicante contabilidad',
      'administrativo contable'
    ],
    keywords: [
      'contable', 'contabilidad', 'auxiliar contable', 'asistente contable',
      'practicante contable', 'tesoreria', 'facturacion', 'tributacion', 'sunat', 'planillas'
    ]
  },
  {
    id: 'enfermeria-tecnica',
    name: 'Enfermería Técnica',
    shortName: 'Enfermería',
    icon: '🩺',
    description: 'Atención integral, clínicas, salud ocupacional, campañas y cuidado de pacientes.',
    searchQueries: [
      'tecnico enfermeria',
      'enfermeria ocupacional',
      'asistente enfermeria',
      'salud ocupacional'
    ],
    keywords: [
      'enfermeria', 'enfermería', 'tecnico en enfermeria', 'técnico en enfermería',
      'salud ocupacional', 'clinica', 'hospital', 'pacientes', 'toma de muestras'
    ]
  },
  {
    id: 'quimica-industrial',
    name: 'Química Industrial',
    shortName: 'Química',
    icon: '⚗️',
    description: 'Laboratorio, control de calidad, análisis químico, producción y procesos industriales.',
    searchQueries: [
      'tecnico quimico',
      'analista laboratorio',
      'control calidad laboratorio',
      'quimica industrial'
    ],
    keywords: [
      'quimico', 'químico', 'laboratorio', 'analista laboratorio',
      'control de calidad', 'calidad', 'procesos industriales', 'muestreo'
    ]
  },
  {
    id: 'electricidad-industrial',
    name: 'Electricidad Industrial',
    shortName: 'Electricidad',
    icon: '⚡',
    description: 'Instalaciones eléctricas, tableros, mantenimiento eléctrico, potencia y energía.',
    searchQueries: [
      'tecnico electricista industrial',
      'electricista mantenimiento',
      'mantenimiento electrico industrial',
      'tableros electricos'
    ],
    keywords: [
      'electricista', 'electricidad', 'mantenimiento electrico', 'mantenimiento eléctrico',
      'tableros electricos', 'tableros eléctricos', 'instalaciones electricas', 'motores electricos'
    ]
  },
  {
    id: 'electronica-industrial',
    name: 'Electrónica Industrial',
    shortName: 'Electrónica',
    icon: '🤖',
    description: 'Automatización, PLC, SCADA, instrumentación, control, electrónica de potencia y robótica.',
    searchQueries: [
      'tecnico electronico industrial',
      'automatizacion industrial plc',
      'instrumentista industrial',
      'mantenimiento electronico'
    ],
    keywords: [
      'electronico', 'electrónico', 'electronica', 'electrónica', 'automatizacion',
      'automatización', 'plc', 'scada', 'hmi', 'instrumentista', 'sensores', 'variador'
    ]
  },
  {
    id: 'mecatronica-automotriz',
    name: 'Mecatrónica Automotriz',
    shortName: 'Automotriz',
    icon: '🚗',
    description: 'Diagnóstico vehicular, mantenimiento automotriz, electrónica automotriz y reparación.',
    searchQueries: [
      'tecnico automotriz',
      'mecanico automotriz',
      'diagnostico vehicular',
      'mecatronica automotriz'
    ],
    keywords: [
      'automotriz', 'mecanico automotriz', 'mecánico automotriz', 'diagnostico vehicular',
      'diagnóstico vehicular', 'mecatronica', 'vehiculos', 'flota vehicular'
    ]
  },
  {
    id: 'mecanica-produccion',
    name: 'Mecánica de Producción Industrial',
    shortName: 'Mecánica Prod.',
    icon: '🏭',
    description: 'Mantenimiento mecánico, producción, máquinas herramienta, soldadura y manufactura.',
    searchQueries: [
      'mecanico mantenimiento industrial',
      'tecnico produccion industrial',
      'soldador industrial',
      'tornero mecanico'
    ],
    keywords: [
      'mecanico', 'mecánico', 'mantenimiento mecanico', 'produccion industrial',
      'producción industrial', 'soldador', 'tornero', 'maquinas herramientas', 'metalmecanica'
    ]
  }
];

/**
 * Portales laborales usados por el sistema.
 *
 * buildSearchUrl() construye la URL pública de búsqueda. Si un aviso no trae enlace
 * individual, se usa este enlace para que el estudiante pueda revisar el portal.
 */
export const portals = [
  {
    id: 'computrabajo',
    name: 'Computrabajo Perú',
    buildSearchUrl: (query) => `https://pe.computrabajo.com/trabajo-de-${encodeURIComponent(query).replace(/%20/g, '-')}`
  },
  {
    id: 'bumeran',
    name: 'Bumeran',
    buildSearchUrl: (query) => `https://www.bumeran.com.pe/empleos-busqueda-${encodeURIComponent(query).replace(/%20/g, '-')}.html`
  }
];
