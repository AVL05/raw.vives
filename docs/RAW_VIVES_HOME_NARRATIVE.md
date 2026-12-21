# raw.vives — Recorrido de inicio: Cinematic Narrative (Fase 03B.2)

## Intención

La home es una narración en seis actos, no un hero seguido de secciones. Un
archivo fotográfico personal de Alex Vicente: la fotografía es una afición y la
presentación invita a mirar y compartir, sin ofrecer encargos profesionales ni
prometer tiempos de respuesta. `PRODUCT.md` y `DESIGN.md` son la autoridad.

Esta fase compone la narrativa completa en DOM y CSS. No hay choreografía nueva,
shaders ni WebGL: eso queda para 03B.3 y 03B.4 (ver «Puntos de conexión»).

## Orden público

El orden lo define `lib/home/experience.ts` (`sectionOrder`):

| Acto | Sección | Ancla | Componente | Cliente |
| --- | --- | --- | --- | --- |
| I Llegada | `hero` | `#hero` | `components/hero/hero-section.tsx` (aprobado en 03B.1, sin cambios visuales) | sí |
| II Identidad | `identity` | `#identity` | `home-identity.tsx` | no |
| III Recorrido | `selectedWork` | `#selected-work` | `home-journey.tsx` | no |
| IV Capítulos | `series` | `#series` | `home-chapters.tsx` | no |
| V Archivo | `archive` | `#gallery` | `home-archive.tsx` | no |
| VI Autor | `author` | `#about` | `home-author.tsx` | no |
| — Contacto | `contact` | `#contact` | `Contact` + `FaqSection` (existentes) | formulario |
| VI Cierre | `closing` | `.rv-closing` | `home-closing.tsx` | no |

`components/home/home-acts.tsx` mapea `sectionOrder` a los actos. `app/[locale]/page.tsx`
es un Server Component: Navigation, `<main id="main-content">` (Hero + `HomeActs`),
Footer, `HomeReturnRestore` y `HeroEarlyReveal`. Solo hidratan `HomePhotoLink`
(enlace con retorno al origen), `HomeReturnRestore`, el `Reveal` existente y el
formulario. Sin JavaScript todo el contenido y los enlaces siguen disponibles.

Las anclas preexistentes (`#selected-work`, `#series`, `#gallery`, `#about`,
`#contact`) se conservan; `#identity` es nueva. La flecha del hero sigue
apuntando a `#selected-work`.

## Fuente curatorial

`lib/home/acts.ts` (`homeActs`) es la fuente de los actos II, III, V y VI, con
validación (`validateHomeActs`, `assertValidHomeActs`): las fotografías existen en
el catálogo y en `images-data.json`, no se repiten entre hero, identidad, recorrido,
archivo y cierre, ninguna pertenece a una serie publicada, el recorrido tiene
3–6 escenas con composiciones distintas y el archivo cubre las seis categorías.
`getHomeActsData(imagesData, locale)` resuelve título, alt, descripción y dimensiones.
El acto IV usa las series reales (`lib/series/`), con una composición por serie
(`getChapterComposition`). La curación heredada (`lib/home/curation.ts`) sigue
alimentando `/work`, las fichas y `lib/hero/config.ts`; no se ha tocado.

## Curación y función narrativa

Criterios: impacto emocional, calidad técnica, composición, coherencia de color,
relación narrativa, resolución real y encaje en escritorio y móvil. No se ha
modificado ningún original ni escalado artificialmente ninguna imagen.

| Acto | ID | Título | Fuente (px) | Función |
| --- | --- | --- | --- | --- |
| I | 53 | Última luz sobre las cumbres | 2400×1600 | Llegada (hero, 03B.1) |
| II | 61 | Bajo las sillas vacías | 2400×1350 | Recorte dentro de la frase: la mirada empieza por un detalle |
| II | 60 | La hora entre las nubes | 1799×2400 | Placa vertical: lo que se detiene a mirar |
| III·1 | 54 | Sendero hacia la altura | 2400×1600 | Encuadre: entrada al paisaje, camino que invita a avanzar |
| III·2 | 62 | La pasarela del bosque | 1799×2400 | Vertical desplazada: cambio de perspectiva, tránsito |
| III·3 | 35 | El murmullo de Ordesa | 512×768 | Íntima: se muestra a su tamaño real, el contraste de escala es el valor |
| III·4 | 56 | El lago entre dos vertientes | 2400×1600 | Monumental: el clímax abierto del recorrido |
| III·5 | 59 | El cielo en movimiento | 2400×1350 | Nocturna: el cierre en calma, del día a la noche |
| IV | 21 / 17 / 5 | Portadas de las tres series | — | Capítulos reales |
| V | 20 fotos | Selección de mesa de luz (ver `homeActs.archive.photoIds`) | — | Muestra representativa; no duplica el catálogo (20 de 46) |
| VI | 66 | La grieta del cielo | 3840×2160 | Cierre memorable: el relámpago como gesto final |

