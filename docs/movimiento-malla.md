# Movimiento regional en la superficie de Rodero

## Ficha previa

1. **Defecto y aprendizaje.** Hasta la versión 1.10.0 el resaltado de la pared acompañaba un acortamiento ventricular uniforme. Una pared resaltada podía interpretarse como disfunción ya simulada o una alteración del ST como prueba de un patrón de contractilidad.
2. **Mecanismo y dominio.** En la superficie externa [de Rodero y cols.](../public/anatomy/README.md), en mm LPS, modificar la excursión del territorio seleccionado en los ejemplos focales agudos y crónicos. El eje largo va del ápex hacia la base. La superficie es única, sin endocardio. El modelo ilustra desplazamiento y conserva el giro pasivo. Quedan fuera la estimación de engrosamiento, deformación clínica, motilidad de un paciente e inferencia desde el ECG.
3. **Predicción.** A igualdad de muestra, durante el acortamiento ventricular, el núcleo debe acercarse al eje en el estado de referencia, acercarse menos en hipocinesia, conservar el radio en acinesia y alejarse en discinesia. Se ensayarán multiplicadores de excursión activa de 1, 0,4, 0 y −0,35 para separar visualmente las categorías. Son elecciones gráficas adimensionales. La envolvente ventricular del caso define el inicio, el máximo y la recuperación. En reposo los estados deben coincidir.
4. **Invariantes y confusores.** Mantener la temporización, rotación, cámaras remotas, señal y geometría de control. El movimiento persiste al ocultar los colores. Evitar saltos en el borde y mantener los vasos sobre su superficie. La perspectiva, el giro, la proximidad al eje y las etiquetas de cámara aproximadas afectan a la apariencia.
5. **Refutación.** Una protrusión diastólica nueva, un movimiento atribuible solo al color, pliegues o vasos despegados, alteración de otra cámara, acortamiento central preservado en acinesia, transformación en patrones sin foco o un cambio del reloj invalidarían el mecanismo.
6. **Aceptación.** Verificar zonas de transición y trayectorias de vértices en diferentes fases, inspeccionar las mallas renderizadas con WebGL 2 y contrastar con la versión anterior y controles sin foco. Los resultados serán internos. Se requiere revisión anatómica externa y evaluación con docentes y alumnos para validar la utilidad del modelo.

## Geometría y alcance

La vista ligera utiliza la [misma superficie media de Rodero](../public/anatomy/README.md) y los [mismos sectores y trayectos](coronarias-malla.md) que ECG Lab 1.10.0. En LPS, X apunta hacia la izquierda del paciente, Y hacia la espalda y Z hacia la cabeza. El eje docente sale del ápex (46, −35, −43) mm en la dirección (−58, 43, 59). Los 25 502 vértices y sus etiquetas proceden de la anatomía de referencia. El eje, las amplitudes, el giro y las fronteras son decisiones de visualización del simulador. El artículo de Rodero describe la anatomía de origen y no proporciona estos patrones de movimiento.

La deformación se calcula en coordenadas materiales, antes del giro de la cámara. El motor recibe la envolvente ventricular del [reloj del caso](movimiento-regional.md). En cada vértice, el movimiento de referencia combina un desplazamiento longitudinal, una reducción del radio y un giro. Se separa la rotación de la variación del radio para que, en acinesia, el giro pasivo por sí solo no aumente la distancia al eje. Se multiplica la excursión radial y longitudinal por el factor del patrón en el núcleo del sector. El giro pasivo se mantiene. Por esta razón, al girar la vista o durante el latido, un punto de la zona acinética puede cambiar de posición y conservar su radio.

La transición hacia tejido remoto se prepara una vez por territorio. Se restringe la variación de la máscara a lo largo de las aristas de la propia malla, con una rampa de 16 mm y un suavizado cúbico de ambos extremos. La pendiente final queda acotada a 1,5 / 16 por mm. La anchura elegida limita pliegues al invertir el acortamiento sin perder el núcleo de los sectores pequeños. Es un ajuste interno de continuidad gráfica. No modela una zona de penumbra, extensión de la lesión ni un gradiente clínico. Los vértices externos al sector mantienen su movimiento de referencia incluso en el límite de cámara.

La iluminación usa el gradiente de la máscara en el plano tangente. Cada anillo coronario toma el valor de la máscara interpolado en su centro proyectado sobre la pared. Ambos usan la deformación del mismo fotograma. Los controles de color y de arteria son independientes del movimiento. Las regiones difusas, de riesgo sin foco infartado o indeterminadas conservan el movimiento de referencia.

## Comprobaciones

Para repetir los controles de la malla, ejecutar `npx vitest run tests/heart-motion.test.ts tests/heart-coronaries.test.ts`. Comprueban los dominios, el sentido de los factores, la distribución de los núcleos, la frontera entre cámaras, el límite de pendiente por arista y el gradiente sobre un plano de orientación conocida.

