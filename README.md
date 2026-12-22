# Heavy Water

Juego de surf de olas gigantes para el navegador, en computadora y teléfono. Está hecho con WebGL 2 (OpenGL ES 3.0) puro, sin librerías.

Hay dos olas:

- **Jaws** (Peʻahi, Maui, Hawái): una pared de 13 metros, larga y rápida.
- **Teahupoʻo** (Tahití): más corta y gruesa, con un tubo redondo.

Ganas puntos con giros, tiempo dentro del tubo y aéreos. El récord se guarda en el navegador. La interfaz está en español e inglés.

## Controles

| Acción | Teclado | Teléfono |
| --- | --- | --- |
| Subir o bajar la ola | ↑ ↓ o W S | Arrastra el pulgar arriba o abajo |
| Ganar velocidad | Flecha hacia adelante | Arrastra hacia adelante |
| Frenar para entrar al tubo | Flecha hacia atrás | Arrastra hacia atrás |
| Pausa | P o Esc | Botón de pausa |

En Teahupoʻo se avanza hacia la derecha (→) y en Jaws hacia la izquierda (←). Para volar, pega al labio con velocidad.

## Cómo abrirlo en tu computadora

El juego carga sus fotos con `fetch`, así que necesita un servidor local. Desde esta carpeta:

```bash
python3 -m http.server 8000
```

Luego abre <http://localhost:8000>. Hace falta un navegador con WebGL 2: Chrome, Edge, Firefox o Safari recientes.

## Archivos

- `index.html`: pantallas, estilos y textos.
- `game.js`: la forma de la ola, los shaders, la física, el surfista, el sonido y la cámara.
- `img/`: cielos, montañas y fotos del menú.

Para ajustar una ola, cambia sus valores en `LEVELS`, al principio de `game.js`: altura (`H`), largo del tubo (`tube`), velocidad (`peel`), duración (`time`) y colores.

## Créditos de fotos

Dos de estas licencias exigen dar crédito. Si publicas el juego, deja esta lista y la página "Créditos de fotos" del menú.

- Ola de Teahupoʻo y cielo del amanecer: [Olivier Dugornay, Ifremer](https://commons.wikimedia.org/wiki/File:Vague_de_Teahupoo_%28Tahiti%29_%28Ifremer_00783-89469_-_49356%29.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Recortada; el cielo se retocó para el juego.
- Montañas de Tahití y cielo nublado que se usa en Jaws: [Matthew Dillon](https://commons.wikimedia.org/wiki/File:Tahiti,_French_Polynesia_-_Teahupo%27o_%2848059067803%29.jpg), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Recortada, silueteada y reflejada.
- Ola de Jaws: [delfi de la Rua](https://commons.wikimedia.org/wiki/File:Jaws,_Haiku-Pauwela,_United_States_%28Unsplash_h5MOww0dHE%29.jpg), [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Recortada.

La costa de Maui se dibujó para el juego.
