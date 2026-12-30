# Mapa coronario del caso

## Ficha clínica previa a la implementación

1. **Defecto y aprendizaje.** El explorador mostraba una anatomía genérica en la isquemia, sin una relación explícita entre pared, arteria y derivaciones. Atribuir un vaso inequívoco a todos los patrones enseñaría una localización falsa.
2. **Mecanismo y dominio.** En la presentación de ECG sintéticos, conectar la configuración lesional y los tiempos del caso con la anatomía docente y las proyecciones adquiridas. Solo las oclusiones con vaso definido por el generador se identifican como tales. Otras asociaciones sirven para explorar anatomía variable. El patrón subendocárdico difuso carece de vaso único. El BRI y la pericarditis requieren lectura propia.
3. **Predicción.** A 500 Hz un hito del ECG se redondea a la muestra más cercana (±1 ms). J y J + 60 ms se leen en mV según la referencia local del motor. Error de presentación de hasta 0,005 mV con dos decimales. Se esperan en el ejemplo inferior de coronaria derecha un ST positivo en III y negativo en aVL, y en la circunfleja del catálogo un predominio posterolateral, con V5–V6 opuestas a las precordiales derechas. Los infartos antiguos centran la lectura en QRS y Wellens en T.
4. **Invariantes y confusores.** Cambiar de derivación, capa vascular o pared no regenera la señal ni cambia el instante. No convertir la extensión ilustrada en tamaño de infarto ni inferir oclusión a partir del color. Dominancia, fase, semilla, actividad secundaria, artefactos, inversión de electrodos y pérdida de referencia pueden alterar los hallazgos.
5. **Refutación.** Buscar un vaso asignado solo por aVR, una arteria ocluida en un infarto antiguo, una derivación posterior o derecha inventada, un PR no interpretable mostrado como ST cero, activación sinusal ficticia en un bloqueo o un mapa que cambie de lado al cambiar la derivación.
6. **Aceptación.** Contrastar el registro y el instante de exploración con la salida del motor, comprobar el comportamiento con y sin WebGL, inspeccionar las mallas y las proyecciones en escritorio y móvil. Documentar escenarios, incertidumbre y pruebas. La validación clínica y la evaluación educativa externas siguen pendientes.

## Recorrido de estudio

1. En un caso compatible, abre **Explorar → Caso**. La vista inicial sigue la pared del ejemplo y el cursor cae sobre el hallazgo del latido. Si entras desde una muestra seleccionada, se conserva ese instante.
2. Pulsa el nombre de la pared para aislar la arteria y el nombre de la arteria para aislar la pared. Arrastra para girar el corazón. La flecha circular junto a las capas devuelve la cámara al territorio y vuelve a mostrar las capas disponibles. En la forma subendocárdica usa **Corte**.
3. Las miniaturas ámbar indican las derivaciones de interés. Las violetas señalan dónde buscar una expresión en espejo. El signo y la magnitud se leen en el trazado. **Comparar** sugiere un segundo canal. Ambos comparten el tiempo y la escala. Puedes sustituir cualquier canal.
4. En los casos agudos, alterna **Punto J** y **J + 60**. La franja marca los primeros 80 ms del ST. La referencia discontinua se obtiene antes del QRS. En un infarto antiguo se destaca el QRS y en Wellens se abre ST–T. La flecha del reproductor vuelve al hallazgo.
5. La vista **Atlas 3D** conserva los ejercicios originales de MQ1995 y su propio ECG. Al regresar a **Caso** se recupera la muestra seleccionada. En combinaciones con arritmia o bloqueo, la vista **Ritmo** conserva las filas de eventos auriculares y ventriculares.

Añade una de estas rutas a la dirección de ECG Lab.

| Ejemplo | Ruta | Pregunta para el alumno |
| --- | --- | --- |
| Anterior | `?caso=anterior&explorar=V3` | ¿Qué cambia entre V2, V3 y V4? |
| Inferior | `?caso=inferior&explorar=III&comparar=aVL` | ¿Cómo se relacionan el sentido del ST en III y el de aVL? |
| Circunfleja | `?caso=inferior_lcx&explorar=V6&comparar=V2` | ¿Qué sugiere el descenso anterior si se considera el cambio lateral? |
| Posterior | `?caso=posterior&explorar=V2` | ¿Qué aportaría registrar V7–V9? ¿Por qué aparecen dos arterias posibles? |
| Subendocárdico | `?caso=diffuse&explorar=V5&comparar=aVR` | ¿Por qué una elevación en aVR aislada de su contexto no localiza una lesión? |
| Wellens | `?caso=wellens_b&explorar=V3` | ¿Cómo es la T en las precordiales contiguas? |
| Infarto previo | `?caso=old_inferior&explorar=III&comparar=aVF` | ¿Qué parte del QRS se reconoce también en II? |

