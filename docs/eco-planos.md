# Ecocardiografía docente en el mapa coronario

La tabla describe los planos de referencia. Desde 1.13, al [desplazar el corte](corte-eco.md) cambia la intersección con el tejido. Consulta el [marco anatómico](corte-anatomia.md) de la nueva vista. Las descripciones del dibujo paramétrico corresponden al esquema de respaldo.

## Ficha previa de alcance

1. **Defecto y aprendizaje.** En la revisión `1ca57fb` el corazón se deforma según el ejemplo regional. El ejercicio de eco independiente tiene otro contexto. Al cambiar de vista se podría confundir una pared ausente del plano con una contracción conservada o tomar el ECG por un predictor del eco.
2. **Mecanismo y dominio.** En los ocho escenarios de [movimiento regional](movimiento-evidencia.md) del catálogo, cruzar el territorio del caso con las paredes de cuatro planos transtorácicos de referencia. Usar 16 segmentos del ventrículo izquierdo (VI) y representar por separado la pared libre del ventrículo derecho (VD). Se excluyen otras ventanas, los casos sin hipótesis mecánica y el estudio diagnóstico de una persona.
3. **Predicción.** Cada plano contiene exactamente los segmentos de la tabla de referencia de abajo. Al cambiar de plano se conserva el instante y se ven únicamente las porciones del ejemplo que atraviesa ese plano. El selector mecánico conserva los factores gráficos del mapa, 1, 0,4, 0 y −0,35. Se espera, respectivamente, excursión hacia dentro de referencia, reducida, nula o invertida en el centro de la región activa. Los factores no tienen unidades ni son umbrales diagnósticos.
4. **Invariantes y confusores.** Conservar muestras del ECG, tiempo del reloj, territorio y patrón al cambiar de plano. Ni la derivación elegida ni la arteria ilustrada asignan segmentos. La angulación, el acortamiento apical por un mal corte, el arrastre pasivo, la dominancia coronaria y las variantes anatómicas limitan esta correspondencia.
5. **Refutación.** Indicar una lesión en una pared ajena al plano, atribuir segmentos del VI al VD, invertir paredes, mostrar el ápex en el eje largo paraesternal o inferir motilidad en un caso de localización incierta invalidaría el ejercicio.
6. **Aceptación.** Contrastar las vistas con guías de imagen. Verificar los segmentos y rótulos de cada combinación, los controles fuera de plano y los casos sin foco. Comparar los fotogramas de reposo, contracción y recuperación frente al reloj compartido. Quedan pendientes el contraste con registros simultáneos de ECG e imagen, la revisión por especialistas y la evaluación del aprendizaje.

## Orientación de los cortes

Las posiciones se describen según lo que se ve en pantalla. El origen del haz se sitúa arriba. En las vistas apicales el ápex se ve arriba y las aurículas abajo. La imagen representa un adulto de anatomía esquemática. La escala gráfica carece de calibración en milímetros. La nomenclatura del VI usa dos anillos de seis segmentos y un nivel apical de cuatro, sin puntuar el casquete apical [1].

| Plano | Lado izquierdo o superior de la pantalla | Lado derecho o inferior de la pantalla |
| --- | --- | --- |
| A4C, apical de cuatro cámaras | VD y tabique del VI. Inferoseptal basal y medio (3, 9), septal apical (14) | Anterolateral basal y medio (6, 12), lateral apical (16) |
| A2C, apical de dos cámaras | Inferior basal, medio y apical (4, 10, 15) | Anterior basal, medio y apical (1, 7, 13) |
| PLAX, eje largo paraesternal | Arriba, tracto de salida del VD y pared anteroseptal basal y media del VI (2, 8) | Abajo, pared inferolateral basal y media (5, 11). A la derecha, raíz aórtica sobre aurícula izquierda |

El PLAX excluye el ápex. La vista longitudinal **apical** de la figura 4 de Lang y cols. [1] tiene otra orientación. La referencia específica del PLAX se tomó de los esquemas paraesternales [2, 3].

El **PSAX** representa el eje corto paraesternal al nivel de los músculos papilares. Se ven los seis segmentos medios. El VD forma una media luna junto al tabique en la parte superior izquierda. En coordenadas de pantalla, con X hacia la derecha e Y hacia abajo, se gira la diana de Lang y cols. 60° en sentido horario. El centro del segmento 8 queda a las doce. En sentido horario siguen 7 anterior a las dos, 12 anterolateral a las cuatro, 11 inferolateral a las seis, 10 inferior a las ocho y 9 inferoseptal a las diez. La rotación es una decisión del dibujo. La proyección varía con la ventana y la orientación del transductor. La figura 7 de Swanson y cols. [2] muestra el VD más a la izquierda y la figura 1 de Mukherjee y cols. [3] más arriba. En ambos ejemplos, los dos segmentos septales lindan con el VD.

## Qué se espera ver al cambiar de plano

El [mapa coronario](../src/ui/coronary-case.ts) decide si el caso admite una comparación mecánica. Solo entonces se consulta la [correspondencia de planos](../src/ui/echo-planes.ts). Cada fila concreta una hipótesis espacial compartida por los cuatro patrones. Los números identifican las paredes sobre las que actúa el selector. En **Normal** indican el sitio de comparación aun con motilidad conservada. Un guion indica que el objetivo queda fuera del plano. Un corte que omite la región no permite juzgarla.

