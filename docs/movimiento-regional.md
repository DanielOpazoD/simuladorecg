# Movimiento regional en el mapa coronario

## Ficha clínica previa · base ca60af3

1. **Defecto y aprendizaje.** En 1.10.0 el color del infarto se desplaza con una contracción global. Esto puede sugerir que el segmento afectado siempre se contrae igual que su entorno. Se quiere comparar, en el mismo ECG, la contracción conservada, una excursión reducida, la ausencia de acortamiento local y el abombamiento sistólico paradójico.
2. **Mecanismo y dominio.** Actuar sobre la deformación de los vértices del territorio docente y sobre los vasos superficiales que lo acompañan. Casos focales del mapa en ritmo sinusal con ciclo utilizable. Se excluyen localización incierta, riesgo sin infarto establecido, patrón difuso y situaciones con mecánica confundida por conducción, estimulación o arritmia. El movimiento elegido es una hipótesis docente independiente de los voltajes. La geometría no estima engrosamiento, flujo ni fracción de eyección.
3. **Predicción.** Se usará la envolvente ilustrativa del eco del programa, con inicio a los 80 ms del QRS y final a los 480 ms o al 70 % de RR si es antes. El máximo queda en el punto medio. En ciclos de 800 ms corresponde a +280 ms. El cursor se redondea a la muestra más próxima, con error temporal de hasta una muestra para los dos extremos redondeados. En el centro del sector se busca excursión relativa de referencia 1, reducida 0,4, localmente nula 0 o paradójica −0,35. Los factores se eligieron para separar los patrones visualmente. Son adimensionales y no son umbrales de ecocardiografía.
4. **Invariantes y confusores.** Conservar señales, referencias J, calendario, cámaras remotas, cámara virtual e instante al cambiar motilidad. Las capas cromáticas se activan por separado. La traslación pasiva, la rotación, el acoplamiento a los sectores vecinos, la pared observada y la proyección pueden cambiar el movimiento aparente.
5. **Refutación.** Rechazar la solución si el cambio es solo de color, si el tejido discinético se acorta en el centro, si aparece deformación antes de la activación sin latido anterior, si el ciclo de referencia difiere entre los cuatro ejemplos, si se separan los vasos o si se atribuye un grado por una onda Q o por el ST.
6. **Aceptación.** Inspeccionar mallas reales y capturas del programa durante reposo, contracción y recuperación. Comparar con un territorio remoto, invertir el orden del cursor, alternar las capas, la derivación y el visor. Verificar los tiempos y la señal contra los eventos y las muestras finales y mantener una alternativa legible sin WebGL. Documentar comprobaciones internas y revisión de literatura por separado. Quedan pendientes validación con estudios pareados y evaluación por profesionales y alumnos.

## Estudiar el mismo latido

En un ejemplo focal abre **Explorar → Caso**. La vista se centra en el hallazgo eléctrico previo de cada caso, J o el QRS. **Ver sístole** salta al máximo de la curva normal de referencia. Ahí se aprecia mejor la diferencia entre los cuatro ejemplos. Cambia de patrón sin mover el cursor. **Ver reposo** vuelve al inicio del QRS. El control del reproductor recorre el latido a la velocidad seleccionada. También se puede arrastrar el cursor directamente en cualquiera de las dos curvas.

La pared ámbar y la arteria turquesa se pueden ocultar por separado. El movimiento se conserva con ambas capas ocultas. Gira el corazón para examinar la pared de perfil. Un cambio de derivación, la comparación de dos canales o el retorno desde el atlas mantienen la hipótesis del ejercicio. En equipos sin WebGL 2 se conserva la comparación esquemática junto al ECG.

| Patrón | Durante la sístole | Curva de la pared |
| --- | --- | --- |
| Normal | El sector acompaña al resto del ventrículo. | Asciende con la referencia. |
| Hipocinesia | Se acorta menos. | Asciende menos que la referencia discontinua. |
| Acinesia | Falta el acortamiento local central. Los sectores vecinos pueden arrastrar la pared. | Se conserva la línea de reposo. |
| Discinesia | Se abomba hacia fuera mientras el resto se contrae. | Desciende bajo la línea de reposo. |

La curva inferior representa el componente local que se aplica al centro del territorio. Es un esquema adimensional sin escala de deformación miocárdica, desplazamiento en milímetros ni velocidad. La contracción, traslación y torsión que ve el observador también dependen de la geometría y el ángulo de cámara. La dirección de la curva es una convención gráfica. Los valores con signo en mV siguen procediendo del ECG en J o J + 60. El cursor de la curva y el del ECG comparten la misma muestra.

### Ejemplos reproducibles

Añade una ruta a la dirección del simulador. La opción `movimiento` admite `normal`, `hipocinesia`, `acinesia` o `discinesia` y abre el instante de contraste en sístole. Si omites la opción, se conserva la entrada eléctrica habitual y se propone hipocinesia como primer ejemplo en todos los territorios admitidos. Este punto de partida es arbitrario y se mantiene igual para evitar enseñar que un infarto antiguo o una elevación del ST exigen un grado determinado.

