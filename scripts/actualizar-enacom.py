"""
Actualiza la copia de ENACOM de datos/, con un solo comando.

  python scripts/actualizar-enacom.py               actualiza si hay copia nueva
  python scripts/actualizar-enacom.py --solo-mirar  dice qué cambiaría, sin escribir nada

Qué hace:
1. Busca en la página "Asignaciones a la fecha" de ENACOM el archivo más nuevo y lo baja a una
   carpeta temporal (no queda en el repo).
2. Lee la fecha de guardado del archivo y la compara con `meta.numeracion.copia` del JSON.
   Si es la misma, dice "sin cambios" y termina.
3. Si es nueva: genera los bloques (generar-numeracion.py) y corrige los nombres con Georef
   (uniformar-lugares.mjs).
4. Muestra cuántos bloques se dieron de alta, de baja y cuántos cambiaron de tipo.

Después: `npm run test:run` y `npm run comparar` para ver qué números cambian de resultado.
Ver docs/origen-de-los-datos.md.

Requiere: Python 3.10+, pip install -r scripts/requirements.txt, y Node (para uniformar-lugares.mjs).
"""

import argparse
import importlib.util
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

sys.dont_write_bytecode = True  # no dejar __pycache__ en scripts/

RAIZ = Path(__file__).resolve().parent.parent
PAGINA = "https://www.enacom.gob.ar/asignaciones-a-la-fecha_p445"
GEOREF_CSV = "https://apis.datos.gob.ar/georef/api/v2.0/localidades.csv"


def cargar_generador():
    ruta = Path(__file__).resolve().parent / "generar-numeracion.py"
    spec = importlib.util.spec_from_file_location("generar_numeracion", ruta)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


def bajar(url: str, destino: Path) -> Path:
    pedido = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (normalizador-telefonos-ar)"})
    with urllib.request.urlopen(pedido, timeout=120) as r, open(destino, "wb") as f:
        shutil.copyfileobj(r, f)
    return destino


def link_del_archivo() -> str:
    pedido = urllib.request.Request(PAGINA, headers={"User-Agent": "Mozilla/5.0 (normalizador-telefonos-ar)"})
    with urllib.request.urlopen(pedido, timeout=60) as r:
        html = r.read().decode("utf8", "replace")
    links = re.findall(r'href="([^"]+\.xlsx?)"', html, flags=re.I)
    if not links:
        raise SystemExit(f"No encontré un .xlsx ni un .xls en {PAGINA}. ¿Cambió la página?")
    link = links[0]
    return link if link.startswith("http") else "https://www.enacom.gob.ar" + link


def fecha_del_archivo(ruta: Path) -> str:
    """Fecha de guardado del archivo (la regla de docs/origen-de-los-datos.md)."""
    if ruta.suffix.lower() != ".xlsx":
        raise SystemExit("El archivo es .xls: pasá la fecha a mano con generar-numeracion.py --fecha.")
    import openpyxl

    libro = openpyxl.load_workbook(ruta, read_only=True)
    guardado = libro.properties.modified or libro.properties.created
    libro.close()
    if not guardado:
        raise SystemExit("El archivo no trae fecha de guardado: pasala a mano con generar-numeracion.py.")
    return guardado.date().isoformat()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--solo-mirar", action="store_true", help="dice qué cambiaría, sin escribir nada")
    ap.add_argument("--forzar", action="store_true", help="regenera aunque la fecha sea la misma")
    args = ap.parse_args()

    gen = cargar_generador()
    import json

    actual = json.loads(gen.JSON_PATH.read_text(encoding="utf8"))
    copia_actual = actual["meta"]["numeracion"]["copia"]

    with tempfile.TemporaryDirectory(prefix="enacom-") as tmp:
        tmp = Path(tmp)
        url = link_del_archivo()
        print(f"Archivo publicado: {url}")
        archivo = bajar(url, tmp / ("asignaciones" + Path(url).suffix.lower()))
        fecha = fecha_del_archivo(archivo)
        print(f"Fecha del archivo: {fecha} | copia actual: {copia_actual}")

        if fecha == copia_actual and not args.forzar:
            print("Sin cambios: la copia ya es esta.")
            return
        if fecha < copia_actual and not args.forzar:
            raise SystemExit("El archivo publicado es más viejo que la copia actual. No se toca nada.")

        respaldo = tmp / "enacom_lookup.json"
        shutil.copy2(gen.JSON_PATH, respaldo)
        try:
            r = gen.generar(archivo, fecha)
        finally:
            if args.solo_mirar:
                shutil.copy2(respaldo, gen.JSON_PATH)

        print(f"\nBloques: {r['bloques']} (antes {r['antes']})")
        print(f"Altas: {len(r['altas'])}  Bajas: {len(r['bajas'])}  Cambios de tipo: {len(r['cambios_tipo'])}")
        for nombre, lista in (("Altas", r["altas"]), ("Bajas", r["bajas"])):
            if lista:
                print(f"  {nombre} (primeras 15): {', '.join(lista[:15])}")
        for clave, antes, ahora in r["cambios_tipo"][:15]:
            print(f"  Cambio de tipo: {clave} {antes} -> {ahora}")

        if args.solo_mirar:
            print("\nSolo mirar: no se escribió nada.")
            return

        print("\nCorrigiendo nombres con Georef...")
        csv = bajar(GEOREF_CSV, tmp / "localidades.csv")
        subprocess.run(["node", str(RAIZ / "scripts" / "uniformar-lugares.mjs"), str(csv), "--escribir"],
                       check=True, stdout=subprocess.DEVNULL)
        print(f"Listo: copia {fecha}.")
        print("Siguiente: npm run test:run  y  npm run comparar")


if __name__ == "__main__":
    sys.exit(main())
