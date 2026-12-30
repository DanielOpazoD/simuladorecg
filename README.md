# ECG Lab — v1.16.0

Simulador educativo de ECG de 12 derivaciones. Vite + TypeScript + Canvas, sin backend ni IA diagnóstica. La señal mostrada es sintética; los registros de referencia se usan únicamente fuera del producto. Ningún preset está validado clínicamente.

## Lectura visual del QRS

En **Leer → Ritmo sinusal → Ver el eje en II**, observa cómo cambia el área del QRS entre dos ejemplos. Pulsa **Latido completo** para situarlo entre P y T. En **Explorar → QRS → Este caso** puedes elegir dos de las doce derivaciones y comparar el mismo latido a igual escala. [Cómo se dibujan los trazados y cuándo se omiten las etiquetas](docs/qrs-visual.md).

## Leer, Explorar y Practicar

- **Leer** abre el papel del caso. En un ejemplo coronario compatible, pulsa **Ver V3 y III juntas** o el par indicado para comparar el mismo instante. **Comparar casos** abre dos registros independientes. Usa **Medir** para ver intervalos, utilizar calibres o localizar el punto J. Pulsa una cifra de la cabecera para contrastar el modelo con la estimación. **Ajustar** abre los parámetros editables.
- **Explorar** conserva el caso. En un ejemplo focal, **Ver V3 en corazón y eco** u otra derivación compatible lleva al plano correspondiente. **Plano** y **Movimiento** permiten cambiar el corte y el patrón de contracción sin reiniciar el latido. **Otros mapas** reúne Einthoven, eje y precordiales. **Opciones** permite acceder a capas, velocidades y fases adicionales cuando están disponibles.
- **Practicar** oculta la familia y las referencias durante el intento. Comparte grupos de alternativas entre casos y cambia el grupo al repetir un patrón. **Responder ↓** aparece cuando las opciones quedan por debajo de la pantalla. Al responder puedes volver al trazado, explorar el caso o continuar con otro. **Leer** mantiene el ECG actual al salir.
- El menú **Más opciones** reúne guardado, exportación, tema e información con fuentes. La [guía de uso y verificación](docs/leer-explorar-practicar.md) describe el alcance.

## Plano de corte móvil

En **Explorar → Caso → Eco** el plano turquesa cruza el corazón del caso. Con **Plano** activo, arrastra sobre el corazón o el eco. También puedes usar el deslizador y las flechas del teclado. En PSAX, desplázate desde la base a la izquierda hacia el ápex a la derecha. Con **Girar** cambia el ángulo de observación del corazón. El botón de retorno junto al deslizador centra el corte.

Prueba `?caso=anterior&explorar=V3&movimiento=discinesia&eco=PSAX`. Deja el cursor en sístole, barre el plano y vuelve al centro. Después reproduce el latido. La [guía del corte móvil](docs/corte-eco.md) explica la anatomía usada, las aproximaciones del registro con MQ1995 y los límites del barrido.

## Ecocardiografía sincronizada

En un infarto focal abre **Explorar → Caso → Eco** y pulsa **Ver sístole**. Elige A4C, A2C, PLAX o PSAX para ver cómo cambia la pared visible con el plano. El ECG y el corazón 3D mantienen el mismo instante. Con **Guías**, la línea ámbar sigue el borde endocárdico de la región de interés y la discontinua muestra su posición normal simulada. Si la región queda fuera del corte, pulsa el plano sugerido.

Prueba `?caso=anterior&explorar=V3&movimiento=discinesia&eco=A2C` o `?caso=rv_infarct&explorar=V1&movimiento=acinesia&eco=A4C`. La [guía del esquema fijo](docs/eco-sincronizada.md) describe el modelo de respaldo. Consulta también la [correspondencia de planos y segmentos](docs/eco-planos.md).

## Movimiento regional

En un infarto focal, abre **Explorar → Caso → Ver sístole**. Compara **Normal**, **Hipocinesia**, **Acinesia** y **Discinesia** en la misma muestra y vuelve a **Ver reposo**. La curva bajo el ECG indica el desplazamiento local simulado. El ECG aporta los tiempos del latido. La elección del patrón es un ejercicio docente.

