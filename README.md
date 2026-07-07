# Bolsa de Trabajo Institucional — IESTP Carlos Salazar Romero

Proyecto web limpio y comentado para mostrar oportunidades laborales por especialidad.

## Objetivo

La página permite que el estudiante o egresado seleccione su carrera y vea solo las ofertas laborales relacionadas con esa especialidad, publicadas desde el primer día del mes en curso.

## Archivos principales

```text
server.js                         Servidor Express y rutas API
src/config/careers.js             Carreras, palabras clave y búsquedas por especialidad
src/services/jobService.js        Consulta, limpieza, clasificación y filtro de ofertas
public/index.html                 Estructura visible de la página
public/styles.css                 Diseño visual institucional
public/app.js                     Interacción: clic en carrera y carga de empleos
public/assets/logo-csr.jpg        Escudo institucional
data/imports/                     Carpeta opcional para JSON/CSV de Colab
```

## Ejecutar en Windows

```bash
npm install
npm start
```

Luego abrir:

```text
http://localhost:3000
```

También puedes usar doble clic en:

```text
start.bat
```

## Qué se eliminó

Se retiró todo lo que no era necesario para la vista pública:

- panel de configuración técnica visible
- sección de fuentes de búsqueda visible
- barra lateral innecesaria
- buscador manual
- texto visible de frecuencia de actualización
- archivos duplicados de versiones anteriores

## Cómo modificar especialidades

Edita:

```text
src/config/careers.js
```

Ejemplo:

```js
{
  id: 'contabilidad',
  name: 'Contabilidad',
  shortName: 'Contabilidad',
  icon: '📊',
  description: 'Gestión contable, tributación, facturación, caja, tesorería y finanzas.',
  searchQueries: ['asistente contable', 'auxiliar contable'],
  keywords: ['contable', 'contabilidad', 'tesoreria']
}
```

`searchQueries` sirve para buscar en portales laborales.

`keywords` sirve para clasificar si una oferta pertenece a esa carrera.

## Periodo de búsqueda

El sistema muestra únicamente ofertas desde el día 01 del mes actual.

Esta lógica está en:

```text
src/services/jobService.js
```

Función:

```js
getCurrentMonthStart()
isPublishedInCurrentMonth(job)
```

## Actualización automática

El servidor actualiza internamente las oportunidades laborales según el valor de `.env`:

```text
REFRESH_INTERVAL_MS=600000
```

Ese dato no se muestra en la página pública.

## Archivos desde Colab

Si deseas complementar con resultados generados desde Colab, copia un JSON o CSV en:

```text
data/imports/
```

Campos recomendados:

```text
titulo, empresa, ubicacion, carrera_id, carrera_nombre, fuente, url, fecha_publicacion, modalidad, resumen
```

## Recomendación

Para una versión institucional en producción, lo ideal es conectar el sistema con una base de datos y un panel administrativo donde empresas o el área de empleabilidad puedan validar ofertas antes de publicarlas.
