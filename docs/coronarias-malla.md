# Territorios coronarios en la superficie anatómica ligera

## Ficha de alcance previa al cambio

1. **Defecto y aprendizaje.** El color de activación eléctrica de ambas cámaras puede confundirse con la localización de una pared afectada. Hace falta distinguir la pared señalada en el ejemplo de la arteria ilustrada, incluso al cambiar de derivación o girar el corazón.
2. **Mecanismo y dominio.** El visor representa la superficie externa de la [malla adulta media de Rodero y cols.](../public/anatomy/README.md) en mm LPS. X apunta hacia la izquierda del paciente, Y hacia posterior y Z hacia superior. La malla carece de árbol coronario, septo visible y superficie endocárdica. Los territorios y recorridos de referencia son anotaciones gráficas dependientes del caso, sin estimación de profundidad, área de infarto, flujo, lesión vascular puntual ni dominancia individual.
3. **Predicción.** La cara anterior debe situarse en el VI hacia Y anterior, la lateral en el VI a la izquierda del paciente, la posterior en la porción posterior del VI y la inferior en su cara diafragmática. La marca de VD se limita a esa cámara. La descendente anterior recorre la unión interventricular anterior, la coronaria derecha el surco auriculoventricular derecho y la circunfleja el izquierdo. Se requieren cero vértices auriculares seleccionados como pared ventricular. La superficie externa no permite asegurar localización subendocárdica.
4. **Invariantes y confusores.** El ECG, sus tiempos y los desplazamientos de la superficie se conservan al cambiar las marcas. Las arterias deben acompañar el acortamiento y el giro. La perspectiva puede ocultar una rama. Las etiquetas de cámara son aproximadas, especialmente en el surco AV y junto a los grandes vasos.
5. **Refutación.** Invalidan la representación una inversión de lados, una lesión regional definida en un caso difuso, recorridos que atraviesen el corazón o floten al contraerse, cambios de fase por rotación y alteraciones del modo previo sin marcas.
6. **Aceptación.** Contrastar la distribución de vértices con las etiquetas y coordenadas de la malla. Inspeccionar en WebGL tanto reposo como acortamiento, capas por separado y vistas oblicuas. Verificar que un caso sin localización mantenga la anatomía sin focos. Estos controles internos no sustituyen la validación de anatomía coronaria por especialistas ni una evaluación del aprendizaje con alumnos.

## Qué muestra el visor

El [mapa del caso](mapa-coronario.md) entrega pared, arteria, fase y capas visibles. La [correlación con las derivaciones](territorios-evidencia.md) se establece en el anfitrión. Girar la malla o cambiar de arteria de referencia conserva el instante. El botón de centrado recupera la perspectiva del territorio. Las flechas del teclado también permiten girar.

La marca ámbar del VI usa sectores alrededor del eje largo del corazón. El sector anterior incluye el ápex. Los sectores posterior y posterolateral tienen centros distintos y cierto solapamiento. El VD se localiza con la etiqueta de cámara y la posición de su pared libre. La intensidad cambia para distinguir una zona en riesgo y un infarto antiguo. El degradado del contorno facilita la lectura sin medir gravedad ni viabilidad. La forma subendocárdica difusa se explora en el [corte de MQ1995](coronarias-mq.md).

El trazado turquesa se construye con curvas apoyadas en la superficie. Sigue los límites entre cámaras de esta malla e ilustra diagonales de la DA, marginales de la Cx y ramas de la CD hacia el VD y la cara inferior. El calibre se adapta a la legibilidad. La vista de cada arteria es un ejemplo independiente. Superponer varias de estas alternativas produciría un árbol incompatible con algunas dominancias. El modelo omite los ostios, las ramas intramurales y la microcirculación.

Pared y arteria comparten el desplazamiento, la torsión y la cámara de la malla. El reloj eléctrico sigue modulando la luminosidad. En el mapa coronario el ámbar y el turquesa se reservan para las capas anatómicas, incluso al desactivarlas. Las capas de color son independientes del [movimiento regional](movimiento-malla.md). Conservan el ECG y no miden flujo.

## Control geométrico

La prueba `tests/heart-coronaries.test.ts` lee la superficie distribuida y comprueba la cámara de cada vértice con marca positiva, el orden de los centros LPS y la ausencia de marcas focales en casos difusos o sin localización. Para facilitar la revisión, la tabla usa el promedio de coordenadas de los vértices con intensidad mayor de 0,5. Los recuentos dependen de la triangulación.

| Marca | Cámara | Vértices | X, Y, Z en mm |
| --- | --- | ---: | --- |
| Anterior | VI | 1511 | 43,9 · −25,6 · −16,8 |
| Inferior | VI | 962 | 9,3 · 17,2 · −32,7 |
| Lateral | VI | 973 | 46,2 · 17,3 · 6,0 |
| Posterior | VI | 589 | 17,8 · 39,0 · −11,2 |
| Posterolateral | VI | 1079 | 33,1 · 32,6 · −5,3 |
| Pared libre derecha | VD | 1225 | −24,3 · −41,8 · −18,1 |
| Difusa o sin foco | — | 0 | — |

Se contrastaron 599 centros de sección de los tubos con los triángulos cercanos, en reposo y con el parámetro de acortamiento ventricular al máximo. Se aplicó la deformación del visor a las dos geometrías. La distancia calculada al triángulo más próximo fue inferior a 0,31 mm en ambos estados, con una elevación gráfica nominal de 0,24 mm. Es una comprobación interna de la unión visual entre las dos superficies. No determina la exactitud de una trayectoria arterial real.

## Comprobación visual

Se probó el componente aislado en Chromium 153 con WebGL 2 y SwiftShader, en un lienzo de 420 × 420. Se capturaron doce combinaciones de pared y arteria en reposo y con acortamiento ventricular de 0,9 en la escala gráfica. Se revisaron ambas alternativas de las paredes lateral y posterior, la combinación Cx sin extensión conocida y la ausencia de focos en el patrón difuso. La prueba separó las capas, giró la cámara con el teclado y comprobó la recuperación de la imagen inicial al centrar. El fotograma de control sin mapa coincidió píxel a píxel con el del código anterior (`049072c`). No se detectaron errores de WebGL. Estas pruebas usan estados gráficos controlados. Las asociaciones clínicas de cada escenario se comprueban en `tests/coronary-case.test.ts`.
