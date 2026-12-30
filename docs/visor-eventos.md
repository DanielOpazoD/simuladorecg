# Visor anatómico por eventos del caso

1. **Defecto y aprendizaje.** Repetir un único ciclo sinusal durante una pausa induciría a pensar que toda P activa los ventrículos. El objetivo es seguir por separado la actividad auricular, la conducción y la respuesta ventricular que describe el simulador.
2. **Mecanismo y dominio.** En la presentación de ECG sintéticos, el padre decide los eventos. El visor conserva la geometría genérica, los ejes corporales, las proporciones y los mapas de activación de [MQ1995](https://github.com/MQ1995/ecg-study-tool/tree/bca068e3e2a57efc203949aa3c9dc2d6be8812a7/src). Solo cambia el momento en que se muestran y se deforma la malla. Los focos son ilustrativos. Quedan fuera la localización individual del bloqueo o del foco, la reconstrucción de un paciente, las válvulas y la hemodinámica.
3. **Predicción.** Cada orden selecciona un instante de 0 a 10 000 ms inclusive, sin redondeo. Las fases 0 a 1 recorren el primer y último punto activado del mapa correspondiente. De 1 a 2 se representa la recuperación. En el flutter, 0 a 1 recorre una vuelta. La deformación relativa de cada cámara varía de 0 a 1 según su propia envolvente. Son escalas internas de presentación, sin unidades clínicas. Se tolera el salto de fotogramas en equipos lentos, nunca un avance autónomo.
4. **Invariantes y confusores.** Al variar derivación, cámara o tamaño se conserva el instante. Una P bloqueada puede coexistir con la recuperación de un QRS previo o con un escape independiente. Se inhibe la iluminación de la rama bloqueada mientras el tejido de ese lado se activa por propagación miocárdica. En fibrilación, la actividad desorganizada del atlas ilustra el mecanismo sin reproducir cada oscilación del ECG.
5. **Refutación.** Invalidarían la integración una activación ventricular inducida por una P bloqueada, una contracción auricular organizada en fibrilación auricular, una eyección rítmica durante fibrilación ventricular o asistolia, o una rama iluminada durante su bloqueo. También una orden inválida aceptada o un latido sinusal visible antes de recibir el primer estado.
6. **Aceptación.** Verificar mapas y tiempos del motor original, ausencia de pulsos espurios, pausa, retroceso y cambios de cámara. Inspeccionar el corte en WebGL y comprobar el paquete reproducible. La revisión independiente de la anatomía, la fisiología y el aprendizaje con docentes y estudiantes sigue pendiente.

## Del reloj del caso a la malla

[El reloj del ritmo](reloj-ritmo.md) entrega un estado al [adaptador aislado](../public/atlas/visor.js). La escena `ritmo` queda oculta hasta que el motor procesa el primer estado. Las transiciones del visor dependen del tiempo seleccionado, incluso al retroceder. La perspectiva de corte conserva los ejes originales en centímetros. La escala en pantalla depende de la cámara.

| Evento | Recurso de MQ1995 | Límite de interpretación |
| --- | --- | --- |
| P sinusal | Mapa auricular y vías sinusales de `ui.js` | El PR vinculado gobierna el trayecto AV. Una P bloqueada carece de salida AV. |
| P ectópica o estimulada | Referencia auricular genérica sin pulso de las vías sinusales | La orientación del frente no localiza la ectopia ni el electrodo. |
| P retrógrada y flutter | Mapas auriculares de `tpsv` y `fl2` | El circuito ilustrado no determina la proporción de conducción. |
| QRS de rama | Mapas ventriculares de `bbd` y `bbs` | En bloqueos combinados se ilustra solo el componente completo de rama. |
| Extrasístole o estimulación ventricular | Único evento ectópico del ejemplo `bev` | El mapa representa propagación local a través del miocardio. La posición del foco es ilustrativa. |
| TV, ritmo idioventricular o escape ventricular | Mapa ventricular de `tv` | El foco es fijo incluso al ilustrar ritmos polimórficos. |
| FA o FV | Autómatas de `fa` y `fv` | Su actividad local se repite a los 8000 y 6000 ms del ejemplo, respectivamente. La respuesta organizada en FA procede del caso. |

El código original y la adaptación se incluyen en el [archivo de fuentes](../public/atlas/source.zip). En `src/model.js` del original, 40 y 220 ms son los tiempos internos de salida sinusal y activación ventricular. El adaptador escala el recorrido AV entre ambos según el PR vinculado. El orden de las fibras y sus tiempos proceden de `src/ui.js` y `src/ritmi.js`. La recuperación del mapa usa el último tiempo de activación celular más la duración local de su potencial de acción y una constante de decaimiento del sombreador. La deformación de la malla interpola el rango relativo de 1 a 0,4 de la tabla `VK` de MQ1995. Estas convenciones visuales no son parámetros fisiológicos medidos. El movimiento ventricular es global y no estima la disincronía mecánica regional.

## Verificación técnica

Se abrió la escena en Chromium sin interfaz, con WebGL 2 por software y un marco aislado de 425 × 380 px. Se enviaron 14 estados de prueba desde la página contenedora. El motor conservó la pausa, admitió 0 y 10 000 ms, retrocedió a tiempos intermedios y rechazó los mensajes del propio marco, los comandos de la escena sinusal y los campos fuera de rango. La escena comenzó oculta sin eventos y confirmó el dibujo de una P bloqueada a los 110,25 ms con actividad auricular aislada.

Se comprobó por inspección del motor la salida AV del PR vinculado, el silencio de la rama correspondiente en ambos bloqueos, la conservación del mapa durante la recuperación, la disociación, la extrasístole ventricular, la TV, la P retrógrada, el flutter, los dos autómatas y el reposo de ambas cámaras. Se cambiaron las perspectivas de corte, exterior y transparencia. Se revisaron capturas del corte en P bloqueada, bloqueo de rama derecha, FA y FV. Los estados de estimulación auricular y ectopia sin iluminación de las vías sinusales se probaron aparte con un modelo reducido del adaptador.

La carga inicial tardó unos 44 s en ese entorno. El rendimiento de un equipo con aceleración física queda pendiente. El control `python3 scripts/prepare-study-atlas.py --check` verificó la correspondencia de la adaptación con el archivo de fuentes y las huellas del motor original.
