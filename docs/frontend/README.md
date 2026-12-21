# Documentación de Venezuela Juega

Bienvenido a la documentación técnica y de usuario del proyecto **Venezuela Juega**. Aquí encontrarás información detallada sobre cómo funciona la plataforma a nivel de frontend, su arquitectura y sus características.

## Contenido

1.  **[Descripción General](overview.md)**: ¿Qué es el proyecto, su misión y a quién va dirigido?
2.  **[Arquitectura del Proyecto](architecture.md)**: Estructura feature-based, aliases de importación y convenciones de código.
3.  **[Características y Funcionalidades](features.md)**: Detalle del catálogo, filtros, calendario, estadísticas y más.
4.  **[Feature de Game Jams](jam-feature.md)**: Explicación de cómo funciona el módulo de Jams y la arquitectura de features.
5.  **[Lógica de Negocio](business-logic.md)**: Cómo se gestionan los datos desde Google Sheets, SEO, y la arquitectura de preservación.
6.  **[Hooks Personalizados](hooks/index.md)**: Documentación técnica de la lógica reactiva, obtención de datos y presencia.
7.  **[Biblioteca de Componentes](components/index.md)**: Guía de UI, sistema de diseño y componentes de catálogo.
8.  **[Hero Interactivo](hero-mosaic.md)**: Documentación del sistema de mosaico, estadísticas y categorías de la página de inicio.
9.  **[Enrutamiento SPA (GitHub Pages)](github-pages-spa.md)**: Explicación del workaround para deep-linking y manejo de errores 404.
10. **[Stack Tecnológico](technical-stack.md)**: Herramientas, librerías y estructura del código fuente.
11. **[Feature de Streams y Esports](streams-feature.md)**: Reproductor multiplataforma (YouTube, Twitch, Kick), Highlighted Streams, compatibilidad entre secciones y arquitectura SpacetimeDB propuesta.
12. **[Reactividad SpacetimeDB](spacetimedb-reactivity.md)**: Patrón de proveedor centralizado, aislamiento de actividad y UI optimista.
13. **[SpacetimeAuth y Sesiones Persistentes](spacetimeauth-sessions.md)**: Retención de 7 días, silent login serializado entre pestañas, auto-login por caché y recuperación ante errores 401.

---

Para más detalles sobre el desarrollo, consulta el archivo [README.md](../README.md) en la raíz del repositorio.
