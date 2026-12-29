# Territorios coronarios y ECG de doce derivaciones

## Ficha previa de la auditoría

1. **Defecto y aprendizaje.** Identificar la arteria por el nombre del caso o por el signo de una sola derivación puede enseñar certeza injustificada. La comparación debe distinguir la anatomía supuesta en el escenario, las asociaciones clínicas y el voltaje que se ve.
2. **Mecanismo y dominio.** Se estudian los ejemplos sintéticos de isquemia y ST del catálogo, con sus semillas y ajustes de enseñanza. El generador y el visor anatómico son modelos distintos. Las asociaciones se refieren a la distribución habitual en el adulto.
3. **Predicción.** En las plantillas de enseñanza se espera una diferencia de signo en J entre III y aVL en la oclusión de la coronaria derecha, entre V3 y III en la anterior y entre V5 y V2 en la circunfleja. La comparación se hace en mV respecto del intervalo pre-QRS del simulador, sin imponer umbrales diagnósticos.
4. **Invariantes y confusores.** El mapa elegido no debe cambiar el ECG. Dominancia coronaria, enfermedad multivaso, evolución, posición de electrodos, bloqueo de rama, ritmo, filtrado y ruido limitan cualquier inferencia inversa.
5. **Refutación.** Serían errores presentar una arteria única en la isquemia difusa, mostrar una oclusión actual en los infartos antiguos, señalar V1–V3 como registro directo de la cara posterior o proyectar los valores de una semilla sobre otra.
6. **Aceptación.** Contrastar las lecturas en J con las muestras finales del generador y verificar referencias clínicas independientes. Revisar por separado la orientación de la anatomía, las etiquetas, los controles y la utilidad con docentes. Las comprobaciones internas no validan clínicamente el visor.

## Cómo interpretar el mapa

La pared coloreada indica un territorio docente. El trayecto visible ilustra una coronaria de referencia. El ECG de superficie registra proyecciones de la actividad eléctrica y no delimita la extensión de la lesión, el grado de obstrucción ni el flujo. La dominancia y la distribución de las ramas cambian de una persona a otra.

La arteria **definida** procede del modelo de oclusión aguda o hiperaguda. Una arteria **posible** representa una asociación que requiere contexto. En otros patrones queda **sin asignar**. DA significa descendente anterior, CD coronaria derecha y Cx circunfleja. Las derivaciones de comparación pueden incluir un cambio en espejo. La inversión de su signo no equivale a haber registrado una derivación adicional.

| Escenario del catálogo | Territorio de enseñanza y correlación | Atribución arterial y límite |
| --- | --- | --- |
| Anterior · `anterior` | Anterior y septal. Buscar elevación de ST en V2–V4 y contrastar III y aVF. | DA definida. La altura de la oclusión queda indeterminada. |
| Inferior · `inferior` | Inferior. Comparar II, III y aVF con I y aVL. | CD definida. III mayor que II es una pista probabilística. |
| Circunfleja · `inferior_lcx` | En la semilla 5 predomina la expresión posterolateral. Contrastar V5–V6 con el descenso en V1–V3. | Cx definida. La extensión inferior varía entre ejemplos. El nombre interno del caso puede inducir a error. |
| Lateral · `lateral` | Lateral. Revisar I, aVL, V5 y V6 frente a III. | Posible rama marginal de la Cx o diagonal de la DA. |
| Posterior · `posterior` | El descenso anterior de ST en V1–V3 puede ser una imagen en espejo. | Posible Cx o CD. El registro carece de V7–V9. |
| Ventricular derecha · `rv_infarct` | Ventrículo derecho. Relacionar V1 con II, III y aVF. | Posible CD proximal. V1 aislada no lo confirma. El simulador no registra V3R–V4R. |
| Difuso · `diffuse` | Distribución subendocárdica extensa. Contrastar II y V4–V6 con aVR. | Sin asignación única. Considerar enfermedad multivaso, tronco o desequilibrio de aporte y demanda en su contexto. |
| Subendocárdico · `subendo` | Descenso de ST, sobre todo en II y V4–V6, con posibles T negativas. | Sin asignación única. El trazado aislado no establece infarto ni excluye oclusión. |
| Wellens A · `wellens_a` | Región anterior en riesgo. Buscar T inicialmente positiva y después negativa en V2–V3. | Posible DA. El síndrome requiere una historia compatible. |
| Wellens B · `wellens_b` | Región anterior en riesgo. Comparar T negativas profundas en V2 y V3. | Posible DA. La forma de la T por sí sola no demuestra reperfusión ni una estenosis concreta. |
| De Winter · `de_winter` | Precordiales. Desde J deprimido, seguir el ST ascendente hacia una T prominente. | Posible DA. El patrón no exige elevación en aVR ni identifica un segmento individual. |
| Sgarbossa · `sgarbossa` | En bloqueo completo de rama izquierda, comparar la polaridad del QRS y del ST dentro de cada derivación, por ejemplo V5. | Sin asignación arterial. Es un ejercicio de concordancia, sin cálculo de una puntuación diagnóstica. |
| Infarto anteroseptal antiguo · `old_anterior` | Buscar QS o escasa progresión de R en V1–V3. Puede persistir elevación del ST. | El modelo de infarto previo carece de datos de la arteria responsable y de la fecha exacta. |
| Infarto inferior antiguo · `old_inferior` | Comparar el inicio del QRS en III y aVF con II. | Sin arteria asignada. El campo interno `inferior_rca` selecciona en fase crónica una población de infarto inferior. |
| Pericarditis · `pericarditis` | Control de contraste. Revisar distribución de ST y PR. Puede simular lesión coronaria. | Sin territorio coronario específico. La configuración es ilustrativa. |
| Sinusal · `sinus` | Control basal. Se admite variación precordial de J. | Sin territorio ni arteria responsables. |

