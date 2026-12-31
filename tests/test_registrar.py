import copy
import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

from calculos import texto_ritmo
from registrar import DatoInvalido, leer_distancia, leer_fecha, leer_tiempo, procesar

HOY = date(2027, 1, 10)


def evento(numero=7, accion="opened", autor="Josedsantiago99", emisor="Josedsantiago99", **cambios):
    campos = {
        "Disciplina": "Natación",
        "Tipo de nado": "Alberca",
        "Fecha": "05/01/2027",
        "Distancia": "1200",
        "Tiempo": "36:00",
        "Esfuerzo": "5 (moderado)",
        **{k.replace("_", " "): v for k, v in cambios.items()},
    }
    return {
        "action": accion,
        "sender": {"login": emisor},
        "issue": {
            "number": numero,
            "user": {"login": autor},
            # 5:30 UTC del día 10 todavía es el día 9 en Ciudad de México.
            "created_at": "2027-01-10T05:30:00Z",
            "body": "\n\n".join(f"### {k}\n\n{v or '_No response_'}" for k, v in campos.items()),
        },
    }


class Formatos(unittest.TestCase):
    def test_tiempos_validos(self):
        for texto, segundos in {"32:15": 1935, "1:05:30": 3930, "90:00": 5400}.items():
            self.assertEqual(leer_tiempo(texto), segundos)

    def test_tiempos_invalidos(self):
        for texto in ("", "32", "32:60", "1:75:00", "1:5:30", "0:00", "abc", "٣٢:١٥"):
            with self.subTest(texto), self.assertRaises(DatoInvalido):
                leer_tiempo(texto)

    def test_distancias_validas(self):
        casos = [("1200", "natacion", 1200), ("1,200", "natacion", 1200), ("750 m", "natacion", 750),
                 ("5.2", "carrera", 5200), ("5,2 km", "carrera", 5200), ("20", "bici", 20000)]
        for texto, disciplina, metros in casos:
            with self.subTest(texto):
                self.assertEqual(leer_distancia(texto, disciplina), metros)

    def test_distancias_invalidas(self):
        casos = [("", "bici"), ("-5", "carrera"), ("1.2", "natacion"), ("1.2 km", "natacion"),
                 ("5000 m", "carrera"), ("5000", "carrera"), ("nan", "bici"), ("1,200", "bici")]
        for texto, disciplina in casos:
            with self.subTest(texto), self.assertRaises(DatoInvalido):
                leer_distancia(texto, disciplina)

    def test_fechas(self):
        for texto in ("05/01/2027", "5-1-2027", "2027-01-05"):
            self.assertEqual(leer_fecha(texto, HOY, HOY), date(2027, 1, 5))
        for texto in ("31/02/2027", "11/01/2027", "ayer", "05/01/27", "05/01/2007"):
            with self.subTest(texto), self.assertRaises(DatoInvalido):
                leer_fecha(texto, HOY, HOY)


class Procesar(unittest.TestCase):
    def test_guarda_natacion_con_su_tipo(self):
        resultado, sesiones, comentario = procesar(evento(), [], HOY)
        self.assertEqual(resultado, "guardada")
        self.assertEqual(sesiones, [{
            "id": 7, "fecha": "2027-01-05", "disciplina": "natacion", "tipo_nado": "alberca",
            "distancia_m": 1200, "tiempo_s": 2160, "esfuerzo": 5,
        }])
        self.assertIn("3:00 min/100 m", comentario)

    def test_distingue_aguas_abiertas(self):
        _, sesiones, _ = procesar(evento(Tipo_de_nado="Aguas abiertas"), [], HOY)
        self.assertEqual(sesiones[0]["tipo_nado"], "aguas_abiertas")

    def test_el_tipo_de_nado_debe_corresponder(self):
        self.assertEqual(procesar(evento(Tipo_de_nado="No aplica"), [], HOY)[0], "invalida")
        carrera = evento(Disciplina="Carrera", Distancia="5")
        self.assertEqual(procesar(carrera, [], HOY)[0], "invalida")

    def test_ritmos_de_bici_y_carrera(self):
        for disciplina, distancia, tiempo, ritmo in (
            ("Bici", "20", "48:00", "25.0 km/h"), ("Carrera", "5", "32:30", "6:30 min/km")
        ):
            e = evento(Disciplina=disciplina, Tipo_de_nado="No aplica", Distancia=distancia, Tiempo=tiempo)
            _, sesiones, _ = procesar(e, [], HOY)
            self.assertEqual(texto_ritmo(sesiones[0]), ritmo)
            self.assertIsNone(sesiones[0]["tipo_nado"])

    def test_fecha_vacia_usa_el_dia_local(self):
        _, sesiones, _ = procesar(evento(Fecha=""), [], HOY)
        self.assertEqual(sesiones[0]["fecha"], "2027-01-09")

    def test_esfuerzo_de_1_a_10(self):
        self.assertEqual(procesar(evento(Esfuerzo="10 (máximo)"), [], HOY)[1][0]["esfuerzo"], 10)
        for texto in ("0", "11", ""):
            self.assertEqual(procesar(evento(Esfuerzo=texto), [], HOY)[0], "invalida")

    def test_rechaza_un_ritmo_imposible(self):
        e = evento(Disciplina="Bici", Tipo_de_nado="No aplica", Distancia="20", Tiempo="1:30")
        self.assertEqual(procesar(e, [], HOY)[0], "invalida")

    def test_ignora_a_otros_usuarios(self):
        guardadas = procesar(evento(), [], HOY)[1]
        for e in (evento(autor="otra-persona"), evento(emisor="otra-persona"),
                  evento(accion="deleted", emisor="otra-persona")):
            self.assertEqual(procesar(e, guardadas, HOY), ("ignorada", guardadas, ""))

    def test_ignora_issues_que_no_son_sesiones(self):
        e = evento()
        e["issue"]["body"] = None
        self.assertEqual(procesar(e, [], HOY)[0], "ignorada")

    def test_editar_actualiza_sin_duplicar(self):
        guardadas = procesar(evento(), [], HOY)[1]
        copia = copy.deepcopy(guardadas)
        resultado, nuevas, _ = procesar(evento(accion="edited", Distancia="1500"), guardadas, HOY)
        self.assertEqual(resultado, "guardada")
        self.assertEqual([s["distancia_m"] for s in nuevas], [1500])
        self.assertEqual(guardadas, copia)
        self.assertEqual(procesar(evento(accion="edited"), guardadas, HOY)[0], "sin_cambios")

    def test_una_edicion_invalida_conserva_la_anterior(self):
        guardadas = procesar(evento(), [], HOY)[1]
        resultado, nuevas, comentario = procesar(evento(accion="edited", Tiempo="x"), guardadas, HOY)
        self.assertEqual((resultado, nuevas), ("invalida", guardadas))
        self.assertIn("se conserva la versión anterior", comentario)

    def test_borrar_elimina_solo_esa_sesion(self):
        guardadas = procesar(evento(numero=8), procesar(evento(), [], HOY)[1], HOY)[1]
        resultado, nuevas, _ = procesar(evento(accion="deleted"), guardadas, HOY)
        self.assertEqual(resultado, "eliminada")
        self.assertEqual([s["id"] for s in nuevas], [8])

    def test_el_comentario_no_repite_el_texto_recibido(self):
        comentario = procesar(evento(Distancia="@alguien $(rm)"), [], HOY)[2]
        self.assertNotIn("alguien", comentario)


if __name__ == "__main__":
    unittest.main()
