# Explorar el latido

Pulsa **Explorar** en la barra superior de ECG Lab. En el caso de ritmo sinusal, toca el pico de R en II y cambia a **Einthoven**. Compara los voltajes de I, II y III en ese instante. Pasa a **Eje QRS** y mueve el cursor unos milisegundos para distinguir el vector instantáneo de la referencia media. En **Precordiales**, compara V1, V3 y V6 sin mover el cursor.

## Controles

- El botón de reproducción recorre el fragmento una vez. Puedes elegir de ⅛× a 1×, pausar, arrastrar el trazado o usar las flechas en el control de tiempo. El cero corresponde al inicio del QRS del modelo.
- Los botones de fase llevan a una muestra representativa. La flecha circular junto a la velocidad vuelve al resumen. En los mapas aparece **Ponlo a prueba** cuando hay una pregunta aplicable.
- Arrastra el corazón para girarlo o enfócalo y usa las flechas. El botón junto al corazón restaura la orientación. Se necesita WebGL 2 para la vista 3D.
- Con movimiento reducido siguen disponibles el cursor manual y los saltos de fase. Durante una práctica, Explorar se habilita después de responder. Escape cierra la vista.

## Qué se observa

El fragmento procede del registro sintético del caso. Se usa un complejo completo del grupo predominante, próximo al latido seleccionado cuando puede emparejarse. Las doce derivaciones comparten ventana, referencia temporal y escala. Cada canal resta su media de 40 a 20 ms antes del QRS. La cuadrícula de detalle indica su propia escala. El papel original mantiene la calibración elegida por el usuario.

El triángulo ilustra la identidad II = I + III. En reposo las barras proyectan un vector unitario. Al recorrer la señal se muestran voltajes en mV. La rueda estima la dirección frontal instantánea con X = I e Y = (2 II − I) / √3. La longitud se normaliza al máximo del fragmento. Se oculta el ángulo por debajo del mayor de 0,015 mV y el 3,5 % del máximo para reducir oscilaciones cercanas a cero. Es un criterio de visualización.

La rueda toma el eje medio del modelo y contempla la inversión de los brazos. El sector de −30° a +90° refleja una convención para adultos. Las preguntas se refieren al ángulo redondeado visible. El corte torácico proyecta varios niveles sobre un solo plano visto desde los pies. El tamaño del marcador representa la magnitud del voltaje, y el trazado permite ver su signo.

La [superficie anatómica de Rodero y colaboradores](../public/anatomy/README.md) corresponde a una forma media sana. La animación ilustra tiempos del modelo. En ciclos sinusales simples, el amarillo marca el frente de activación y el verde la zona activada. La deformación usa el reloj del eco docente. Fuera de ese dominio, el color indica la fase global sin representar conducción regional ni contracción. En fibrilación ventricular o asistolia se omiten el ciclo y el eje. La simulación carece de validación clínica. No permite inferir la propagación real ni la mecánica de un paciente.

Referencias de enseñanza en LITFL para [el eje frontal](https://litfl.com/ecg-axis-interpretation/) y [la colocación de electrodos](https://litfl.com/ecg-lead-positioning/).

## Atlas independiente

La [publicación de referencia](https://x.com/sensitiveoldunc/status/2137585435564015753) presenta tres perspectivas de [ECG Study Tool de MQ1995](https://github.com/MQ1995/ecg-study-tool). La implementación de los mapas en ECG Lab es propia. **Atlas de MQ1995** abre el programa original en otra pestaña con su propio motor, trazado y reloj. La URL solo contiene el idioma y, cuando existe una correspondencia, una familia de ejemplo, la derivación y la vista en corte. Un ejemplo de la misma familia puede diferir del caso actual.

La compilación habitual enlaza la web de MQ1995. Para servir también una copia independiente junto a ECG Lab, prepara una carpeta de respaldo con el clon en `ecg-study-tool`, su `index.html` como `ECG-Study-Tool.html` y la salida de `git -C ecg-study-tool archive --format=zip --prefix=ecg-study-tool/ HEAD` como `ECG-Study-Tool-fuentes.zip`. La revisión del atlas es `bca068e3e2a57efc203949aa3c9dc2d6be8812a7`. El script verifica las huellas de los cuatro archivos y adjunta el programa completo, sus fuentes, la licencia GPL-3.0-or-later y los avisos originales en `dist/atlas/`.

```sh
npm ci
VITE_LOCAL_STUDY_ATLAS=1 npm run build
node scripts/attach-study-atlas.mjs ../respaldo-ecg
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Desde otra terminal se pueden comprobar los mapas y guardar capturas en una carpeta nueva.

```sh
npx playwright install chromium --only-shell
node tests/browser-lead-map.mjs ../ECG-QA/mapa
```
