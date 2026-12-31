# raw.vives — Caso de estudio

## 1. Resumen

raw.vives convierte un conjunto fotográfico personal en un archivo visual bilingüe, navegable y compartible. El resultado combina una home narrativa con un índice funcional y 60 páginas localizadas de detalle.

## 2. Problema inicial

Una galería lineal no explicaba la mirada del autor, dificultaba descubrir relaciones entre imágenes y ofrecía poco contexto técnico para presentar el proyecto como trabajo profesional.

## 3. Objetivo

Construir una experiencia editorial distintiva sin sacrificar accesibilidad, rendimiento, SEO, mantenibilidad ni la autonomía de cada fotografía.

## 4. Audiencia

Público general, equipos creativos, potenciales colaboradores y personas interesadas en fotografía, diseño y desarrollo frontend.

## 5. Identidad

La identidad usa contraste monocromo, tipografía serif a gran escala, metadatos monoespaciados, ritmo de publicación y una voz contenida. La interfaz funciona como marco, no como protagonista.

## 6. Arquitectura

Next.js App Router genera un sitio completamente estático. Los datos fotográficos y diccionarios se resuelven en build; React se reserva para filtros, motion y controles que necesitan estado. Cloudflare Pages distribuye `out/`.

## 7. Evolución por fases

El proyecto avanzó desde auditoría y sistema visual hacia narrativa, archivo, detalle, proceso creativo, interacciones, hardening de accesibilidad/rendimiento y, finalmente, preparación de producción. Cada fase conservó las anteriores y documentó sus límites.

## 8. Home narrativa

La home es una narración en actos: portada, mirada, recorrido, capítulos, archivo, autor y cierre. La portada, «Cinematic Signature», coloca el nombre detrás de la cordillera de una fotografía propia.

![Hero desktop](assets/screenshots/home-hero-desktop.webp)

## 9. Archivo

El archivo permite búsqueda textual, categorías, año, orden y carga progresiva. El estado se refleja en query params y la cuadrícula mantiene composición editorial con diferentes orientaciones.

![Archivo desktop](assets/screenshots/archive-grid-desktop.webp)

## 10. Detalle

Cada fotografía tiene URL, título, descripción, metadata localizada, fullscreen, enlace optimizado, navegación y selección relacionada. El detalle ya no es un modal efímero: es contenido indexable.

![Detalle fotográfico](assets/screenshots/photo-detail-desktop.webp)

## 11. Proceso creativo

Un pipeline con Sharp produce variantes WebP/AVIF, blur placeholders y metadata. Los controles validan correspondencia y evitan publicar fuentes de proceso o archivos de cámara.

## 12. Interacciones

Motion, feedback de presión, magnetismo y transiciones refuerzan continuidad. Los controles restauran foco, limpian timers y admiten teclado; la navegación sigue siendo comprensible sin efectos.

## 13. WebGL

Dos fotografías de la home llegan con una profundidad de campo dibujada en WebGL 2, sin bibliotecas (unos 6 KB comprimidos). En la posición de lectura solo queda la fotografía. Se omite con reduced motion, forced colors o capacidades insuficientes. La imagen y el mensaje principal nunca dependen del canvas.

## 14. Accesibilidad

Se añadieron landmarks, skip link, foco visible, cierre con Escape, estados live, tamaños táctiles y fallbacks. Los smoke tests comprobaron menús, fullscreen, foco restaurado, teclado, reduced motion y forced colors.

## 15. Rendimiento

La estrategia combina export estático, imágenes responsivas, carga diferida y activación condicional de efectos. En producción, la mediana de Lighthouse en móvil es 100 en home, archivo y fichas (31 de diciembre de 2026). Alguna ejecución aislada de la home baja hasta 89, cuando la fotografía se pinta un fotograma después del texto.

## 16. Internacionalización

Todo el producto se ofrece en español e inglés mediante diccionarios tipados. Las rutas, metadata, alternates, privacidad y mensajes operativos respetan la locale actual.

## 17. SEO

Canonical, `hreflang`, Open Graph, Twitter cards, JSON-LD, robots y sitemap salen de una única URL de sitio. El sitemap contiene 108 URLs indexables.

## 18. Principales retos

- Mantener el carácter visual sin bloquear dispositivos modestos.
- Crear rutas estáticas localizadas para contenido muy visual.
- Conservar contexto de archivo al abrir un detalle.
- Evitar que fuentes fotográficas terminen en el despliegue.

## 19. Decisiones

Se eligió export estático, i18n manual, datos locales, Wrangler como runtime de preview y publicación por integración Git. No se incorporaron analítica, consent manager ni servicios de observabilidad sin necesidad confirmada.

## 20. Compromisos

La generación estática simplifica operación pero exige rebuild para contenido y variables. WebGL mejora atmósfera a cambio de un chunk opcional. El contacto abre un borrador de correo: evita backend y terceros, a cambio de depender del cliente del visitante.

## 21. Resultados

El repositorio termina con contrato de runtime, CI reproducible, publicación por integración Git, política de caché y seguridad, privacidad explícita, manifest, iconos, material de portfolio y documentación de rollback.

## 22. Métricas reales

| Métrica | Versión 1.0.0 |
| --- | --- |
| Tests unitarios y de contrato | 199 |
| Pruebas de navegador | 221 |
| Fotografías | 46 |
| Sitemap | 108 URLs |
| Fuentes fotográficas publicadas | 0 |

No hay datos de campo: la web no incorpora analítica.

## 23. Aprendizajes

La calidad percibida depende tanto del orden editorial como del acabado visual. Los fallbacks deben diseñarse desde el principio. Una release profesional necesita tratar dominio, privacidad, artefacto, rollback y evidencia con el mismo rigor que la interfaz.

## 24. Próximos pasos

El proyecto está cerrado. Queda el mantenimiento y la incorporación de fotografías nuevas.

## 25. Stack

Next.js 16, React 19, TypeScript, Tailwind CSS 4, GSAP, Lenis, WebGL 2, Playwright, Sharp, pnpm 11, Node 24 y Cloudflare Pages.

## 26. Enlaces

- Producción actual: [rawvives.aleviclop.dev](https://rawvives.aleviclop.dev)
- Guía de despliegue: [RAW_VIVES_DEPLOYMENT.md](RAW_VIVES_DEPLOYMENT.md)
- Arquitectura: [RAW_VIVES_ARCHITECTURE.md](RAW_VIVES_ARCHITECTURE.md)
- Auditoría: [RAW_VIVES_PRODUCTION_AUDIT.md](RAW_VIVES_PRODUCTION_AUDIT.md)
