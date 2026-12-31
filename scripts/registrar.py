"""Convierte el issue de una sesión en un registro de data/sesiones.json.

Lo ejecuta .github/workflows/registrar.yml. El texto del issue solo se compara
con formatos conocidos: nunca se ejecuta ni se copia en el comentario.
"""

import json
import os
import re
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from calculos import ritmo, texto_ritmo, texto_tiempo

PROPIETARIO = "Josedsantiago99"
ZONA = ZoneInfo("America/Mexico_City")
ARCHIVO = Path(__file__).resolve().parent.parent / "data" / "sesiones.json"

DISCIPLINAS = {"Natación": "natacion", "Bici": "bici", "Carrera": "carrera"}
TIPOS_DE_NADO = {"Alberca": "alberca", "Aguas abiertas": "aguas_abiertas"}
NOMBRES = {v: k for k, v in {**DISCIPLINAS, **TIPOS_DE_NADO}.items()}

# Límites amplios: solo detectan errores de captura, como confundir unidades.
METROS = {"natacion": (25, 10_000), "bici": (500, 300_000), "carrera": (100, 100_000)}
RITMOS = {"natacion": (45, 900), "bici": (5, 70), "carrera": (150, 1500)}


class DatoInvalido(ValueError):
    pass


def leer_campos(cuerpo):
    """Lee el formato de los formularios de GitHub: '### Etiqueta' y su valor."""
    campos = {}
    partes = re.split(r"^### (.+)$", (cuerpo or "").replace("\r\n", "\n"), flags=re.M)
    for etiqueta, valor in zip(partes[1::2], partes[2::2]):
        valor = valor.strip()
        campos[etiqueta.strip()] = "" if valor == "_No response_" else valor
    return campos


def leer_fecha(texto, creado, hoy):
    if not texto:
        return creado
    dia_primero = re.fullmatch(r"(\d{1,2})[/-](\d{1,2})[/-](\d{4})", texto, re.A)
    ano_primero = re.fullmatch(r"(\d{4})-(\d{1,2})-(\d{1,2})", texto, re.A)
    if dia_primero:
        dia, mes, ano = map(int, dia_primero.groups())
    elif ano_primero:
        ano, mes, dia = map(int, ano_primero.groups())
    else:
        raise DatoInvalido("**Fecha:** usa día/mes/año, por ejemplo `04/01/2027`.")
    try:
        fecha = date(ano, mes, dia)
    except ValueError:
        raise DatoInvalido("**Fecha:** ese día no existe en el calendario.") from None
    if fecha > hoy:
        raise DatoInvalido("**Fecha:** no puede ser posterior a hoy.")
    if fecha.year < 2026:
        raise DatoInvalido("**Fecha:** revisa el año.")
    return fecha


def leer_distancia(texto, disciplina):
    nada = disciplina == "natacion"
    unidad = "m" if nada else "km"
    ayuda = (
        "**Distancia:** escribe los metros, por ejemplo `1200`."
        if nada
        else "**Distancia:** escribe los kilómetros, por ejemplo `5.2`."
    )
    numero = re.sub(rf"\s*{unidad}$", "", texto.strip().lower())
    if nada and re.fullmatch(r"\d{1,2},\d{3}", numero, re.A):
        numero = numero.replace(",", "")
    if not re.fullmatch(r"\d{1,5}([.,]\d{1,2})?", numero, re.A):
        raise DatoInvalido(ayuda)
    valor = float(numero.replace(",", "."))
    metros = round(valor if nada else valor * 1000)
    minimo, maximo = METROS[disciplina]
    if not minimo <= metros <= maximo:
        raise DatoInvalido(ayuda + " El valor recibido está fuera de lo posible.")
    return metros


def leer_tiempo(texto):
    partes = re.fullmatch(r"(?:(\d{1,2}):)?(\d{1,3}):(\d{2})", texto.strip(), re.A)
    if partes:
        horas, minutos, segundos = (int(p or 0) for p in partes.groups())
        minutos_validos = partes[1] is None or (minutos < 60 and len(partes[2]) == 2)
        total = horas * 3600 + minutos * 60 + segundos
        if segundos < 60 and minutos_validos and total > 0:
            return total
    raise DatoInvalido("**Tiempo:** usa `32:15` (min:seg) o `1:05:30` (h:min:seg).")


