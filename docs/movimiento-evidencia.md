# Movimiento regional en la simulación del infarto

## Ficha previa de la revisión clínica

1. **Defecto y aprendizaje.** En la revisión `ca60af3` el mapa resalta una pared y una arteria, pero la contracción sigue siendo global. Se busca reconocer cómo se mueve la pared frente a sus vecinas y evitar deducir la función mecánica a partir del ST o de una onda Q.
2. **Mecanismo y dominio.** Comparar cuatro hipótesis de movimiento sistólico en el mismo territorio focal del caso sintético agudo o antiguo. El reloj del ECG aporta la secuencia de activación. La elección docente modifica la geometría de la pared. Se excluyen la predicción de contractilidad, el diagnóstico por imagen y los patrones sin localización focal.
3. **Predicción.** En el centro del territorio, tras la activación, esperar acortamiento local de referencia, reducido, nulo o abombamiento hacia fuera. Los factores gráficos previstos son 1, 0,4, 0 y −0,35. Son adimensionales y se eligieron para distinguir las direcciones y el cambio de amplitud. Se espera una transición gradual en los bordes y desaparición de las diferencias al cesar el impulso mecánico.
4. **Invariantes y confusores.** Conservar las muestras y el instante del caso, las cámaras remotas y la relación del vaso con la superficie. Distinguir deformación de traslación, rotación y arrastre pasivo. La orientación de la cámara, la carga, la conducción y la anatomía del ventrículo derecho pueden alterar la interpretación.
5. **Refutación.** Buscar discinesia que solo se retrasa, acinesia que mantiene el acortamiento local, movimiento regional sin activación ventricular o una alteración que desaparece al ocultar el color. Un patrón asignado por el voltaje de una derivación también invalidaría el ejercicio.
6. **Aceptación.** Contrastar las definiciones con consensos y observaciones independientes. Revisar geometría, dirección, reversibilidad y sincronía en ambas mallas con una pared remota como control. Los ensayos técnicos y esta revisión documental dejan pendientes la validación por especialistas, la comparación con imágenes sincronizadas y la evaluación del aprendizaje.

## Cómo interpretar la pared

El ECG aporta el momento de activación y las derivaciones del caso. La configuración del ejemplo aporta la localización. La persona que estudia el caso elige una hipótesis de movimiento. **Un mismo ECG permite comparar las cuatro hipótesis.** La hipocinesia inicial es un ejemplo docente. Ni el voltaje del ST, ni la anchura de una Q, ni la etapa del infarto establecen el grado de disfunción.

El consenso ASE/EACVI de cuantificación de cavidades en adultos [1] recomienda estudiar el movimiento endocárdico y, especialmente, la deformación de la pared en varias vistas. La vecindad puede arrastrar un segmento y todo el ventrículo puede trasladarse o rotar. Incluso la deformación puede ser pasiva. El ejercicio 3D representa **excursión regional**. No mide el engrosamiento sistólico ni la fuerza contráctil intrínseca.

| Patrón | Hallazgo de referencia en el VI [1] | Qué comparar en la animación |
| --- | --- | --- |
| Normal | Engrosamiento sistólico conservado | La región se recoge hacia dentro junto con el tejido vecino. |
| Hipocinesia | Engrosamiento reducido | La excursión hacia dentro es menor que en la misma región en el ejemplo normal. |
| Acinesia | Engrosamiento ausente o despreciable | En el centro del área se anula el componente de acortamiento local. Puede persistir el desplazamiento pasivo. |
| Discinesia | Estiramiento o adelgazamiento sistólico | El área se abomba hacia fuera mientras se recoge la pared de referencia. Un retraso aislado es insuficiente para ilustrarla. |

Discinesia y aneurisma son conceptos diferentes. El aneurisma requiere características morfológicas de remodelado, entre ellas dilatación localizada y adelgazamiento. Puede acompañarse de acinesia o de discinesia [1]. La selección del patrón tampoco demuestra necrosis, transmuralidad, viabilidad ni permanencia de la alteración. En una serie con resonancia de referencia se detectaron menos infartos antiguos que agudos mediante el análisis visual de las anomalías segmentarias [2].

En el ventrículo derecho (VD) se ilustra el desplazamiento de la pared libre. La geometría del VD, el acortamiento longitudinal, el engrosamiento radial y la contribución septal exigen una valoración propia [3]. Los cuatro ejemplos aplicados al VD son una extrapolación cualitativa. No representan una puntuación segmentaria del VI aplicada al VD, ni permiten calcular TAPSE, cambio fraccional de área o fracción de eyección.

