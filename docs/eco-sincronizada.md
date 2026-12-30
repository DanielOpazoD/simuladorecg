# Eco sincronizada · ECG Lab 1.12

Desde 1.13, [el corte móvil](corte-eco.md) usa un volumen anatómico etiquetado. Este documento describe la versión 1.12 y el esquema de respaldo que se conserva cuando falla la carga del volumen.

## Ficha previa al cambio

1. **Aprendizaje.** El eco del ejercicio de lectura se estudia por separado, en otro esquema. Intentar compararlo a ojo con el mapa coronario puede confundir un cambio de plano o de fase con la recuperación de una pared.
2. **Mecanismo.** En los ocho ejemplos de motilidad regional ya acotados, el caso define el territorio y el alumno el patrón. El mismo reloj de activación ventricular gobierna las mallas, la curva y un modelo paramétrico de cortes 2D. El plano selecciona las paredes visibles. El dibujo no procede de una adquisición, una segmentación de la malla ni del voltaje de las derivaciones. Quedan fuera la disincronía, la isquemia difusa y la atribución de hallazgos por ECG.
3. **Predicción.** En el centro de la región, a máxima contracción, el desplazamiento hacia la luz respecto al de referencia seguirá los factores gráficos 1, 0,4, 0 y −0,35 del modelo 3D. El engrosamiento acompaña al acortamiento en esta representación cualitativa. En los casos de referencia a 500 Hz se espera reposo hasta +80 ms y máxima contracción a +280 ms del inicio del QRS. La envolvente se acorta con el RR. No son valores de referencia clínicos.
4. **Invariantes.** No se modifican las señales, el cursor ni el latido por cambiar de plano, patrón o guías en pausa. A igualdad de geometría, los dispersores simulados deben ser reproducibles. Un plano sin intersección debe conservar la anatomía de referencia e identificar que la región queda fuera. Confusores relevantes son la rotación del eje corto, la tracción pasiva de otras regiones, los bordes entre segmentos y la falta de referencia anatómica en pantallas pequeñas.
5. **Refutación.** Una inversión de paredes, una discinesia hacia la luz, una falsa lesión del VI al estudiar el VD, una costura abierta, una discordancia temporal de más de una muestra o un cambio de ECG al cambiar de plano invalidan la comparación. Para operaciones en el cursor discreto exigimos la misma muestra.
6. **Aceptación.** Contrastar orientación y segmentos con referencias anatómicas independientes. Comprobar curvas, luces y continuidad, imágenes en reposo y sístole, cambio de planos y controles, pausa, arrastre, ambos motores 3D y ausencia de WebGL. Objetivo de uso en móvil y escritorio. Quedarán pendientes validación con ecografías simultáneas, revisión clínica y evaluación del aprendizaje.

## Flujo de verificación

Desde `?caso=anterior&explorar=V3&movimiento=discinesia&eco=A2C`, cambiar plano, patrón y tiempo. Contrastar el movimiento de la pared, el reloj de ambas mallas y el del trazado. Repetir en el caso derecho con un plano que excluya la región y comprobar que la comparación en reposo carece de falsas diferencias.


## Cómo estudiar un caso

1. En **Explorar → Caso → Eco**, elige **Ver sístole**. La pestaña se ofrece en los mismos escenarios que el selector de movimiento regional. Al entrar desde Corazón se mantienen la cámara 3D, el grado, la derivación y el instante del caso.
2. Mantén el cursor fijo y alterna **Normal**, **Hipocinesia**, **Acinesia** y **Discinesia**. La línea ámbar delimita el endocardio de la pared elegida en este corte. El trazo discontinuo es una referencia normal en el mismo instante. En reposo ambas líneas coinciden. Desactiva **Guías** para juzgar el desplazamiento y el cambio de espesor sin contornos ni rótulos sobre la imagen.
3. Cambia de plano y arrastra el ECG o la curva de movimiento. Elige **Comparar** para ver otra derivación junto a la primera. Si la región queda fuera de plano, el botón bajo el eco permite recuperar un corte que sí la incluye. La curva del ECG sigue acompañada por la excursión del territorio estudiado aunque esté fuera del corte.
4. En el ejemplo anterior, busca la pared anterior a la derecha en A2C, la extensión septal apical en A4C y el componente anterior y anteroseptal en PSAX. En el caso derecho, compara A4C y PSAX con A2C. Una región ausente del plano no demuestra función normal.
5. En móvil se conserva el giro del modelo. Los controles del tipo de malla y su transparencia se encuentran en **Corazón**. Se puede volver a **Eco** manteniendo la selección. Sin WebGL 2 se conserva el eco en Canvas 2D junto al ECG y su curva de referencia.

