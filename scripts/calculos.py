"""Cálculos de ritmo y volumen a partir de las sesiones guardadas."""

from datetime import date, timedelta

DISCIPLINAS = ("natacion", "bici", "carrera")


def ritmo(sesion):
    """Segundos por 100 m al nadar, km/h en bici y segundos por km al correr."""
    metros, segundos = sesion["distancia_m"], sesion["tiempo_s"]
    if sesion["disciplina"] == "natacion":
        return segundos / (metros / 100)
    if sesion["disciplina"] == "bici":
        return (metros / 1000) / (segundos / 3600)
    return segundos / (metros / 1000)


def texto_tiempo(segundos):
    segundos = round(segundos)
    horas, resto = divmod(segundos, 3600)
    minutos, segundos = divmod(resto, 60)
    if horas:
        return f"{horas}:{minutos:02}:{segundos:02}"
    return f"{minutos}:{segundos:02}"


def texto_ritmo(sesion):
    valor = ritmo(sesion)
    if sesion["disciplina"] == "natacion":
        return f"{texto_tiempo(valor)} min/100 m"
    if sesion["disciplina"] == "bici":
        return f"{valor:.1f} km/h"
    return f"{texto_tiempo(valor)} min/km"


def lunes_de(fecha):
    return fecha - timedelta(days=fecha.weekday())


def volumen_semanal(sesiones):
    """Suma cada semana de lunes a domingo, desde la primera hasta la última sesión.

    Las semanas intermedias sin entrenamiento aparecen en cero.
    """
    if not sesiones:
        return []
    por_semana = {}
    for sesion in sesiones:
        lunes = lunes_de(date.fromisoformat(sesion["fecha"]))
        por_semana.setdefault(lunes, []).append(sesion)

    semanas = []
    lunes = min(por_semana)
    while lunes <= max(por_semana):
        propias = por_semana.get(lunes, [])
        semana = {
            "inicio": lunes.isoformat(),
            "sesiones": len(propias),
            "tiempo_s": sum(s["tiempo_s"] for s in propias),
            "esfuerzo": round(sum(s["esfuerzo"] for s in propias) / len(propias), 1) if propias else None,
        }
        for disciplina in DISCIPLINAS:
            de_esta = [s for s in propias if s["disciplina"] == disciplina]
            semana[disciplina] = {
                "sesiones": len(de_esta),
                "distancia_m": sum(s["distancia_m"] for s in de_esta),
                "tiempo_s": sum(s["tiempo_s"] for s in de_esta),
            }
        semanas.append(semana)
        lunes += timedelta(days=7)
    return semanas
