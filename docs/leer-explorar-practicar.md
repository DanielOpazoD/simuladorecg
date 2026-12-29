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

En la columna de casos, vuelve al índice para cambiar de familia o busca directamente por nombre. En pantallas pequeñas usa **Casos** junto al título. Los botones de hallazgo se refieren a tramos del registro mostrado. Las marcas son ayudas didácticas.

En un ejemplo de oclusión anterior, compara el ST de V3 y III. Si el papel desborda la pantalla, **Ir a V3** desplaza la hoja y **Inicio de la hoja** recupera su origen. Se conserva la velocidad y la ganancia. Si las columnas son secuenciales, muestran instantes diferentes.

- **Modelo** identifica los valores del trazado generado. Pulsa cualquier cifra para abrir la comparación con las estimaciones obtenidas del registro.
- **Ajustar** muestra los objetivos de generación aplicables. El objetivo del eje orienta la forma del QRS. El eje resultante depende de la morfología generada y puede diferir del solicitado.
- **Medir** reúne los intervalos automáticos, los calibres y la referencia J/ST. Durante un ejercicio sin resolver solo se ofrecen calibres manuales en el papel.
- **Lectura detallada** conserva la explicación extensa y la ficha de los casos que la tienen. **Más opciones** contiene información y fuentes, guardado, exportación y tema.

### Explorar

Abre el corazón desde la cabecera o entra al eco desde la guía de un caso focal compatible. El acceso directo selecciona la derivación inicial, el plano preferente y la sístole del ejemplo de hipocinesia. El reloj procede del registro del caso. **Plano** desplaza el corte y **Girar** cambia la cámara. La barra junto al botón de reproducción recorre el tiempo. Una pared fuera de plano no se puede evaluar en ese corte.

En móvil, **Ambos** recupera la vista conjunta tras ampliar una imagen. Las capas y las velocidades adicionales se encuentran en **Opciones**. En equipos sin WebGL se conserva la lectura del ECG y el eco. El atlas de MQ1995 contiene ejemplos independientes con su propio reloj. **Caso** vuelve a la señal del simulador.

### Practicar

Cada ejercicio presenta el trazado antes de las alternativas. La pista propone el mismo orden de lectura en todos los casos. Al responder se muestra la referencia del ejercicio y una comparación. Si se eligió otra opción, la comparación trata sobre esa elección. Al acertar se usa una alternativa del temario. **Ver en el ECG** lleva a la derivación de interés y señala un fragmento cuando existe una marca estudiada para ese hallazgo. **Leer** recupera el caso actual sin generar otro registro.

## Verificación reproducible

Con la compilación servida localmente, define `ECG_TEST_URL` con la dirección del simulador y ejecuta `node tests/browser-study.mjs`. La prueba usa Chromium, recorre 14 ejercicios mediante un sorteo controlado y comprueba los ocho accesos focales. Verifica los estados de visibilidad, la representación accesible, el caso y la derivación al volver. La malla se prueba por separado con `node tests/browser-echo-slice.mjs`. Los controles numéricos tienen su propio recorrido en `node tests/browser-quick-adjust.mjs`.
