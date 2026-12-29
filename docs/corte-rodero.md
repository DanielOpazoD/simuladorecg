# Plano ecocardiográfico en el modelo de Rodero

## Ficha previa al cambio

1. **Defecto y aprendizaje.** En la versión 1.12 la vista Eco no indica el plano anatómico del corte en la superficie 3D. Una rotación de cámara podría confundirse con desplazar la sección.
2. **Mecanismo y dominio.** Usar la base ortogonal del corte en coordenadas LPS de la malla adulta de [Rodero y colaboradores](../public/anatomy/README.md), en milímetros. El barrido desplaza el plano por la normal. La línea señalada en el tejido corresponde a la intersección del plano con la superficie exterior ya deformada en esa muestra.
3. **Predicción.** Al mover el plano una distancia en milímetros, sus puntos cambian en la dirección normal en esa misma magnitud. El contorno se mueve también durante la contracción aunque la posición del plano permanezca fija. La proyección de cámara se aplica a la superficie y a la lámina por igual.
4. **Invariantes y confusores.** Mantener señal, tiempo, cámara, deformación local, colores originales del mapa fuera de la lámina y disposición de coronarias. El giro de la cámara conserva la posición anatómica del corte. La oclusión por el tejido, la visualización de canto o la tangencia de una cara respecto al plano pueden reducir el contorno visible.
5. **Refutación.** Rechazar una marca fija en pantalla, una separación entre superficie e intersección, residuos al salir de Eco, cambios en las posiciones cardíacas por el barrido o un desplazamiento de la sección sin cambio real de plano.
6. **Aceptación.** Comprobar ejes, distancias y estabilidad en las cuatro vistas y contrastar el dibujo WebGL con la malla distribuida en reposo y durante la contracción. Verificar reversibilidad, giro y desactivación. Faltará contrastar los planos con imágenes registradas de pacientes y estudiar la interpretación por alumnos.

## Cómo se dibuja

La lámina comparte el centro anatómico y los ejes de `echoSpace`. Su marco se desplaza dentro del plano para abarcar las cámaras, sin modificar la distancia del corte. Los bordes redondeados representan la extensión de la lámina en el modelo. El campo de visión de un transductor real puede ser distinto.

La GPU calcula la distancia firmada de cada vértice después de la contracción y del ajuste regional. Interpola esa distancia en cada triángulo para marcar el nivel cero sobre la superficie visible. Una segunda pasada dibuja la lámina con transparencia y conserva la oclusión por el tejido y las coronarias. El color turquesa de la lámina es una referencia geométrica y carece de significado hemodinámico.

La cámara inicial de algunos territorios dejaba un plano prácticamente de canto. Al entrar en Eco desde la posición predeterminada se ajusta el ángulo menos de 15° y se usa un campo ortográfico de 108 mm por semilado. Este encuadre abarca los cuatro cortes y permanece fijo al cambiar de plano y barrer. Un giro manual previo tiene prioridad y se recupera al salir. La orientación de la cámara nunca altera la sección anatómica.

## Comprobación

- `npm test -- tests/heart-slice.test.ts` verifica la coincidencia espacial con el Eco, la cobertura de los vértices en reposo y el encuadre de las cuatro vistas en ocho orientaciones clínicas.
- En Chromium 153 con WebGL2 y SwiftShader, la prueba aislada de `mountHeart` comparó el centro y los extremos del barrido, el giro, la vuelta al centro y la contracción con discinesia anterior. Con el ECG en pausa, el dibujo cambió al barrer y se recuperó exactamente al volver al centro. Al desactivar Eco se reprodujo la imagen previa de `e860a0b` en los dos tamaños ensayados, 360 px a densidad 1 y 218 px a densidad 2.
- Se leyeron las salidas del programa de vértices mediante *transform feedback* para los 25 502 vértices de Rodero y las cuatro esquinas de la lámina. En las cuatro vistas y tres posiciones, al invertir la proyección la discrepancia máxima con las coordenadas del corte fue inferior a 0,014 mm. Al pasar de reposo a contracción, entre 213 y 476 vértices cambiaron de lado en los cortes centrales, con las esquinas fijas. El barrido en pausa conservó las posiciones del tejido con una discrepancia inferior a 0,001 mm.

Estas cifras cuantifican la coherencia geométrica del renderizador. La correspondencia entre el movimiento de la superficie exterior y la pared interna del Eco sigue siendo una aproximación docente. La exactitud clínica y el rendimiento en dispositivos físicos requieren evaluación independiente.
