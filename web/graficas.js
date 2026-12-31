"use strict";

// Gráficas SVG sin librerías. Usa las funciones de formato de app.js.

const SVG = "http://www.w3.org/2000/svg";
const MARGEN = { arriba: 24, derecha: 12, abajo: 26, izquierda: 52 };

function pieza(nombre, atributos = {}, texto) {
  const nodo = document.createElementNS(SVG, nombre);
  for (const [clave, valor] of Object.entries(atributos)) nodo.setAttribute(clave, valor);
  if (texto !== undefined) nodo.textContent = texto;
  return nodo;
}

function pasoRedondo(rango, pasos, maximoDeMarcas = 4) {
  return pasos.find((p) => rango / p <= maximoDeMarcas) ?? pasos.at(-1);
}

function textoHoras(segundos) {
  const minutos = segundos / 60;
  if (!minutos) return "0";
  return minutos % 60 ? `${Math.floor(minutos / 60) || ""}${minutos >= 60 ? ":" : ""}${minutos % 60}${minutos < 60 ? " min" : " h"}` : `${minutos / 60} h`;
}

// Prepara el SVG, lo redibuja si cambia el ancho y maneja la lectura con dedo, ratón o teclado.
// dibujar(svg, ancho) devuelve { xs, resaltar(i), globo(i) }.
function crearGrafica(contenedor, etiqueta, alto, dibujar) {
  const globo = document.createElement("div");
  globo.className = "globo";
  globo.hidden = true;
  const svg = pieza("svg", { role: "img", "aria-label": etiqueta, tabindex: 0, height: alto });
  contenedor.replaceChildren(svg, globo);
  let vista;
  let ancho = 0;
  let elegido = null;

  function elegir(i) {
    elegido = i;
    vista.resaltar(i);
    globo.hidden = i === null;
    if (i === null) return;
    globo.replaceChildren(...vista.globo(i));
    const x = vista.xs[i];
    const libre = x > ancho / 2 ? x - globo.offsetWidth - 12 : x + 12;
    globo.style.left = `${Math.max(0, Math.min(libre, ancho - globo.offsetWidth))}px`;
  }
  function alApuntar(evento) {
    const x = evento.clientX - svg.getBoundingClientRect().left;
    let cercano = 0;
    vista.xs.forEach((valor, i) => {
      if (Math.abs(valor - x) < Math.abs(vista.xs[cercano] - x)) cercano = i;
    });
    elegir(cercano);
  }
  svg.addEventListener("pointermove", alApuntar);
  svg.addEventListener("pointerdown", alApuntar);
  svg.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") elegir(null); });
  svg.addEventListener("focus", () => { if (elegido === null) elegir(vista.xs.length - 1); });
  svg.addEventListener("blur", () => elegir(null));
  svg.addEventListener("keydown", (e) => {
    const cambio = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (e.key === "Escape") elegir(null);
    if (!cambio) return;
    e.preventDefault();
    elegir(Math.max(0, Math.min(vista.xs.length - 1, (elegido ?? vista.xs.length) + cambio)));
  });

  new ResizeObserver(() => {
    if (contenedor.clientWidth === ancho || !contenedor.clientWidth) return;
    ancho = contenedor.clientWidth;
    svg.setAttribute("viewBox", `0 0 ${ancho} ${alto}`);
    svg.replaceChildren();
    vista = dibujar(svg, ancho);
    elegir(null);
  }).observe(contenedor);
}

function renglon(valor, texto, disciplina) {
  const div = document.createElement("div");
  if (disciplina) {
    const clave = document.createElement("i");
    clave.style.setProperty("--color", `var(--${disciplina})`);
    div.append(clave);
  }
  const fuerte = document.createElement("strong");
  fuerte.textContent = valor;
  div.append(fuerte, ` ${texto}`);
  return div;
}

function lineaHorizontal(svg, ancho, y, texto) {
  svg.append(
    pieza("line", { class: "reja", x1: MARGEN.izquierda, x2: ancho - MARGEN.derecha, y1: y, y2: y }),
    pieza("text", { x: MARGEN.izquierda - 8, y: y + 4, "text-anchor": "end" }, texto),
  );
}

function diaYMes(texto) {
  return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(texto + "T00:00:00Z"));
}

