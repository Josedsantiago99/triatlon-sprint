"""Genera la página lista para publicar en _site/."""

import json
import shutil
from datetime import date, timedelta
from pathlib import Path

from calculos import ritmo, volumen_semanal

RAIZ = Path(__file__).resolve().parent.parent


def semanas_del_plan(inicio, evento):
    """Divide el plan en semanas de lunes a domingo, hasta la del evento."""
    if inicio.weekday() != 0:
        raise ValueError("El plan debe empezar en lunes")
    if evento < inicio:
        raise ValueError("El evento debe ser posterior al inicio del plan")
    semanas = []
    lunes = inicio
    while lunes <= evento:
        semanas.append(
            {
                "numero": len(semanas) + 1,
                "inicio": lunes.isoformat(),
                "fin": (lunes + timedelta(days=6)).isoformat(),
            }
        )
        lunes += timedelta(days=7)
    return semanas


def construir(raiz=RAIZ, destino=None):
    destino = destino or raiz / "_site"
    evento = json.loads((raiz / "data" / "evento.json").read_text(encoding="utf-8"))
    sesiones = json.loads((raiz / "data" / "sesiones.json").read_text(encoding="utf-8"))
    datos = {
        "evento": evento,
        "semanas": semanas_del_plan(
            date.fromisoformat(evento["inicio_plan"]),
            date.fromisoformat(evento["fecha"]),
        ),
        "sesiones": [
            {**s, "ritmo": round(ritmo(s), 2)}
            for s in sorted(sesiones, key=lambda s: (s["fecha"], s["id"]), reverse=True)
        ],
        "volumen": volumen_semanal(sesiones),
    }
    if destino.exists():
        shutil.rmtree(destino)
    shutil.copytree(raiz / "web", destino)
    (destino / "datos.json").write_text(
        json.dumps(datos, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return destino


if __name__ == "__main__":
    print(f"Página generada en {construir()}")
