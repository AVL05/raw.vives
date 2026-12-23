> Actualización 2026-10-15: contacto y licencias usan solo borradores `mailto:`. No hay proveedor externo de formularios, clave de acceso ni POST. Las menciones al proveedor anterior en registros de auditoría describen el estado histórico. Para validar: comprobar asunto, cuerpo y destino del borrador; no confundir apertura con envío.

# raw.vives — Sistema final de release (Fase 12)

## 1. Objetivo

Convertir el checkout validado en una candidata reproducible, publicable y reversible sin alterar el producto ni ejecutar acciones externas no autorizadas.

## 2. Estado previo

Fase 11 dejó rendimiento, accesibilidad y fallbacks validados en cuatro commits locales. Fase 12 comenzó en `main`, con `AGENTS.md` como único archivo no versionado.

## 3. Hosting

Cloudflare Pages con `out/` como directorio servido y `functions/index.ts` limitada a la resolución de idioma de `/`. La integración Git publica `main` y la instalación usa pnpm de forma consistente en local, CI y Pages.

## 4. Entornos

Local (`next dev`), preview de artefacto (`wrangler pages dev`) y producción (Pages custom domain). Las ramas pueden generar previews efímeras; no existe staging persistente.

## 5. Variables

`NEXT_PUBLIC_BASE_URL` es un input público de build. El contacto mailto no necesita claves. Token y account ID de Cloudflare son secretos operativos.

## 6. Dominio

Canonical único: `rawvives.aleviclop.dev`.

## 7. DNS

Cloudflare proxied; A observadas en la auditoría: `188.114.96.5` y `188.114.97.5`. La route custom domain queda declarada en Wrangler.

## 8. HTTPS

TLS válido observado, pero HTTP devolvía 200. Pendiente activar redirección edge y volver a probar.

## 9. Redirecciones

No se detectó alias válido que conservar. `www.gallery...` no resuelve y el antiguo workers.dev devuelve 404; cualquier alta futura debe redirigir al canonical.

## 10. Headers

`_headers` define seguridad y caché con 14 reglas confirmadas por Wrangler local.

## 11. CSP

Mantiene `default-src 'self'`, permite los orígenes estrictamente necesarios para imágenes y estilos/scripts del build. Cambios externos requieren revisión.

## 12. Permissions Policy

Deshabilita sensores, cámara, micrófono, geolocalización, pagos, USB, serial, XR y otras capacidades no usadas.

## 13. Caché

HTML revalidable; chunks inmutables; imágenes con TTL editorial; metadata con TTL corto. No se asigna `immutable` a fotografías que pueden reemplazarse conservando URL.

## 14. Compresión

Responsabilidad del edge. La producción observada negoció Brotli para HTML y gzip para JavaScript.

## 15. CDN

Cloudflare distribuye assets; no hay un segundo CDN ni transformación remota de imágenes.

## 16. Imágenes

Sharp genera originales web, 400/800/1200 WebP+AVIF, 160/240/640/1600 solo WebP, dimensiones y placeholders. `next/image` usa el loader propio, cuyos anchos coinciden con los archivos reales. Ninguna página solicita AVIF: se conserva en el repositorio y se retira de `out/`.

## 17. Analítica

No instalada. Se evita crear telemetría sin finalidad ni política de datos.

## 18. Eventos

No se emiten eventos de producto. Una taxonomía futura debería cubrir navegación, filtros y contacto sin capturar consultas o PII por defecto.

## 19. Privacidad

Página ES/EN, enlace en contacto/footer y explicación de mailto, almacenamiento de sesión, cookies y derechos.

## 20. Cookies

No hay cookies propias ni consent banner. Cloudflare puede tener tratamiento independiente sujeto a sus políticas.

## 21. Monitorización

Se define un mínimo de disponibilidad, TLS, rutas y formulario; no se contrata proveedor en esta fase.

## 22. Logs

GitHub Actions y Cloudflare ofrecen evidencia operativa. `wrangler pages deployment tail` queda para diagnóstico autorizado de Pages Functions; evitar PII y retención innecesaria.

## 23. Source maps

No se publican sourcemaps deliberadamente. Al ser assets estáticos y no existir integración de errores, su exposición no aporta suficiente valor en esta release.