## Procedencia y límites

La [matriz clínica y referencias](territorios-evidencia.md) detalla los 14 ejemplos. La designación **Arteria del caso** depende de la fuente de síntesis y del tipo de oclusión. **Arteria posible** expresa una asociación. En los casos lateral y posterior, la flecha permite alternar familias anatómicas para explorar esa incertidumbre. Cambiarla conserva la semilla, el ECG y la distribución de ramas original. Una presentación difusa, una secuela o un patrón de concordancia con BRI no justifican asignar una arteria concreta. La pericarditis se mantiene fuera del mapa.

Los colores son anotaciones docentes adheridas a las mallas de [MQ1995](coronarias-mq.md) y [Rodero y cols.](coronarias-malla.md). El reloj sincroniza el instante de activación y la contracción ilustrativa. Los límites de la pared, el árbol arterial y el movimiento son aproximaciones. Desde 1.11.0 se pueden comparar [ejemplos de movimiento regional](movimiento-regional.md) sobre la misma señal. No se calculan perfusión, necrosis, extensión transmural, viabilidad ni nivel de estenosis. La superficie externa de Rodero carece de endocardio. La banda difusa se representa en el corte de MQ1995. En ausencia de WebGL 2 siguen disponibles el ECG y, cuando procede, la distribución del ST en una escala común con cero central.

La señal sintética final aporta las medidas. Se resta la media de las muestras entre 40 y 20 ms antes del inicio del QRS. La lectura J es la media desde el final del QRS generado hasta 10 ms después, con ambos extremos incluidos. J + 60 usa una muestra. La etiqueta especifica la medida mostrada durante el recorrido. Los artefactos, la inversión de los brazos, la ausencia de referencia o determinados ritmos suprimen las cifras. Un filtro que puede alterar el ST genera un aviso. La lectura de aVR aquí sigue la convención habitual incluso cuando el papel emplea Cabrera.

## Verificación reproducible

Con las dependencias del proyecto instaladas y Chromium de Playwright disponible, ejecutar desde la raíz.

```sh
npm test -- --maxWorkers=3
python3 scripts/prepare-study-atlas.py --check
npm run build
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

En otra terminal, ejecutar `node tests/browser-coronary.mjs`. La variable `ECG_TEST_URL` permite cambiar la dirección del servidor. Usar `ECG_ONLY=fallback` para el recorrido sin WebGL o `ECG_ONLY=scene` para la integración tridimensional. En Linux con Mesa puede usarse `ECG_MESA=1`. El resultado incluye capturas, muestras de control y el estado enviado al visor.

| Dimensión | Comprobación interna | Límite de la evidencia |
| --- | --- | --- |
| Eléctrica y temporal | Contrastar la muestra del cursor con el evento y las cifras de las doce derivaciones con la respuesta del generador. Verificar continuidad al cambiar de capas y vista. | Los tiempos J son los del simulador. En un ECG adquirido la frontera del QRS puede ser incierta. |
| Anatómica | Verificar cámaras y ejes de la malla externa, 17 puntos del atlas y seguimiento del color durante la contracción. | Referencias geométricas internas. La dominancia y las variantes individuales cambian la irrigación. |
| Clínica | Separar casos con arteria modelada, posible e indeterminada. Revisar las semillas, el signo de las derivaciones y controles sin lesión focal. | Las asociaciones se apoyan en las referencias citadas. Falta evaluación externa del producto. |
| Interacción y docencia | Comprobar la comparación, el cambio de proyección, el retorno al caso, el ancho de 320 a 1536 px y la lectura sin WebGL. | Se verificó el comportamiento en Chromium. No se ha medido el aprendizaje. |

El siguiente paso de validación sería una revisión ciega por especialistas de los territorios y sus alternativas, con ejemplos externos al desarrollo. En alumnos, conviene medir la identificación de la pared y la capacidad de reconocer una arteria indeterminada antes y después de usar el mapa. El producto es educativo y carece de validación para decisiones clínicas.
