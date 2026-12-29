# Explorar el latido

En **Ritmo sinusal**, pulsa **Explorar**. El cursor empieza en el QRS del modelo. La línea vertical, las doce miniaturas y el control de tiempo señalan la misma muestra. Si el registro es compatible, la vista **Corte** muestra el corazón de referencia de MQ1995 en la fase correspondiente.

## Un recorrido de un minuto

1. En **Caso**, elige **V1** y pulsa **Comparar**. La segunda curva corresponde a V6. Identifica el sentido de cada deflexión desde su propia línea de base. Mueve el cursor sobre la banda que señala el QRS. Cambia cualquiera de las derivaciones con los selectores.
2. Pulsa **Ponlo a prueba**. La pregunta compara los máximos o mínimos de todo el QRS sombreado. Esos extremos pueden darse en instantes distintos. La lectura del cursor, en cambio, corresponde a dos muestras simultáneas. En un registro con artefactos u otra limitación de referencia se omite la pregunta de amplitud.
3. Desactiva **Comparar** y elige **ST–T**. En **Válvulas**, observa el ciclo mecánico de referencia. La posición de las válvulas no se mide en el ECG. Vuelve a **Corte** y arrastra para girar la anatomía.
4. En **Einthoven**, compara I, II y III. Pasa a **Eje QRS** y mueve el cursor para distinguir el vector instantáneo de la referencia media. En **Precordiales**, alterna V1, V3 y V6. Una miniatura ajena al mapa seleccionado vuelve a **Corazón**.

## Controles y acceso directo

- La reproducción recorre el fragmento una vez. Puedes elegir de ⅛× a 1×, pausar, arrastrar el trazado o usar las flechas en el control de tiempo. El cero corresponde al inicio del QRS del modelo. Los botones de fase llevan a muestras representativas, sin identificar por sí mismos picos de ondas. La flecha circular vuelve al resumen y a los ejercicios de cada mapa.
- Pulsa una derivación del papel para abrir la lupa. Su brújula abre el explorador en esa derivación. Cuando el cursor de la lupa es visible, se busca su instante en un latido apto. Si queda fuera del fragmento, se indica. Los límites automáticos de la lupa y los eventos del modelo tienen procedencias distintas.
- Desde **Qué observar**, selecciona la progresión de R precordial y pulsa **Explorar** para ver V1 junto a V6. Si eliges el hallazgo de P en II y aVR se abre el tramo previo al QRS.
- Para abrir la vista al entrar usa la ruta `/?explorar=II` o `/?explorar=V1&comparar=V6`. Los parámetros solo eligen la vista inicial y aceptan derivaciones convencionales. No cambian el caso, la adquisición ni la señal. Sin parámetros, el inicio sigue siendo el papel.
- La escena requiere WebGL 2. Durante la carga se puede usar la superficie de ECG Lab. El icono de trazado junto a **Válvulas** permite conservar ese esquema ligero. En el corte de MQ1995 usa Q y E para girar y el botón de centrado para restaurar la orientación. En el esquema se gira con las flechas. Si falla WebGL se conservan el ECG, las preguntas y los mapas.
- Con movimiento reducido siguen disponibles el cursor manual y los saltos de fase. Durante una práctica, Explorar se habilita después de responder. Escape desde el atlas vuelve al caso y desde el caso cierra la vista.

## Qué se enlaza

El [reloj por fases](latido-en-fase.md) vincula el inicio de P, el inicio del QRS, el punto J y el final de T del modelo con cuatro marcas de un ciclo normal de MQ1995. Entre ellas interpola el tiempo de la referencia. Admite el ejemplo sinusal limpio y variaciones aisladas de frecuencia solo si el latido es completo, está separado de sus vecinos y cumple los demás controles documentados. No se infieren ápices, movimiento valvular, contracción regional, vectores ni una reconstrucción anatómica del caso. El [visor de referencia](escena-mq.md) oculta su propio trazado y su vector independiente en esta vista.

La [comparación](comparar-derivaciones.md) y [las doce vistas](lectura-simultanea.md) funcionan también sin esa vinculación. En otras patologías se usa el esquema de activación global cuando el caso ofrece un ciclo interpretable. **Atlas 3D** sigue disponible como colección independiente de ejemplos.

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

El visor se sirve desde este proyecto dentro de un marco aislado con scripts. Se solicita al explorar un caso compatible o al abrir el atlas. El fragmento de URL contiene el idioma, tema, ejemplo docente, derivación, perspectiva, modo de visualización y, para el ejemplo normal, el instante inicial del atlas. El modo de escena se identifica con `escena=caso` y solo recibe el instante interpolado en el reloj de referencia, una derivación y una vista anatómica. El visor no recibe muestras, mediciones ni el nombre del caso. Sus mensajes al contenedor solo indican que está listo, que falló la carga o que se solicita volver o cerrar.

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
node tests/browser-lead-phase.mjs ../ECG-QA/latido
node tests/browser-mq-atlas.mjs ../ECG-QA/atlas
```
