# El latido del caso y el corazón de referencia

Ficha de alcance previa al cambio sobre ECG Lab b9a6d15.

1. **Aprendizaje.** Los dos relojes independientes hacen difícil relacionar la activación del corazón con el ECG elegido. Colocar un corazón normal sobre cualquier arritmia también enseñaría una relación falsa.
2. **Mecanismo.** Al presentar el latido, enlazar únicamente cuatro límites eléctricos del calendario del simulador con los de un ciclo de referencia de MQ1995. Mantener la fisiología del ejemplo sinusal de partida y admitir cambios aislados de frecuencia que dejen el ciclo completo y separado de los vecinos.
3. **Predicción.** En el inicio de P, inicio del QRS, punto J y final de T, la escena debe estar en 48, 220, 306 y 592 ms, respectivamente. Cada evento del caso se redondea a la muestra más próxima, con error máximo de medio intervalo de muestreo (1 ms a 500 Hz). Entre puntos, el tiempo del visor debe avanzar sin saltos, retrocesos ni vueltas al inicio de otro ciclo.
4. **Invariantes.** Se conservan las muestras de las doce derivaciones, la escala, los tiempos del ECG y su medición. La orientación del atlas, el filtro y la ganancia del papel no cambian los eventos. Descartar el enlace si hay alteraciones de conducción, isquemia, ectopia, espículas, artefactos añadidos, inversión de brazos o eventos ambiguos.
5. **Refutación.** Un enlace sin P conducida única, con QT incompleto o con un ciclo vecino mezclado en la tira, o la modificación de una muestra del caso, invalidan el cambio.
6. **Aceptación.** Contrastar los hitos del visor distribuido, comprobar el reloj y los casos excluidos con pruebas de regresión y revisar la interacción en pantalla. Queda pendiente una evaluación clínica y docente independiente.

## Fuentes y límites

La referencia es el ejemplo `normale` de [MQ1995/ecg-study-tool, revisión bca068e](https://github.com/MQ1995/ecg-study-tool/tree/bca068e3e2a57efc203949aa3c9dc2d6be8812a7). El ciclo dura 860 ms según [model.js](https://github.com/MQ1995/ecg-study-tool/blob/bca068e3e2a57efc203949aa3c9dc2d6be8812a7/src/model.js#L11). Las [bandas del visor](https://github.com/MQ1995/ecg-study-tool/blob/bca068e3e2a57efc203949aa3c9dc2d6be8812a7/src/ui.js#L113-L114) concuerdan con la [lección de intervalos](https://github.com/MQ1995/ecg-study-tool/blob/bca068e3e2a57efc203949aa3c9dc2d6be8812a7/src/lezioni.js#L150-L159). Son marcas docentes del software. La P visible comienza a 48 ms aunque el nodo sinoauricular se activa a los 40 ms.

En ECG Lab se usan los eventos generados por `src/engine/rhythm.ts` y `src/engine/repolarization.ts`, en segundos, y la misma muestra de inicio de tira que en `src/ui/lead-map-data.ts`. La P debe conducir al complejo elegido. La tolerancia de 10⁻⁹ s solo cubre la aritmética del calendario, como en `src/engine/event-calendar.ts`.

La interpolación es una ayuda visual. No estima el final de P, el inicio de T, los picos o el vector del caso. La estructura, la propagación regional, la contracción y las válvulas siguen el ejemplo de MQ1995. Los hitos de un modelo sintético pueden diferir de las marcas visibles o medidas en una derivación. La comprobación de ambos programas deja pendientes la concordancia con registros externos y la utilidad educativa.

## Dominio y reproducibilidad

El comparador de `src/ui/lead-map-sync.ts` usa la configuración de `fromPreset(presetById("sinus")!)`, semilla 12066. Se admite cambiar la frecuencia nominal dentro del intervalo de 60 a 100 lpm que separa los ejemplos de bradicardia y taquicardia del [catálogo](../src/presets/catalog.ts). Es una restricción de esta demostración. No clasifica un ritmo por la frecuencia. Se admiten la adquisición limpia y el ruido de fondo habitual, con el filtro diagnóstico o sin filtro y sin filtro de muesca. El reloj sigue el modelo incluso cuando la línea basal contiene ruido.

El enlace requiere ambos latidos vecinos en el calendario y una única P conducida en la tira. La T previa debe terminar antes de la primera muestra y la P siguiente debe empezar después de la última. El margen anterior a P y el posterior a T conservan el tiempo transcurrido en la medida en que quepan en el ciclo del atlas. Si exceden el margen del visor, se comprime únicamente ese tramo.

En la comprobación de los módulos con Vite se sintetizaron 65 s a 500 Hz con adquisición limpia, se analizaron las muestras y se seleccionó la tira representativa de los primeros diez segundos. A 72 lpm se eligió el latido de índice 8. Los índices de la tabla parten de cero. La última columna corresponde al reloj interno del visor.

| Marca | Índice en la tira | Tiempo del caso desde QRS (ms) | Visor (ms) |
| --- | ---: | ---: | ---: |
| Inicio de la tira | 0 | −240 | 0 |
| Inicio de P | 48 | −144 | 48 |
| Inicio del QRS | 120 | 0 | 220 |
| J | 162 | +84 | 306 |
| Final de T | 307 | +374 | 592 |
| Fin de la tira | 360 | +480 | 698 |

Al cambiar únicamente la frecuencia a 60, 80, 85 y 90 lpm, el final de T pasó a los índices 319, 300, 297 y 293, respectivamente. Cada uno se tradujo a 592 ms del visor. A 100 lpm se rechazó el enlace en la tira seleccionada por la proximidad del siguiente ciclo. La disponibilidad depende del latido elegido.

La comprobación automatizada se repite con `npm test -- tests/lead-map-sync.test.ts`. Cubre la lección incluida en el visor, las cuatro marcas, la monotonía entre muestras, la preservación de la señal, cambios de adquisición y velocidad, y las exclusiones. Esta prueba evalúa la correspondencia temporal en el software. Las bandas publicadas y la escena provienen del mismo proyecto. No constituyen una medición fisiológica independiente.
