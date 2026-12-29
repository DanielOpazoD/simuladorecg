# Corte de Eco en el corazón del caso MQ1995

## Ficha previa al cambio

1. **Defecto y aprendizaje.** En `e860a0b` la vista Eco no localiza en la superficie MQ1995 la sección ecocardiográfica. Al comparar paredes vecinas, un alumno podría confundir el cambio de plano con una alteración de contractilidad.
2. **Mecanismo y dominio.** Situar una lámina en la geometría del caso adulto, después del ajuste de MQ al corazón medio de Rodero. Tomar el ápex y los anillos valvulares como referencias. El barrido paralelo es una herramienta docente geométrica. Quedan fuera el giro real de la sonda y la acústica.
3. **Predicción.** El centro se traslada por la normal en centímetros de MQ, con 1 cm por cada 10 mm de desplazamiento en el modelo. En una muestra fija del ECG, mover la lámina cambia la intersección en el mismo dibujo. Con la lámina quieta, el tejido contráctil cambia su intersección durante el ciclo.
4. **Invariantes y confusores.** Conservar la cámara, el tiempo del caso, la deformación, la perfusión y las capas seleccionadas. Dos mallas distintas, la oclusión por vasos o grasa, el escorzo y los cortes tangenciales condicionan la comparación.
5. **Refutación.** Invalidan el registro un desplazamiento con signo invertido, una línea fija en la imagen, una intersección calculada en reposo que se separe de la pared móvil o una marca residual al cerrar Eco.
6. **Aceptación.** Comprobar los cuatro cortes, la orientación respecto a los hitos en reposo, los extremos, la vuelta al centro y el retiro de la lámina en el visor aislado. Verificar movimiento y oclusión de la línea con imágenes del visor. Quedan pendientes el contraste ecocardiográfico independiente y la evaluación con alumnos.

## Registro y alcance

La escena de ritmo usa la revisión [bca068e de MQ1995](https://github.com/MQ1995/ecg-study-tool/tree/bca068e3e2a57efc203949aa3c9dc2d6be8812a7). En las [fuentes distribuidas](../public/atlas/source.zip) el polo epicárdico del VI procede de `toW([8.8,0,0])` en `src/model.js` y los centros anulares de `RP.an` en `src/tac.punti.js`. [El visor](../public/atlas/visor.js) añade a cada punto el desplazamiento de `tac` de `src/ui.js`. En centímetros hacia la izquierda, arriba y delante, se obtienen estas posiciones de reposo.

| Hito | x | y | z |
| --- | ---: | ---: | ---: |
| Ápex | 6,808 | −5,603 | 6,592 |
| Mitral | 2,119 | −0,051 | 1,065 |
| Tricúspide | −1,484 | −1,811 | 3,644 |
| Aórtico | 1,006 | 1,208 | 3,149 |

La construcción sigue las [referencias anatómicas de Eco](corte-anatomia.md) sobre esos hitos. A4C pasa por ápex, mitral y tricúspide. A2C gira 60° alrededor del eje largo. PLAX pasa por ápex, mitral y aorta. PSAX es perpendicular al eje largo, con el centro de referencia a medio camino del ápex a la mitral. El barrido sigue la normal de cada plano, hasta ±1,2 cm en las vistas longitudinales y ±2,2 cm en PSAX, positivo hacia el ápex.

La lámina permanece en el mismo marco anatómico mientras el tejido se desplaza. En cada triángulo el visor obtiene la distancia al corte **después** de la deformación regional, la torsión y el ajuste de TAC. El contorno sigue las superficies visibles, incluidas las aurículas y la grasa. Las coronarias pueden taparlo. El tono claro y el ancho del borde son recursos gráficos. El barrido deja intacto el reloj de `mq:rhythm`. Omitir `slice` retira la lámina y el contorno.

La longitud ápex–mitral de MQ es 91,3 mm, frente a 90,4 mm en la referencia de Eco. Respecto a A4C, la orientación de PLAX difiere aproximadamente 2,6° entre ambos modelos. El registro comparte hitos y desplazamientos. La geometría y la cinemática de las paredes pueden diferir entre modelos.

## Comprobación interna

- Se calcularon las distancias de los hitos a los planos exportados por el visor y los extremos de la sección en las mallas `ventricoli`, `atri` y `grasso` de reposo tras aplicar `tac`. Los hitos definitorios de A4C y PLAX y el eje de A2C quedaron a menos de 0,001 cm del plano. El rectángulo abarcó las aristas de las tres mallas en todo el intervalo de cada barrido.
- En Chromium, con el visor en `sandbox="allow-scripts"`, se ensayó la escena exterior anterior con hipocinesia. En cada vista se probaron el centro, −1, +1 y el retorno al centro manteniendo la muestra de 308 ms, la cámara y la contracción. El movimiento del rectángulo coincidió con el desplazamiento por la normal dentro de 0,00001 cm por coordenada. Al variar la contracción se desplazó el contorno sobre el tejido manteniendo la lámina quieta. Las capturas de 440 × 418 píxeles antes de mostrar el plano y tras retirarlo fueron idénticas. Según la perspectiva, una esquina de la lámina puede superar los límites del encuadre.
- Se giró la cámara y se avanzó 1,1 cm en PSAX a tiempo fijo. El giro conservó el plano anatómico y el barrido conservó la cámara. Siete mensajes con cortes inválidos fueron ignorados. También se inspeccionó A2C en los modos transparente y de corte interno de MQ. En transparencia el contorno comparte la opacidad reducida del tejido.
- Se comprobó el paquete GPL con `python3 scripts/prepare-study-atlas.py --check`.
