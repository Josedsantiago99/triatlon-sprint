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
    texto.textContent = `Semana ${actual.numero} de ${semanas.length}: ${actual.fase}${actual.descarga ? " (descarga)" : ""}`;
  } else if (dia < aDia(semanas[0].inicio)) {
    texto.textContent = `El plan de ${semanas.length} semanas empieza el ${fechaLarga(semanas[0].inicio)}`;
  } else {
    texto.textContent = `Plan de ${semanas.length} semanas terminado`;
  }
  document.getElementById("avance").replaceChildren(...semanas.map((s) => {
    const marca = document.createElement("li");
    if (s === actual) marca.className = "actual";
    else if (aDia(s.fin) < dia) marca.className = "hecha";
    marca.classList.toggle("descarga", s.descarga);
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

// Agrega "de X" debajo de lo realizado, para compararlo con el plan.
function agregarMeta(celda, texto) {
  const meta = document.createElement("small");
  meta.className = "suave";
  meta.textContent = `de ${texto}`;
  celda.append(meta);
}

function mostrarEstaSemana(semana, plan) {
  const filas = DISCIPLINAS.map((d) => {
    const v = semana[d];
    const tr = fila([NOMBRES[d], textoDistancia({ disciplina: d, ...v }), textoTiempo(v.tiempo_s), v.sesiones]);
    if (plan) {
      agregarMeta(tr.cells[1], textoDistancia({ disciplina: d, ...plan.planeado[d] }));
      agregarMeta(tr.cells[3], plan.planeado[d].sesiones);
    }
    tr.style.setProperty("--color", `var(--${d})`);
    tr.className = "con-color";
    return tr;
  });
  const total = fila(["Total", "", textoTiempo(semana.tiempo_s), semana.sesiones]);
  total.className = "total";
  if (plan) agregarMeta(total.cells[3], DISCIPLINAS.reduce((n, d) => n + plan.planeado[d].sesiones, 0));
  document.getElementById("esta-semana").replaceChildren(...filas, total);
  document.getElementById("esfuerzo-semana").textContent =
    semana.sesiones ? `Esfuerzo promedio: ${semana.esfuerzo} de 10` : "Aún no hay sesiones esta semana.";
}

function listaDeSesiones(sesiones) {
  return sesiones.map((s) => {
    const item = document.createElement("li");
    const titulo = document.createElement("strong");
    titulo.textContent = s.titulo;
    const detalle = document.createElement("p");
    detalle.textContent = s.detalle;
    item.append(titulo, detalle);
    if (s.tipo_nado === "aguas_abiertas") {
      const aviso = document.createElement("p");
      aviso.className = "aviso";
      aviso.textContent = "Nunca nades sin compañía. Usa boya y gorra visible, y cambia a alberca con mal clima o agua muy fría.";
      item.append(aviso);
    }
    return item;
  });
}

// Muestra las sesiones de la semana actual o, antes de empezar, las de la primera.
function mostrarSesionesDelPlan(semanas, actual, dia) {
  const semana = actual ?? (dia < aDia(semanas[0].inicio) ? semanas[0] : null);
  if (!semana) return;
  const titulo = document.getElementById("titulo-sesiones-plan");
  titulo.hidden = false;
  titulo.textContent = actual ? "Sesiones, en orden sugerido" : `Primera semana, desde el ${fechaCorta(semana.inicio)}`;
  document.getElementById("sesiones-plan").replaceChildren(...listaDeSesiones(semana.sesiones));
}

function mostrarPlan(semanas, volumen, dia) {
  const realizado = new Map(volumen.map((v) => [v.inicio, v]));
  const nodos = [];
  let fase = "";
  for (const s of semanas) {
    if (s.fase !== fase) {
      fase = s.fase;
      const titulo = document.createElement("h3");
      titulo.textContent = fase;
      nodos.push(titulo);
    }
    const bloque = document.createElement("details");
    bloque.className = "semana-plan";
    const resumen = document.createElement("summary");
    const nombre = document.createElement("strong");
    nombre.textContent = `Semana ${s.numero}`;
    const fecha = document.createElement("span");
    fecha.className = "suave";
    const actual = aDia(s.inicio) <= dia && dia <= aDia(s.fin);
    fecha.textContent = [` ${diaYMes(s.inicio)}`, s.descarga && "descarga", actual && "en curso"].filter(Boolean).join(" · ");
    const metas = document.createElement("span");
    metas.className = "metas";
    metas.textContent = DISCIPLINAS
      .map((d) => `${NOMBRES[d]} ${textoDistancia({ disciplina: d, ...s.planeado[d] })}`).join(" · ");
    resumen.append(nombre, fecha, metas);
    bloque.append(resumen);

    if (aDia(s.inicio) <= dia) {
      const hecho = realizado.get(s.inicio) ?? semanaVacia(s.inicio);
      const comparacion = document.createElement("p");
      comparacion.textContent = "Realizado: " + DISCIPLINAS.map((d) =>
        `${NOMBRES[d]} ${textoDistancia({ disciplina: d, ...hecho[d] })} (${hecho[d].sesiones} de ${s.planeado[d].sesiones} sesiones)`).join(", ");
      bloque.append(comparacion);
    }
    if (s.continuo_m) {
      const meta = document.createElement("p");
      meta.textContent = `Meta de nado sin parar: ${s.continuo_m} m`;
      bloque.append(meta);
    }
    const lista = document.createElement("ol");
    lista.className = "sesiones-plan";
    lista.append(...listaDeSesiones(s.sesiones));
    bloque.append(lista);
    nodos.push(bloque);
  }
  document.getElementById("plan").replaceChildren(...nodos);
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
    const actual = datos.semanas.find((s) => aDia(s.inicio) <= dia && dia <= aDia(s.fin));
    mostrarEstaSemana(semanas.at(-1), actual);
    mostrarSesionesDelPlan(datos.semanas, actual, dia);
    mostrarPlan(datos.semanas, datos.volumen, dia);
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

document.getElementById("pausa").addEventListener("click", (evento) => {
  const pausada = document.getElementById("escena").classList.toggle("pausada");
  evento.currentTarget.setAttribute("aria-label", pausada ? "Reanudar animación" : "Pausar animación");
});

iniciar();
