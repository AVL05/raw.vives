# raw.vives — Cinematic Motion de la home (Fase 03B.3)

La composición aprobada en 03B.2 (`RAW_VIVES_HOME_NARRATIVE.md`) es completa sin
movimiento. Esta capa solo la mueve: transforms, opacidad y, en un único recorte
pequeño, `clip-path`. No hay WebGL, ni dependencias nuevas, ni captura del scroll.

## Arquitectura

| Pieza | Papel |
| --- | --- |
| `lib/motion/cinema.ts` | Lenguaje: curvas, duraciones, ritmos, profundidad por ancho y condiciones de media |
| `lib/motion/home-choreography.ts` | Una función por acto o pieza; se adhiere a `data-act`, `data-cine` y clases de composición |
| `components/home/home-motion.tsx` | Único cliente: `gsap.matchMedia`; no renderiza nada |
| `app/home-motion.css` | Superficies que se mueven (sombras, cortinillas, máscaras de título, barrido de la mesa) y estados de puntero/foco |

Los actos siguen siendo Server Components. No hay estado de React por fotograma ni
bucles propios: ScrollTrigger y el ticker compartido con Lenis.

Cada pieza (cabecera, escena, capítulo, acto) se monta cuando está a menos de
1,2 pantallas (`IntersectionObserver`), para no crear todo al hidratar.

## Lenguaje de movimiento

- **Llegadas** (una sola vez): `expo.out`, 1,15 s; líneas de título que suben por una
  máscara; escalonado de 0,09 s (líneas) y 0,14 s (copias).
- **Cámara** (ligada al scroll, lineal): sigue el scroll en los dos sentidos.
- **Luz**: `power2.inOut`; la oscuridad se usa para el foco y la noche.
- **Profundidad**: en pantallas estrechas los recorridos se reducen a la mitad y se
  quitan las paralajes de cartelas y del mosaico.
- **Ritmo**: impacto (hero, lago), contemplación (cascada), inmersión (pasarela,
  noche), descanso (contacto y preguntas, sin animación).

## Regla de imagen

Las cámaras descansan en escala 1 donde la fotografía se lee: allí se ve entera,
con su firma. La escala solo recorta mientras la copia llega o se va
(`DESIGN.md`, regla de imagen).

## Coreografía

| Acto | Movimiento |
| --- | --- |
| I Llegada | Sin cambios. La transición ocurre sobre la cola del hero que se funde |
| II Identidad | La frase se lee con la luz: primera mitad, el detalle que se abre dentro, segunda mitad. La placa viaja en un plano más cercano |
| III·1 Sendero | El marco se abre por los cuatro lados mientras la cámara se retira |
| III·2 Pasarela | Cortina vertical y avance hacia el punto de fuga del camino |
| III·3 Cascada | Nada se desplaza: la copia sale de la oscuridad y vuelve a ella; nunca supera escala 1 |
| III·4 Lago | El gran momento: copia enmarcada que rompe el marco hasta llenar la pantalla, con 70 svh sostenidos en ≥ 900 px de ancho y más de 540 px de alto (CSS `sticky`) |
| III·5 Estrellas | El cielo gira lentamente al amanecer de la sombra; la cámara crece desde `94% 50%`, junto a la firma, que no sale del encuadre |
| IV Oporto | Portada descubierta por cortinilla y tira de contactos que pasa |
| IV Piedra atlántica | Fotogramas a distintas profundidades (en móvil, llegada escalonada) |
| IV Pequeños encuentros | Copias que se posan sobre la mesa, ligeramente giradas |
| V Archivo | La mesa de luz se enciende con un solo barrido; foco y puntero atenúan los demás fotogramas (solo CSS) |
| VI Autor | Las dos mitades del nombre se encuentran; los créditos entran en orden |
| VI Cierre | La fotografía 66 se ilumina una sola vez (sin parpadeo) y la cámara se retira |

## Pantallas bajas

Con 540 px de alto o menos (sobre todo un teléfono en horizontal) manda la altura,
aunque el ancho pase de 900 px:

- cada fotografía que se lee cabe entera bajo la navegación, sin el recorte
  monumental ni el pie superpuesto (`app/home-acts.css`);
- no hay tramo sostenido y la coreografía es la estrecha, con recorridos a la
  mitad y sin la capa WebGL del lago (`cinemaMedia` en `lib/motion/cinema.ts`).

El fondo del cierre se mantiene a sangre: es composición, no una copia que leer.

## Progressive enhancement

- Sin JavaScript, con `prefers-reduced-motion` o `forced-colors`, la home es la
  composición de 03B.2: sin sombras, cortinillas, tramo sostenido ni barrido.
- El tramo sostenido del lago lo reserva CSS desde el primer pintado
  (`scripting: enabled`), sin saltos al hidratar.
- Lo que ya está pintado en pantalla nunca vuelve a un estado oculto.
- Cada capítulo de serie es un enlace estirado desde su título. Ningún antecesor
  de ese enlace puede recibir `transform` u `opacity`: el área clicable se
  encogería o quedaría bajo las fotografías. Se anima el texto dentro del enlace
  (`tests/e2e/home-motion.spec.ts`).

## Puntos de integración para WebGL

Los usa la capa de la 03B.4: ver `RAW_VIVES_HOME_DEPTH.md`.

- Progreso de cada escena: `ScrollTrigger.getById(journeySceneId(n)).progress`
  (no escribe en el DOM por fotograma).
- `data-scene-state="active" | "idle"` en cada escena.
- `data-photo-plane`, `--ratio` y `--native` en cada caja; el `<img>` es la
  degradación.
- `data-journey-focus` nombra la composición de cada escena.

## Filtro SVG del hero

Medido en GPU Intel UHD (D3D11): con el hero fuera de pantalla, mantener o quitar
la copia filtrada no cambia el tiempo de fotograma ni el raster. Chromium ya lo
descarta; no se ha añadido suspensión.