Para abrir directamente la comparación en sístole, añade `?caso=anterior&explorar=V3&movimiento=discinesia`. La [guía de movimiento regional](docs/movimiento-regional.md) explica el reloj, los ejemplos disponibles y sus límites.

## Mapa coronario

En los casos de isquemia e infarto, pulsa **Explorar → Caso**. El corazón muestra la pared de interés en ámbar y, cuando procede, la arteria en turquesa. Pulsa sus nombres para aislar las capas. **Comparar** conserva el instante y la escala de ambas derivaciones. **Punto J** y **J + 60** leen el ST del registro simulado.

Prueba `?caso=inferior&explorar=III&comparar=aVL`, `?caso=inferior_lcx&explorar=V6&comparar=V2` o `?caso=posterior&explorar=V2`. La [guía del mapa](docs/mapa-coronario.md) distingue la arteria definida en el caso, las asociaciones posibles y los patrones sin vaso único.

## Explorar el ritmo

En las arritmias y bloqueos, **Explorar → Caso → Ritmo** abre el corazón 3D y cuatro segundos de las doce señales. El control inferior recorre los primeros diez segundos. Las filas A y V vinculan solo los eventos conducidos del modelo. Las flechas saltan de un evento al siguiente e **Instante clave** vuelve al hallazgo. **Latido** conserva la lectura de un complejo representativo cuando está disponible.

Para estudiar un bloqueo, añade `?caso=wenckebach&explorar=II` a la dirección de la aplicación. Prueba también `?caso=complete_v&explorar=II`, `?caso=af&explorar=V1` y `?caso=rbbb&explorar=V1&comparar=V6`. Consulta la [guía de sincronización](docs/sincronizacion-ritmo.md) sobre el reloj, los límites clínicos y las comprobaciones.

## Explorar el latido

Pulsa **Explorar** en ritmo sinusal. **Caso** abre el QRS del registro, la anatomía de MQ1995 vinculada por fases cuando es compatible y las doce derivaciones en miniatura. Para comparar dos polaridades pulsa **V1 → Comparar**. Abre **Opciones** para elegir una fase o arrastra el cursor en la tira. **Atlas 3D** permite estudiar por separado los ejemplos completos de MQ1995 sin salir de la pantalla. Al volver a **Caso** se conserva el punto de lectura. La [guía](docs/explorar-latido.md) explica los controles, la procedencia de cada animación y sus límites.

## Ciclo actual: fidelidad de la señal

La dirección visual y funcional se recoge en el [manifiesto de diseño](docs/manifiesto-diseno.md):
ECG protagonista, navegación sencilla, herramientas contextuales y medidas fieles.

El desarrollo está centrado en que los trazados sean indistinguibles de ECG reales.
El analizador automático queda congelado en PR #155 y sus workflows de referencia
solo se ejecutan a mano; la CI obligatoria es `.github/workflows/ci.yml`.
Plan y decisiones: [docs/fidelidad.md](docs/fidelidad.md).

## Estado del código y de la publicación

