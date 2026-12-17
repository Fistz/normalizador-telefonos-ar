"""
Genera `ind` e `ib` de datos/enacom_lookup.json desde el archivo
"Asignaciones a la fecha" de ENACOM (.xlsx desde noviembre de 2026; antes, .xls).

  python scripts/generar-numeracion.py <ruta al .xlsx o .xls> --fecha AAAA-MM-DD

Lo normal es no llamarlo a mano: scripts/actualizar-enacom.py baja el archivo y lo usa.

Qué hace:
- `ind` (una entrada por característica) no sale del archivo: sale de la tabla oficial
  de indicativos, datos/indicativos-enacom.json. Se conserva tal cual.
- `ib` (un bloque = característica + primeros dígitos) sale del archivo. Los bloques que ya
  estaban conservan su nombre de localidad y su provincia (`p`), porque los corrigió
  scripts/uniformar-lugares.mjs con Georef. Los bloques nuevos llevan el nombre de ENACOM,
  sin tildes; hay que correr uniformar-lugares.mjs para corregirlos.
- Tipo: FIJO si el servicio es solo SBT (Servicio Básico Telefónico); CEL en el resto.
  Es la convención de este normalizador: ENACOM no publica qué es hoy cada línea.

Requiere: pip install openpyxl (y xlrd solo para los .xls viejos)
"""

import argparse
import json
import re
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
JSON_PATH = RAIZ / "datos" / "enacom_lookup.json"
TABLA_PATH = RAIZ / "datos" / "indicativos-enacom.json"


def numero(valor) -> str:
    return str(valor).strip().split(".")[0]


def clave_nombre(valor: str) -> str:
    sin_tildes = unicodedata.normalize("NFD", valor).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", sin_tildes).strip().upper()


CONECTORES = {"de", "del", "la", "las", "los", "y", "el"}


def nombre_limpio(valor: str, conocidos: dict[str, str]) -> str:
    # Si el lugar ya tiene una grafía corregida (con tildes), se reusa para no tener dos formas.
    # "MERCEDES (PROV.  SAN LUIS)" -> "Mercedes". "TERMAS DE RIO HONDO" -> "Termas de Rio Hondo".
    sin_aclaracion = re.sub(r"\s*\(.*?\)\s*", " ", valor).strip()
    sin_aclaracion = re.sub(r"\s+", " ", sin_aclaracion)
    if clave_nombre(sin_aclaracion) in conocidos:
        return conocidos[clave_nombre(sin_aclaracion)]
    if sin_aclaracion.upper() == "AMBA":
        return "AMBA"
    palabras = [w if w.lower() not in CONECTORES or i == 0 else w.lower()
                for i, w in enumerate(sin_aclaracion.title().split(" "))]
    return " ".join(palabras)


def tipo(servicio: str) -> str:
    return "FIJO" if servicio.strip() == "SBT" else "CEL"


def leer_filas(ruta: Path) -> list[list]:
    """Filas de la primera hoja, con la cabecera primero. Lee .xlsx y .xls."""
    if ruta.suffix.lower() == ".xls":
        import xlrd

        hoja = xlrd.open_workbook(str(ruta)).sheet_by_index(0)
        return [hoja.row_values(r) for r in range(hoja.nrows)]
    import openpyxl

    libro = openpyxl.load_workbook(ruta, read_only=True, data_only=True)
    hoja = libro.worksheets[0]
    filas = [["" if v is None else v for v in fila] for fila in hoja.iter_rows(values_only=True)]
    libro.close()
    return filas


def generar(ruta: Path, fecha: str) -> dict:
    """Escribe `ib` y `meta.numeracion` en el JSON. Devuelve el resumen de lo que cambió."""
    filas = leer_filas(ruta)
    cabecera = [str(c).strip().upper() for c in filas[0]]
    col = {c: cabecera.index(c) for c in ("SERVICIO", "LOCALIDAD", "INDICATIVO", "BLOQUE")}

    actual = json.loads(JSON_PATH.read_text(encoding="utf8"))
    ib_actual = actual["ib"]

    # Grafías ya corregidas (con tildes) de la copia anterior, por clave sin tildes.
    conocidos: dict[str, str] = {}
    for nombre in [v["loc"] for v in actual["ind"].values()] + [v["l"] for v in ib_actual.values()]:
        conocidos.setdefault(clave_nombre(nombre), nombre)

    nuevo_ib: dict[str, dict] = {}
    for fila in filas[1:]:
        if not fila[col["INDICATIVO"]] or not fila[col["BLOQUE"]]:
            continue
        ind = numero(fila[col["INDICATIVO"]])
        bloque = numero(fila[col["BLOQUE"]])
        clave = ind + bloque
        if clave in nuevo_ib:
            continue
        previo = ib_actual.get(clave)
        t = tipo(fila[col["SERVICIO"]])
        if previo:
            entrada = {"l": previo["l"], "t": t, "i": ind}
            if "p" in previo:
                entrada["p"] = previo["p"]
        else:
            entrada = {"l": nombre_limpio(fila[col["LOCALIDAD"]], conocidos), "t": t, "i": ind}
        nuevo_ib[clave] = entrada

    bajas = sorted(set(ib_actual) - set(nuevo_ib))
    altas = sorted(set(nuevo_ib) - set(ib_actual))
    cambios_tipo = [k for k in nuevo_ib if k in ib_actual and nuevo_ib[k]["t"] != ib_actual[k]["t"]]

    tabla = json.loads(TABLA_PATH.read_text(encoding="utf8"))["indicativos"]
    ind_no_en_tabla = sorted({v["i"] for v in nuevo_ib.values()} - set(tabla))
    if ind_no_en_tabla:
        raise SystemExit(f"Características que no están en la tabla oficial: {ind_no_en_tabla}")

    actual["ib"] = dict(sorted(nuevo_ib.items()))
    actual["meta"]["numeracion"] = {
        "fuente": "https://www.enacom.gob.ar/asignaciones-a-la-fecha_p445",
        "copia": fecha,
        "aviso": "",
    }
    JSON_PATH.write_text(json.dumps(actual, ensure_ascii=False, separators=(",", ":")), encoding="utf8")

    return {
        "bloques": len(nuevo_ib),
        "antes": len(ib_actual),
        "altas": altas,
        "bajas": bajas,
        "cambios_tipo": [(k, ib_actual[k]["t"], nuevo_ib[k]["t"]) for k in cambios_tipo],
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("archivo", type=Path, help="Asignaciones a la fecha (.xlsx o .xls)")
    ap.add_argument("--fecha", required=True, help="Fecha de la copia (AAAA-MM-DD), la del archivo de ENACOM")
    args = ap.parse_args()
    r = generar(args.archivo, args.fecha)
    print(f"Bloques: {r['bloques']} (antes {r['antes']})")
    print(f"Altas: {len(r['altas'])}  Bajas: {len(r['bajas'])}  Cambios de tipo: {len(r['cambios_tipo'])}")


if __name__ == "__main__":
    main()