function graficarVolumen(contenedor, semanas) {
  const alto = 220;
  crearGrafica(contenedor, "Tiempo de entrenamiento por semana y disciplina", alto, (svg, ancho) => {
    const mayor = Math.max(...semanas.map((s) => s.tiempo_s), 1800);
    const paso = pasoRedondo(mayor, [15, 30, 60, 120, 180, 240, 360, 600].map((m) => m * 60));
    const tope = Math.ceil(mayor / paso) * paso;
    const base = alto - MARGEN.abajo;
    const y = (valor) => base - (valor / tope) * (base - MARGEN.arriba);
    for (let v = 0; v <= tope; v += paso) lineaHorizontal(svg, ancho, y(v), textoHoras(v));

    // Con pocas semanas se reserva espacio a la derecha para las que vienen.
    const banda = (ancho - MARGEN.izquierda - MARGEN.derecha) / Math.max(semanas.length, 8);
    const grosor = Math.min(24, banda * 0.7);
    const xs = semanas.map((_, i) => MARGEN.izquierda + banda * (i + 0.5));
    const cadaCuantas = Math.ceil(52 / banda);
    const grupos = semanas.map((semana, i) => {
      const grupo = pieza("g");
      const partes = DISCIPLINAS.filter((d) => semana[d].tiempo_s);
      let abajo = base;
      partes.forEach((d, j) => {
        const ultima = j === partes.length - 1;
        const arriba = abajo - (base - y(semana[d].tiempo_s));
        const fondo = j ? abajo - 2 : abajo; // 2 px de separación entre disciplinas.
        const altura = Math.max(1, fondo - arriba);
        const x = xs[i] - grosor / 2;
        const r = ultima ? Math.min(4, altura, grosor / 2) : 0;
        grupo.append(pieza("path", {
          class: "marca",
          style: `--color: var(--${d})`,
          d: `M${x},${fondo}V${fondo - altura + r}q0,${-r} ${r},${-r}h${grosor - 2 * r}q${r},0 ${r},${r}V${fondo}Z`,
        }));
        abajo = arriba;
      });
      if ((semanas.length - 1 - i) % cadaCuantas === 0) {
        svg.append(pieza("text", { x: xs[i], y: alto - 6, "text-anchor": "middle" }, diaYMes(semana.inicio)));
      }
      svg.append(grupo);
      return grupo;
    });
    return {
      xs,
      resaltar: (i) => grupos.forEach((g, j) => g.classList.toggle("atenuada", i !== null && i !== j)),
      globo: (i) => {
        const s = semanas[i];
        return [
          renglon(textoTiempo(s.tiempo_s), `semana del ${diaYMes(s.inicio)}`),
          ...DISCIPLINAS.filter((d) => s[d].sesiones).map((d) => renglon(
            textoTiempo(s[d].tiempo_s),
            `${NOMBRES[d]}, ${textoDistancia({ disciplina: d, ...s[d] })}`,
            d,
          )),
        ];
      },
    };
  });
}

function graficarRitmos(contenedor, sesiones) {
  contenedor.replaceChildren();
  for (const disciplina of DISCIPLINAS) {
    const propias = sesiones.filter((s) => s.disciplina === disciplina)
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id);
    if (!propias.length) continue;
    const bloque = document.createElement("div");
    bloque.className = "ritmo-disciplina";
    const titulo = document.createElement("h3");
    const unidad = { natacion: "min/100 m", bici: "km/h", carrera: "min/km" }[disciplina];
    titulo.textContent = `${NOMBRES[disciplina]} (${unidad})`;
    bloque.append(titulo);
    if (disciplina === "natacion") bloque.append(leyendaDeNado());
    const grafica = document.createElement("div");
    grafica.className = `grafica de-${disciplina}`;
    bloque.append(grafica);
    contenedor.append(bloque);
    graficarRitmo(grafica, disciplina, propias);
  }
}

function leyendaDeNado() {
  const lista = document.createElement("ul");
  lista.className = "leyenda";
  for (const [clase, texto] of [["punto", "Alberca"], ["punto hueco", "Aguas abiertas"]]) {
    const item = document.createElement("li");
    const marca = document.createElement("i");
    marca.className = clase;
    marca.style.setProperty("--color", "var(--natacion)");
    item.append(marca, texto);
    lista.append(item);
  }
  return lista;
}

