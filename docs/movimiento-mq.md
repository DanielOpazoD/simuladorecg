# Movimiento regional en la escena de MQ1995

## Ficha previa a la implementación

1. **Defecto y aprendizaje.** El color marca la pared infartada, pero todo el ventrículo se acorta por igual en el modelo. Un estudiante podría inferir contractilidad preservada en todos los casos o deducir el grado de disfunción a partir del ST.
2. **Mecanismo y dominio.** El ejemplo docente modifica la excursión radial local en la geometría ventricular de MQ1995 dentro de la vista Caso. Se limita a territorios focales agudos o antiguos, incluido el VD. Quedan fuera el patrón difuso, las zonas en riesgo, el atlas autónomo y las escenas sin foco. No se estima la mecánica de una persona.
3. **Predicción.** En el centro de un sector libre y respecto de la excursión radial de referencia, conservar la dirección con menor amplitud en hipocinesia (factor de dibujo 0,40), anular el componente activo en acinesia (0) e invertirlo en discinesia (−0,35). Son factores sin unidades, escogidos para distinguir signos y amplitudes en pantalla, sin umbrales clínicos. El cambio debe seguir la misma contracción que MQ calcula desde el evento del ECG y desaparecer en reposo. Para una excursión de referencia mayor de 0,1 cm en la geometría del modelo, se admitirá un error de 0,01 en el factor del centro al leer el shader con precisión simple.
4. **Invariantes y confusores.** Mantener la torsión y la traslación longitudinal comunes, la posición de los vasos respecto del tejido, los tiempos, la actividad eléctrica, el cambio de perspectiva y el movimiento del sector remoto. Las coronarias y el corte han de compartir la deformación aunque se oculten las capas. El borde territorial, el arrastre pasivo, la proyección y la corrección geométrica de la TAC pueden alterar la excursión aparente.
5. **Refutación.** Un abombamiento en reposo, movimiento disfuncional en la pared contraria, un signo radial erróneo, un vaso flotante, un corte abierto por la deformación o una región que recupere la contracción al apagar el color invalidarían la propuesta.
6. **Aceptación.** Verificar trayectorias del shader y las capas sobre la malla distribuida, comparar reposo, contracción y recuperación, mirar capturas de la escena real en varios planos y verificar el paquete del visor. Quedan pendientes la revisión por especialistas, la comparación externa con cine de pacientes y el estudio del aprendizaje.

## Qué se modifica

