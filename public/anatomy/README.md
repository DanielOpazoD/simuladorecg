# Superficie y volumen anatómico de ECG Lab

El paquete conserva sin cambios los archivos `rodero-mean.runs` y
`rodero-mean.json` de EchoTwin citados abajo. ECG Lab usa las etiquetas de
tejido y cavidades del volumen para reconstruir cortes paralelos. Añade
desplazamientos regionales ilustrativos y dispersores sintéticos. El
volumen estático y la malla de origen carecen de esa información.
La escala del barrido corresponde al modelo medio. No es una medición
clínica. El ángulo de la cámara es independiente del plano.

`heart.bin` adapta la forma media de un corazón adulto sano en telediástole.
Es una referencia anatómica para la enseñanza. La geometría permanece
independiente de los casos de ECG y carece de información sobre activación
eléctrica, movimiento, perfusión o anatomía individual.

## Autoría y licencia

Cristobal Rodero, Marina Strocchi, Maciej Marciniak, Stefano Longobardi,
John Whitaker, Mark D. O’Neill, Karli Gillette, Christoph Augustin, Gernot Plank,
Edward J. Vigmond, Pablo Lamata y Steven A. Niederer (2021).

- Modelo medio `average.vtk` de [*Virtual cohort of extreme and average
  four-chamber heart meshes from statistical shape model*](https://doi.org/10.5281/zenodo.4593739), Zenodo.
- Artículo [*Linking statistical shape models and simulated function in the
  healthy adult human heart*](https://doi.org/10.1371/journal.pcbi.1008851),
  PLOS Computational Biology 17, e1008851.

ECG Lab distribuye esta adaptación de la malla bajo la misma licencia
[Creative Commons Atribución 4.0 Internacional](https://creativecommons.org/licenses/by/4.0/).
Mantén la atribución, el enlace a la licencia y la indicación de los cambios
al redistribuirla. Esta licencia corresponde al modelo anatómico.

## Transformaciones y límites

El punto de partida son los archivos
[`rodero-mean.runs` y `rodero-mean.json` de EchoTwin](https://github.com/DanielOpazoD/echotwin-tte/tree/76f48b4f8534662767aafd73f1675dc6129101ad/public/anatomy).
EchoTwin voxelizó el modelo a 0,5 mm y redujo el volumen etiquetado a 1 mm.
ECG Lab cerró pequeñas discontinuidades, suavizó el contorno a dos escalas
y extrajo una superficie única con *marching cubes*. Después redujo el número
de triángulos, aplicó suavizado de Taubin y asignó una región a cada vértice
por proximidad a las etiquetas originales.

Las cavidades se rellenan durante la extracción para conservar solo la
superficie exterior de las cuatro cámaras. La aorta y el tronco pulmonar
conservan la luz hasta los planos valvulares. Los vasos terminan donde los
recortó el modelo original. De las cavas y las venas pulmonares se representan
los sitios de entrada. Las fronteras de color son aproximadas.

## Formato de lectura

Los valores de más de un byte siguen el orden *little endian*. Las coordenadas
LPS están en milímetros. X crece hacia la izquierda del paciente, Y hacia
posterior y Z hacia superior. Las normales se calculan a partir de los triángulos.

| Orden | Tipo | Contenido |
| --- | --- | --- |
| 1 | 2 × uint32 | Cantidad de vértices N y de índices I |
| 2 | 3N × float32 | Coordenadas XYZ por vértice |
| 3 | I × uint32 | Índices desde cero, tres por cara, antihorarios vistos desde fuera |
| 4 | N × uint8 | Región de cada vértice |

| Etiqueta | Región |
| --- | --- |
| 1 | Ventrículo izquierdo |
| 2 | Ventrículo derecho |
| 3 | Aurícula izquierda y orejuela |
| 4 | Aurícula derecha |
| 5 | Aorta |
| 6 | Tronco pulmonar |
| 7 | Venas pulmonares |
| 8 | Vena cava superior |
| 9 | Vena cava inferior |

## Reproducción

Desde la raíz del proyecto, con Python 3.12 y el directorio de datos de
EchoTwin enlazado arriba, ejecuta los siguientes comandos. Las dependencias se
usan solo para regenerar el archivo.

```sh
python3 -m venv ../ecg-mesh-env
../ecg-mesh-env/bin/python -m pip install numpy==2.6.0 scipy==1.18.1 scikit-image==0.26.0 trimesh==5.2.6 fast-simplification==0.2.0
../ecg-mesh-env/bin/python scripts/prepare-heart.py ../echotwin-tte/public/anatomy
```

El programa comprueba los archivos de origen por SHA-256 y verifica que la
superficie sea cerrada y conexa. Contrasta la normal de cada cara con el campo
de ocupación del volumen. En Linux x86-64 con Python 3.12.14 se obtuvieron
25 502 vértices, 51 000 triángulos y 943 534 bytes. La suma SHA-256 de la malla
es `49db5bbf355e5185613c0f490f55819126f545832d40a238d98ead49faf91f8d`.
