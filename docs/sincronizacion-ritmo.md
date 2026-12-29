# El ritmo del caso en el corazón 3D

## Ficha clínica previa al cambio

1. **Problema.** El latido representativo oculta variaciones de RR, extrasístoles, P sin QRS y escapes. Repetir un ciclo normal puede sugerir conducción donde el caso no la tiene.
2. **Mecanismo y dominio.** Los primeros diez segundos del ECG sintético permiten observar activación auricular y ventricular por separado. El cursor lee el calendario del mismo registro que aporta las muestras de las doce derivaciones. La propagación dentro de la malla y su deformación son ilustraciones docentes.
3. **Predicciones.** Con 500 muestras/s, seleccionar un evento sitúa su inicio a ±1 ms por redondeo. En el Wenckebach del catálogo se esperan tres conexiones de 160, 240 y 280 ms y una P sin conexión ventricular. En el bloqueo completo se esperan dos series independientes. La FA conserva el RR variable sin P individuales y la FV carece de QRS organizados. En bloqueos completos de rama el ventrículo afectado termina de activarse más tarde.
4. **Invariantes y confusores.** Derivación, comparación, ruido, filtro y velocidad de lectura no crean eventos. Un QRS próximo no demuestra conducción. La estimulación sin captura, las ventanas recortadas y la superposición de ondas pueden confundir la lectura. El movimiento no cuantifica pulso, gasto ni función valvular.
5. **Cómo refutarlo.** Intercalar extrasístoles, detener el cursor sobre una P bloqueada, buscar enlaces AV falsos en la disociación y desplazarlo hacia atrás en FA o FV. Comparar las dos anatomías, volver del atlas, alternar derivaciones y repetir sin WebGL.
6. **Aceptación.** Las pruebas del reloj deben cubrir todos los inicios modelados y pausas. Las de navegador deben comprobar el tiempo en la tira, las relaciones AV, la actividad de la malla y el aislamiento del atlas. Se requiere además revisión clínica independiente antes de atribuir precisión anatómica o utilidad diagnóstica.

El material es para enseñanza con señales sintéticas. Las pruebas internas comparan con el generador y con los mapas originales de MQ1995. Sigue pendiente la validación externa.

## Cómo leer la pantalla

Abre **Explorar** desde un caso. En **Ritmo** el ECG y las doce miniaturas comparten la misma ventana de cuatro segundos. Arrastra en la tira o usa el control de tiempo para recorrer los primeros diez segundos. Las flechas saltan al siguiente o al anterior inicio de onda P, QRS o estímulo. Sin eventos organizados avanzan o retroceden un segundo. Con el control de tiempo enfocado, las flechas del teclado cambian una muestra. **Instante clave** vuelve al ejemplo seleccionado. **Latido** conserva la lectura del complejo representativo en casos con un QRS completo. El botón con la onda junto a las vistas anatómicas elige la malla ligera.

En el diagrama, la fila superior marca las activaciones auriculares. Los puntos inferiores marcan inicios de QRS. Una línea une únicamente los eventos vinculados por el generador. Una cruz señala una P sin respuesta ventricular, también posible tras una extrasístole. Un enlace que cruza el borde del dibujo continúa fuera de la ventana. Las espigas de estimulación son marcas verticales independientes. En FA la franja discontinua indica actividad desorganizada. En flutter los pequeños ángulos marcan ciclos F. La FV y la asistolia carecen de diagrama de conducción.

| Pregunta | Caso y acción | Señal para comprobar |
| --- | --- | --- |
| ¿Por qué falta un QRS? | En Wenckebach, retrocede desde la cruz | El PR de los tres impulsos conducidos aumenta. La siguiente P activa la aurícula sin iniciar un nuevo QRS. |
| ¿Una P cercana conduce? | En bloqueo completo con escape ventricular, recorre varios ciclos | Las dos series siguen tiempos independientes. La cercanía ocasional no crea un PR. |
| ¿Qué ventrículo se activa más tarde? | En BRD y BRI, compara V1 con V6 | El mapa regional cambia de lado. El cursor respeta la duración de cada QRS. |
| ¿Qué se conserva en FA? | Compara dos RR sucesivos | La respuesta ventricular sigue el registro irregular. La ilustración auricular carece de impulso organizado. |
| ¿Dónde empieza el complejo prematuro? | Compara la extrasístole ventricular con la auricular | La primera aparece sin enlace desde una P. La segunda se inicia en la fila auricular. |

En un equipo lento la reproducción reduce el avance a un máximo de 40 ms del caso por fotograma, para conservar los eventos breves. Si el visor de MQ1995 aún se está preparando, la malla ligera sigue el mismo tiempo. Con movimiento reducido se conserva el avance manual. **Atlas 3D** mantiene su colección de ejemplos con un reloj independiente y vuelve a la misma muestra al elegir **Caso**.

## Evidencia y próximos controles

| Dimensión | Criterio y evidencia interna | Límite y siguiente paso |
| --- | --- | --- |
| Anatomía | Mallas de [MQ1995](visor-eventos.md) y [Rodero y cols.](malla-ritmo.md). Se comprobó la lateralidad de los dos bloqueos completos. | Geometrías genéricas. Revisar la orientación y la activación regional con especialistas. |
| Adquisición | Las muestras usadas son las que publica el generador después de la adquisición. Los controles no vuelven a generarlas. | La física de electrodos y filtros no se modificó ni se revalidó externamente. Comparar por separado con registros de referencia. |
| Fisiología | El [reloj](reloj-ritmo.md) separa las cámaras y evita enlaces inferidos por proximidad. Las pruebas cubren disociación, pausas, estimulación y cambios de ritmo. | La trayectoria espacial, el fin de P, el movimiento global y la fragmentación son ilustrativos. Contrastar con mapas y ecografía simultáneos. |
| Señal | El navegador compara los valores del SVG con los del trabajador de señal y comprueba la posición del cursor y los eventos. | Los tiempos proceden del modelo. El ruido puede ocultar ondas en el ECG. Queda por comparar el rendimiento con casos anotados externos. |
| Presentación | Se comprueban reproducción, desplazamiento, cambios de vista, navegación por teclado, móvil y ausencia de WebGL. | Queda por evaluar la fluidez en hardware físico de distintas gamas. |
| Aprendizaje | Se proponen las cinco tareas anteriores. | Efecto educativo no evaluado. Medir aciertos, confusión entre asociación y conducción, y transferencia a trazados nuevos con docentes y estudiantes. |

### Reproducción de las pruebas

Usar los presets de catálogo con sus semillas de enseñanza de esta revisión. La señal habitual tiene 500 muestras/s. Las pruebas del reloj y la lectura ejercitan ventanas de diez segundos y configuraciones específicas indicadas en cada prueba. El navegador solicita el caso completo mediante la misma interfaz de la aplicación. Ejecutar las pruebas de navegador con una compilación servida en el puerto que indique ECG_TEST_URL.

```sh
npm test
npm run build
python3 scripts/prepare-study-atlas.py --check
ECG_TEST_URL=http://127.0.0.1:3000/ ECG_MESA=1 node tests/browser-rhythm.mjs
ECG_TEST_URL=http://127.0.0.1:3000/ ECG_ONLY=fallback node tests/browser-lead-phase.mjs
```

Las pruebas técnicas de coherencia no acreditan eficacia educativa ni precisión clínica externa.
