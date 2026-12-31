# raw.vives 1.0.0

31 de diciembre de 2026 · [rawvives.aleviclop.dev](https://rawvives.aleviclop.dev)

Primera versión estable y cierre del proyecto: el archivo fotográfico de Alex Vicente,
en español e inglés.

## Qué incluye

- **Portada «Cinematic Signature»**: el nombre se levanta detrás de una cordillera real.
- **Home en actos**, con profundidad de campo en WebGL 2 para dos fotografías.
- **Archivo** de 46 fotografías con búsqueda, filtros y estado compartible en la URL.
- **Tres series**, cada una con su propia apertura y secuencia.
- **Una página por fotografía**, con navegación contextual, ampliación y datos de cámara.
- **Contacto y licencias** mediante borradores de correo, sin formularios de terceros.
- Alternativas para movimiento reducido, colores forzados, ausencia de WebGL y de JavaScript.

## Cambios del cierre

- El wordmark de la portada desaparece del todo tras la montaña en pantallas 16:9 y más
  anchas. Antes quedaba flotando el punto de la «i».
- Las fotografías de una serie ya no tapan su título mientras llegan.
- Más resolución en la foto del lago y en la del cierre en móviles de alta densidad.
- Retirados Three.js, un modelo 3D de 2,2 MB, la intro y la escena de marcos: ninguna
  página los usaba.
- `ws` 8.23.4 resuelve cuatro avisos altos en las herramientas de desarrollo.

## Límites conocidos

- Sin comprobar en Safari sobre un dispositivo Apple ni con lector de pantalla real.
- Sin datos de uso reales: la web no incorpora analítica.
- La fotografía 35 se muestra a su tamaño original, 512 × 768 px.
- La portada parte de una fuente de 2400 px; en 4K se amplía hasta 1,6 veces.
- El contacto necesita un cliente de correo configurado en el dispositivo.
