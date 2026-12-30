# Leer, Explorar y Practicar

## Ficha de cambio

1. **Defecto.** El catálogo anticipa la familia del ejercicio, incluso en casos con una única respuesta de esa familia. Ajustes y estimaciones compiten con la lectura. El esquema y el eco tienen relojes independientes.
2. **Mecanismo.** La navegación conserva información del caso en la prueba. Controles de edición y cifras obtenidas por métodos distintos aparecen al mismo nivel. Hay dos caminos para observar la misma pared.
3. **Predicción.** Al separar las tres tareas se podrá leer el papel sin abrir ajustes, explorar el caso desde la derivación relevante y responder con el catálogo fuera de la vista y de la navegación accesible.
4. **Invariantes.** Preservar señales, tiempos auriculares y ventriculares, intervalos, escala del papel, límites del modelo y relación entre derivaciones, pared, arteria y corte. La contractilidad es un ejemplo elegido, nunca una inferencia del ST.
5. **Refutación.** Fallaría si una respuesta se revela por navegación o texto accesible, si cambia la señal al alternar vistas, si una pared se abre en un plano incompatible o si el ECG queda inaccesible en móvil.
6. **Aceptación.** Probar selección, medición, exploración y práctica con teclado y puntero, escritorio y móvil. Revisar las 14 preguntas, controles de corte y sincronía, y ejecutar la regresión del motor. La verificación funcional no acredita precisión diagnóstica ni eficacia educativa.

## Recorrido de estudio

### Leer

En **Ritmo sinusal**, pulsa **Ver el eje en II**. Compara la R y la S de los dos ejemplos. Alterna **QRS ampliado** y **Latido completo**. Al desplegar **Ver I y aVF en los mismos ejemplos** puedes confirmar en qué cuadrante se encuentran ambos ejes.

En la columna de casos, vuelve al índice para cambiar de familia o busca directamente por nombre. En pantallas pequeñas usa **Casos** junto al título. Los botones de hallazgo se refieren a tramos del registro mostrado. Las marcas son ayudas didácticas.

En la oclusión de la descendente anterior, **Ver V3 y III juntas** abre las dos derivaciones con el mismo cursor y la escala de la ampliación. El par y la fase inicial dependen del ejemplo. **Comparar casos** abre dos ECG independientes.

La calibración indica si las columnas corresponden a instantes distintos (**Secuencial**) o al mismo tiempo (**Simultáneo**). Con desplazamiento horizontal, **Ir a V3** localiza la primera derivación. Si la segunda queda fuera de la vista, el atajo ofrece **Ir a III**. La flecha hacia el inicio recupera el origen de la hoja. Se conservan velocidad y ganancia.

- **Modelo** identifica los valores del trazado generado. Pulsa cualquier cifra para abrir la comparación con las estimaciones obtenidas del registro.
- **Ajustar** muestra los objetivos de generación aplicables. El objetivo del eje orienta la forma del QRS. El eje resultante depende de la morfología generada y puede diferir del solicitado.
- **Medir** reúne los intervalos automáticos, los calibres y la referencia J/ST. Durante un ejercicio sin resolver solo se ofrecen calibres manuales en el papel.
- En las pantallas de hasta 376 px con tamaño de letra predeterminado, el zoom está dentro de **Vista**. **Lectura detallada** conserva la explicación extensa y la ficha de los casos que la tienen. **Más opciones** contiene información y fuentes, guardado, exportación y tema.

### Explorar

En **QRS**, selecciona dos derivaciones del caso actual. Compara las formas a igual escala. En las derivaciones de los miembros, la flecha gris señala el polo positivo de cada una. En las precordiales, la fila inferior recorre V1 a V6. [Ver criterios y límites](qrs-visual.md). **Volver** recupera el mapa en el mismo instante.

