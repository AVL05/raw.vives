# raw.vives — Cinematic Depth de la home (Fase 03B.4)

Una óptica en WebGL 2 sobre dos fotografías de The Journey, activa solo mientras
llegan. En la posición de lectura no queda nada del efecto: se ve el `<img>`
aprobado en la 03B.3, que nunca se sustituye ni se modifica.

## Efectos

| Escena | Fotografía | Efecto | Dónde |
| --- | --- | --- | --- |
| Lago (monumental) | 56 | Profundidad de campo que viaja de la roca a la cresta lejana, con un leve dolly por planos, durante el tramo retenido que ya existía | Solo `width >= 900px` |
| Noche (nocturne) | 59 | Rack focus de la barandilla a las trazas de estrellas | Ancho y estrecho |

El resto de escenas no cambia. En pasarela, sendero y cascada la vegetación no
permite máscaras fiables (no se prototiparon) y la cascada parte de un original
pequeño. No se han incorporado halation, difusión ni ningún filtro de color.

El lago se excluye en estrecho: el recorte aprobado deja fuera la roca y el pie
cubre la pradera, así que el enfoque se leía como una foto blanda.

## Arquitectura

```text
components/home/home-depth.tsx     entrada: matchMedia + import() por proximidad
lib/graphics/depth/optics.ts       datos puros: máscaras, curvas, rangos de scroll
lib/graphics/depth/depth-map.ts    dibuja el mapa de disparidad en un canvas 2D
lib/graphics/depth/renderer.ts     WebGL 2: tres pasadas, sin dependencias
lib/graphics/depth/controller.ts   ciclo de vida, progreso, tamaño y fallos
```

- El progreso sale de los ScrollTrigger de la 03B.3 (`journey-scene-n`). No hay
  segundo motor de animación ni `requestAnimationFrame` propio: se usa el ticker
  de GSAP, y solo mientras hay una escena cercana.
- Un canvas y un contexto por escena (dos como máximo), creados dentro de su
  caja. WebKit deja de componer un canvas WebGL que se mueve a otra caja, por eso
  no se reutiliza uno entre escenas. Solo una escena llega a la vez, así que solo
  una dibuja.
- Se dibuja bajo demanda: únicamente cuando cambia el estado óptico, el tamaño o
  la cámara. Parada, fuera de pantalla o en lectura: cero llamadas de dibujo.
- El canvas copia el `transform` que la coreografía aplica al `<img>`.
- El canvas sigue la densidad de la pantalla, con un mínimo de 1,5×, un máximo de
  3× y un tope de 2,4 M de píxeles. A 1× el canvas quedaba visiblemente más blando
  que el `<img>` (conservaba el 74 % del detalle fino de las trazas en Chromium y el
  59 % en WebKit). A 1,5× fijo, un teléfono de densidad 2,6–3 conservaba solo el
  25–37 %. La proporción se fija por escena; no hay cambios de calidad en marcha.
- La capa nunca toma una fotografía que ya se está viendo: espera a haberla visto
  fuera de pantalla o con el efecto a cero.

## Inventario gráfico

| Recurso | Detalle |
| --- | --- |
| Vertex shader | Un triángulo a pantalla completa (`gl_VertexID`, sin buffers) |
| `prefilter` | Media resolución: color y círculo de confusión con signo |
| `gather` | Media resolución: 40 muestras en espiral áurea, con derrame del plano cercano |
| `compose` | Resolución completa: foto nítida donde está enfocada; la firma no se desenfoca |
| Textura de fotografía | La variante que ya muestra el `<img>`, releída de la caché como `Blob`, a tamaño completo con mipmaps |
| Mapa de disparidad | 512 px de ancho, dibujado en código |
| Render targets | Dos RGBA8 a media resolución por escena |
| Red | Ningún asset nuevo. Un chunk diferido de 14,2 KB (5,9 KB gzip) |

Memoria de GPU **estimada** (calculada, no medida) a 1440×900: unos 45 MB el lago
y 33 MB la noche, liberados al alejarse (texturas) y al salir de la home
(contextos).