## Dos tiempos distintos

**Dentro de un latido**, el [reloj](../src/ui/rhythm-clock.ts) toma como origen la muestra del inicio del QRS generado. En los ejemplos regionales se reutiliza la [envolvente del eco docente](../src/ui/wall-motion.ts). Vale cero hasta +80 ms. Crece suavemente hasta el punto medio de la ventana, después vuelve a cero al alcanzar el menor de +480 ms o el 70 % del intervalo hasta el siguiente QRS. Así se separan las fases y queda un intervalo de reposo antes del nuevo impulso. A RR de 800 ms, el máximo gráfico está en +280 ms. El selector modifica la dirección y la amplitud local con la misma envolvente en los cuatro estados.

La dependencia del tiempo transcurrido desde el QRS tiene apoyo cualitativo en observaciones por ultrasonido [4]. El retraso, la duración, la forma de la curva y los coeficientes gráficos son decisiones del simulador. El modelo carece de medición de apertura o cierre valvular, retrasos electromecánicos por segmento, acortamiento postsistólico y cambios de carga. El punto J identifica el final eléctrico del QRS generado. Puede coincidir con muy poca excursión. Para reconocer un patrón conviene recorrer el movimiento completo y contrastar la misma vista en reposo y durante la contracción.

**Durante la evolución de la isquemia**, alteraciones mecánicas y eléctricas pueden aparecer o resolverse en momentos distintos [5]. En un estudio de oclusión transitoria con balón la alteración regional precedió a los cambios isquémicos del ECG. Esto es compatible con que cada contracción ventricular siga a su propia activación eléctrica. El simulador mantiene el estado elegido a lo largo del ejercicio y no escenifica una progresión obligatoria de hipocinesia a discinesia, ni infiere el tiempo de evolución por el trazado.

## Casos y controles

Se aplica el criterio del [mapa coronario](../src/ui/coronary-case.ts) a casos focales con ciclo sinusal utilizable y sin confusores mecánicos mayores. La circunfleja de la semilla 5 tiene una expresión posterolateral. En una variante sin territorio definido, conocer la arteria resulta insuficiente para dibujar el segmento. Los infartos antiguos mantienen indeterminada la arteria previa. En los ejemplos lateral y posterior, cambiar la familia coronaria posible conserva el territorio de estudio.

Los patrones de riesgo, la distribución difusa y el BRI con cambios de ST quedan fuera de esta comparación focal. Un bloqueo de rama izquierda puede causar acortamiento septal precoz y estiramiento posterior por disincronía [1,6]. Una animación de discinesia focal atribuida de forma automática a infarto podría confundir mecanismos. La ausencia del selector fuera del dominio deja el movimiento regional indeterminado. La [matriz previa de las doce derivaciones](territorios-evidencia.md) documenta la selección de territorios y sus límites.

### Comprobación interna del reloj

La auditoría se hizo durante el desarrollo de 1.11.0 a partir de `ca60af3`. Se usaron los 16 escenarios de la matriz previa con sus semillas, síntesis de 65 s a 500 Hz, adquisición realista, filtro diagnóstico, papel secuencial y selección del latido representativo con la medición auditada. Las cifras son tiempos internos del modelo.

| Caso | Semilla | Inicio del QRS seleccionado desde el comienzo de la señal (ms) | RR hasta el siguiente QRS, redondeado (ms) |
| --- | ---: | ---: | ---: |
| `anterior` | 36 | 7246 | 840 |
| `inferior` | 252 | 8040 | 843 |
| `inferior_lcx` | 5 | 4700 | 834 |
| `lateral` | 2026 | 4714 | 832 |
| `posterior` | 2026 | 6374 | 829 |
| `rv_infarct` | 2026 | 4714 | 832 |
| `old_anterior` | 105 | 1384 | 824 |
| `old_inferior` | 52 | 5542 | 828 |