Para comprobar la geometría renderizada, montar el componente aislado en Chromium con WebGL 2, lienzo de 420 × 420 y la malla distribuida. Mantener constante la señal de activación, usar impulso auricular mecánico nulo y variar solo el parámetro de acortamiento ventricular. Registrar la posición de los vértices de cada malla con `transformFeedbackVaryings`, capturando `gl_Position` y usando `drawArrays` en el orden original de vértices. La pasada de medición usa ángulos de cámara cero y escala unitaria. Invertir únicamente la permutación de ejes, la escala de profundidad y la traslación. Comprobar los vértices en reposo contra `heart.bin` como control de registro antes de interpretar excursiones.

En la primera prueba, invertir matemáticamente los giros de la cámara en JavaScript dejó diferencias de hasta 0,025 mm en los vértices laterales en reposo. Esta discrepancia del instrumento superaba la tolerancia de 0,00015 mm elegida para la conversión entre representaciones de coma flotante. La pasada independiente con cámara alineada elimina esa dependencia de la trigonometría del navegador. Las capturas de pantalla se obtienen por separado con las cámaras habituales.

Para cada triángulo, contrastar el producto escalar de su normal orientada con la del estado de referencia a igual acortamiento. Un valor negativo indica una posible inversión. Para cada arteria, calcular la distancia entre el centro de cada sección y el triángulo vecino más próximo, recorriendo los 80 centroides más cercanos. Para el núcleo, comparar la variación de la distancia al eje largo frente al control de referencia. Excluir del cociente excursiones radiales de referencia inferiores o iguales a 0,5 mm, en particular en el ápex. Mantener el control absoluto longitudinal para todos los vértices del núcleo. Estas son pruebas de coherencia interna del dibujo y de su continuidad.

## Resultados técnicos

Con Chromium 153 y SwiftShader se comprobaron 34 estados con cámara alineada. Para cada una de las seis regiones se capturaron el reposo y los cuatro patrones a acortamiento máximo. Se añadieron los cuatro patrones al 50 % del acortamiento de referencia en la pared anterior. Los sectores y la transición se seleccionaron sobre esta misma malla, por lo que la evaluación es interna. En la vista de referencia se obtuvieron los siguientes recuentos y medianas de excursión radial en mm del modelo. El signo positivo apunta hacia el eje. La fracción de vértices expresa cuántos entraron en el control radial de los que formaban el núcleo.

| Región | Vértices con excursión de referencia > 0,5 mm / núcleo | Normal | Hipocinesia | Acinesia | Discinesia |
| --- | ---: | ---: | ---: | ---: | ---: |
| Anterior | 313 / 323 | 2,10 | 0,84 | 0,00 | −0,74 |
| Inferior | 256 / 256 | 5,34 | 2,14 | 0,00 | −1,87 |
| Posterolateral | 437 / 437 | 6,63 | 2,65 | 0,00 | −2,32 |
| Lateral | 418 / 418 | 6,55 | 2,62 | 0,00 | −2,29 |
| Posterior | 154 / 154 | 6,32 | 2,53 | 0,00 | −2,21 |
| VD | 613 / 613 | 7,53 | 3,01 | 0,00 | −2,64 |

El error de registro en reposo fue inferior a 0,000005 mm. El error absoluto del cociente radial fue inferior a 0,000007 y el de excursión longitudinal inferior a 0,000008 mm. Son tolerancias de cálculo del gráfico. Ningún vértice externo al campo se separó de su posición de referencia. En los 51 000 triángulos no hubo inversiones respecto al control en esas fases. El máximo de las distancias de los centros de sección arterial a la superficie fue inferior a 0,444 mm, con realce gráfico nominal de 0,24 mm. El control de orientación local no descarta por sí solo toda intersección de caras distantes.

Se inspeccionaron las vistas de superficie con pared y vaso en las seis regiones. Al girar siete pasos con la flecha derecha desde la pared anterior se apreció el abombamiento sistólico en el perfil. El centrado recuperó la imagen inicial. En la vista anterior se comprobó además que ocultar las capas conservase la geometría y que las fases aguda y crónica compartiesen la misma deformación al elegir el mismo patrón. Las capturas de control anterior sin alteración regional y de corazón sin mapa coincidieron píxel a píxel con la revisión `ca60af3`. El cambio del parámetro regional no alteró las capturas de control difuso, sin foco y de riesgo. El cálculo de transición se ejecuta al cambiar de territorio y se reutiliza en los fotogramas posteriores. No se midió la fluidez en dispositivos físicos.

La evaluación de desplazamiento mide el gráfico exterior. La forma de la cavidad, el espesor miocárdico, el acoplamiento mecánico y la función sistólica del paciente quedan fuera de esta prueba. Una evaluación externa necesitaría registrar y comparar superficies o segmentos cardíacos observados en estudios independientes y comprobar la interpretación de esos movimientos con especialistas.