La referencia anatómica es [ECG Study Tool de MQ1995, revisión bca068e](https://github.com/MQ1995/ecg-study-tool/tree/bca068e3e2a57efc203949aa3c9dc2d6be8812a7). El [paquete de fuentes](../public/atlas/source.zip) conserva la geometría de `src/mesh.js` y `src/forme.dati.js`, el marco cardíaco de `src/model.js` y la función de deformación de `src/ui.js`. La [revisión clínica](movimiento-evidencia.md) recoge las definiciones y los límites de su traducción gráfica. La [ficha del simulador](movimiento-regional.md) describe la selección de casos y el reloj.

La adaptación de [visor.js](../public/atlas/visor.js) calcula en la malla de reposo un peso regional entre 0 y 1. Usa el eje hacia el ápex, la dirección transversal hacia el VD y la dirección diafragmática de MQ. Los centros angulares de la pared anterior, inferior, lateral, posterior y posterolateral son 299°, 91°, 202°, 124° y 166° en este marco. El VD usa la pared libre externa hacia el lado derecho. La transición mecánica es más amplia que el borde de color para que la pared y los vasos vecinos se desplacen de forma continua.

Si el radio de reposo es `r`, el radio que MQ alcanzaría en este instante es `q`, el peso es `w` y el factor gráfico es `g`, el radio resultante es `q + (1 − g)·w·(r − q)`. El cambio precede a la torsión y la traslación comunes. Se aplica al miocardio, la grasa de superficie, las coronarias, las venas, el plano de corte y la red de conducción. Para el cálculo de normales se estima también el gradiente del peso con diferencias centradas a 0,025 cm en las unidades de la malla. El campo se actualiza al cambiar de territorio. Los cambios de patrón solo modifican un parámetro del shader.

La amplitud depende del mismo `squeeze` que recibe el visor del caso. En la relajación, una misma amplitud sigue la misma trayectoria de vuelta. El espectador puede comparar a igual instante con o sin color. La vista anterior inicial se orienta para ver simultáneamente el perfil de la pared y la descendente anterior. Al alternar los cuatro ejemplos se conserva la cámara.

## Comprobación interna

Se recogió la salida de `deform(position)` por *transform feedback* de WebGL 2 antes de la corrección estática de TAC. Se usaron el shader adaptado, los 48 017 vértices ventriculares originales y el campo calculado por el visor. Se fijó el impulso auricular a cero. Para cada combinación de seis territorios, cuatro patrones y tres amplitudes de `squeeze` (1, 0,5 y 0), se comparó el radio de cada vértice con el obtenido sin modificación regional. Se ensayaron 72 combinaciones.

La muestra central se eligió por posición anatómica, sin consultar los pesos. En el VI se tomaron ±15° en torno a 300°, 90°, 205°, 125° y 165°, respectivamente, de 2,35 a 3,35 cm en el eje longitudinal y de 1,70 a 3,30 cm en radio. En la pared inferior se usaron de 3,40 a 5,00 cm y de 1,45 a 3,15 cm. Para el VD se tomaron ±20° en torno a 0°, de 2,35 a 3,35 cm en el eje longitudinal y un radio superior a 4,60 cm. El denominador es la excursión radial normal de cada vértice con la misma contracción. Se excluyeron denominadores de 0,1 cm o menores.

Medianas de la excursión relativa con `squeeze = 1`, redondeadas a cinco decimales. Un signo negativo indica movimiento hacia fuera. La columna remota cuenta vértices de peso cero.

| Pared | Muestra central | Remota | Normal | Hipo | Acinesia | Discinesia |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Anterior | 231 | 21 203 | 1 | 0,39999 | −0,00001 | −0,35002 |
| Inferior | 458 | 34 078 | 1 | 0,39997 | −0,00005 | −0,35007 |
| Lateral | 223 | 39 034 | 1 | 0,40002 | 0,00003 | −0,34996 |
| Posterior | 192 | 41 574 | 1 | 0,39998 | −0,00003 | −0,35004 |
| Posterolateral | 239 | 39 120 | 1 | 0,40000 | 0,00001 | −0,34999 |
| VD | 736 | 35 716 | 1 | 0,39998 | −0,00003 | −0,35004 |

- La desviación absoluta de las medianas fue inferior a 0,00018 con ambas amplitudes de contracción. Ningún vértice remoto difirió de la referencia. En reposo coincidieron todos los vértices con los de referencia.
- Como control de continuidad se muestreó la expresión radial en los seis radios centrales durante discinesia máxima, cada 0,01 cm hasta 6 cm de radio y cada 0,05 cm desde 0,40 hasta 8,85 cm en el eje longitudinal. En 612 000 pasos, la pendiente radial mínima fue 0,1598. Este control de la fórmula local deja fuera la corrección de TAC, la atenuación superior de la deformación y las posibles intersecciones entre triángulos.
- Se ensayaron en el controlador 480 combinaciones de pared, fase, capa y patrón, incluida la omisión de `motion`. Se comprobó la anulación del efecto en riesgo, patrón difuso y ausencia de territorio, la persistencia con las capas apagadas, el restablecimiento al retirar el caso y el rechazo de nueve valores inválidos.
- En la escena exterior de ritmo de Chromium se capturaron los seis territorios agudos en contracción normal y discinética. En anterior se compararon también los cuatro patrones, el reposo y las capas apagadas. A igual cámara, los dos fotogramas de reposo coincidieron píxel a píxel. Al apagar las capas se mantuvo la diferencia durante la contracción. En capturas de 440 × 418 píxeles, el nuevo ángulo anterior dejó ver un cambio de hasta 17 píxeles en el contorno derecho entre el ejemplo normal y el discinético. La proyección anterior previa ocultaba ese cambio.
- La comprobación `python3 scripts/prepare-study-atlas.py --check` verificó el visor, la licencia y las fuentes distribuidas.

## Límites

La excursión radial simplifica el movimiento de una pared en tres dimensiones. Se conserva el arrastre pasivo, incluso en el centro acinético. El eje de referencia es común a ambos ventrículos y representa de forma limitada la mecánica de la pared libre del VD. Esta modificación no conserva de forma explícita el volumen del miocardio ni calcula engrosamiento, deformación clínica, perfusión o fracción de eyección. La coincidencia de la mecánica con el ECG es temporal. La intensidad del ejemplo se elige con independencia del trazado.

Las superficies vecinas comparten el mismo campo espacial. Los vértices de una arteria y del tejido adyacente pueden tener pesos distintos en la transición. El control de continuidad y las capturas exteriores no certifican la adherencia de todos los vasos, las etiquetas ni los bordes del corte bajo cualquier rotación. Estos ensayos verifican el mecanismo gráfico. Siguen pendientes la validación clínica externa y la evaluación del aprendizaje.