## Geometría e imagen

- **Anatomía.** Se usa la orientación descrita en [planos y referencias](eco-planos.md). Las cuatro secciones son representaciones paramétricas del mismo caso con referencias anatómicas propias, sin registro espacial con el corazón que se gira. El plano sigue siendo el elegido aunque el usuario rote el modelo 3D. Las unidades de dibujo se distribuyen en un campo de 360 × 300, con origen del sector encima de la imagen y profundidad creciente hacia abajo. El VI se representa como una banda continua entre el endocardio y el borde exterior. Las inserciones del VD acompañan al septo y el centro de la pared libre tiene excursión independiente. El eje corto es medio, a nivel de papilares. Los cambios de nivel, ventana y angulación no se modelan.
- **Fisiología.** La amplitud regional multiplica la envolvente que alimenta las dos mallas. Hay una transición suave entre regiones de movimiento diferente. En las paredes longitudinales del VI se usan 14 unidades de excursión máxima de referencia, con menor componente transversal hacia la punta. En el anillo medio se usan 17. Son decisiones de dibujo para separar contornos a tamaño de pantalla. La pared simulada engrosa cuando se acorta. El anillo, el ápex y las inserciones comparten desplazamientos con el tejido vecino. No se puntúa el casquete apical. Los velos orientan al alumno sobre la fase. No se modelan tiempos valvulares independientes ni relaciones de presión.
- **Señal.** El cursor, la tira ECG y el eco leen el mismo índice de muestra. Cada instante del eco se toma del campo de contracción del reloj regional. Al pausar no hay temporizador propio. Durante la reproducción con eco, cada actualización avanza como máximo 32 ms simulados para conservar al menos seis pasos en los 200 ms de ascenso del ejemplo. En equipos lentos la reproducción puede tardar más de lo indicado por el selector de velocidad. El arrastre manual permite inspeccionar cada muestra.
- **Adquisición.** Se simula la presentación en sector de un eco en escala de grises. Un campo de dispersores de signo y posición reproducibles sigue las coordenadas de cada banda. La modulación de las interfaces depende de su orientación frente al haz. Se aproxima una resolución lateral menor que la axial con filtros separables, se toma la magnitud y se aplica atenuación con profundidad y compresión logarítmica. Los coeficientes, la semilla y el muestreo de 540 × 450 píxeles se fijan en `echo-scan.ts`. Son parámetros de presentación sin escala acústica. No se modelan un transductor físico, frecuencia, ganancia calibrada, Doppler, propagación completa, reverberaciones ni sombras. No hay datos de pacientes.
- **Interpretación.** El patrón inicial de hipocinesia y la asignación de segmentos son ejemplos docentes. Solo se cambia el grado de movimiento, el plano y la presentación. No se calcula la fracción de eyección, el índice de motilidad, la deformación miocárdica ni la viabilidad. El ECG aporta el tiempo. La magnitud de la alteración no se deduce del trazado. La vista reducida de la lección de lectura conserva su propio control local, pero ahora selecciona la misma pared del caso y muestra el eje largo paraesternal en el ejemplo posterolateral de circunfleja.

## Verificación reproducible

Ejecutar con Node 22, dependencias instaladas y la compilación servida en el puerto elegido.

```sh
npm test -- tests/echo-planes.test.ts tests/echo-geometry.test.ts tests/wall-motion.test.ts
npm run build
ECG_TEST_URL=http://127.0.0.1:4173/ node tests/browser-echo.mjs
```

La prueba de geometría recorre seis territorios, cuatro planos, cuatro grados y cinco niveles de contracción. Busca inversiones de celdas en los contornos, comprueba un control al que se invierte una celda a propósito y compara puntos de pared con referencias de orientación independientes de la selección de color. Las tolerancias numéricas son para operaciones sobre coordenadas de dibujo. No cuantifican precisión clínica.

La prueba de navegador contrasta el tiempo con los eventos del generador, la curva, el cursor y el visor 3D. Comprueba las dos mallas, los cuatro planos, imágenes sin guías, los límites de los casos, el modo de movimiento reducido y la degradación sin WebGL. Se puede separar en `ECG_ONLY=scene` y `ECG_ONLY=fallback`. Con Mesa, usar `ECG_MESA=1` si se requiere EGL. No se ha establecido el rendimiento en teléfonos físicos.

**Pendiente de validación externa.** Contrastar geometría, cronología y movimiento contra registros pareados con identificación de las vistas por ecocardiografistas. Para evaluar el aprendizaje, medir la identificación de la pared, el reconocimiento de movimiento paradójico y la distinción entre región no visible y motilidad conservada en casos nuevos. Estos resultados clínicos y educativos no se han medido.
