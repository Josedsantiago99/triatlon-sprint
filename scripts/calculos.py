"""Cálculos de ritmo a partir de una sesión guardada."""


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
