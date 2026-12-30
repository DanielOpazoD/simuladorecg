# Dos derivaciones del mismo latido

Desde la versión 1.16, **Explorar → QRS** muestra las áreas de ambas derivaciones. El ejercicio de máximos descrito abajo queda como antecedente y prueba de las funciones de comparación. La [guía del QRS](qrs-visual.md) describe la interfaz actual.

## Ficha previa al cambio

1. **Aprendizaje.** Comparar dos curvas por separado invita a enfrentar instantes distintos o a confundir un valor del cursor con la polaridad de todo el QRS. La actividad distingue la lectura puntual y las excursiones del complejo.
2. **Dominio.** En **Caso**, dos derivaciones convencionales distintas comparten muestras, reloj, ganancia y ventana. Cada una conserva su propia referencia local. El atlas independiente y los registros sin QRS organizado quedan fuera.
3. **Predicción.** Desplazar el cursor cambia los valores instantáneos según las muestras finales. La respuesta del ejercicio depende exclusivamente de las excursiones en el QRS sombreado. Al permutar las filas se conserva la derivación correcta.
4. **Invariantes y confusores.** Seleccionar una pareja mantiene señal, zoom y tiempos. No se puntúa ni se dan cifras cuando el mapa omite un pico por artefactos, actividad auricular superpuesta, estimulación o una referencia incierta. La advertencia del caso, incluida la inversión de brazos o la presentación de aVR convencional, sigue siendo pertinente.
5. **Refutación.** Fallaría si se respondiera usando el nombre del caso, el eje programado, la altura del punto actual o un pico ajeno a la ventana, o si se puntuase una diferencia oculta por redondeo.
6. **Aceptación.** Comprobar trazos sintéticos de resultado conocido, intercambio de filas, cambios de referencia, control negativo de ruido y un caso generado de extremo a extremo. En navegador, revisar que los dos cursores compartan muestra y que la explicación se actualice al cambiar la selección. Pendientes de evaluación externa la legibilidad y la transferencia del aprendizaje a otros ECG.

## Referencias y alcance

La fuente de datos es `acquiredStrip` en [lead-map-data.ts](../src/ui/lead-map-data.ts). La media local se toma de 40 a 20 ms antes del inicio del QRS del modelo, con ambos extremos incluidos. Se conserva la señal adquirida, también al presentar aVR convencional en una vista de Cabrera. El índice del cursor se cuenta desde el principio de la tira. El resumen sin cursor utiliza −1.

Se muestra la diferencia respecto de cada referencia en décimas de mV. El redondeo a cero no demuestra ausencia de actividad. El ejercicio elige el sentido, arriba o abajo, con mayor diferencia entre las excursiones de las dos curvas dentro del QRS, incluidos sus extremos. Se compara la distancia máxima en ese sentido desde cada línea de base. Los dos máximos pueden ocurrir en momentos diferentes. Si la diferencia es inferior a una unidad de presentación, se omite la pregunta para evitar que los errores de redondeo de las dos lecturas, de hasta media unidad cada uno, impidan distinguirlas. Este criterio de presentación carece de significado diagnóstico.

La comprobación se reproduce con `npx vitest run tests/lead-map-pair.test.ts`. No hay ajuste de constantes fisiológicas ni clasificación clínica, identificación de ondas individuales o cálculo de vectores a partir de esta pareja.

## Comprobaciones reproducibles

Sobre la base `b9a6d15` se probaron tiras de diez segundos generadas a 1000 Hz con salida a 500 Hz y filtro `diagnostic`. El ejemplo sinusal usa la semilla 12066 del catálogo. El control de polaridad emplea la adquisición `realistic` y sitúa el cursor en el máximo de II del QRS. Se contrasta el signo de aVR en la misma muestra con los datos finales. La comprobación verifica ese ejemplo concreto.

El control de amplitud sustituye II y aVR en los datos finales de la adquisición ideal. Fija las bases en +1 y −1 mV. En el inicio del QRS introduce excursiones de +1 y −0,5 mV y al final de +0,125 y +0,25 mV, respectivamente. Los picos de +4 y +5 mV justo fuera del intervalo deben quedar excluidos. Se invierten las excursiones para repetir la prueba hacia abajo. Se exige coincidencia exacta de los textos redondeados, la opción correcta y las muestras originales. Los demás controles usan los valores del catálogo para `af`, `torsades` y `vvi`, y una oscilación de la línea de base de 0,1 en el control sinusal. Son pruebas internas de representación.