| Territorio del caso | Ruta |
| --- | --- |
| Anterior | `?caso=anterior&explorar=V3&movimiento=discinesia` |
| Inferior | `?caso=inferior&explorar=III&comparar=aVL&movimiento=hipocinesia` |
| Posterolateral de la circunfleja | `?caso=inferior_lcx&explorar=V6&comparar=V2&movimiento=acinesia` |
| Lateral | `?caso=lateral&explorar=V5&movimiento=normal` |
| Posterior | `?caso=posterior&explorar=V2&movimiento=hipocinesia` |
| Pared libre del VD | `?caso=rv_infarct&explorar=V1&movimiento=hipocinesia` |
| Infarto anterior previo | `?caso=old_anterior&explorar=V2&movimiento=acinesia` |
| Infarto inferior previo | `?caso=old_inferior&explorar=III&movimiento=discinesia` |

## Alcance fisiológico y técnico

- La configuración del [mapa coronario](mapa-coronario.md) aporta la pared. La clasificación de la motilidad se elige a mano como hipótesis. La [revisión clínica](movimiento-evidencia.md) detalla las definiciones, las referencias y la separación entre tiempo eléctrico, respuesta mecánica y evolución del infarto.
- El reloj emplea muestras absolutas y el intervalo entre eventos ventriculares. El componente mecánico del eco docente se comparte mediante `teachingContraction`. En la tira de referencia a 500 Hz, el QRS da el origen, la primera muestra positiva llega a +82 ms y la máxima a +280 ms en los ocho ejemplos predefinidos. Los 80 ms de demora, la ley de duración y los factores de excursión son convenciones de animación. En taquicardia sinusal se acorta la ventana antes del siguiente QRS. Cambiar de patrón conserva el instante, la actividad auricular y el trazado adquirido.
- El [visor de MQ1995](movimiento-mq.md) modifica la excursión radial y conserva los componentes longitudinal y rotacional del modelo. La [malla externa de Rodero](movimiento-malla.md) modula el acortamiento radial y longitudinal con un campo suavizado y conserva el giro. Las dos representaciones usan el mismo tiempo, la misma región nominal y el mismo sentido del cambio. Sus desplazamientos absolutos no son intercambiables. El esquema 2D del eco docente sigue siendo un ejercicio independiente, con sus propios segmentos y amplitudes.
- No se infieren engrosamiento ecográfico, viabilidad, extensión de necrosis, aneurisma, fracción de eyección, gasto cardíaco ni anatomía individual. La indicación de pared libre del VD es un ejemplo geométrico. Las alteraciones focales se omiten en formas difusas, patrones de riesgo sin foco establecido, territorios inciertos y combinaciones donde un bloqueo, una ectopia u otro mecanismo confunde el movimiento.
- Las escenas originales de **Atlas 3D** conservan su propio ECG y reloj. El visor de **Caso** recibe el tiempo y el patrón docente mediante el mismo mensaje de sincronización. Las señales, mediciones y calendarios del caso se mantienen en ECG Lab.

## Verificación

Con las dependencias instaladas y Chromium de Playwright disponible, repetir desde la raíz del repositorio.

```sh
node_modules/.bin/vitest run tests/wall-motion.test.ts tests/heart-motion.test.ts tests/coronary-case.test.ts tests/rhythm-clock.test.ts tests/teaching-echo.test.ts
python3 scripts/prepare-study-atlas.py --check
npm run build
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

En otra terminal ejecutar `node tests/browser-regional.mjs`. Se puede seleccionar la escena con `ECG_ONLY=scene`, el recorrido sin aceleración con `ECG_ONLY=fallback` o Mesa en Linux con `ECG_MESA=1`. Las pruebas no inyectan valores de contracción. Leen la salida del generador, los cursores visibles y los mensajes intercambiados al usar los controles del producto.

| Dimensión | Evidencia interna | Limitación y próximo paso |
| --- | --- | --- |
| Anatomía | Vértices en seis regiones, superficies remotas, continuidad vascular y giro. | Dos corazones de referencia. Revisar bordes y correspondencias con especialistas en anatomía coronaria. |
| Física de adquisición | No se simula ecografía ni se modifica la adquisición del ECG. | Adquisición mecánica sin evaluar. Las curvas no miden deformación por imagen. |
| Fisiología | Comparación de desplazamiento relativo, dirección, reposo, tiempo de inicio y recuperación. | La respuesta pasiva y las magnitudes son ilustrativas. Contrastar con ecocardiogramas sincronizados independientes. |
| Señal | Controles de identidad de muestras, eventos, derivaciones y reloj al cambiar de ejemplo. | Tiempo anclado a eventos sintéticos. Queda pendiente una evaluación con registros pareados. |
| Presentación | Contraste entre las dos mallas, comparación por teclado y puntero, anchos móviles y alternativa sin WebGL. | Pruebas internas en Chromium. Ampliar a dispositivos físicos y otras GPU. |
| Utilidad educativa | Se puede preguntar qué pared se acorta menos y si cambia el ECG al alternar los cuatro estados. | Aprendizaje sin evaluar. Medir clasificación, falsa atribución de gravedad al ST y transferencia a casos nuevos antes y después del ejercicio. |
