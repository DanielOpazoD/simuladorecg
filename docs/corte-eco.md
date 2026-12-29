# Corte ecocardiográfico móvil · ECG Lab 1.13

## Ficha previa

1. **Aprendizaje.** En 1.12 se alternan esquemas independientes. No se ve qué parte del corazón atraviesa el plano ni qué estructuras aparecen o se pierden en un corte vecino. Girar la cámara podría confundirse con mover el plano.
2. **Mecanismo.** En los mismos casos focales, compartir un plano espacial entre la vista 3D y la imagen sectorial. Partir del volumen etiquetado de Rodero de referencia, del cual se extrajo la malla externa. Deformar el tejido con el reloj del ECG antes de intersectar el haz. Alinear la malla distinta de MQ1995 por referencias anatómicas. Limitar el gesto a una traslación paralela alrededor de cada plano. La cámara mantiene su propio movimiento.
3. **Predicción.** Desplazar el plano a tiempo fijo debe cambiar la sección bidimensional, sus cavidades y sus interfaces ecogénicas. Hacia el ápex se espera menor luz del VI en el eje corto que a nivel medio. El tabique y la pared libre del VD deben permanecer separados. En el centro del territorio, la escala activa se conserva en 1, 0,4, 0 y −0,35. Los tiempos siguen la misma contracción ilustrativa del modelo, sin reloj adicional.
4. **Invariantes.** Mantener el ECG, el tiempo seleccionado en pausa, el patrón y la posición de cámara al desplazar. Al volver al mismo plano, fase, guías y patrón, recuperar idénticos píxeles. No cambiar la adquisición al girar el modelo ni introducir un segundo caso en el atlas. Pueden influir el grosor simulado del haz, la discreción espacial, el acortamiento y las diferencias de geometría entre mallas.
5. **Refutación.** Un eco invariable al desplazar el corte, un movimiento limitado al rótulo, una sección que rota con la pantalla, una región ausente declarada sana, una discordancia de muestra en pausa o la inversión del eje base–ápex invalidan la experiencia.
6. **Aceptación.** Verificar posiciones sobre hitos del volumen, signo y tiempo del movimiento, cortes contiguos y extremos, recorridos de ida y vuelta, ambas mallas, arrastre y teclado, reproducción y pausa, ausencia de WebGL y de datos de volumen. Comparar capturas del programa. No se han contrastado estos cortes con adquisiciones clínicas simultáneas, especialistas ni alumnos.



## Cómo explorar

En **Caso → Eco**, prueba un infarto anterior en V3 y elige PSAX. En **Ver sístole**, observa cómo la línea ámbar identifica un sector endocárdico y la discontinua indica dónde estaría con movimiento normal. Mantén el ECG en pausa y acerca el plano al ápex. Compara el tamaño de la luz ventricular y la pared que entra en el corte. Vuelve al centro y reproduce el latido para distinguir el efecto del tiempo del efecto de desplazar el plano.

- **Plano** permite arrastrar sobre el corazón. El eco y la barra horizontal también admiten arrastre. Las flechas del deslizador ajustan el desplazamiento. Inicio y Fin alcanzan los extremos.
- **Girar** cambia la cámara sin alterar la sección. El eco sigue aceptando el gesto de desplazamiento. El control de retorno junto a la barra centra la lámina. Seleccionar una vista recupera su posición de referencia.
- **Guías** cambia las marcas superpuestas. Si la región queda fuera del corte, el enlace propone una vista de referencia adecuada. No verla impide valorar su movimiento en ese plano.
- Al recorrer el ECG, cambiar de derivación o alternar los grados de movimiento, se conserva el desplazamiento. Cambiar de vista ecocardiográfica conserva la muestra del ECG. El atlas independiente permanece separado.

## Qué se comparte

La [geometría del corte](corte-anatomia.md) determina la posición y la orientación de la lámina sobre la [superficie de Rodero](corte-rodero.md) y la sección del volumen de partida. En [MQ1995](corte-mq.md) se usan los hitos correspondientes de su propia malla. Hay diferencias de anatomía, encuadre y deformación. El plano turquesa representa una extensión del corte y su trazo señala la intersección con la superficie en movimiento. El campo visible del eco es un sector de ese plano.

La imagen se calcula en el equipo a partir del volumen estático de Rodero de 1 mm. Se fijan dispersores sintéticos a los puntos del tejido. El desplazamiento radial depende de la cámara y la profundidad de la pared, con acortamiento longitudinal ilustrativo. La ponderación regional del VI depende de la altura y el ángulo en el eje ventricular. El ejemplo del VD se limita a su pared libre. La función de contracción y el grado los da el mismo reloj que a los dos modelos 3D. Se deforma el tejido antes de proyectarlo. Las tres representaciones comparten fase y territorio aproximado, sin correspondencia milimétrica de sus campos de movimiento.

Para mantener la interacción, se indexan los puntos por las franjas que pueden alcanzar entre los extremos de la contracción. Al arrastrar se recalcula la intersección con un espesor de visualización de 3,8 mm y ponderación decreciente desde el plano central. La textura usa una semilla fija, suavizado anisótropo y compresión logarítmica. Las siglas se colocan a partir de las luces presentes y el contorno se obtiene de la interfaz endocárdica. Se omiten fragmentos breves y contactos tangenciales fuera de los segmentos de referencia en el corte central. Es posible ver tejido de transición sin que haya una pared valorable. La línea de referencia representa otra proyección con el mismo grado de contracción global y movilidad local conservada.

## Límites y comprobación

Se ofrecen traslaciones paralelas alrededor de cuatro referencias. La escala en mm pertenece al volumen. Quedan fuera la angulación libre, una ventana torácica real, el haz calibrado, el detalle de las valvas y músculos papilares y las mediciones de función. El grosor del corte, la resolución y las transiciones entre sectores pueden producir bordes discontinuos o contactos con otra cámara. El ECG no determina la gravedad de la alteración regional. Esta simulación no tiene validación clínica independiente.

Si falta WebGL 2, el barrido continúa en la imagen de eco. Si falta el volumen o se detecta un archivo incompleto, se identifica el esquema de respaldo de [1.12](eco-sincronizada.md) y se retiran la lámina y el control de desplazamiento.

Las pruebas de anatomía, volumen y superficie están en `tests/echo-space.test.ts`, `tests/echo-volume.test.ts` y `tests/heart-slice.test.ts`. Tras compilar, establece `ECG_TEST_URL` en la URL local y ejecuta `node tests/browser-echo.mjs` y `node tests/browser-echo-slice.mjs`. Esta última compara las imágenes antes de soltar el puntero y comprueba el regreso desde el modelo nativo a MQ1995. Las pruebas del simulador no sustituyen la comparación ciega con ecocardiogramas en planos emparejados.