La fotografía 35 es la de menor resolución del catálogo: no se amplía. La composición
íntima fija `max-width: var(--native)` y lo declara en una nota al pie.

## Composiciones

- **Identidad (II).** Titular editorial con una fotografía recortada dentro de la
  frase; texto breve, datos reales (46 fotografías, 3 series, 2022–2026) y una
  placa vertical enlazada a su ficha. Sube 50 svh (`--act-pull`) sobre el hero
  que se oscurece, de modo que no existe tramo vacío entre actos. Con
  `prefers-reduced-motion` o sin scripting el solape se anula y el fondo es opaco.
- **Recorrido (III).** `<ol>` de cinco escenas con composiciones distintas
  (`framed`, `vertical`, `intimate`, `monumental`, `nocturne`), cartela «Plano 0N
  de 05», título y descripción. Alternan escala (monumental/íntima), orientación
  y negro/tono. La monumental ocupa el ancho de pantalla sin superar la fuente.
- **Capítulos (IV).** Las tres series con composición propia: `strip` (Oporto),
  `mosaic` (Piedra atlántica) e `intimate` (Pequeños encuentros). Un único enlace
  por capítulo, extendido con `::after`; el foco visible se pinta en ese `::after`.
- **Archivo (V).** Mesa de luz de 20 fotogramas reutilizando `.rv-strip--sheet` y
  `.rv-sheet-frame`, navegación por las seis categorías (mismo `serializeArchiveState`
  que el archivo) y llamada al archivo completo. No se toca el archivo interno.
- **Autor (VI).** «Detrás del visor», nombre en tipografía de exhibición, bio
  existente (`AboutBio`) y créditos; después contacto (`mailto:`) y preguntas
  frecuentes existentes y cierre fotográfico.

El punto de ruptura es 900 px. Móvil, tablet y escritorio tienen composiciones
funcionales (no reducciones). El refinamiento específico de móvil queda para 03B.5.

## Retorno desde la ficha

`HomePhotoLink` guarda el origen con `savePhotoReturn` (`returnAnchor`:
`identity`, `selected-work`, `gallery`). `HomeReturnRestore` recoloca el hash y
devuelve el foco a la fotografía de la que se vino. La etiqueta del enlace de
vuelta sigue siendo «Volver a la selección» para el recorrido.

## Puntos de conexión para 03B.3 / 03B.4

- Cada acto: `data-act` y `data-act-index` (el hero: `arrival`, 1). Variables
  `--act-in`, `--act-out`, `--act-progress` reservadas para un orquestador.
- Recorrido: `data-journey-scene`, `data-journey-focus`, `--scene`, `--scenes`.
- Fotografías: `data-photo-plane` con `--ratio` y `--native` en cada caja; es el
  punto donde un plano WebGL de foco/profundidad sustituiría al `<img>`
  conservando el DOM como degradación (`data-act-depth="plate"` en la identidad).
- Ninguna elección de fotografía vive en el componente: se cambia en `acts.ts`.

## Rendimiento y accesibilidad

Medición de referencia (Chromium, 7 ejecuciones intercaladas; `datos/rendimiento.json`
de la entrega de Fase 03B.2): FCP/LCP ≈ 0,17 s, CLS 0 con recorrido completo,
688 nodos DOM (765 antes), ≈1,8 MB en carga y 3,5–5,0 MB tras recorrer toda la
página. Las 38 imágenes bajo el pliegue se cargan de forma diferida y todas
reservan su proporción.

Sin desbordes horizontales a 320, 390, 768, 1024, 1440 y 1920 px, en ES y EN. Un
`h1` (hero). Navegación por teclado completa y foco visible. Sin JavaScript y con
reducción de movimiento los seis actos permanecen visibles. No hay scrub, autoplay
ni secuestro de scroll nuevos.

## Código heredado

Se eliminan `home-client.tsx`, `ArchivePreview` y los componentes
`home-narrative`, `selected-work`, `home-series`, `home-manifesto`,
`featured-story`, `expansive-photo`, `visual-chapters`, `chapter-photo-stage` y
`closing-statement`. Las reglas CSS de la antigua selección proyectada (`rv-sequence` y afines) siguen
en `app/globals.css` sin uso y se retirarán en una limpieza posterior; `rv-reel`
y `rv-credits` continúan en uso (series, archivo y autor).