## Preparación sin bloquear

La primera versión producía tareas de 100 a 200 ms al preparar cada escena. Ahora
no produce ninguna (5 de 5 pasadas en Edge):

- La foto se decodifica desde un `Blob`. Desde el `<img>`, o pidiendo
  redimensionado a `createImageBitmap`, Chromium lo hace en el hilo principal.
- Los shaders se consultan con `KHR_parallel_shader_compile`, sin esperar.
- Los errores de la subida se piden después de un `fenceSync`.

El `fetch` sale de la caché HTTP: 0 bytes transferidos de más.

## Fallbacks

La base es siempre DOM y CSS. La capa no aparece, o desaparece, en estos casos:

| Situación | Resultado |
| --- | --- |
| Sin JavaScript, reduced motion, forced colors | No se monta |
| Sin WebGL 2 o ahorro de datos | No se descarga el chunk |
| Rasterizador por software (`failIfMajorPerformanceCaveat`) | `data-depth="off"` |
| Shader que no compila, textura que falla o sale vacía | `data-depth="off"` |
| Contexto perdido | Se ve el `<img>`; se recupera al restaurarse, hasta dos veces |
| Fotograma con error GL o excepción, también al mismo tamaño | La capa se oculta en la misma tarea y queda en `data-depth="off"` |
| La foto cambia de variante mientras se decodifica (girar el teléfono) | Se pide una vez más; si vuelve a fallar, `data-depth="off"` |
| Salir de la home | Se liberan texturas, programas y contextos |

Sin la capa, la home es la de la 03B.3.

## Validez durante la ejecución

`data-depth="ready"` significa que los recursos están preparados, no que haya un
fotograma válido. Eso lo decide cada dibujo: `draw()` pregunta `getError()` y
`isContextLost()` al terminar, y solo si ambos responden bien se fija la opacidad.
Si no, `fail()` la pone a 0 en la misma tarea, antes de que el navegador componga.

- Un fallo libera texturas, programas y contexto. No hay reintentos hasta que se
  vuelva a montar la home. Un contexto perdido es distinto: espera a restaurarse.
- `getError()` hace esperar al hilo principal por el proceso de GPU, una vez por
  fotograma dibujado; en reposo, en lectura o fuera de pantalla, ninguna. Una
  consulta asíncrona (`fenceSync`) respondería cuando el fotograma ya se ha visto.
- No se detecta lo que WebGL no comunica: un driver que pinta mal sin declarar
  error, o un fallo del compositor. Tampoco se lee ningún píxel para comprobarlo.

## Integridad fotográfica

- Los originales y el pipeline no se tocan.
- En lectura el canvas tiene opacidad 0; los tests comparan la captura con y sin
  el canvas y exigen que sean idénticas.
- El shader no aplica tone mapping, gamma ni color.
- La firma se mantiene nítida durante el efecto y el dolly no mueve el borde
  derecho.

Durante la llegada, la cámara aprobada en la 03B.3 escala la foto nocturna hasta
1,04 y recorta parte de la firma; se ve entera en la posición de lectura. Es
comportamiento previo, idéntico con y sin la capa.

## Pruebas

- `tests/graphics/depth.test.ts`: estado de reposo, sutileza y rangos.
- `tests/e2e/home-depth.spec.ts`: ida y vuelta, identidad en lectura, fallos,
  pérdida de contexto, navegación y preferencias de movimiento.

## Límites

- Las máscaras están dibujadas a mano para las fotografías 56 y 59. Si se cambia
  la curación de esas dos escenas, hay que rehacerlas en `optics.ts` o quitar la
  entrada.
- En el WebKit de Playwright para Windows, la capa conserva el 61 % del detalle
  fino de las trazas respecto a su `<img>` (101 % en Edge) mientras dura la
  transición. Su `<img>` se remuestrea más duro; no se ha comprobado en Safari.
- Sin verificar en Firefox, Safari real ni móvil físico.
