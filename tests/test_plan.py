import json
import re
import sys
import unittest
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "scripts"))

from construir import planeado, semanas_del_plan, unir_plan

PLAN = json.loads((RAIZ / "data" / "plan.json").read_text(encoding="utf-8"))
DESCARGAS = [4, 8, 12, 16, 20, 24]


def entrenamiento(semana):
    """Totales de la semana sin contar el evento."""
    return planeado([s for s in semana["sesiones"] if s["tipo"] != "evento"])


def nados(semana, tipo):
    return [s for s in semana["sesiones"] if s.get("tipo_nado") == tipo]


class Plan(unittest.TestCase):
    def test_coincide_con_el_calendario(self):
        semanas = unir_plan(semanas_del_plan(date(2027, 1, 4), date(2027, 7, 4)), PLAN)
        self.assertEqual(len(semanas), 26)
        with self.assertRaises(ValueError):
            unir_plan(semanas[:-1], PLAN)

    def test_son_cinco_dias_por_semana(self):
        for semana in PLAN[:-1]:
            with self.subTest(semana=semana["numero"]):
                self.assertEqual(len(semana["sesiones"]), 5)
                nado = 3 if semana["numero"] <= 8 else 2
                self.assertEqual(entrenamiento(semana)["natacion"]["sesiones"], nado)

    def test_descarga_cada_cuatro_semanas_en_las_tres_disciplinas(self):
        self.assertEqual([s["numero"] for s in PLAN if s["descarga"]], DESCARGAS)
        for numero in DESCARGAS:
            bloque = [entrenamiento(s) for s in PLAN[numero - 4:numero]]
            for disciplina in ("natacion", "bici", "carrera"):
                with self.subTest(semana=numero, disciplina=disciplina):
                    mayor = max(b[disciplina]["distancia_m"] for b in bloque[:3])
                    parte = bloque[3][disciplina]["distancia_m"] / mayor
                    self.assertTrue(0.6 <= parte <= 0.8, f"queda en {parte:.0%}")

    def test_el_nado_progresa_gradualmente(self):
        carga = [s for s in PLAN[:23] if not s["descarga"]]
        volumen = [entrenamiento(s)["natacion"]["distancia_m"] for s in carga]
        for anterior, actual in zip(volumen, volumen[1:]):
            self.assertLessEqual(actual / anterior, 1.15)
        continuo = [s["continuo_m"] for s in carga]
        self.assertLessEqual(continuo[0], 50)
        self.assertGreaterEqual(max(continuo), 750)
        for anterior, actual in zip(continuo, continuo[1:]):
            self.assertLessEqual(actual - anterior, 100)

    def test_orientacion_en_alberca_y_luego_aguas_abiertas(self):
        for semana in PLAN:
            numero = semana["numero"]
            with self.subTest(semana=numero):
                self.assertEqual(len(nados(semana, "aguas_abiertas")), 1 if numero >= 19 else 0)
                if 9 <= numero <= 18:
                    self.assertTrue(any("orientación" in s["titulo"] for s in nados(semana, "alberca")))

    def test_cada_nado_describe_su_distancia_completa(self):
        for semana in PLAN:
            for sesion in semana["sesiones"]:
                if sesion["tipo"] != "natacion":
                    continue
                with self.subTest(semana=semana["numero"], sesion=sesion["titulo"]):
                    series = re.findall(r"(?:(\d+) × )?(\d+) m\b(?!in)", sesion["detalle"])
                    self.assertEqual(sum(int(n or 1) * int(m) for n, m in series), sesion["distancia_m"])

    def test_la_combinada_cuenta_en_bici_y_carrera(self):
        total = planeado([{"tipo": "combinada", "bici_m": 10000, "carrera_m": 1500}])
        self.assertEqual(total["bici"], {"sesiones": 1, "distancia_m": 10000})
        self.assertEqual(total["carrera"], {"sesiones": 1, "distancia_m": 1500})
        self.assertEqual(total["natacion"]["sesiones"], 0)


if __name__ == "__main__":
    unittest.main()
