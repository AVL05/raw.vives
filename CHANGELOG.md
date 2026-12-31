# Changelog

Todos los cambios relevantes de raw.vives se documentan aquí. El proyecto sigue [Semantic Versioning](https://semver.org/) para releases públicas; una versión no existe hasta crear su tag.

## [Unreleased]

## [1.0.0] — 2026-12-31

### Added

- Home en actos, archivo con mesa de luz, series con apertura propia y sala de proyección para cada fotografía.
- Profundidad de campo en WebGL 2, sin bibliotecas, para dos fotografías de la home.
- Identidad definitiva y tarjetas para compartir de cada fotografía y serie.
- Pruebas de navegador que impiden que reaparezcan los restos del wordmark y las cartelas tapadas.
- Fotografía `12.08.2026 — Eclipse solar` con ficha bilingüe, variantes responsivas y metadata de cámara.
- Cloudflare Pages Function para resolver el idioma de la ruta raíz.
- Integración Git de Pages para construir y publicar `main`.
- Configuración `pnpm-workspace.yaml` con builds de dependencias permitidos de forma explícita.
- CI reproducible para push y pull request.
- Pipeline manual de producción con smoke tests.
- Manifest, iconos y página de privacidad bilingüe.
- Documentación de despliegue, release y presentación profesional.
- Tests de contrato para el sistema de producción.

### Changed

- Hero de la home sustituido por «Cinematic Signature»: fotografía 53 a sangre con el wordmark integrado detrás de la cordillera (ver `docs/RAW_VIVES_HERO_SIGNATURE.md`). La portada pasa de la fotografía 3 a la 53 y la navegación de la home es transparente sobre el hero hasta que se hace scroll.
- Dominio canónico migrado a `rawvives.aleviclop.dev`, manteniendo una redirección permanente desde el hostname anterior.
- Runtime actualizado a Node 24.18.0 LTS y pnpm 11.20.0.
- Deployment migrado de Workers Static Assets a Cloudflare Pages.
- Tipos de Sharp integrados; eliminado el paquete `@types/sharp` deprecado.
- URL pública centralizada y metadata final normalizada.
- Caché y headers ampliados por clase de recurso.
- Contacto y licencias mediante borradores `mailto:`; retirado el proveedor externo de formularios.
- Variantes de mayor resolución para la foto del lago y la del cierre en móviles de alta densidad.

### Removed

- Three.js, el modelo 3D `photo-frame-v2.glb`, la escena de marcos y su herramienta de desarrollo.
- Intro, componentes de interfaz sin uso, `scripts/serve-out.ts` y la documentación de esos sistemas.
- Dependencias `three`, `@types/three`, `autoprefixer` y `@plaiceholder/next`.

### Security

- `ws` forzado a 8.23.4 mediante `overrides` (cuatro avisos altos, solo en desarrollo).
- Sources fotográficas excluidas del artefacto público.
- CSP, Permissions Policy, COOP y HSTS reforzados.
- Patrones de originales de cámara y catálogos añadidos a `.gitignore`.

### Fixed

- El wordmark de la portada ya no deja restos sobre la montaña en pantallas 16:9 y más anchas.
- Las fotografías de una serie ya no tapan su cartela mientras llegan.
- Sitemap dejó de incluir páginas `noindex`.
- El título de home dejó de duplicar el nombre del sitio.
- Robots dejó de depender del antiguo dominio Workers.

## Política

Los commits históricos anteriores a la adopción de este archivo siguen siendo la fuente de detalle.

[Unreleased]: https://github.com/AVL05/raw.vives/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/AVL05/raw.vives/releases/tag/v1.0.0
