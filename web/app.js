"use strict";

const MS_POR_DIA = 24 * 60 * 60 * 1000;

// Las fechas "AAAA-MM-DD" se tratan como días de calendario en UTC:
// así los cambios de horario no suman ni restan un día.
function aDia(texto) {
  return Date.parse(texto + "T00:00:00Z") / MS_POR_DIA;
}

function hoy() {
  const f = new Date();
  return Date.UTC(f.getFullYear(), f.getMonth(), f.getDate()) / MS_POR_DIA;
}

function fechaLarga(texto) {
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(texto + "T00:00:00Z"));
}

function mostrarCuenta(evento, dia) {
  const faltan = aDia(evento.fecha) - dia;
  const numero = document.getElementById("dias");
  const texto = document.getElementById("dias-texto");
  if (faltan > 0) {
    numero.textContent = faltan;
    texto.textContent = faltan === 1 ? "día para el triatlón" : "días para el triatlón";
  } else {
    numero.textContent = "";
    texto.textContent = faltan === 0 ? "¡Hoy es el triatlón!" : "El triatlón ya pasó.";
  }
  document.getElementById("fecha-evento").textContent = fechaLarga(evento.fecha);
}

function mostrarSemana(semanas, dia) {
  const actual = semanas.find((s) => aDia(s.inicio) <= dia && dia <= aDia(s.fin));
  const texto = document.getElementById("semana");
  if (actual) {
    texto.textContent = `Semana ${actual.numero} de ${semanas.length}`;
  } else if (dia < aDia(semanas[0].inicio)) {
    texto.textContent = `El plan de ${semanas.length} semanas empieza el ${fechaLarga(semanas[0].inicio)}`;
  } else {
    texto.textContent = `Plan de ${semanas.length} semanas terminado`;
  }
  document.getElementById("avance").replaceChildren(...semanas.map((s) => {
    const marca = document.createElement("li");
    if (s === actual) marca.className = "actual";
    else if (aDia(s.fin) < dia) marca.className = "hecha";
    return marca;
  }));
}

function mostrarDistancias(distancias) {
  document.getElementById("distancias").replaceChildren(...distancias.map((d) => {
    const fila = document.createElement("li");
    fila.style.setProperty("--color", `var(--${d.disciplina})`);
    const nombre = document.createElement("span");
    nombre.textContent = d.nombre;
    const valor = document.createElement("strong");
    valor.textContent = d.valor;
    fila.append(nombre, valor);
    return fila;
  }));
}

const NOMBRES = {
  natacion: "Natación",
  bici: "Bici",
  carrera: "Carrera",
  alberca: "alberca",
  aguas_abiertas: "aguas abiertas",
};

function textoTiempo(segundos) {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  const s = String(segundos % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

function textoDistancia({ disciplina, distancia_m }) {
  return disciplina === "natacion"
    ? `${distancia_m.toLocaleString("es-MX")} m`
    : `${(distancia_m / 1000).toLocaleString("es-MX")} km`;
}

function textoRitmo(disciplina, valor) {
  if (disciplina === "bici") return `${valor.toFixed(1)} km/h`;
  return `${textoTiempo(Math.round(valor))} min/${disciplina === "natacion" ? "100 m" : "km"}`;
}

function fechaCorta(texto) {
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
  }).format(new Date(texto + "T00:00:00Z"));
}

function mostrarSesiones(sesiones) {
  document.getElementById("sin-sesiones").hidden = sesiones.length > 0;
  document.getElementById("sesiones").replaceChildren(...sesiones.slice(0, 10).map((s) => {
    const fila = document.createElement("li");
    fila.style.setProperty("--color", `var(--${s.disciplina})`);
    const nombre = document.createElement("span");
    nombre.textContent = NOMBRES[s.disciplina] + (s.tipo_nado ? `, ${NOMBRES[s.tipo_nado]}` : "");
    const distancia = document.createElement("strong");
    distancia.textContent = textoDistancia(s);
    const detalle = document.createElement("span");
    detalle.className = "detalle suave";
    detalle.textContent = fechaCorta(s.fecha);
    const tiempo = document.createElement("span");
    tiempo.className = "cifra suave";
    tiempo.textContent = textoTiempo(s.tiempo_s);
    const esfuerzo = document.createElement("span");
    esfuerzo.className = "detalle suave";
    esfuerzo.textContent = `Esfuerzo ${s.esfuerzo} de 10`;
    const ritmo = document.createElement("span");
    ritmo.className = "cifra suave";
    ritmo.textContent = textoRitmo(s.disciplina, s.ritmo);
    fila.append(nombre, distancia, detalle, tiempo, esfuerzo, ritmo);
    return fila;
  }));
}