1. Partiendo de la señal y la tira de cada ejemplo, se llamó a `coronaryCase` con cada opción de `motionScale`. Se comparó la huella SHA-256 de los doce vectores de muestras y el calendario de eventos antes y después de las cuatro llamadas. Las huellas permanecieron idénticas en los 16 escenarios. Los ocho focales admitieron los cuatro estados. Los controles `diffuse`, `subendo`, `wellens_a`, `wellens_b`, `de_winter`, `sgarbossa`, `pericarditis` y `sinus` omitieron la hipótesis regional.
2. En cada focal se recorrió `rhythmClock(c, señal, true).at(i).squeeze` desde la muestra inicial del complejo hasta el final de la tira. Se buscaron las primeras y últimas muestras positivas y el máximo, y se comprobó el orden creciente y decreciente a ambos lados. En estos ocho latidos la primera muestra positiva fue +82 ms, el máximo +280 ms y la última positiva +478 ms. A +480 ms la envolvente volvió a cero. La separación entre muestras es 2 ms.
3. En el punto J la envolvente estaba entre 0,0022 y 0,0351 en escala de 0 a 1. Estos valores explican la escasa diferencia visible al detenerse en J. Son amplitudes gráficas, sin equivalencia en porcentaje de función cardíaca. Las [pruebas del movimiento regional](../tests/wall-motion.test.ts) incluyen ciclos breves y otros controles.

La auditoría comprueba la configuración y el reloj. La evaluación de los vértices y el renderizado se documenta por separado para [MQ1995](movimiento-mq.md) y la [superficie externa](movimiento-malla.md). No se midieron imágenes de pacientes. Para evaluar la transferencia docente, convendría presentar vistas nuevas a estudiantes y pedirles que distingan los tres patrones de una pared de referencia, reconozcan el arrastre pasivo y expliquen por qué el ECG aislado deja abierta la hipótesis mecánica. Falta contrastar esa interpretación con profesionales de imagen cardíaca y estudios simultáneos de ECG e imagen.

## Fuentes independientes y alcance de la revisión

1. Lang RM y cols. [Cuantificación de cavidades por ecocardiografía en adultos, ASE/EACVI](https://www.asecho.org/wp-content/uploads/2025/04/2015_ChamberQuantificationREV.pdf). J Am Soc Echocardiogr, 2015. Texto de consenso, apartados 3.2 a 3.4. Sustenta las definiciones, la necesidad de varias vistas y las limitaciones del desplazamiento aislado.
2. Jaarsma C y cols. [Detección de infarto agudo y crónico con ecocardiografía y resonancia](https://pubmed.ncbi.nlm.nih.gov/23324388/). J Cardiovasc Magn Reson, 2013. Resumen consultado. En 88 pacientes con primer infarto con elevación del ST se revisaron 61 ecocardiogramas agudos y 80 tardíos, junto con 36 controles. La sensibilidad observada fue del 78,7 % y 61,3 %, respectivamente. Es una comparación de ese estudio, sin extrapolación al rendimiento del simulador.
3. Mukherjee M y cols. [Evaluación ecocardiográfica del corazón derecho en adultos, ASE](https://www.asecho.org/wp-content/uploads/2025/03/PIIS0894731725000379.pdf). J Am Soc Echocardiogr, 2025. Texto de consenso, apartados de TAPSE y cambio fraccional de área. Sustenta los límites de representar el VD mediante una única componente del movimiento.
4. Melki L y cols. [Mapas de activación electromecánica durante ritmo sinusal](https://pmc.ncbi.nlm.nih.gov/articles/PMC5562524/). Ultrasound Med Biol, 2017. Texto completo, métodos y figura 6. Estudio de reproducibilidad con siete voluntarios sanos a 2000 imágenes por segundo. El comienzo local se identificó por el cambio de signo de la deformación incremental tras el inicio del QRS. En un participante los tiempos medios de varias paredes y vistas abarcaron aproximadamente 79 a 108 ms. Ese ejemplo ilustra la heterogeneidad espacial y no calibra el retraso del programa.
5. Akasaka T y cols. [Secuencia mecánica y electrocardiográfica durante oclusión por angioplastia](https://pubmed.ncbi.nlm.nih.gov/2963073/). J Cardiogr, 1986. Resumen consultado. De 11 pacientes se obtuvieron registros ecográficos adecuados en 10. Tras inflar el balón se observó hipocinesia a los 9 ± 3 s y elevación significativa del ST a los 31 ± 11 s, expresados como media y desviación estándar. Esta intervención breve difiere de la evolución de un infarto espontáneo.
6. Aalen JM y cols. [Interacción de paredes, cicatriz y movimiento septal en el bloqueo de rama izquierda](https://pubmed.ncbi.nlm.nih.gov/30772230/). JACC Cardiovasc Imaging, 2019. Resumen consultado. Estudio experimental en diez perros y observaciones en 40 pacientes con insuficiencia cardíaca y BRI. Muestra la influencia de la activación, la mecánica de la pared lateral y la localización de la cicatriz sobre el movimiento septal.