def leer_sesion(issue, hoy):
    """Devuelve (sesion, errores); solo uno de los dos tiene contenido."""
    campos = leer_campos(issue["body"])
    errores = []

    def intentar(funcion, *args):
        try:
            return funcion(*args)
        except DatoInvalido as error:
            errores.append(str(error))

    disciplina = DISCIPLINAS.get(campos.get("Disciplina"))
    if not disciplina:
        return None, ["**Disciplina:** elige Natación, Bici o Carrera."]

    tipo_texto = campos.get("Tipo de nado", "")
    tipo = TIPOS_DE_NADO.get(tipo_texto)
    if disciplina == "natacion" and not tipo:
        errores.append("**Tipo de nado:** elige Alberca o Aguas abiertas.")
    if disciplina != "natacion" and tipo_texto not in ("", "No aplica"):
        errores.append("**Tipo de nado:** en bici y carrera debe ser No aplica.")

    creado = datetime.fromisoformat(issue["created_at"]).astimezone(ZONA).date()
    fecha = intentar(leer_fecha, campos.get("Fecha", ""), creado, hoy)
    metros = intentar(leer_distancia, campos.get("Distancia", ""), disciplina)
    segundos = intentar(leer_tiempo, campos.get("Tiempo", ""))

    esfuerzo = re.fullmatch(r"(10|[1-9])(?: \(.+\))?", campos.get("Esfuerzo", ""), re.A)
    if not esfuerzo:
        errores.append("**Esfuerzo:** elige un número del 1 al 10.")
    if errores:
        return None, errores

    sesion = {
        "id": issue["number"],
        "fecha": fecha.isoformat(),
        "disciplina": disciplina,
        "tipo_nado": tipo,
        "distancia_m": metros,
        "tiempo_s": segundos,
        "esfuerzo": int(esfuerzo[1]),
    }
    minimo, maximo = RITMOS[disciplina]
    if not minimo <= ritmo(sesion) <= maximo:
        return None, [
            f"**Distancia y tiempo:** dan un ritmo de {texto_ritmo(sesion)}, que no parece real. "
            "Revisa las unidades y que el tiempo sea min:seg o h:min:seg."
        ]
    return sesion, []


def procesar(evento, sesiones, hoy):
    """Devuelve (resultado, sesiones, comentario) sin modificar la lista recibida."""
    issue = evento["issue"]
    if PROPIETARIO != issue["user"]["login"] or PROPIETARIO != evento["sender"]["login"]:
        return "ignorada", sesiones, ""

    anterior = next((s for s in sesiones if s["id"] == issue["number"]), None)
    otras = [s for s in sesiones if s["id"] != issue["number"]]

    if evento["action"] == "deleted":
        return ("eliminada" if anterior else "ignorada"), otras, ""
    if not anterior and "Disciplina" not in leer_campos(issue["body"]):
        return "ignorada", sesiones, ""  # Un issue común, no una sesión.

    sesion, errores = leer_sesion(issue, hoy)
    if errores:
        lineas = ["No pude guardar la sesión. Corrige esto:", ""]
        lineas += [f"- {e}" for e in errores]
        lineas += ["", "Edita el issue (menú **⋯** → **Edit**) y lo revisaré de nuevo."]
        if anterior:
            lineas.append("Mientras tanto se conserva la versión anterior.")
        return "invalida", sesiones, "\n".join(lineas)
    if sesion == anterior:
        return "sin_cambios", sesiones, ""

    nuevas = sorted(otras + [sesion], key=lambda s: (s["fecha"], s["id"]))
    nombre = NOMBRES[sesion["disciplina"]]
    if sesion["tipo_nado"]:
        nombre += f" ({NOMBRES[sesion['tipo_nado']].lower()})"
    distancia = (
        f"{sesion['distancia_m']} m"
        if sesion["disciplina"] == "natacion"
        else f"{sesion['distancia_m'] / 1000:g} km"
    )
    comentario = "\n".join(
        [
            "Sesión actualizada." if anterior else "Sesión guardada.",
            "",
            f"- **{nombre}**, {date.fromisoformat(sesion['fecha']):%d/%m/%Y}",
            f"- {distancia} en {texto_tiempo(sesion['tiempo_s'])}",
            f"- Ritmo: **{texto_ritmo(sesion)}**",
            f"- Esfuerzo: {sesion['esfuerzo']} de 10",
        ]
    )
    return "guardada", nuevas, comentario


def main():
    evento = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    sesiones = json.loads(ARCHIVO.read_text(encoding="utf-8"))
    resultado, nuevas, comentario = procesar(evento, sesiones, datetime.now(ZONA).date())
    if nuevas != sesiones:
        ARCHIVO.write_text(
            json.dumps(nuevas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
    Path(os.environ["COMENTARIO"]).write_text(comentario, encoding="utf-8")
    with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as salida:
        salida.write(f"resultado={resultado}\n")
    print(f"Resultado: {resultado}")


if __name__ == "__main__":
    main()