Abre el corazón desde la cabecera o entra al eco desde la guía de un caso focal compatible. El acceso directo selecciona la derivación inicial, el plano preferente y la sístole del ejemplo de hipocinesia. El reloj procede del registro del caso. El selector **Plano** permite elegir entre cuatro cortes. El selector **Movimiento** cambia el ejemplo regional. En la barra de arrastre, **Plano** desplaza el corte y **Girar** cambia la cámara. La barra junto al botón de reproducción recorre el tiempo. Una pared fuera de plano no se puede evaluar en ese corte.

En móvil, abre **Opciones** para ampliar una imagen. **Ambos** recupera la vista conjunta. En pantallas bajas el selector de origen **Caso / Atlas 3D** se muestra al abrir **Opciones** en Eco. Las capas y las velocidades adicionales se encuentran en **Opciones**. En equipos sin WebGL se conserva la lectura del ECG y el eco. El atlas de MQ1995 contiene ejemplos independientes con su propio reloj. **Caso** vuelve a la señal del simulador.

### Practicar

Cada ejercicio presenta el trazado antes de las alternativas. Si falta espacio, **Responder ↓** lleva el foco a las opciones. Cada grupo reúne cuatro patrones del temario que pueden aparecer con las mismas alternativas. Durante la sesión se recuerda el último grupo de cada patrón para evitar repetirlo. Los grupos contrastan organización auricular, conducción AV, complejos anchos o repolarización regional. La pista propone el mismo orden de lectura en todos los casos. Al responder se muestra la referencia del ejercicio y una comparación. Si se eligió otra opción, la comparación trata sobre esa elección. Al acertar se puede consultar el contraste con otra opción del mismo grupo en el detalle de estimación. Este detalle conserva las cifras y el método. Los límites de interpretación siguen junto al hallazgo. **Ver en el ECG** lleva a la derivación de interés y señala un fragmento cuando existe una marca estudiada para ese hallazgo. **Leer** recupera el caso actual sin generar otro registro.

## Verificación reproducible

Con la compilación servida localmente, define `ECG_TEST_URL` con la dirección del simulador y ejecuta `node tests/browser-study.mjs`. La prueba usa Chromium, recorre 14 ejercicios mediante un sorteo controlado y comprueba los ocho accesos focales. Verifica los estados de visibilidad, la representación accesible, el caso y la derivación al volver. La malla se prueba por separado con `node tests/browser-echo-slice.mjs`. Los controles numéricos tienen su propio recorrido en `node tests/browser-quick-adjust.mjs`.

## Ficha de simplificación 1.15

1. **Defecto y aprendizaje.** «Comparar» puede conducir a dos casos cuando se piden derivaciones de un mismo latido. En móvil la comparación mecánica queda debajo del primer encuadre. En práctica el conjunto fijo de respuestas identifica el ejercicio.
2. **Mecanismo y dominio.** Cambiar presentación y navegación del registro sintético vigente. Usar el par y la fase de la lección coronaria solo si existe una ventana compartida. Los controles de eco actúan en los ejemplos con motilidad disponible. La práctica conserva sus 14 referencias.
3. **Predicción.** Una acción abre ambas derivaciones sobre el mismo tiempo. Cambiar plano o motilidad en pausa conserva la muestra. Cada patrón se podrá presentar con más de un conjunto de alternativas. La respuesta será alcanzable sin cambiar el zoom.
4. **Invariantes y confusores.** Preservar muestras, reloj, escalas, procedencia de cifras y límites interpretativos. Distinguir columnas secuenciales de simultáneas, pared fuera de plano de contracción normal y mecanismo configurado de diagnóstico. Considerar zoom, texto ampliado, variantes, ruido, inversión de electrodos y ausencia de WebGL.
5. **Refutación.** Cualquier regeneración al explorar, salto a otra fase al cambiar la vista, alternativa duplicada o exposición de la respuesta antes del intento invalida el cambio.
6. **Aceptación.** Pruebas de conjuntos, navegación por teclado y tacto, cortes y señal. Inspección en navegador estrecho y escritorio. Sin cambios en fisiología, física de adquisición o anatomía. Quedan pendientes la validación clínica externa y el estudio de transferencia con alumnos.