La repolarización regional y metrología de los PR [#1](https://github.com/DanielOpazoD/simuladorecg/pull/1), [#2](https://github.com/DanielOpazoD/simuladorecg/pull/2) y [#3](https://github.com/DanielOpazoD/simuladorecg/pull/3) están integradas desde `d55cc648cfbaf74754dfce5df647152f274f8f70`. P1–P3 de la auditoría posterior ([#5](https://github.com/DanielOpazoD/simuladorecg/pull/5), [#6](https://github.com/DanielOpazoD/simuladorecg/pull/6), [#7](https://github.com/DanielOpazoD/simuladorecg/pull/7)) están integrados desde `279ef40cfe8d98026d35542039d9709f9e021b73`.

La versión del producto procede de `package.json`; la UI y `dist/build-info.json` la utilizan sin una etiqueta manual separada. La versión del esquema JSON del caso sigue siendo 1: no es la versión del producto. Un merge o un build **no acredita el despliegue** de la URL privada. Para identificar un servidor concreto, comparar su `build-info.json` y sus bytes con el artefacto de CI correspondiente. No se afirma aquí que ese despliegue se haya realizado.

## Activación ventricular v1.5

El [contrato de fuentes ventriculares](docs/ventricular-source-v1.5.md) separa la
fuente del ritmo: cuatro perfiles ilustrativos reutilizables.
Ocho presets cambian su QRS y la orientación secundaria; 53 conservan exactamente
sus muestras. La fuente histórica `rv_apical_pacing` permite reproducir todos los
presets v1.4. No hay calibración anatómica o clínica de esos perfiles.

## ST secundario acoplado al QRS

El ST secundario se representa en BRI, BRD/BRD incompleto y fuentes ventriculares
regulares, con dirección derivada de su activación. Es independiente de la lesión
primaria y del control de amplitud de T. El [contrato y evaluación](docs/secondary-st-resolution.md)
detalla la predicción, los cambios de medición, el nuevo origen de comparación y
los resultados adversos conservados. No valida amplitudes clínicas ni Sgarbossa.
WPW y el ST separable de torsades quedan fuera de esta implementación.

## Ejecutar y verificar

Entorno de CI: Node **22.16.0**, instalación desde `package-lock.json`.

```bash
npm ci
npm run check
npm run dev
```

`check` ejecuta pruebas, TypeScript y compilación; no incluye navegador. Abrir mediante HTTP, no como archivo local. P4 actualiza metadatos y documentación; P6 extrae el estado de sesión del trazado. Ninguno modifica el motor ni el analizador.

```bash
# LUDB: subconjunto conocido de regresión, NO una reserva clínica nueva:
node scripts/validate-analysis.mjs --split=all --output .sites-runtime/analysis-current.json

# Después de npm run build, desde un commit limpio:
npm ci
npx playwright install chromium   # firefox y webkit para las pruebas multinavegador
npx vite preview --host 127.0.0.1 --port 5173 --strictPort
# En otra terminal:
node scripts/verify-production.mjs
node tests/browser-fidelity.mjs
```

Playwright está fijado en `devDependencies` (1.63.0) solo para las pruebas de
navegador; no forma parte del producto. La versión de Node está en `.nvmrc`.

Las salidas nuevas se guardan en `.sites-runtime/` o la ruta indicada, sin sobrescribir evidencia histórica de `docs/`. El informe de análisis incluye versión real, commit/árbol cuando existen, estado de los archivos evaluados y SHA-256 de sus fuentes. Un archivo fuente sin historial informa procedencia Git desconocida; no inventa un SHA ni un estado limpio.

La CI obligatoria de cada PR y push a `main` es `.github/workflows/ci.yml`: pruebas, tipos, build y humo en Chromium de todos los presets. `fidelity.yml` (referencia del analizador congelado) solo se ejecuta a mano; sirve **dist**, comprueba identidad y ejecuta Chromium, Firefox y WebKit, con artefactos vinculados al SHA (retención 14 días). Los oráculos de comparación exacta contra versiones anteriores del generador se retiraron al cambiar a la base aprendida; siguen en el historial de git y sus informes en `docs/`. Ver [contrato P3](docs/p3-ci-contract.md).

## Alcance actual, contratos y limitaciones

Hay **63 presets activos y cinco pendientes** (F3.2 añadió los infartos inferior y anteroseptal antiguos), sin nuevas derivaciones ni funciones diagnósticas. Tres responsabilidades distintas:

| Capa | Fuente | Qué demuestra su aceptación |
|---|---|---|
| Generador | `src/engine/signal.ts`, `rhythm.ts`, `morphology.ts` | Coherencia de eventos y muestras sintéticas según contratos acotados. |
| Analizador | `src/engine/sample-analysis.ts` → `measure.ts`, `analysis/` | Estimaciones desde muestras; la auditoría del modelo es una etapa posterior separada. |
| Representación | `src/render/`, `src/ui/` | Tiempo y voltaje de esas muestras; no validez clínica por apariencia. |

La [matriz vigente de alcance por fase](docs/alcance-actual.md) distingue base vectorial, correcciones por derivación y funciones pendientes. [Estado de cada preset](docs/estado-presets.md) conserva sus límites. En inferior/anterior/lateral, las fases hiperaguda/evolutiva añaden T regional solo en el dominio admitido; no son campos anatómicos calibrados ni propagación celular. Selección: **ST y morfología → Hiperaguda/Evolutiva**.

Los [avisos de adquisición P1](docs/p1-acquisition-contract.md) distinguen la inversión de brazos de la fisiología basal. El [ST secundario](docs/secondary-st-resolution.md) y la [repolarización de WPW](docs/wpw-repolarization-resolution.md) ya se generan desde la activación ventricular representada. La amplitud y proporcionalidad ST/QRS siguen sin calibración clínica; no validan Sgarbossa ni localizan vías accesorias. El [contrato P2](docs/p2-secondary-repolarization-limits.md) se conserva como antecedente histórico.

## Documentación de entrada

- [Modelo y decisiones](docs/modelo.md), [enfoque clínico](docs/enfoque-clinico.md) y [contratos por fenotipo](docs/aceptacion-fenotipos.md).
- [Modelo regional](docs/regional-repolarization-v1.4.md), [protocolo](docs/repolarization-protocol-v1.4.md) y [metrología](docs/metrologia-v1.4.md).
- [Verificación histórica v1.4](docs/verificacion-v1.4.md), [STAFF III](docs/staff-exploration-v1.4.md) y [LUDB: procedencia/licencia](tests/reference/ludb/README.md).
- [Contrato de versión y trazabilidad P4](docs/p4-version-provenance.md) y [sesión del trazado P6](docs/p6-trace-session.md).

La [revisión clínica aportada](docs/referencias/Revision_ECG_SCA_Simulador.md) se conserva íntegra: no se convierte toda su bibliografía ni sus cifras en reglas del producto. Las afirmaciones adoptadas y excluidas están distinguidas en el enfoque clínico. Las pruebas sintéticas no sustituyen revisión humana ni validación externa.

## Histórico

[README de v1.3](docs/README-v1.3.md), [verificación v1.3](docs/verificacion.md), [v1.2](docs/verificacion-v1.2.md) y [v1.1](docs/verificacion-v1.1.md) son registros históricos, no nuevas ejecuciones. Sus cifras no describen automáticamente el HEAD actual. La navegación vigente comienza en este README y la matriz de alcance; el [índice de documentación](docs/INDEX.md) clasifica todos los archivos de `docs/`. No se distribuye el ZIP antiguo de código en `public/`.

## Derechos y contribuciones

La licencia de reutilización del código está **pendiente de elección del titular**;
[LICENSE](LICENSE) documenta el estado y no concede una licencia abierta. Las
referencias mantienen sus licencias propias: [inventario](THIRD_PARTY_NOTICES.md).
La [guía de contribución](CONTRIBUTING.md) describe contratos, pruebas, referencias
y el flujo de PR. Ver [alcance de P5](docs/p5-licensing-contribution.md).

## Referencia morfológica externa (auditoría profunda PR3)

[Benchmark PTB-XL+](docs/ptbxl-morphology-reference.md): protocolo por paciente,
características 12SL/Uni-G separadas y latidos medianos cotejados con WFDB.
Solo evaluación offline; no modifica el generador ni el analizador y no acredita
validación clínica. Los resultados y la fuente ejecutada quedan en el artefacto
del workflow `PTB-XL+ morphology reference`.

## Ruido, filtros y medidas conservadas

[Contrato de estrés con ruido calibrado](docs/noise-stress.md): evaluación offline
con ventanas NSTDB fijas, preservación ST/T/QRS y abstención del analizador sin
acceso a la referencia sintética. No modifica el producto ni afirma precisión
clínica. Distingue el ensayo a 500 Hz de la cadena nativa a 1000 Hz; conserva
resultados desfavorables y errores etiquetados como utilizables.

## Calidad de FC antes de la auditoría del modelo

El worker utiliza `analyzeSamples({fs, leads})`: preserva las cifras del primitivo
`measure()` y puede marcar FC como **Revisar** si sus candidatos son sensibles
al umbral y existe actividad de fondo elevada. No corrige la frecuencia ni
clasifica una arritmia. [Contrato y evaluación pareada](docs/hr-detection-quality.md).
Los informes históricos de `measure()` continúan describiendo el primitivo
congelado; no deben confundirse con la entrada completa actual del worker.