| Ejemplo | A4C | A2C | PLAX | PSAX | Plano sugerido |
| --- | --- | --- | --- | --- | --- |
| Anterior, agudo o previo | 14 | 1, 7, 13 | 2, 8 | 7, 8 | A2C |
| Inferior, agudo o previo | — | 4, 10, 15 | — | 10 | A2C |
| Lateral | 6, 12, 16 | — | — | 12 | A4C |
| Posterior | — | — | 5, 11 | 11 | PLAX |
| Posterolateral | 6, 12 | — | 5, 11 | 11, 12 | PSAX |
| Pared libre del VD | VD | — | — | VD | A4C |

La comparación de un mismo sitio en dos cortes ayuda a reconocer una región. En el ejemplo anterior, buscar el segmento 7 en A2C y PSAX y después el 8 en PLAX y PSAX. En el posterior, comprobar el 11 en PLAX y PSAX. En el derecho, contrastar A4C y PSAX. El tracto de salida del VD que se ve en PLAX no se usa para mostrar la región de la pared libre elegida en este ejemplo. El VD se trata aparte por su geometría y los distintos componentes de su movimiento [3]. A4C es una orientación docente convencional, insuficiente para cuantificar la función del VD.

## Alcance de la correspondencia

Los sectores continuos de [MQ1995](movimiento-mq.md) y [Rodero](coronarias-malla.md) no están registrados en coordenadas ecocardiográficas. El dibujo 2D comparte región, patrón y fase con ambas mallas. La concordancia se plantea a escala de territorio. El dibujo añade una hipótesis sobre el endocardio y el engrosamiento. La malla externa de Rodero carece de endocardio y de tabique visible. No se ha demostrado coincidencia punto a punto entre los contornos.

La cara anterior incluye la extensión anteroseptal y apical del [ejemplo coronario](territorios-evidencia.md). Se restringen los ejemplos inferior y lateral a sus respectivas paredes de referencia. «Posterior» se ilustra mediante los segmentos inferolaterales basal y medio del VI. «Posterolateral» añade los anterolaterales de esos dos niveles. Esta última elección ilustra el caso de circunfleja con semilla 5, sin extenderlo a todas las oclusiones de esa arteria. Estas asociaciones son decisiones de enseñanza. La distribución observada del daño tras un infarto puede apartarse de un mapa coronario de referencia [4].

El [ejercicio independiente por familia](../src/ui/teaching-echo.ts) admite hipótesis más amplias. Por ejemplo, incluye la pared inferoseptal en la familia inferior y las paredes anterolateral e inferolateral en la familia lateral. Una familia describe posibilidades generales. En el mapa sincronizado el territorio se fija según el caso. Para comparar el ECG, la anatomía y los planos conviene mantener las tres vistas en el mapa y seguir su cursor común.

## Verificación y evidencia

- **Anatomía.** Las figuras [1–3] sustentan la disposición y nomenclatura. La tabla de 24 intersecciones se comprobó en [pruebas de planos](../tests/echo-planes.test.ts), junto a las ocho configuraciones del catálogo y los dos valores sin foco. La tabla y el código proceden de la misma hipótesis docente. Las pruebas detectan regresiones de orientación y selección lógica. La posición que finalmente se dibuja requiere comprobar además la geometría y los fotogramas.
- **Fisiología y señal.** El dominio y la envolvente del movimiento se justifican en la [revisión del reloj](movimiento-evidencia.md). Los casos Wellens o de Winter pueden tener región anterior en riesgo y quedan fuera del ejercicio. La asignación por pared aislada no basta para habilitarlo.
- **Adquisición y presentación.** Véanse el [modelo de representación y su verificación](eco-sincronizada.md). No se ha calibrado la imagen contra un equipo de ecocardiografía ni se han evaluado ventanas acústicas difíciles.
- **Aprendizaje.** Queda por estudiar si un alumno distingue fuera de plano de movimiento conservado en un caso nuevo, localiza la misma pared en dos cortes y explica por qué no puede inferir su contractilidad a partir del ST. Haría falta comparar sus respuestas con la valoración independiente de especialistas.

### Fuentes consultadas

1. Lang RM y cols. [Recomendaciones ASE/EACVI de cuantificación de cavidades en adultos](https://www.asecho.org/wp-content/uploads/2025/04/2015_ChamberQuantificationREV.pdf). J Am Soc Echocardiogr, 2015. Sección 3 y figuras 3 y 4. Segmentación del VI, orientación apical y valoración de la motilidad. La figura 4 usa también el segmento 17, omitido aquí para el movimiento.
2. Swanson JR y cols. [Currículo de ecografía cardíaca focalizada para residentes de anestesiología](https://pmc.ncbi.nlm.nih.gov/articles/PMC7489477/). 2020. Material docente de PLAX y PSAX, apartados de anatomía y figuras 5 y 7. Se consultó como referencia de orientación. Sus resultados educativos no se trasladan a este simulador.
3. Mukherjee M y cols. [Evaluación ecocardiográfica del corazón derecho en adultos](https://www.asecho.org/wp-content/uploads/2025/03/PIIS0894731725000379.pdf). J Am Soc Echocardiogr, 2025. Figura 1 y apartados sobre tamaño y función del VD. Relaciones anatómicas, orientación de las ventanas y diferencia entre A4C convencional y enfocada en el VD.
4. Ortiz-Pérez JT y cols. [Variación de los territorios coronarios medida con resonancia](https://pubmed.ncbi.nlm.nih.gov/19356440/). JACC Cardiovasc Imaging, 2008. Resumen consultado. En 93 personas con infarto agudo tratado mediante intervención coronaria percutánea primaria, el 23 % de los segmentos con hiperrealce discordó de la distribución coronaria empírica en un modelo de 17 segmentos. Ese resultado se refiere a realce en resonancia. No estima la precisión del movimiento ecocardiográfico del simulador.