function graficarRitmo(contenedor, disciplina, sesiones) {
  const alto = 180;
  const esBici = disciplina === "bici";
  const corto = (v) => (esBici ? v.toFixed(1) : textoTiempo(Math.round(v)));
  crearGrafica(contenedor, `Ritmo de ${NOMBRES[disciplina].toLowerCase()} por sesión`, alto, (svg, ancho) => {
    const valores = sesiones.map((s) => s.ritmo);
    const margen = esBici ? 1 : 5;
    const pasos = esBici ? [1, 2, 5, 10, 20] : [5, 10, 15, 30, 60, 120, 300];
    const menor = Math.min(...valores) - margen;
    const mayor = Math.max(...valores) + margen;
    const paso = pasoRedondo(mayor - menor, pasos);
    const desde = Math.floor(menor / paso) * paso;
    const hasta = Math.ceil(mayor / paso) * paso;
    const base = alto - MARGEN.abajo;
    // Más rápido siempre queda arriba: en bici es más km/h; en nado y carrera, menos minutos.
    const y = (v) => {
      const parte = (v - desde) / (hasta - desde);
      return base - (esBici ? parte : 1 - parte) * (base - MARGEN.arriba);
    };
    for (let v = desde; v <= hasta; v += paso) {
      lineaHorizontal(svg, ancho, y(v), esBici ? v : textoTiempo(v));
    }

    const primero = aDia(sesiones[0].fecha);
    const dias = aDia(sesiones.at(-1).fecha) - primero;
    const izquierda = MARGEN.izquierda + 16;
    const util = ancho - MARGEN.derecha - 36 - izquierda; // Espacio para la última etiqueta.
    const radio = util / sesiones.length < 14 ? 4 : 5;
    const xs = sesiones.map((s) => izquierda + (dias ? (aDia(s.fecha) - primero) / dias : 0.5) * util);
    svg.append(pieza("text", { x: xs[0], y: alto - 6, "text-anchor": dias ? "start" : "middle" }, diaYMes(sesiones[0].fecha)));
    if (dias) svg.append(pieza("text", { x: xs.at(-1), y: alto - 6, "text-anchor": "end" }, diaYMes(sesiones.at(-1).fecha)));

    const guia = pieza("line", { class: "guia", y1: MARGEN.arriba, y2: base, visibility: "hidden" });
    svg.append(guia);
    const color = `--color: var(--${disciplina})`;
    // En natación, alberca y aguas abiertas son líneas separadas.
    for (const tipo of new Set(sesiones.map((s) => s.tipo_nado))) {
      const puntos = sesiones.flatMap((s, i) => (s.tipo_nado === tipo ? [`${xs[i]},${y(s.ritmo)}`] : []));
      const points = puntos.join(" ");
      if (esBici) svg.append(pieza("polyline", { class: "contorno", points })); // El amarillo necesita borde en modo claro.
      svg.append(pieza("polyline", { class: "linea", style: color, points }));
    }
    const puntos = sesiones.map((s, i) => pieza("circle", {
      class: s.tipo_nado === "aguas_abiertas" ? "punto hueco" : "punto", style: color, cx: xs[i], cy: y(s.ritmo), r: radio,
    }));
    svg.append(...puntos);
    const ultima = sesiones.length - 1;
    svg.append(pieza("text", {
      class: "valor", x: xs[ultima] + 10, y: y(valores[ultima]) + 4,
    }, corto(valores[ultima])));

    return {
      xs,
      resaltar: (i) => {
        guia.setAttribute("visibility", i === null ? "hidden" : "visible");
        if (i !== null) for (const eje of ["x1", "x2"]) guia.setAttribute(eje, xs[i]);
        puntos.forEach((p, j) => p.setAttribute("r", i === j ? radio + 2 : radio));
      },
      globo: (i) => {
        const s = sesiones[i];
        const mismoDia = sesiones.filter((otra) => otra.fecha === s.fecha);
        return mismoDia.map((otra) => renglon(
          textoRitmo(disciplina, otra.ritmo),
          `${diaYMes(otra.fecha)}, ${textoDistancia(otra)}${otra.tipo_nado ? `, ${NOMBRES[otra.tipo_nado]}` : ""}`,
          disciplina,
        ));
      },
    };
  });
}
