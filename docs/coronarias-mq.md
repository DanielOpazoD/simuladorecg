# Pared ventricular y coronarias en la escena de MQ1995

## Ficha clínica previa

1. **Aprendizaje.** La animación temporal por sí sola no explica qué pared se relaciona con un patrón de varias derivaciones. Dar por segura una única arteria a partir de un desnivel del ST sería engañoso.
2. **Dominio.** La vista del caso añade una capa regional y otra arterial a la geometría de MQ1995. La localización es docente y genérica. El anfitrión aporta el territorio y, solo cuando procede, una arteria de referencia. Se excluyen la reconstrucción individual, la localización de una estenosis, la perfusión cuantitativa y la viabilidad.
3. **Predicción.** El resaltado se mueve con el tejido y con el árbol coronario original, sin retraso adicional respecto al reloj de la escena. El sector ventricular ocupa una región continua de contorno gradual. El color arterial se limita a la rama correspondiente. No hay una arteria focal en el ejemplo difuso.
4. **Invariantes.** El latido, las cámaras activas y el tiempo en milisegundos no dependen de las capas visibles. El giro, la perspectiva, la interposición de tejido y la variabilidad de la dominancia coronaria pueden alterar la apariencia. Se preservan las transparencias y los descartes del corte.
5. **Refutación.** Invalidarían la propuesta un vaso flotante, la iluminación de venas en lugar de arterias, invertir la pared anterior e inferior, colorear el epicardio entero en la forma subendocárdica o recolocar la cámara en cada fotograma.
6. **Aceptación.** Contrastar las ramas con las etiquetas del atlas y las regiones con sus ejes cardíacos. Revisar en WebGL cada territorio y la visibilidad de los vasos, los cambios de capa y de fase, el encuadre y la ausencia de color regional fuera de la función. Quedan pendientes la revisión independiente por especialistas y la evaluación del aprendizaje con casos no usados en el desarrollo.

## Cómo leer la escena

Las capas del caso se activan en `escena=ritmo` mediante el campo opcional `perfusion` del mensaje `mq:rhythm`. La [fuente redistribuible del visor](../public/atlas/source.zip) incluye la especificación y un ejemplo. El visor recibe identificadores de región, arteria, fase y capa, junto con un contador para volver a centrar la vista. No recibe muestras, identificadores de pacientes ni mediciones clínicas.

- **Ámbar.** Región docente del ventrículo. El tono más pálido identifica la fase crónica y la intensidad menor distingue una zona en riesgo. La textura, la iluminación y el borde suavizado no miden gravedad, espesor ni flujo.
- **Turquesa.** Familia arterial elegida en el simulador. Se conserva la anatomía de las ramas del modelo, incluida su descendente posterior dependiente de la coronaria derecha. Elegir otra arteria de referencia no reconstruye una dominancia distinta ni sitúa una lesión puntual.
- **Etiquetas.** Nombres de las arterias principales. El atlas decide qué puntos se ven al girar o abrir el corazón. En la vista exterior con las capas activas se oculta el dibujo de las vías de conducción para distinguir los vasos.
- **Tiempo.** La malla se deforma con el reloj de la escena. La versión 1.11.0 incorpora [movimiento regional opcional](movimiento-mq.md) en los escenarios focales. La circulación y la evolución del tejido quedan fuera del modelo.

La región difusa representa una franja subendocárdica del VI. Se aprecia mejor en el corte. Si el caso no define una arteria o una distribución focal, se omite ese color.

## Correspondencia y comprobaciones técnicas

Se fijó la [revisión original de MQ1995](https://github.com/MQ1995/ecg-study-tool/tree/bca068e3e2a57efc203949aa3c9dc2d6be8812a7). En `src/model.js` se tomaron el origen ventricular, el eje longitudinal y las direcciones transversales. La pared se calcula en coordenadas del tejido en reposo antes de la deformación. Los ejemplos anterior e inferior se orientan según los sectores del material docente original. Las demás regiones son aproximaciones geométricas. No se asignan segmentos de la AHA ni se supone que todas las personas compartan la misma distribución coronaria.

La geometría arterial de `src/forme.dati.js` contiene 5.240 vértices y 10.012 triángulos repartidos en 13 tubos y 26 tapas. En esta revisión, la descendente anterior y sus ramas agrupan 1.360 vértices, la derecha 2.664 y la circunfleja 1.168. Quedan 48 sin resaltar en la zona común del tronco y la bifurcación. Ningún vértice pertenece a dos grupos. Para repetir la comprobación al actualizar el atlas, buscar el vértice arterial más cercano a cada punto de `src/etichette.dati.js` y verificar su grupo. Los 16 puntos de las cuatro arterias y el del tronco coincidieron en esta versión. Es una prueba de correspondencia interna con el atlas.

### Comprobación visual reproducible

1. Desde la raíz, comprobar el visor con `python3 scripts/prepare-study-atlas.py --check`. Servir la carpeta `public` en un servidor local. Cargar el marco de ritmo del ejemplo de `README.md` del ZIP y esperar `mq:ready`.
2. Enviar el mismo estado cardíaco con `mode` en `intero`, `layer` en `both` y `phase` en `acute`. Probar `anterior/lad`, `inferior/rca`, `lateral/lcx`, `posterior/lcx`, `posterolateral/lcx` y `rv/rca`, incrementando `reset` entre territorios. El caso `diffuse/none` se visualiza con `mode` en `spaccato`.
3. En cada familia arterial, alternar `squeeze` de 0 a 1. Activar las etiquetas y esperar a que el motor compruebe la profundidad. Verificar que el trayecto resaltado permanece unido a la superficie, que los nombres siguen sus puntos y que los vasos que quedan detrás de la pared no se proyectan sobre ella en la vista exterior.
4. Girar el corazón. Alternar `wall`, `artery`, `off` y `both` sin cambiar `reset`. Debe conservarse el giro. Al omitir `perfusion`, deben reaparecer el sistema de conducción y el grupo de etiquetas habitual.
5. Para reproducir la comprobación de la fase, utilizar `anterior/none` con `chronic` y `anterior/lad` con `risk`. Confirmar que el reloj sigue la misma secuencia al cambiar de fase.

En Chromium con WebGL 2 se revisaron los siete territorios, los extremos de la contracción en las tres familias arteriales y el retorno a la escena sin las capas. Se verificó que el visor rechazara los campos fuera del protocolo y que el archivo de fuentes se reprodujera sin modificar el programa original. La generación del mapa de profundidad para las etiquetas puede tardar en el renderizado por software.
