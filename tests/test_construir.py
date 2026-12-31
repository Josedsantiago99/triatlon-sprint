import json
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

from construir import construir, semanas_del_plan


class SemanasDelPlan(unittest.TestCase):
    def test_son_26_semanas_y_la_ultima_termina_el_dia_del_evento(self):
        semanas = semanas_del_plan(date(2027, 1, 4), date(2027, 7, 4))
        self.assertEqual(len(semanas), 26)
        self.assertEqual(semanas[0]["inicio"], "2027-01-04")
        self.assertEqual(semanas[-1]["fin"], "2027-07-04")

    def test_las_semanas_son_consecutivas(self):
        semanas = semanas_del_plan(date(2027, 1, 4), date(2027, 7, 4))
        for actual, siguiente in zip(semanas, semanas[1:]):
            dias = date.fromisoformat(siguiente["inicio"]) - date.fromisoformat(actual["fin"])
            self.assertEqual(dias.days, 1)

    def test_rechaza_un_inicio_que_no_es_lunes(self):
        with self.assertRaises(ValueError):
            semanas_del_plan(date(2027, 1, 5), date(2027, 7, 4))

    def test_rechaza_un_evento_anterior_al_inicio(self):
        with self.assertRaises(ValueError):
            semanas_del_plan(date(2027, 1, 4), date(2027, 1, 3))


class Construir(unittest.TestCase):
    def test_genera_la_pagina_con_sus_datos(self):
        with tempfile.TemporaryDirectory() as carpeta:
            destino = construir(destino=Path(carpeta) / "sitio")
            self.assertTrue((destino / "index.html").exists())
            datos = json.loads((destino / "datos.json").read_text(encoding="utf-8"))
            self.assertEqual(datos["evento"]["fecha"], "2027-07-04")


if __name__ == "__main__":
    unittest.main()
