#!/usr/bin/env python3
"""Rebuild or verify the standalone MQ1995 viewer. No network or npm required."""
# SPDX-License-Identifier: GPL-3.0-or-later
import argparse
import hashlib
import io
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

SCRIPT = Path(__file__).resolve()
ROOT = SCRIPT.parent.parent
ATLAS = ROOT / "public/atlas"
SOURCE = ATLAS / "source.zip"
PREFIX = "ecg-study-tool/"
REVISION = "bca068e3e2a57efc203949aa3c9dc2d6be8812a7"
# Hash of the sorted paths and individual file digests in the original git
# archive. Independent of zip timestamps, compression and file permissions.
TREE = "6dc6a55ffb8d04d2d13dfe093ca7c1ec660b27b99ea4251eff34801c722f6479"
VIEWER = "539d449f4b618c2b05d9454bc47b6883f8c09247b2b04788670392c0022b00ee"
INJECT = b'<link rel="stylesheet" href="./visor.css"><script defer src="./visor.js"></script>'
NOTICE = f"""# ECG Study Tool de MQ1995 · Visor de ECG Lab

Copyright © 2026 MQ1995. [Programa de origen](https://github.com/MQ1995/ecg-study-tool/tree/{REVISION}).
El código y los textos originales se distribuyen bajo [GNU GPL v3 o posterior](LICENSE),
sin garantía. Se mantienen las licencias de los datos, las fuentes y Three.js.

El 29 de diciembre de 2026 se adaptó la interfaz para presentar las animaciones
en ECG Lab. La adaptación de este visor se distribuye bajo GNU GPL v3 o posterior.
El HTML de origen conserva su motor y sus datos. Solo se añaden referencias a
`visor.css` y `visor.js` al final de la cabecera. El [código fuente del visor](source.zip)
incluye el programa original, las adaptaciones y las instrucciones para reproducirlo.

En el modo de escena del caso el visor muestra fotogramas del latido sinusal de
referencia que elige la página contenedora. La escena oculta el ECG, el vector
y los electrodos del ejemplo. Conserva el corazón y su mecánica ilustrativa.

Uso educativo. Los ritmos son ejemplos sintéticos del atlas. Las traducciones y
el contenido docente del original están pendientes de revisión clínica.

---

""".encode()
README = f"""# Fuentes del visor de MQ1995 para ECG Lab

La carpeta `ecg-study-tool/` conserva los archivos de la revisión
`{REVISION}` de [MQ1995](https://github.com/MQ1995/ecg-study-tool).
Incluye el código original, la página autónoma `index.html`, el archivo de
dependencias, las instrucciones de compilación, la licencia y los créditos.
En `public/atlas/` están la interfaz adaptada, la licencia y los avisos del visor.

## Reconstruir el visor sin conexión

Descomprime este ZIP completo y, en el directorio que contiene este documento,
ejecuta con Python 3.9 o posterior los siguientes comandos.

```sh
python3 scripts/prepare-study-atlas.py
python3 scripts/prepare-study-atlas.py --check
```

El primer comando reconstruye `public/atlas/visor.html` a partir del HTML
autónomo incluido y actualiza el archivo de fuentes `public/atlas/source.zip`.
El segundo verifica los archivos, las huellas del original y la correspondencia
del ZIP con la adaptación. Para utilizar el visor de forma independiente, ejecuta
`python3 -m http.server 4173 --bind 127.0.0.1 --directory public/atlas` y abre
[el ejemplo de corte cardíaco](http://127.0.0.1:4173/visor.html#lang=es&ritmo=normale&der=D2&aspetto=spaccato&t=252&tema=chiaro)
en un navegador con WebGL 2. El código de ECG Lab y una conexión a Internet
son opcionales para este procedimiento.

## Mostrar solo la anatomía

Añade `&escena=caso` al fragmento del ejemplo anterior. Solo el ejemplo
`ritmo=normale` admite este modo. La página que lo contiene, servida desde
el mismo origen, puede avanzar la escena dentro de un iframe con
`sandbox="allow-scripts"`. Después de recibir `mq:ready` puede enviar a
su ventana mensajes `{{type:"mq:scene",t:240,mode:"spaccato",lead:"D2"}}`.
El tiempo del atlas se expresa en milisegundos, desde 0 hasta antes de 860.
Los modos son `spaccato`, `intero`, `trasparente` y `valvole`. Las
derivaciones son D1, D2, D3, aVR, aVL, aVF y V1 a V6. La escena permanece
en pausa y no recibe las muestras del ECG. El atlas completo conserva su
reproductor independiente.

Para actualizar la interfaz modifica `visor.js` o `visor.css` y ejecuta de
nuevo ambos comandos. Para recompilar el motor de origen desde sus módulos,
consulta `ecg-study-tool/README.md` y su archivo `build.sh`.

Los archivos del visor adaptado se distribuyen bajo GNU GPL v3 o posterior,
sin garantía. Consulta `public/atlas/NOTICE.md` y `public/atlas/LICENSE`.
""".encode()


