# El reloj del ritmo en el corazón 3D

## Ficha clínica previa a la implementación

- **Objetivo.** Reconocer cómo se relacionan aurículas y ventrículos en una tira sintética. Repetir un ciclo sinusal ocultaría pausas, cambios del PR, ectopia y disociación.
- **Mecanismo y dominio.** Reproducir los eventos de ambas cámaras por separado durante los primeros 10 s de la señal generada. La referencia es el calendario del simulador. El movimiento representa una secuencia docente. Su amplitud carece de unidades clínicas.
- **Predicciones.** Cada comienzo de P y de QRS, punto J y fin de T corresponde a la muestra más próxima al tiempo absoluto del evento, con error máximo de media muestra (1 ms a 500 Hz). En el Wenckebach del catálogo deben alternar PR de 160, 240 y 280 ms y una P sin respuesta. En Mobitz II los PR conducidos duran 180 ms. En 2:1 y alto grado se conduce una de cada dos y una de cada tres P, respectivamente.
- **Invariantes.** Una P disociada o retrógrada puede coincidir con un QRS sin conducirlo. Una espiga aislada carece de respuesta ventricular. Artefactos, filtrado y velocidad de reproducción conservan los mismos eventos. El inicio o final truncado del registro no equivale a una pausa ni a un bloqueo.
- **Refutación.** Buscar enlaces espurios al intercalar extrasístoles o superponer P y QRS, ciclos repetidos durante pausas, un impulso auricular eficaz en FA o flutter, contracción coordinada en FV y cambios del resultado al retroceder el cursor.
- **Aceptación.** Verificar en señales generadas todos los puntos temporales visibles sin superposición posterior, relaciones AV y casos negativos anteriores. Un vínculo AV exige acuerdo de eventos a 10⁻⁹ s antes del redondeo, como en el calendario del motor. Las pruebas de integración interna no acreditan validez clínica externa.

## Fuentes y límites

El calendario procede de [rhythm.ts](../src/engine/rhythm.ts), [vvi-demand.ts](../src/engine/vvi-demand.ts) y [signal.ts](../src/engine/signal.ts). Cada QRS usa sus duraciones QRS y QT, incluidas las aprendidas para complejos ectópicos. El [motor de flutter](../src/engine/realistic/atrial-flutter.ts) determina la fase de F. El ángulo de la animación ilustra ese ciclo y no localiza el circuito de reentrada.

La señal no publica el final de cada P. La ilustración toma como referencia las ventanas de 95 y 75 ms del generador para P ordinaria y ectópica, respectivamente. La forma aprendida puede tener otra duración. Las envolventes de movimiento se adaptan de [MQ1995, ritmi.js](https://github.com/MQ1995/ecg-study-tool/blob/bca068e3e2a57efc203949aa3c9dc2d6be8812a7/src/ritmi.js#L54-L66), tomando el comienzo de la P a los 48 ms en [la escena normal](https://github.com/MQ1995/ecg-study-tool/blob/bca068e3e2a57efc203949aa3c9dc2d6be8812a7/src/ui.js#L114).

Este recurso no mide el ECG adquirido, la contracción, el gasto cardíaco, la captura mecánica ni el sitio anatómico del bloqueo. Un cambio eléctrico puede quedar oculto en una derivación o bajo ruido. Quedan pendientes la revisión clínica independiente y la comparación con registros simultáneos de ECG y movimiento cardíaco.

## Interpretación del estado

- El reloj redondea cada hito absoluto una sola vez. Para el QRS asociado usa el tiempo ventricular publicado, incluso si la suma de P y PR queda al otro lado de una frontera de redondeo. A 500 Hz la diferencia entre dos hitos redondeados puede diferir del intervalo programado hasta 2 ms. Se admite la cola inicial de un QRS únicamente si el motor publica `leadingQrs`.
- Cada cámara conserva el índice de su último evento. La fase 0–1 representa activación y 1–2 representa recuperación. Una nueva activación de la misma cámara releva a la anterior. Los enlaces del diagrama conservan cada P y su propio destino aun cuando un PR supere el intervalo entre dos P. El corazón representa el trayecto de la P más reciente.
- En la vista, «bloqueada» equivale a P sin respuesta en el calendario sinusal. También aparece una P sin respuesta tras algunas extrasístoles. Esa observación aislada no diagnostica bloqueo AV. La estimulación DDD activa ambas cámaras por separado. En la preexcitación se conserva el enlace temporal y se omite la animación del trayecto nodal.
- En la rama derecha con bloqueo fascicular asociado solo se representa el componente de rama derecha. El BRD incompleto y los bloqueos fasciculares aislados conservan la duración del QRS sin asignar una rama completamente bloqueada. La TV polimórfica comparte un mapa ventricular ilustrativo y la variación de morfología se observa en la tira.
- En el flutter aprendido se usa el centro de un QRS y la fase de la plantilla del caso. En el generador clásico se incluye el calentamiento de 4 s. Se asume la selección de modelo habitual del caso, sin forzar manualmente la base clásica en el registro comparativo.
- Se acorta la P ilustrativa si hace falta reservar los últimos 12 ms de un PR sinusal corto, siguiendo [el modelo de P](../src/engine/realistic/engine.ts). Su desvanecimiento termina a los 227 ms. La envolvente auricular crece entre 67 y 137 ms tras la P y cae entre 147 y 227 ms. La ventricular crece entre 30 y 92 ms tras el QRS. Su relajación usa el 74 % del siguiente RR con un límite inferior de 200 ms y superior de 437 ms, tomando el factor de duración basal de MQ1995. Una espiga sin respuesta o una P aislada nunca la inicia.

Las [pruebas del reloj](../tests/rhythm-clock.test.ts) comparan directamente los estados del visor con el calendario de señales sintéticas y verifican los límites de la tira, los tiempos de F y los vínculos ambiguos.
