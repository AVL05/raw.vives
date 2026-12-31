# Hero «Cinematic Signature» (E1)

Estado: en producción desde diciembre de 2026.

## Qué es

Una sola fotografía a sangre, fijada (`position: sticky`) dentro de una pista de
scroll alta (`260svh`). El nombre «raw.vives» está colocado entre el cielo y la
cordillera, y una copia de la misma fotografía, filtrada para conservar solo sus
siluetas oscuras, se dibuja por delante: la cordillera tapa la mitad baja de las
letras. El prototipo aprobado vive fuera del repositorio (Fase 03A.2, `e1.html`).

## Fotografía

- Portada estable: fotografía **53**, definida en `lib/home/curation.ts`
  (`heroPhotoId`). El hero no elige fotografía por su cuenta.
- Se sirve la variante `original` (2400 × 1600, WebP, ≈ 74 KB) con el loader
  existente. No existe fuente mayor ni se hace _upscale_. La foto se pide una sola
  vez: la copia filtrada usa el mismo `src`/`srcset` y sale de caché.
- `sizes` = `max(100vw, 150vh)`, porque la fotografía se coloca como una caja
  «cover» (ver CSS) y debe pedirse al ancho de esa caja.

## Arquitectura

| Archivo | Responsabilidad |
| --- | --- |
| `components/hero/hero-section.tsx` | Composición, estado y atributos `data-*` de la sección |
| `components/hero/hero-media.tsx` | Las dos capas de la fotografía y el filtro SVG |
| `components/hero/hero-content.tsx` | Wordmark (`h1`) y pie (posicionamiento, cartela, enlaces) |
| `components/hero/use-hero-stage.ts` | Carga de la foto, detección del filtro SVG, `data-stage` / `data-occlusion` |
| `components/hero/hero-early-reveal.tsx` | Script en línea que fija esos mismos atributos al decodificarse la foto, antes de hidratar |
| `components/hero/use-hero-motion.ts` | Scroll (ScrollTrigger) y deriva del puntero, solo variables CSS |
| `lib/hero/signature.ts` | Función pura del progreso de scroll → valores del fotograma |
| `lib/hero/config.ts` | Fotografía del hero y `sizes` |
| `app/globals.css` (`.rv-sig*`) | Geometría, capas, coreografía de entrada y alternativas |

### Geometría

La fotografía es una caja con la proporción de la imagen que cubre el viewport
(`--rv-sig-bw`, `--rv-sig-bh`, unidades `cq*` del contenedor `.rv-sig__pin`). El
wordmark se ancla a las coordenadas de esa caja (`--rv-sig-wt`), no a las del
viewport, por lo que mantiene su relación con la cordillera en cualquier
proporción de pantalla. Sin unidades `cq*` (motores anteriores a 2023) un bloque
`@supports not (width: 1cqw)` redefine la misma geometría con `vw`/`vh`; los
navegadores compatibles nunca lo aplican. En ≤ 820 px el foco horizontal pasa al 72 % y el wordmark
se apila en dos líneas.

### Estados

`data-stage`: `loading` → `ready` | `failed`. La fotografía va en el HTML
estático y se ve desde el primer pintado; el wordmark y el pie se incorporan
cuando se ha decodificado (`ready`), nunca antes ni en lugar de ella.
Un _failsafe_ de 4 s evita quedarse en `loading`.

La revelación no espera a la hidratación: `hero-early-reveal.tsx` (script en línea,
renderizado por el servidor al final de `app/[locale]/page.tsx`) hace la misma comprobación en cuanto
la foto está decodificada y escribe `data-stage` / `data-occlusion`; el hook sigue
ejecutándose tras hidratar y llega al mismo estado. Si el script no corre
(navegación cliente, scripts bloqueados) el hook gobierna solo. Ambos deben
mantenerse equivalentes (hay una prueba que ejecuta el script contra un DOM simulado).

`data-occlusion`: `pending` → `on` | `off`. La copia filtrada solo se muestra si el
motor aplica de verdad el filtro SVG (`CSS.supports` + `getComputedStyle().filter`).
Si no, la copia queda fuera del renderizado con `display: none` (si no, taparía el
wordmark con una foto opaca) y las letras se funden con la cordillera mediante una
máscara de degradado. Importa que sea `display: none` y no `visibility: hidden`:
Chromium sigue aplicando el filtro a un elemento oculto y la matriz de color
convierte su entrada transparente en negro opaco, lo que apagaba todo el hero.

## Movimiento

- Entrada (solo CSS, bajo `prefers-reduced-motion: no-preference`): el wordmark
  sube 44 svh desde detrás de la cordillera en 2,3 s (retraso 0,3 s); el pie
  aparece a 1,7 s.
- Scroll (JS, solo variables CSS): dolly +10 %, el wordmark se hunde
  hasta un 46 % de la **altura de la fotografía** (`--rv-sig-bh`), no de la ventana,
  el pie se desvanece (y deja de ser enfocable) y un velo lleva a la página.
- Puntero fino: deriva horizontal de ±9 px del wordmark.
- Por qué la fotografía: en ventanas anchas la caja «cover» es más alta que la
  pantalla. Medido en alturas de ventana, el hundimiento se quedaba corto y el punto
  de la «i» flotaba sobre la montaña a 16:9. `tests/e2e/hero-wordmark.spec.ts` compara
  la pantalla con y sin wordmark y lo impide.
- Pantalla horizontal de 540 px de alto o menos: el hundimiento es al menos el de una
  fotografía de `145svh`.
- Puntero táctil (`pointer: coarse`): el pie de la fotografía termina en el color
  de la página. Al ocultarse la barra del navegador, la pantalla supera los
  `100svh` del escenario y la franja que aparece debajo no tiene borde visible. No
  se usa `lvh` ni `dvh`: cambiarían el encuadre o darían saltos al hacer scroll.
- Reduced motion: sin pista de scroll (`100svh`), sin animaciones, sin JS de scroll.
- Sin JavaScript: `@media (scripting: none)` muestra wordmark y pie; la foto ya está.
- `forced-colors`: se oculta la copia filtrada.

## Cómo cambiar la portada

El wordmark y el umbral del filtro están calibrados para la fotografía 53 (cielo
cálido sobre una cordillera casi negra). Cambiar `heroPhotoId` exige recalibrar
`--rv-sig-wt`, `--rv-sig-fx`, la matriz `feColorMatrix` de `HeroSilhouetteFilter`
y revisar el resultado a 320, 390, 768, 1024, 1440 y 1920 px.