## Auditoría reproducible del registro sintético

La auditoría se realizó con el motor de la revisión `049072c` y las semillas del [catálogo](../src/presets/catalog.ts). Se reprodujo la selección inicial del explorador con 65 s a 500 Hz, adquisición realista, filtro diagnóstico, papel secuencial, sin edición de controles. En el código siguiente, las funciones corresponden al [trabajador de señal](../src/engine/worker.ts), la [auditoría](../src/engine/analysis/model-audit.ts), la [selección de latido](../src/ui/beat-selection.ts), el [explorador](../src/ui/lead-map-data.ts) y la [distribución del ST](../src/ui/st-distribution.ts).

```ts
const c = fromPreset(presetById(id)!);
const s = synthesize(c, 65);
const raw = analyzeSamples({ fs: s.fs, leads: s.leads });
const m = auditMeasurement(s, applyAcquisitionScope(raw, c.filter));
const index = leadMapData(c, s, m, representativeBeat(m)).strip!.beatIndex;
const st = readStDistribution(s, index)!;
```

J corresponde al final del QRS publicado por el generador. Su nivel es la media desde J hasta J + 10 ms. J + 60 usa la muestra de ese instante. Ambas lecturas restan la media entre 40 y 20 ms antes del QRS. Cada extremo se redondea a la muestra más cercana y se incluye en el cálculo. A 500 Hz son seis muestras en J y once en la referencia. En cada fila, el índice ventricular empieza en cero. Los valores se redondean a 0,001 mV para la auditoría.

| Caso | Semilla | Índice | J del modelo en segundos | Lecturas en J, mV |
| --- | ---: | ---: | ---: | --- |
| Anterior | 36 | 8 | 7,336 | V3 +0,651 · III −0,295 |
| Inferior CD | 252 | 9 | 8,144 | II +0,169 · III +0,293 · aVL −0,208 |
| Circunfleja | 5 | 5 | 4,787 | V6 +0,268 · V2 −0,469 · II +0,010 · III +0,034 |
| Lateral | 2026 | 5 | 4,805 | V5 +0,294 · aVL +0,162 · III −0,132 |
| Posterior | 2026 | 7 | 6,463 | V2 −0,336 · V3 −0,355 |
| Ventricular derecha | 2026 | 5 | 4,805 | V1 +0,275 · III +0,232 |
| Difuso | 2026 | 5 | 4,805 | V5 −0,274 · aVR +0,156 |
| Subendocárdico | 2026 | 7 | 6,463 | V5 −0,201 · aVR +0,151 |
| Wellens A | 2026 | 6 | 5,637 | V2 −0,008 · V3 −0,017 |
| Wellens B | 2026 | 6 | 5,637 | V2 −0,009 · V3 −0,019 |
| De Winter | 2026 | 6 | 5,637 | V3 −0,147 · V4 −0,134 |
| Sgarbossa | 2026 | 5 | 4,875 | V5 +0,286 · V6 +0,152 |
| Antiguo anteroseptal | 105 | 1 | 1,475 | V2 +0,152 · V3 +0,094 |
| Antiguo inferior | 52 | 6 | 5,631 | III +0,011 · aVF +0,012 |
| Pericarditis | 2026 | 5 | 4,805 | II +0,197 · aVR −0,140 |
| Sinusal | 12066 | 5 | 4,769 | V2 +0,119 · III −0,003 |

### Comprobaciones y contraejemplos