## 24. CI

Push/PR a `main`: install frozen, typecheck, lint, tests, build y diff check con Node/pnpm fijados.

## 25. Pipeline

Producción usa workflow manual, environment protegido, mismas validaciones, deploy Wrangler y smoke HTTP.

## 26. Preview

Local validada. Preview URL remota queda pendiente de credenciales; se recomienda `versions upload --preview-alias release-candidate`.

## 27. Producción

No desplegada durante Fase 12. La web pública observada corresponde a una versión anterior.

## 28. Build reproducible

Lockfile frozen, versiones declaradas, Wrangler local, entorno explícito y pipeline sin dependencias globales.

## 29. SEO final

URL central, canonical, alternates, robots, sitemap y JSON-LD. 63 URLs indexables.

## 30. Metadata social

Open Graph/Twitter usan tarjetas de 1200 × 630 px con fotografías reales, guardadas en `public/og` y compartidas por los dos idiomas. Tras añadir, retirar o sustituir una fotografía, o cambiar una serie o la curación de la home, ejecuta `pnpm share-cards`; un test comprueba que no falte ni sobre ninguna. La validación final de cards requiere la release accesible públicamente.

## 31. Manifest

Manifest estático localizado como aplicación `raw.vives`, display standalone, tema oscuro e iconos any/maskable.

## 32. Favicons

Símbolo `r.` sobre negro (DESIGN.md, 13): SVG con dibujo propio por debajo de 24 px, ICO 16/32/48, PNG 16, 32, 180, 192 y 512, y un 512 maskable con el símbolo dentro de la zona segura.

## 33. README

Reescrito como entrada de producto, desarrollo, arquitectura, operación y derechos.

## 34. Caso de estudio

Documento de 26 secciones con problema, evolución, decisiones, métricas y enlaces.

## 35. Portfolio

Resumen breve con contribución, resultado, stack y URL.

## 36. LinkedIn

Borrador preparado, con aviso de actualizar el estado tras el despliegue.

## 37. Capturas

Seis WebP reales: hero desktop/mobile, seleccionado, archivo desktop/mobile y detalle. No se simularon intro, comparador, cursor ni tablet.

## 38. Vídeo

Plan, timeline y voz entregados; no se grabó ni publicó un vídeo.

## 39. Changelog

`CHANGELOG.md` adopta secciones Added/Changed/Security/Fixed bajo Unreleased.

## 40. Release notes

`1.0.0-rc.1` describe candidata, métricas, breaking changes, riesgos y tareas previas, sin crear tag.

## 41. Rollback

Registrar el deployment estable y usar el rollback de Cloudflare Pages; validar dominio después. El sitio no tiene migraciones de datos propias.

## 42. Smoke tests

Localmente: ES/EN, query de archivo, detalle, fullscreen/Escape/foco, menú mobile, 404, raw 404, reduced motion, forced colors, headers y metadatos.

## 43. Validación

Typecheck, lint, 67 tests, build de 73 rutas, dry-run Wrangler de 1.241 assets y diff check. La build eliminó 4.831.474 bytes de fuentes públicas.

## 44. Publicación

No ejecutada. Exige autorización, secrets, preview y checklist.

## 45. Riesgos

HTTP sin redirect, ausencia de field data/monitorización, preview remota pendiente y release pública antigua.

## 46. Problemas pendientes

Configurar entorno externo, activar HTTPS, validar formulario/dominio, medir Web Vitals y decidir observabilidad. Ninguno justifica falsificar el estado de release.

## 47. Checklist final

El checklist separa checks técnicos completados de acciones externas pendientes. El resultado es **release-ready local**, no “publicado”.

## Evidencia local

| Comprobación | Resultado |
| --- | --- |
| Node / pnpm / Wrangler | 24.18.0 / 11.20.0 / 4.118.0 |
| Typecheck / lint | Correctos |
| Node Test Runner | 112/112 |
| Build | 73 rutas; 70 HTML |
| Sitemap | 63 URLs |
| Output | 40.983.236 bytes |
| Wrangler headers | 14 reglas válidas |
| Raw en output | Ausente; 404 |
| Producción desplegada | No |
