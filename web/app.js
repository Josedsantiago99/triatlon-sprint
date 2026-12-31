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

function textoDistancia(sesion) {
  return sesion.disciplina === "natacion"
    ? `${sesion.distancia_m.toLocaleString("es-MX")} m`
    : `${(sesion.distancia_m / 1000).toLocaleString("es-MX")} km`;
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
    detalle.textContent = `${fechaCorta(s.fecha)} · esfuerzo ${s.esfuerzo} de 10`;
    const tiempo = document.createElement("span");
    tiempo.className = "tiempo suave";
    tiempo.textContent = textoTiempo(s.tiempo_s);
    fila.append(nombre, distancia, detalle, tiempo);
    return fila;
  }));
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
  } catch (error) {
    console.error(error);
    document.getElementById("dias").textContent = "";
    document.getElementById("dias-texto").textContent =
      "No se pudieron cargar los datos. Revisa tu conexión y recarga la página.";
  }
}

iniciar();
