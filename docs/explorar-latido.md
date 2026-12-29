# Explorar el latido

Pulsa **Explorar** en la barra superior de ECG Lab y mantén seleccionado **Caso**. En el caso de ritmo sinusal, toca el pico de R en II y cambia a **Einthoven**. Compara los voltajes de I, II y III en ese instante. Pasa a **Eje QRS** y mueve el cursor unos milisegundos para distinguir el vector instantáneo de la referencia media. En **Precordiales**, compara V1, V3 y V6 sin mover el cursor.

## Controles

- El botón de reproducción recorre el fragmento una vez. Puedes elegir de ⅛× a 1×, pausar, arrastrar el trazado o usar las flechas en el control de tiempo. El cero corresponde al inicio del QRS del modelo.
- Los botones de fase llevan a una muestra representativa. La flecha circular junto a la velocidad vuelve al resumen. En los mapas aparece **Ponlo a prueba** cuando hay una pregunta aplicable.
- Arrastra el corazón para girarlo o enfócalo y usa las flechas. El botón junto al corazón restaura la orientación. Se necesita WebGL 2 para la vista 3D.
- Con movimiento reducido siguen disponibles el cursor manual y los saltos de fase. Durante una práctica, Explorar se habilita después de responder. Escape cierra la vista.

## Qué se observa en Caso

El fragmento procede del registro sintético del caso. Se usa un complejo completo del grupo predominante, próximo al latido seleccionado cuando puede emparejarse. Las doce derivaciones comparten ventana, referencia temporal y escala. Cada canal resta su media de 40 a 20 ms antes del QRS. La cuadrícula de detalle indica su propia escala. El papel original mantiene la calibración elegida por el usuario.

El triángulo ilustra la identidad II = I + III. En reposo las barras proyectan un vector unitario. Al recorrer la señal se muestran voltajes en mV. La rueda estima la dirección frontal instantánea con X = I e Y = (2 II − I) / √3. La longitud se normaliza al máximo del fragmento. Se oculta el ángulo por debajo del mayor de 0,015 mV y el 3,5 % del máximo para reducir oscilaciones cercanas a cero. Es un criterio de visualización.

La rueda toma el eje medio del modelo y contempla la inversión de los brazos. El sector de −30° a +90° refleja una convención para adultos. Las preguntas se refieren al ángulo redondeado visible. El corte torácico proyecta varios niveles sobre un solo plano visto desde los pies. El tamaño del marcador representa la magnitud del voltaje, y el trazado permite ver su signo.

La [superficie anatómica de Rodero y colaboradores](../public/anatomy/README.md) corresponde a una forma media sana. La animación ilustra tiempos del modelo. En ciclos sinusales simples, el amarillo marca el frente de activación y el verde la zona activada. La deformación usa el reloj del eco docente. Fuera de ese dominio, el color indica la fase global sin representar conducción regional ni contracción. En fibrilación ventricular o asistolia se omiten el ciclo y el eje. La simulación carece de validación clínica. No permite inferir la propagación real ni la mecánica de un paciente.

Referencias de enseñanza en LITFL para [el eje frontal](https://litfl.com/ecg-axis-interpretation/) y [la colocación de electrodos](https://litfl.com/ecg-lead-positioning/).

## Atlas 3D en la misma ventana

La [publicación de referencia](https://x.com/sensitiveoldunc/status/2137585435564015753) presenta tres vistas de [ECG Study Tool de MQ1995](https://github.com/MQ1995/ecg-study-tool). **Atlas 3D** carga su motor original, geometría, animaciones, mapas, explicaciones y trazado en español dentro de Explorar. El atlas comienza en la perspectiva y derivación elegidas en el caso. El control **Caso** devuelve la vista y la muestra que estaban seleccionadas, con la reproducción en pausa. Cerrar la ventana o volver a Caso descarga el visor.

1. Al entrar desde **Corazón** con el ejemplo sinusal se abre la vista en **Corte** durante la activación ventricular. Arrastra para girarlo. Compara **Exterior**, **Transparente** y **Válvulas** en el mismo instante.
2. Reproduce la secuencia a velocidad reducida. Usa las flechas junto al botón de reproducción para avanzar o retroceder una fase. Pausa el ejemplo o arrastra en el trazado para leer la explicación.
3. Cambia de perspectiva con **Einthoven**, **Eje QRS** y **Precordiales**. El atlas estima el eje con I y aVF para el QRS cercano. La vista precordial proyecta los electrodos sobre un corte torácico visto desde los pies.
4. El selector de ritmo cambia el ejemplo dentro del atlas. La elección de un ejemplo inicial se limita a 19 familias relacionadas. Por ejemplo, un Mobitz II puede tener una anchura del QRS distinta en cada simulador. Si no hay correspondencia se indica que el atlas empieza con el ejemplo sinusal.

Las señales, la frecuencia, el eje y el reloj de ambos motores son independientes. Ninguna medición del atlas se aplica al caso. Las explicaciones traducidas y las animaciones son material docente sin validación clínica. El visor requiere WebGL 2. Si el navegador no lo admite, vuelve a **Caso** para recorrer las derivaciones.

## Procedencia y reproducción

Los mapas de **Caso** son propios de ECG Lab. El visor de **Atlas 3D** se distribuye en `public/atlas/` bajo [GPL v3 o posterior](../public/atlas/LICENSE). Se basa en la revisión `bca068e3e2a57efc203949aa3c9dc2d6be8812a7` de MQ1995. Los [avisos](../public/atlas/NOTICE.md) identifican las adaptaciones y los créditos de los datos. **Fuentes · GPLv3+** descarga el ZIP reproducible con el código original, la interfaz adaptada y la herramienta de construcción.

El visor se sirve desde este proyecto dentro de un marco aislado con scripts. Solo se solicita al abrir el atlas. El fragmento de URL contiene el idioma, tema, ejemplo docente, derivación, perspectiva, modo de visualización y, para el ejemplo normal, el instante inicial del atlas. El visor no recibe muestras, mediciones ni el nombre del caso. Sus mensajes al contenedor solo indican que está listo, que falló la carga o que se solicita volver.

La compilación habitual incluye el visor verificado. Si modificas su interfaz, reconstruye las fuentes antes del build con Python 3.9 o posterior.

```sh
python3 scripts/prepare-study-atlas.py
python3 scripts/prepare-study-atlas.py --check
npm ci
npm run build
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Desde otra terminal se pueden comprobar ambos modos y guardar capturas en carpetas nuevas.

```sh
npx playwright install chromium --only-shell
node tests/browser-lead-map.mjs ../ECG-QA/mapa
node tests/browser-mq-atlas.mjs ../ECG-QA/atlas
```
