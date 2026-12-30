# QRS y eje frontal · ECG Lab 1.16

## Ficha de cambio

1. **Problema y objetivo.** En el mapa era fácil confundir voltaje instantáneo, altura de R y polaridad neta. La comparación del eje en II estaba fuera del simulador. Interesa mostrar de dónde viene el signo antes de interpretarlo.
2. **Dominio.** El ejemplo de eje utiliza dos complejos sintéticos fijos de ECG Lab 1.15, con sus propias señales y ejes. La otra vista toma dos canales simultáneos de un complejo representativo del caso actual. No reconstruye una conducción individual ni genera un segundo caso al abrirse.
3. **Predicción.** Con I positiva y aVF negativa en los ejemplos, el área neta en II es positiva a −15° y negativa a −58°. Cambiar de derivación del caso debe mantener la misma ventana. V1 a V6 permiten ver la progresión precordial sin proyectarlas en la rueda frontal.
4. **Invariantes.** La ampliación conserva las muestras, el inicio y fin de QRS del modelo, la referencia media entre 40 y 20 ms antes del QRS y una escala común entre ambas columnas. No altera el ECG, el reloj del explorador, los calibres ni la calificación de práctica. En el papel secuencial pueden verse otros latidos. aVR se presenta siempre con polaridad convencional.
5. **Refutación.** Sería un fallo mostrar una R o S espuria, un eje derivado de una precordial, una conclusión de signo ante una referencia no fiable, o presentar el eje del ejemplo como el del caso. Ante artefactos, inversión, actividad auricular confusora o ausencia de un QRS estable se deben conservar los límites de la lectura.
6. **Verificación.** Comparar los dos ejemplos con su generador y las muestras del caso con el trabajador de señal. Verificar los 12 canales, controles negativos, navegación por teclado, móvil, modo oscuro y reducción del movimiento. Quedan pendientes evaluación con alumnos, equipos físicos y validación clínica independiente.

## Lectura y límites

- `?caso=sinus&qrs=eje` abre las referencias de la demostración original. Proceden de `sinus` con eje solicitado de −15° y de `lafb`, ambos en adquisición ideal. Cada recorte abarca de −240 a +480 ms a 500 Hz. Los ángulos visibles son los del modelo redondeados. Los puntos P y T se indican solo en estos ejemplos de II. La perpendicular a II en el cuadrante con I positiva y aVF negativa está en −30°. Una derivación aislada no determina el eje.
- `?caso=sinus&qrs=V1&comparar=V6` abre el mismo latido en V1 y V6. El sombreado separa las áreas incluida la contribución de cada deflexión entre inicio y fin del QRS. La comparación usa la suma de las muestras relativas a la línea de base, a frecuencia constante. La escala que figura bajo cada par corresponde a su cuadrícula de detalle. El zoom conserva las muestras originales.
- Si el máximo absoluto es inferior a 0,05 mV se omite el signo. Si el área neta absoluta queda por debajo del 10 % de la suma de áreas absolutas o equivale a menos de 0,015 mV de media, se muestran áreas similares. Son criterios gráficos sin valor diagnóstico. Para las letras se consideran deflexiones de al menos 0,035 mV y el 8 % del pico absoluto. Se omiten las etiquetas en formas complejas, QS y extremos truncados.
- La rueda muestra el eje medio del modelo y los polos convencionales de los miembros. La polaridad se obtiene del complejo mostrado y puede diferir de una proyección ideal. Las derivaciones torácicas se comparan en una fila separada del plano frontal. Se omite la interpretación en presencia de inversión de brazos o referencia ambigua. Sin QRS organizado no se dibuja un latido de sustitución.

## Reproducción

Ejecuta `npx vitest run tests/qrs-visual.test.ts` para cotejar las referencias y los controles negativos. Con la aplicación compilada y servida, define `ECG_TEST_URL` y ejecuta `node tests/browser-qrs-visual.mjs`. La prueba compara las coordenadas de los doce trazados con las muestras del generador y verifica la vuelta al mapa, la vista de eco y el acceso durante la práctica.