const DISCIPLINAS = ["natacion", "bici", "carrera"];

function fila(celdas) {
  const tr = document.createElement("tr");
  tr.append(...celdas.map((texto, i) => {
    const celda = document.createElement(i ? "td" : "th");
    if (!i) celda.scope = "row";
    celda.textContent = texto;
    return celda;
  }));
  return tr;
}

function semanaVacia(inicio) {
  const cero = { sesiones: 0, distancia_m: 0, tiempo_s: 0 };
  return { inicio, sesiones: 0, tiempo_s: 0, esfuerzo: null, natacion: cero, bici: cero, carrera: cero };
}

// Los datos llegan hasta la última sesión; aquí se completan hasta la semana actual.
function completarSemanas(volumen, dia) {
  const lunesActual = dia - ((new Date(dia * MS_POR_DIA).getUTCDay() + 6) % 7);
  const semanas = [...volumen];
  let lunes = semanas.length ? aDia(semanas.at(-1).inicio) + 7 : lunesActual;
  for (; lunes <= lunesActual; lunes += 7) {
    semanas.push(semanaVacia(new Date(lunes * MS_POR_DIA).toISOString().slice(0, 10)));
  }
  return semanas;
}

function mostrarEstaSemana(semana) {
  const filas = DISCIPLINAS.map((d) => {
    const v = semana[d];
    const tr = fila([NOMBRES[d], textoDistancia({ disciplina: d, ...v }), textoTiempo(v.tiempo_s), v.sesiones]);
    tr.style.setProperty("--color", `var(--${d})`);
    tr.className = "con-color";
    return tr;
  });
  const total = fila(["Total", "", textoTiempo(semana.tiempo_s), semana.sesiones]);
  total.className = "total";
  document.getElementById("esta-semana").replaceChildren(...filas, total);
  document.getElementById("esfuerzo-semana").textContent =
    semana.sesiones ? `Esfuerzo promedio: ${semana.esfuerzo} de 10` : "Aún no hay sesiones esta semana.";
}

function mostrarTablas(semanas, sesiones) {
  document.getElementById("tabla-volumen").replaceChildren(...semanas.toReversed().map((s) => fila([
    diaYMes(s.inicio),
    ...DISCIPLINAS.map((d) => textoDistancia({ disciplina: d, ...s[d] })),
    textoTiempo(s.tiempo_s),
    s.esfuerzo ?? "–",
  ])));
  document.getElementById("tabla-ritmos").replaceChildren(...sesiones.map((s) => fila([
    diaYMes(s.fecha),
    NOMBRES[s.disciplina] + (s.tipo_nado ? `, ${NOMBRES[s.tipo_nado]}` : ""),
    textoRitmo(s.disciplina, s.ritmo),
  ])));
}

async function iniciar() {
  try {
    const respuesta = await fetch("datos.json", { cache: "no-cache" });
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    const datos = await respuesta.json();
    const dia = hoy();
    mostrarCuenta(datos.evento, dia);
    mostrarSemana(datos.semanas, dia);
    mostrarDistancias(datos.evento.distancias);
    mostrarSesiones(datos.sesiones);
    const semanas = completarSemanas(datos.volumen, dia);
    mostrarEstaSemana(semanas.at(-1));
    if (datos.sesiones.length) {
      document.getElementById("graficas").hidden = false;
      mostrarTablas(semanas, datos.sesiones);
      graficarVolumen(document.getElementById("grafica-volumen"), semanas.slice(-26));
      graficarRitmos(document.getElementById("graficas-ritmo"), datos.sesiones);
    }
  } catch (error) {
    console.error(error);
    document.getElementById("dias").textContent = "";
    document.getElementById("dias-texto").textContent =
      "No se pudieron cargar los datos. Revisa tu conexión y recarga la página.";
  }
}

iniciar();
