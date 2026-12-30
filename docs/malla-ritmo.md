# Ritmo del caso en la malla 3D ligera

## Contrato de la vista

1. **Defecto y aprendizaje.** El ciclo de un solo latido vincula la recuperación auricular al QRS. Extender ese ciclo a toda la tira podría atribuir un QRS a cada P, omitir las P bloqueadas o confundir un escape con conducción.
2. **Mecanismo y dominio.** La vista consume el estado del reloj del caso. Representa actividad eléctrica por color y movimiento ilustrativo por separado. La [malla de Rodero y colaboradores](../public/anatomy/README.md) es una superficie media adulta en milímetros LPS. Las etiquetas 1 y 2 corresponden al VI y VD, las 3 y 4 a la AI y AD. Carece de anatomía individual y de mediciones de activación, fuerza o flujo.
3. **Predicción.** Cada fase eléctrica organizada va de 0 a 1 según su propio evento. El color decae durante la recuperación indicada por el reloj. Una P aislada produce cero activaciones ventriculares adicionales. A mitad del QRS se espera mayor extensión de color en el VI para BRD y en el VD para BRI. Es una regla gráfica de orden relativo basada en los patrones del [BRD](regional-rbbb-activation.md) y del [BRI](lbbb-regional-contract.md), sin estimación de tiempos locales.
4. **Invariantes y confusores.** El instante en milisegundos lo fija el caso, sin avance autónomo al girar o redimensionar. La perspectiva puede ocultar la AI y parte del VI. Un QRS independiente puede coincidir con una P bloqueada. Las cámaras comparten una superficie continua y el movimiento de su unión se transmite a regiones vecinas.
5. **Refutación.** Invalidan la vista un frente sinusal inferido de una extrasístole ventricular o de un estímulo ventricular, un pulso coordinado de la cámara que fibrila, movimiento en asistolia, inversión de la rama tardía o cambio de fase sin cambio de estado.
6. **Aceptación.** Comparar fotogramas WebGL de eventos aislados y superpuestos, ramas opuestas, FA, FV, asistolia y el modo previo. A igual estado y encuadre se espera la misma imagen en la misma sesión. Revisar el resultado visual, incluida la orientación. Quedan pendientes la comparación con mapas independientes de activación y la evaluación docente del reconocimiento de P bloqueadas y disociación AV.

## Cómo leer el color y el movimiento

El [reloj del ritmo](reloj-ritmo.md) determina qué cámara se activa y en qué instante. El [visor ligero](../src/ui/lead-map-heart.ts) usa dorado para el frente esquemático y verde para la zona activada. Las P ectópicas, retrógradas o estimuladas y los complejos ventriculares de origen ectópico o estimulado cambian de color como conjunto. También se omite el frente ventricular cuando el reloj carece de un patrón de rama compatible.

En BRD y BRI se solapan dos recorridos gráficos. Cada uno ocupa el 62 % de la escala espacial de retardo y el del lado afectado empieza al 38 %. Estas proporciones solo ayudan a distinguir los lados en pantalla. El flutter recorre una vuelta por onda F. En FA y FV el patrón fragmentado cambia con el instante del caso, sin correspondencia punto a punto con las oscilaciones del ECG.

Las envolventes de movimiento auricular y ventricular se reciben por separado. El acortamiento auricular usa los centros medios de los vértices de AD y AI, redondeados al milímetro. El ventricular conserva el giro y acortamiento de la vista de un latido. La malla carece de una representación del sistema de conducción profundo y de las válvulas. El color y la deformación no modifican la señal.

## Verificación técnica

Se probó el componente de la versión 1.9.0 en Chromium 153.0.8010.12 con WebGL 2, a 420 × 420 px y en la perspectiva anterior inicial. Se usaron 48 fotogramas, incluidos 19 estados de 16 casos del catálogo. Se inspeccionaron capturas de BRD, BRI, Wenckebach, disociación AV, FA, FV, flutter y estimulación auricular.

Para reproducir los estados, generar 10 s con `c = fromPreset(presetById(id)!)` y `s = synthesize(c, 10)`. Enviar `rhythmClock(c, s).at(Math.round(ms * s.fs / 1000))` a `updateRhythm`. En la prueba se leyó la salida del sombreador de vértices mediante *transform feedback* de WebGL 2, dibujando una vez cada vértice como punto. Los recuentos incluyen los vértices ocultos por la perspectiva con `excitation > 0.5`. Este corte permite comparar el color entre fotogramas y carece de interpretación clínica.

| Caso | Semilla | ms | VI de 5472 | VD de 4923 | AI de 3680 | AD de 3780 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| wenckebach | 12066 | 1866 | 0 | 0 | 1893 | 2602 |
| mobitz2 | 276 | 1866 | 0 | 0 | 1893 | 2602 |
| complete | 12066 | 1894 | 1713 | 1376 | 3680 | 3780 |
| rbbb | 276 | 624 | 3826 | 935 | 0 | 0 |
| lbbb | 15 | 626 | 1255 | 3846 | 0 | 0 |
| af | 251 | 572 | 2473 | 2254 | 1711 | 2130 |
| vf | 140 | 1800 | 3072 | 2546 | 0 | 0 |
| asystole | 2026 | 1800 | 0 | 0 | 0 | 0 |

En las pruebas de controles aislados, la FV conservó las posiciones de reposo y la FA mantuvo la activación ventricular del complejo superpuesto. Al retroceder de 200 a 0 ms en ambas fibrilaciones se recuperó exactamente la imagen inicial. Tras cambiar de tamaño y recentrar se conservó el estado. Se comprobó el aviso sin WebGL. En el modo anterior, un fotograma de control coincidió píxel a píxel con la revisión `bdabb45`. La comparación verifica la presentación interna de la malla ligera. No constituye validación clínica ni una prueba del atlas de MQ1995.