- **Consistencia aritmética.** Se recalcularon J y J + 60 directamente a partir de las series adquiridas para las doce derivaciones de los 16 casos. Las 384 diferencias absolutas fueron inferiores a 10⁻¹² mV. Es una tolerancia numérica para comprobar dos órdenes de suma de los mismos valores en doble precisión. El ensayo comparte los hitos del generador, por lo que no acredita la precisión de un detector clínico.
- **Efecto del control de lesión.** Conservando el resto de la configuración, bajar la intensidad de 2 a 0 llevó el nivel de J en V3 del caso anterior a +0,028 mV, en III del caso de CD a −0,001 mV y en V6 del caso de Cx a −0,082 mV. Los tiempos de los eventos se conservaron y las doce series en cada caso coincidieron muestra a muestra con la [basal del paciente sintético](../src/engine/lesion-baseline.ts). La fase crónica utiliza otra población y queda fuera de esta comparación.
- **Circunfleja.** En los primeros diez segundos de la semilla 5 se observan latidos con II mayor que III y otros con el orden opuesto. La regla fija II ≥ III falla incluso dentro de una misma tira. En ensayos de diez segundos con las semillas 1, 2, 3, 4 y 6, el J en II del latido elegido por defecto por `readStDistribution` varió entre +0,221 y +0,498 mV. Estos cinco ejemplos no representan un intervalo poblacional.
- **Morfología.** En V3 del caso de Winter, el nivel asciende de −0,147 mV en J a −0,053 mV en J + 60. En los dos casos de Wellens, la principal diferencia se aprecia después de J. Entre J + 75 ms y el fin de QT del modelo, V3 alcanza +0,205 y −0,487 mV en A, frente a un mínimo de −0,625 mV en B. Los extremos de esta ventana son observaciones del trazado, sin delineación independiente del inicio o el final de T.
- **Límites de una derivación.** La semilla sinusal da +0,119 mV en V2 y el caso antiguo anterior da +0,152 mV en esa misma derivación. Un signo o un umbral aislado no bastan para atribuir una arteria ni distinguir una lesión aguda de cambios residuales. El ruido, la inversión de electrodos y la ausencia de una referencia utilizable exigen mostrar la incertidumbre.

## Fuentes y alcance

**Datos de ajuste.** [STAFF III](https://physionet.org/content/staffiii/1.0.0/) incluye 104 pacientes durante angioplastia con balón, con electrodos de miembros según Mason–Likar. El [proyecto](fidelidad.md#f4--oclusión-coronaria-aguda-aprendida-de-staff-iii) utilizó 149 inflados de 103 pacientes. El [ajuste por arteria](../scripts/fidelity/build_ischemia_model.py) empleó respondedores de entrenamiento, 29 para DA, 28 para CD y solo 7 para Cx. Sus fases describen cambios durante oclusión controlada. No constituyen un reloj del infarto espontáneo ni mapas anatómicos registrados en las mallas. Los casos antiguos usan poblaciones de [PTB-XL](https://physionet.org/content/ptb-xl/1.0.3/) con referencias de [PTB-XL+](https://physionet.org/content/ptb-xl-plus/1.0.1/), según la [selección de modelos](../src/engine/realistic/scope.ts).

**Evidencia clínica independiente del simulador.** Las fuentes respaldan las asociaciones y sus límites. Ninguna valida directamente las mallas ni la eficacia educativa de esta aplicación.

- [Ortiz-Pérez y cols., resonancia y angiografía](https://pubmed.ncbi.nlm.nih.gov/19356440/). En 93 pacientes tras infarto y angioplastia primaria, el 23 % de los segmentos con realce discordó con la distribución coronaria asignada empíricamente. Esta cifra pertenece a ese estudio y no estima el error del visor.
- [Guía ESC de síndrome coronario agudo de 2023](https://academic.oup.com/eurheartj/article/44/38/3720/7243210). Relaciona el descenso en V1–V3 con una posible oclusión posterior y describe el uso de V7–V9 y V3R–V4R para completar la evaluación. [Meyers y cols.](https://pubmed.ncbi.nlm.nih.gov/34775811/) estudiaron el descenso máximo en V1–V4 en una cohorte retrospectiva de alto riesgo.
- [Zhou y cols., metaanálisis de infarto inferior con elevación del ST](https://pubmed.ncbi.nlm.nih.gov/36317727/). La especificidad agrupada de III mayor que II fue del 68 % para identificar la CD. La regla tiene alcance limitado incluso en esa población.
- [Knotts y cols.](https://pubmed.ncbi.nlm.nih.gov/23312698/). En una serie de 133 pacientes con descenso difuso y elevación de aVR y V1, 57 tuvieron angiografía. El patrón no identificó de forma exclusiva enfermedad del tronco izquierdo. La selección de pacientes limita la extrapolación.
- [De Zwaan, Bär y Wellens](https://pubmed.ncbi.nlm.nih.gov/6121481/) estudiaron cambios anteriores de ST y T en pacientes ingresados por angina inestable. [Verouden y cols.](https://pubmed.ncbi.nlm.nih.gov/19620137/) describieron el patrón de Winter entre pacientes seleccionados para intervención primaria de la DA. La asociación clínica no equivale a localizar una oclusión con una sola onda.
- [Sgarbossa y cols.](https://pubmed.ncbi.nlm.nih.gov/8559200/). Estudio de criterios electrocardiográficos de infarto en presencia de bloqueo de rama izquierda, con atención a la concordancia del ST y el QRS.

**Pendiente.** Revisar la correspondencia geométrica con imágenes anatómicas registradas y someter la lectura a revisión independiente. Una evaluación educativa podría medir si los alumnos distinguen vaso definido, vaso posible y vaso indeterminado en trazados nuevos, y cuántos atribuyen por error una oclusión de tronco a la sola elevación en aVR. Estos resultados no se han medido.
