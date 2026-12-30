# ECG Study Tool de MQ1995 · Visor de ECG Lab

Copyright © 2026 MQ1995. [Programa de origen](https://github.com/MQ1995/ecg-study-tool/tree/bca068e3e2a57efc203949aa3c9dc2d6be8812a7).
El código y los textos originales se distribuyen bajo [GNU GPL v3 o posterior](LICENSE),
sin garantía. Se mantienen las licencias de los datos, las fuentes y Three.js.

El 29 de diciembre de 2026 se adaptó la interfaz para presentar las animaciones
en ECG Lab. La adaptación de este visor se distribuye bajo GNU GPL v3 o posterior.
El HTML de origen conserva su motor y sus datos. Solo se añaden referencias a
`visor.css` y `visor.js` al final de la cabecera. El [código fuente del visor](source.zip)
incluye el programa original, las adaptaciones y las instrucciones para reproducirlo.

En la escena sinusal del caso el visor muestra fotogramas del latido de referencia
que elige la página contenedora. En la escena de ritmo se adaptó el control de
los mapas de activación, la conducción y el movimiento de la malla a los eventos
auriculares y ventriculares del simulador. Esta segunda escena excluye la dinámica
valvular. En ambas se ocultan el ECG, el vector y los electrodos del ejemplo.

En esta adaptación del 29 de diciembre de 2026 se incorporaron al visor
capas opcionales del territorio miocárdico y el árbol coronario. El visor
utiliza las superficies, los ejes y la deformación de MQ1995. Los sectores
añadidos son orientativos. La selección de una arteria procede del caso o
de una hipótesis didáctica y no demuestra una oclusión.

El 29 de diciembre de 2026 se añadió al visor del caso la comparación
didáctica de cuatro patrones de movimiento regional sobre la malla
original. La deformación es ilustrativa e independiente de los voltajes.
El atlas autónomo conserva su mecánica original.

El 29 de diciembre de 2026 se incorporaron a la escena de ritmo una lámina
ecocardiográfica móvil y el trazo de su intersección con la superficie
deformada del corazón. La posición se basa en las referencias anatómicas
de MQ1995 tras su ajuste al corazón medio de Rodero.

Uso educativo. Los ritmos son ejemplos sintéticos del atlas. Las traducciones y
el contenido docente del original están pendientes de revisión clínica.

---

# Data sources and attribution

The project itself is licensed under the [GNU GPL, version 3 or later](LICENSE). That license does not replace the ones below, which still apply to the material they cover.

The app embeds adapted data from two open sources. Both must stay credited in any copy or derivative.

- **Heart shape**: average heart of 19 healthy adults from CT. Rodero C, et al., *Linking statistical shape models and simulated function in the healthy adult human heart*, PLoS Computational Biology, 2021. Data: [Zenodo 4593739](https://zenodo.org/record/4593739), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes: resampled, smoothed, combined with hand-modeled structures (leaflets, chordae, papillary muscles, trabeculae, fat, coronary arteries, distant parts of the vessels).
- **Skin and bones**: BodyParts3D, © The Database Center for Life Science, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes: enlarged by 5%, simplified, arms opened by about 10°, some costal cartilages modeled.
- **3D engine**: [three.js](https://threejs.org), MIT License (notice kept inside `index.html`).
- **Fonts**: [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) ExtraBold for headings, © The Bricolage Grotesque Project Authors, and [Onest](https://github.com/googlefonts/onest) for text, © The Onest Project Authors. Both [SIL Open Font License 1.1](https://openfontlicense.org), embedded as subsets.

## Model details not covered in the Guide

- The CT source sets the thickness of the atria, right ventricle and great vessels; it was not measured.
- The atria used for the ECG come from the CT; Bachmann's bundle, which CT cannot distinguish, is traced by hand. The ventricles used for the ECG have smooth walls, mapped point by point onto the CT shape.
- The position and tilt of the valve rings follow the CT; the sheet between aortic and mitral valve, the trigones and the membranous septum are modeled. The two valve planes open at about 130°.
- The heart is placed where the body atlas has its own, matching valves and chambers. Face and groin are simplified; the cartilages of the eighth to tenth ribs are modeled.
- The ECG uses the visible skin and chest electrodes. Limb signals are taken at the root of each limb, since limbs conduct almost like wires.