def original(archive):
    """Use a clean snapshot, the unpacked source distribution, or its tracked ZIP."""
    directory = ROOT / PREFIX
    if archive is None and directory.is_dir():
        files = {p.relative_to(ROOT).as_posix(): p.read_bytes()
                 for p in directory.rglob("*") if p.is_file()}
    else:
        with ZipFile(archive or SOURCE) as z:
            files = {e.filename: z.read(e) for e in z.infolist()
                     if e.filename.startswith(PREFIX) and not e.is_dir()}
    digest = hashlib.sha256()
    for name, content in sorted(files.items()):
        digest.update(name.encode() + b"\0" + hashlib.sha256(content).digest())
    if digest.hexdigest() != TREE:
        raise SystemExit("La fuente de MQ1995 no coincide con la revisión " + REVISION)
    return files


def bundle(files):
    out = io.BytesIO()
    with ZipFile(out, "w") as z:
        for name, content in sorted(files.items()):
            info = ZipInfo(name, (2026, 12, 29, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, content, compress_type=ZIP_DEFLATED, compresslevel=9)
    return out.getvalue()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--upstream", type=Path, help="Original git archive with prefix ecg-study-tool/")
    cli.add_argument("--check", action="store_true", help="Verify without writing")
    args = cli.parse_args()
    files = original(args.upstream)
    html = files[PREFIX + "index.html"].replace(b"</head>", INJECT + b"</head>", 1)
    if hashlib.sha256(html).hexdigest() != VIEWER:
        raise SystemExit("La huella del visor no coincide.")
    outputs = {
        "visor.html": html,
        "LICENSE": files[PREFIX + "LICENSE"],
        "NOTICE.md": NOTICE + files[PREFIX + "NOTICE.md"],
    }
    files["README.md"] = README
    files["scripts/" + SCRIPT.name] = SCRIPT.read_bytes()
    for name in ("LICENSE", "NOTICE.md"):
        files["public/atlas/" + name] = outputs[name]
    for name in ("visor.js", "visor.css"):
        files["public/atlas/" + name] = (ATLAS / name).read_bytes()
    if args.check:
        for name, content in outputs.items():
            if (ATLAS / name).read_bytes() != content:
                raise SystemExit("Archivo del visor diferente de sus fuentes: " + name)
        # Check actual file contents even across different zlib versions.
        with ZipFile(SOURCE) as z:
            if sorted(z.namelist()) != sorted(files):
                raise SystemExit("Inventario del ZIP de fuentes incorrecto.")
            for name, content in files.items():
                if z.read(name) != content:
                    raise SystemExit("Fuente del visor desactualizada: " + name)
        print("Visor, licencia y fuentes verificados.")
        return
    outputs["source.zip"] = bundle(files)
    for name, data in outputs.items():
        path = ATLAS / name
        if not path.exists() or path.read_bytes() != data:
            path.write_bytes(data)
    print("Visor y fuentes de MQ1995 preparados en public/atlas.")


if __name__ == "__main__":
    main()
