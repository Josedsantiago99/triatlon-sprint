import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

from calculos import ritmo, texto_tiempo, volumen_semanal


def sesion(fecha, disciplina="carrera", metros=5000, segundos=1800, esfuerzo=5):
    return {"fecha": fecha, "disciplina": disciplina, "distancia_m": metros,
            "tiempo_s": segundos, "esfuerzo": esfuerzo}


class Ritmos(unittest.TestCase):
    def test_cada_disciplina_usa_su_unidad(self):
        self.assertEqual(ritmo(sesion("2027-01-04", "natacion", 400, 720)), 180)
        self.assertEqual(ritmo(sesion("2027-01-04", "bici", 20000, 2880)), 25)
        self.assertEqual(ritmo(sesion("2027-01-04", "carrera", 5000, 1950)), 390)

    def test_el_redondeo_no_produce_60_segundos(self):
        self.assertEqual(texto_tiempo(179.7), "3:00")
        self.assertEqual(texto_tiempo(3600), "1:00:00")


class VolumenSemanal(unittest.TestCase):
    def test_sin_sesiones(self):
        self.assertEqual(volumen_semanal([]), [])

    def test_la_semana_va_de_lunes_a_domingo(self):
        semanas = volumen_semanal([sesion("2027-01-04"), sesion("2027-01-10"), sesion("2027-01-11")])
        self.assertEqual([(s["inicio"], s["sesiones"]) for s in semanas],
                         [("2027-01-04", 2), ("2027-01-11", 1)])

    def test_suma_por_disciplina_y_promedia_el_esfuerzo(self):
        semana, = volumen_semanal([
            sesion("2027-01-05", "natacion", 1200, 2400, 4),
            sesion("2027-01-07", "natacion", 800, 1500, 5),
            sesion("2027-01-08", "bici", 20000, 3000, 7),
        ])
        self.assertEqual(semana["natacion"], {"sesiones": 2, "distancia_m": 2000, "tiempo_s": 3900})
        self.assertEqual(semana["carrera"], {"sesiones": 0, "distancia_m": 0, "tiempo_s": 0})
        self.assertEqual(semana["tiempo_s"], 6900)
        self.assertEqual(semana["esfuerzo"], 5.3)

    def test_las_semanas_sin_entrenar_quedan_en_cero(self):
        semanas = volumen_semanal([sesion("2027-01-25"), sesion("2026-12-31")])
        self.assertEqual([s["inicio"] for s in semanas],
                         ["2026-12-28", "2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"])
        self.assertEqual([s["sesiones"] for s in semanas], [1, 0, 0, 0, 1])
        self.assertIsNone(semanas[1]["esfuerzo"])


if __name__ == "__main__":
    unittest.main()
