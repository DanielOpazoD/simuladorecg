# Anatomía del plano de corte ecocardiográfico

## Ficha previa

1. **Defecto y aprendizaje.** La revisión `e860a0b` presenta planos de referencia sin relacionar su desplazamiento con el corazón visible. Se podría interpretar un cambio de sección como un cambio de motilidad.
2. **Mecanismo y dominio.** Situar cuatro familias de cortes paralelos en el marco LPS de la forma media adulta de Rodero. El desplazamiento docente es perpendicular al corte de referencia. No se modelan la ventana torácica, la presión del transductor ni la orientación individual.
3. **Predicción.** En A4C se espera incluir ambas cavidades ventriculares y ambas auriculares, en A2C predominarán las izquierdas, en PLAX se espera ver el tracto de salida y en PSAX el VI rodeado de pared con el VD arriba a la izquierda. Un avance hacia el ápex en PSAX debería reducir la luz ventricular al aproximarse al extremo apical. La posición exacta procede de la geometría y se contrasta con el volumen etiquetado.
4. **Invariantes y confusores.** Al desplazar un corte, orientación, escala, latido y señal permanecen constantes. Los límites recortados de los vasos y el muestreo de un milímetro del volumen pueden introducir errores cerca de las interfaces.
5. **Refutación.** Inversión de laterales, desaparición de la cavidad principal en un plano central, rotación durante un barrido o separación entre posición de la lámina y plano de muestreo refutarían el registro.
6. **Aceptación.** Comprobar ortogonalidad y coordenadas, cruzar los cortes con etiquetas del volumen y los hitos, inspeccionar vistas centrales y vecinas y documentar incertidumbre. Quedarán pendientes la validación ecocardiográfica independiente y la evaluación docente.

## De la ventana al volumen

El nombre de la vista identifica el corte de referencia. Al moverlo se exploran secciones vecinas sin inclinarlo. Una estructura puede entrar o salir del corte aun en pausa. La pérdida de una pared en esa maniobra impide valorar su movimiento en la imagen resultante.

La orientación sigue los [esquemas y fuentes de los cuatro planos](eco-planos.md#orientación-de-los-cortes). Los hitos proceden del [volumen de Rodero y cols. de 2021](../public/anatomy/README.md), en la [voxelización de EchoTwin](https://github.com/DanielOpazoD/echotwin-tte/tree/76f48b4f8534662767aafd73f1675dc6129101ad/public/anatomy), bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). La adaptación de ECG Lab construye los [marcos de las secciones](../src/ui/echo-space.ts) en coordenadas LPS. Los ejes positivos apuntan a la izquierda del paciente, hacia posterior y hacia superior, respectivamente. La escala pertenece al modelo anatómico.

El origen común C está a mitad de camino del ápex al centro mitral, en X = 24,76 mm, Y = −6,94 mm y Z = −15,43 mm del volumen. El vector unitario D apunta del ápex hacia la mitral. La dirección lateral R es la proyección del vector tricúspide–mitral sobre el plano perpendicular a D, normalizada. La dirección F es perpendicular a D y R con signo hacia la aorta. Se escribe E(θ) = R cos θ + F sen θ. En esta base, la dirección anterolateral media corresponde a E(0°) y la anterior media a E(60°).

Cada punto del corte se localiza con **C + d N + x X + y Y**. Los vectores X e Y indican la derecha de la imagen y la profundidad. La normal N define el sentido del barrido al aumentar el control. Los valores x, y y d se expresan en mm.

| Vista | X | Y | N | Recorrido de d | Sentido positivo |
| --- | --- | --- | --- | --- | --- |
| A4C | R | D | F | ±12 | Hacia la aorta |
| A2C | E(60°) | D | E(150°) | ±12 | Hacia el tabique |
| PLAX | D | E(−52,36°) | E(−142,36°) | ±12 | Hacia la tricúspide |
| PSAX | E(30°) | E(−60°) | −D | ±22 | Hacia el ápex |

En PLAX el plano de referencia pasa por el eje del VI y el centro aórtico. Los ángulos de la tabla son redondeos de esa construcción. El sector mostrado excluye el ápex. En PSAX la pared anteroseptal queda a las doce y la anterior a las dos. La convención de giro de la imagen es independiente del signo de avance.

## Calibración y comprobación

Se exploraron familias de cortes en el volumen etiquetado en telediástole. Se eligieron ±12 mm para conservar la intersección con el plano mitral en las vistas longitudinales y con el aórtico en PLAX. Al ensayar +14 mm se perdieron el mitral en A2C y el aórtico en PLAX. En PSAX, ±22 mm permite pasar del nivel basal al apical conservando las dos luces ventriculares. Los recorridos son específicos de esta anatomía media.

Para contrastar la implementación se usó un muestreo independiente en Python con SciPy, sin el proyector de la aplicación. La matriz de 141 × 120 × 137 vóxeles de 1 mm se leyó con X como índice más rápido. Se sumó medio vóxel al origen para localizar los centros. Se aplicó vecino más próximo en puntos enteros x de −85 a 94 e y de −80 a 109 mm. La tabla cuenta muestras de las luces etiquetadas 31 a 35 en d = 0. La última columna cuenta solo las muestras del VI en los extremos negativo y positivo.

| Vista | VI | VD | AI | AD | Aorta | VI en los extremos |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A4C | 3187 | 2382 | 1688 | 1523 | 0 | 2688 / 2822 |
| A2C | 3566 | 0 | 1656 | 0 | 0 | 3198 / 2410 |
| PLAX | 3495 | 1353 | 1573 | 0 | 1203 | 3174 / 2293 |
| PSAX | 1773 | 2445 | 0 | 0 | 0 | 1902 / 950 |

Las [pruebas de registro](../tests/echo-space.test.ts) reproducen esos recuentos y comprueban la presencia de las estructuras de referencia en 25 posiciones equidistantes por vista. El mínimo observado de muestras de VI fue 2688, 2410, 2293 y 950, respectivamente. En PSAX disminuyó la luz hacia el extremo apical sin exigir una disminución estricta en cada paso. Invertir X en A4C conserva los recuentos y cambia la posición relativa de los ventrículos. Este control permite detectar una imagen en espejo. Las tolerancias de ortogonalidad y distancia a los hitos comprueban aritmética de punto flotante.

A +12 mm, A4C roza el plano aórtico, A2C puede incluir parte de las cavidades derechas y PLAX puede alcanzar la aurícula derecha. El recorte sectorial, el espesor del haz y el desplazamiento del tejido cambian lo que se llega a ver. Las etiquetas valvulares representan planos de paso. El volumen carece de detalle individual de valvas y músculos papilares.

La comprobación usa los mismos datos anatómicos de la calibración. Sirve para detectar errores de orientación, signo, escala o lectura del archivo. Los recuentos preceden al recorte y la simulación del eco, y carecen de valor como medidas clínicas. Véanse también el [registro de la superficie de Rodero](corte-rodero.md), la [aproximación para MQ1995](corte-mq.md) y la [verificación del corte sincronizado](corte-eco.md).
