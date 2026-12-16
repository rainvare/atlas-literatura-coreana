/* Atlas de la literatura coreana: vistas, gráficos y lector. Sin dependencias salvo d3 y topojson-client. */
"use strict";

// ---------- Estado, idioma y utilidades ----------
const guardado = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
const estado = { idioma: guardado("idioma") || (navigator.language || "es").slice(0, 2), cache: {} };
if (!TEXTOS[estado.idioma]) estado.idioma = "es";
const t = (k) => (TEXTOS[estado.idioma][k] ?? TEXTOS.es[k] ?? k);
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = (n) => new Intl.NumberFormat(estado.idioma).format(n);
const vista = () => $("#vista");

async function datos(nombre) {
  if (!estado.cache[nombre]) estado.cache[nombre] = fetch("datos/" + nombre).then((r) => { if (!r.ok) throw new Error(nombre); return r.json(); });
  return estado.cache[nombre];
}
const encod = (id) => encodeURIComponent(id);

function tituloObra(o) {
  if (estado.idioma === "ko") return o.titulo;
  return (estado.idioma === "en" ? o.titulo_en : o.titulo_es) || o.titulo;
}
function nombreAutor(a) { return estado.idioma === "ko" ? a.ko : a.es; }
function nombreAutorObra(o) { return estado.idioma === "ko" ? o.autor : o.autor_es; }
function campo(o, base) { return o[base + "_" + estado.idioma] || o[base + "_es"] || o[base] || ""; }
const generoT = (g) => t({ "poesía": "poesia", "narrativa": "narrativa", "ensayo": "ensayo" }[g] || g);
const colorGenero = (g) => `var(--g-${{ "poesía": "poesia", "narrativa": "narrativa", "ensayo": "ensayo" }[g]})`;
const simboloGenero = (g) => ({ "poesía": d3.symbolCircle, "narrativa": d3.symbolSquare, "ensayo": d3.symbolTriangle }[g]);

// En pantallas estrechas el viewBox encoge el texto: este factor lo devuelve a un tamaño legible.
const escalaTexto = (anchoVista, sel) => Math.min(2.4, Math.max(1, anchoVista / ($(sel)?.clientWidth || anchoVista)));

function tooltip(html, ev) {
  const tt = $("#tooltip");
  if (!html) { tt.hidden = true; return; }
  tt.innerHTML = html; tt.hidden = false;
  const x = Math.min(ev.clientX + 14, innerWidth - tt.offsetWidth - 8), y = Math.min(ev.clientY + 14, innerHeight - tt.offsetHeight - 8);
  tt.style.left = x + "px"; tt.style.top = y + "px";
}

function aplicarIdioma() {
  document.documentElement.lang = estado.idioma;
  document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll("[data-idioma]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.idioma === estado.idioma));
  document.title = t("titulo");
}

function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  guardado("tema", tema);
}

// ---------- Enrutado ----------
const VISTAS = { inicio, mapa, tiempo, red, estilo, traducciones, leer, buscar };
async function enrutar() {
  const [nombre, ...resto] = (location.hash.slice(1) || "inicio").split("/");
  const [base, query] = nombre.split("?");
  const f = VISTAS[base] || inicio;
  document.querySelectorAll("#pestanas a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#" + (VISTAS[base] ? base : "inicio") ? "page" : "false"));
  tooltip(null);
  $("#chat").hidden = true;
  const params = new URLSearchParams(query || "");
  try { await f(decodeURIComponent(resto.join("/")), params); }
  catch (e) { console.error(e); vista().innerHTML = `<p class="aviso">Error: ${esc(e.message)}</p>`; }
}

// ---------- Inicio ----------
async function inicio() {
  const [res, obras] = await Promise.all([datos("resumen.json"), datos("obras.json")]);
  const destacadas = ["sowol-진달래꽃", "dongju-서시", "hyoseok-메밀꽃_필_무렵", "jingeon-운수_좋은_날", "sang-날개", "yongun-님의_침묵"]
    .map((id) => obras.find((o) => o.id === id)).filter(Boolean);
  vista().innerHTML = `
    <section class="hero">
      <div>
        <h1>${esc(t("hero_t"))}</h1>
        <p>${esc(t("hero_p"))}</p>
        <div class="botones">
          <a class="boton principal" href="#leer/sowol-진달래꽃">${esc(t("empezar_leer"))}</a>
          <a class="boton" href="#mapa">${esc(t("ver_mapa"))}</a>
        </div>
      </div>
      <blockquote class="poema" lang="ko">죽는 날까지 하늘을 우러러<br>한 점 부끄럼이 없기를,
        <small>윤동주, 「서시」 (1941)</small></blockquote>
    </section>
    <div class="cifras">
      <div class="cifra"><b>${nf(res.obras)}</b><span>${esc(t("obras"))}</span></div>
      <div class="cifra"><b>${nf(res.autores)}</b><span>${esc(t("autores"))}</span></div>
      <div class="cifra"><b>${nf(res.palabras)}</b><span>${esc(t("palabras"))}</span></div>
      <div class="cifra"><b>${nf(res.lugares)}</b><span>${esc(t("lugares"))}</span></div>
      <div class="cifra"><b>${nf(res.lemas)}</b><span>${esc(t("lemas"))}</span></div>
    </div>
    <div class="columnas">
      <section><h2>${esc(t("destacadas"))}</h2><div class="tarjetas">${destacadas.map(tarjeta).join("")}</div></section>
      <section><h2>${esc(t("metodo_t"))}</h2><ul class="metodo">${t("metodo").map((m) => `<li>${esc(m)}</li>`).join("")}</ul></section>
    </div>`;
}
function tarjeta(o) {
  return `<a class="tarjeta" href="#leer/${encod(o.id)}"><div class="ko" lang="ko">${esc(o.titulo)}</div>
    <div>${estado.idioma === "ko" ? "" : esc(tituloObra(o))}</div>
    <div class="meta">${esc(nombreAutorObra(o))} · ${o.anio} · <span class="chip"><i style="background:${colorGenero(o.genero)}"></i>${esc(generoT(o.genero))}</span></div></a>`;
}

// ---------- Mapa ----------
let mundo;
async function mapa() {
  vista().innerHTML = `<h2>${esc(t("mapa_t"))}</h2><p class="intro">${esc(t("mapa_p"))}</p>
    <div class="lienzo"><div class="figura" id="fig-mapa">
      <div class="controles"><button data-z="todo">${esc(t("zoom_todo"))}</button><button data-z="seul">${esc(t("zoom_seul"))}</button><button data-z="pyong">${esc(t("zoom_pyong"))}</button></div>
    </div><aside class="detalle" id="det-mapa"><p class="vacio">${esc(t("mapa_p"))}</p></aside></div>
    <div class="leyenda"><span><svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="var(--lugar)"/></svg>${esc(t("lugar"))}</span>
      <span><svg width="14" height="14"><rect x="2" y="2" width="10" height="10" fill="var(--nac)"/></svg>${esc(t("nacimiento"))}</span></div>`;
  mundo = mundo || await fetch("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json").then((r) => r.json()).catch(() => null);
  const [lugares, autores, obras] = await Promise.all([datos("lugares.json"), datos("autores.json"), datos("obras.json")]);
  const W = 900, H = 720;
  const marco = { type: "MultiPoint", coordinates: [[119, 30.5], [141.5, 44.5]] };
  const proy = d3.geoMercator().fitExtent([[10, 10], [W - 10, H - 10]], marco);
  const camino = d3.geoPath(proy);
  const svg = d3.select("#fig-mapa").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", t("mapa_t"));
  svg.append("rect").attr("width", W).attr("height", H).attr("fill", "var(--mar)");
  const g = svg.append("g");
  if (mundo) g.append("path").attr("class", "tierra").attr("d", camino(topojson.feature(mundo, mundo.objects.countries)));
  const total = (l) => d3.sum(Object.values(l.menciones));
  const r = d3.scaleSqrt().domain([1, d3.max(lugares, total)]).range([3.5, 16]);
  const capaL = g.append("g"), capaA = g.append("g"), capaT = g.append("g");
  const nodosL = capaL.selectAll("circle").data(lugares.sort((a, b) => total(b) - total(a))).join("circle")
    .attr("class", "marca-dato").attr("fill", "var(--lugar)").attr("fill-opacity", .85)
    .attr("cx", (d) => proy([d.lon, d.lat])[0]).attr("cy", (d) => proy([d.lon, d.lat])[1]).attr("r", (d) => r(total(d)))
    .on("mousemove", (ev, d) => tooltip(`<b>${esc(d.ko)}</b> ${esc(estado.idioma === "en" ? d.en : d.es)}<br>${total(d)} ${esc(t("menciones"))}`, ev))
    .on("mouseleave", () => tooltip(null)).on("click", (ev, d) => detalleLugar(d, obras));
  const porLugar = d3.group(autores, (a) => a.coord.join());
  const nodosA = capaA.selectAll("rect").data([...porLugar.values()]).join("rect")
    .attr("class", "marca-dato").attr("fill", "var(--nac)")
    .on("mousemove", (ev, d) => tooltip(`<b>${esc(t("nacimiento"))}</b><br>${d.map((a) => esc(nombreAutor(a))).join(", ")} · ${esc(d[0].nac_lugar)}`, ev))
    .on("mouseleave", () => tooltip(null)).on("click", (ev, d) => detalleNacimiento(d, obras));
  const etiquetas = capaT.selectAll("text").data(lugares).join("text").attr("class", "etiqueta")
    .text((d) => estado.idioma === "ko" ? d.ko : (estado.idioma === "en" ? d.en : d.es));
  const fe = escalaTexto(W, "#fig-mapa");
  function dibujar(k) {
    nodosL.attr("r", (d) => r(total(d)) / Math.sqrt(k)).attr("stroke-width", 2 / k);
    nodosA.each(function (d) {
      const [x, y] = proy([d[0].coord[1], d[0].coord[0]]), s = 9 / Math.sqrt(k);
      d3.select(this).attr("x", x - s / 2).attr("y", y - s / 2).attr("width", s).attr("height", s).attr("stroke-width", 2 / k);
    });
    // Etiquetas: solo las que no chocan, empezando por los lugares más nombrados.
    const puestas = [];
    etiquetas.style("font-size", 11 * fe / k + "px").style("stroke-width", 3 * fe / k + "px").attr("display", null).each(function (d) {
      const [x, y] = proy([d.lon, d.lat]), dx = (r(total(d)) / Math.sqrt(k)) + 3 / k;
      const caja = [x + dx, y - 6 * fe / k, x + dx + this.getComputedTextLength(), y + 6 * fe / k];
      const choca = puestas.some((p) => !(caja[2] < p[0] || caja[0] > p[2] || caja[3] < p[1] || caja[1] > p[3]));
      d3.select(this).attr("x", x + dx).attr("y", y + 4 / k).attr("display", choca ? "none" : null);
      if (!choca) puestas.push(caja);
    });
  }
  const zoom = d3.zoom().scaleExtent([1, 60]).on("zoom", (ev) => { g.attr("transform", ev.transform); dibujar(ev.transform.k); });
  svg.call(zoom);
  dibujar(1);
  if (fe > 1.4) { const [x0, y0] = proy([127.4, 37.6]); svg.call(zoom.transform, d3.zoomIdentity.translate(W / 2, H / 2).scale(2.6).translate(-x0, -y0)); }
  const ir = (lon, lat, k) => { const [x, y] = proy([lon, lat]); svg.transition().duration(700).call(zoom.transform, d3.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-x, -y)); };
  document.querySelectorAll("#fig-mapa [data-z]").forEach((b) => b.onclick = () => {
    if (b.dataset.z === "seul") ir(126.98, 37.565, 22); else if (b.dataset.z === "pyong") ir(125.755, 39.03, 30); else svg.transition().duration(700).call(zoom.transform, d3.zoomIdentity);
  });
}
async function detalleLugar(l, obras) {
  const textos = await datos("textos.json");
  const filas = Object.entries(l.menciones).sort((a, b) => b[1] - a[1]).map(([id, n]) => {
    const o = obras.find((x) => x.id === id);
    const k = textos[id].findIndex((ln) => ln.includes(l.ko));
    const ln = textos[id][k] || "";
    const i = ln.indexOf(l.ko);
    const kw = esc(ln.slice(Math.max(0, i - 28), i)) + "<mark>" + esc(l.ko) + "</mark>" + esc(ln.slice(i + l.ko.length, i + l.ko.length + 28));
    return `<li><a href="#leer/${encod(id)}?l=${k}">${esc(o.titulo)}</a> · ${esc(nombreAutorObra(o))} · ${n}×<div class="kwic" lang="ko">…${kw}…</div></li>`;
  });
  $("#det-mapa").innerHTML = `<h3><span lang="ko">${esc(l.ko)}</span> · ${esc(estado.idioma === "en" ? l.en : l.es)}</h3>
    <div class="meta">${esc(l.tipo)} ${l.wikidata ? `· <a href="https://www.wikidata.org/wiki/${l.wikidata}" target="_blank" rel="noopener">Wikidata</a>` : ""}</div>
    <h4>${esc(t("en_obras"))}</h4><ul class="lista-obras">${filas.join("")}</ul>`;
}
function detalleNacimiento(grupo, obras) {
  $("#det-mapa").innerHTML = grupo.map((a) => `<h3>${esc(nombreAutor(a))} <small lang="ko">${esc(a.ko)}</small></h3>
    <div class="meta">${esc(t("nacio_aqui"))}: ${esc(a.nac_lugar)} (${esc(a.nac_lugar_ko)}) · ${a.nac}–${a.muerte}</div>
    <p>${esc(campo(a, "nota"))}</p>
    <ul class="lista-obras">${a.obras.map((id) => { const o = obras.find((x) => x.id === id); return `<li><a href="#leer/${encod(id)}">${esc(o.titulo)}</a> · ${esc(tituloObra(o))} (${o.anio})</li>`; }).join("")}</ul>`).join("");
}

// ---------- Línea de tiempo ----------
async function tiempo() {
  vista().innerHTML = `<h2>${esc(t("tiempo_t"))}</h2><p class="intro">${esc(t("tiempo_p"))}</p>
    <div class="figura ancha" id="fig-tiempo"></div>${leyendaGeneros()}`;
  const [obras, autores, periodos] = await Promise.all([datos("obras.json"), datos("autores.json"), datos("periodos.json")]);
  const W = 1000, M = { l: 120, r: 20, t: 44 }, altoObras = 190, fila = 26, H = M.t + altoObras + 40 + autores.length * fila + 30;
  const x = d3.scaleLinear().domain([1876, 1952]).range([M.l, W - M.r]);
  const svg = d3.select("#fig-tiempo").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", t("tiempo_t"));
  periodos.forEach((p, i) => {
    const x0 = x(Math.max(p.desde, 1876)), x1 = x(Math.min(p.hasta, 1952));
    svg.append("rect").attr("class", "banda").attr("x", x0).attr("y", M.t - 18).attr("width", x1 - x0).attr("height", H - M.t).attr("opacity", i % 2 ? .45 : .9);
    svg.append("text").attr("class", "banda-t").attr("x", x0 + 4).attr("y", M.t - 5 + (i % 2) * 14).text(estado.idioma === "ko" ? p.ko : estado.idioma === "en" ? p.en : p.es)
      .append("title").text(campo(p, "nota"));
  });
  svg.append("g").attr("class", "eje").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).tickFormat(d3.format("d")).ticks(15));
  // Obras apiladas por año.
  const porAnio = d3.group(obras, (o) => o.anio), s = 13;
  const base = M.t + altoObras;
  const marcas = [];
  for (const [anio, lista] of porAnio) lista.sort((a, b) => d3.ascending(a.genero, b.genero)).forEach((o, k) => marcas.push({ o, cx: x(anio), cy: base - 8 - k * s }));
  svg.append("g").selectAll("path").data(marcas).join("path").attr("class", "marca-dato")
    .attr("transform", (d) => `translate(${d.cx},${d.cy})`).attr("d", (d) => d3.symbol(simboloGenero(d.o.genero), 90)()).attr("fill", (d) => colorGenero(d.o.genero))
    .on("mousemove", (ev, d) => tooltip(`<b lang="ko">${esc(d.o.titulo)}</b> ${esc(estado.idioma === "ko" ? "" : tituloObra(d.o))}<br>${esc(nombreAutorObra(d.o))} · ${d.o.anio} · ${esc(generoT(d.o.genero))}`, ev))
    .on("mouseleave", () => tooltip(null)).on("click", (ev, d) => { location.hash = "leer/" + encod(d.o.id); });
  svg.append("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", base).attr("y2", base).attr("stroke", "var(--linea)");
  // Vidas.
  const orden = [...autores].sort((a, b) => a.nac - b.nac);
  orden.forEach((a, i) => {
    const y = base + 40 + i * fila;
    svg.append("text").attr("class", "etiqueta sec").attr("x", M.l - 8).attr("y", y + 4).attr("text-anchor", "end").text(nombreAutor(a));
    svg.append("line").attr("class", "vida").attr("x1", x(a.nac)).attr("x2", x(a.muerte)).attr("y1", y).attr("y2", y)
      .on("mousemove", (ev) => tooltip(`<b>${esc(nombreAutor(a))}</b> ${a.nac}–${a.muerte}<br>${esc(campo(a, "nota"))}`, ev)).on("mouseleave", () => tooltip(null));
    a.obras.forEach((id) => { const o = obras.find((z) => z.id === id); svg.append("circle").attr("cx", x(o.anio)).attr("cy", y).attr("r", 3.5).attr("fill", colorGenero(o.genero)); });
  });
  alFinal("#fig-tiempo");
}
function alFinal(sel) { const el = $(sel); if (el) el.scrollLeft = el.scrollWidth; }
function leyendaGeneros() {
  const s = (g) => `<svg width="14" height="14"><path transform="translate(7,7)" d="${d3.symbol(simboloGenero(g), 70)()}" fill="${colorGenero(g)}"/></svg>`;
  return `<div class="leyenda">${["poesía", "narrativa", "ensayo"].map((g) => `<span>${s(g)}${esc(generoT(g))}</span>`).join("")}</div>`;
}

// ---------- Red ----------
async function red() {
  vista().innerHTML = `<h2>${esc(t("red_t"))}</h2><p class="intro">${esc(t("red_p"))}</p>
    <div class="lienzo"><div class="figura ancha" id="fig-red"></div><aside class="detalle" id="det-red"><p class="vacio">${esc(t("red_p"))}</p></aside></div>`;
  const [r, autores, obras] = await Promise.all([datos("red.json"), datos("autores.json"), datos("obras.json")]);
  const nodos = r.nodos.map((n) => ({ ...n })), aristas = r.aristas.map((a) => ({ source: a.a, target: a.b }));
  const W = 900, H = 620;
  const svg = d3.select("#fig-red").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", t("red_t"));
  const sim = d3.forceSimulation(nodos).force("link", d3.forceLink(aristas).id((d) => d.id).distance(85))
    .force("charge", d3.forceManyBody().strength(-420)).force("center", d3.forceCenter(W / 2, H / 2))
    .force("collide", d3.forceCollide(38)).force("x", d3.forceX(W / 2).strength(.07)).force("y", d3.forceY(H / 2).strength(.1)).stop();
  for (let i = 0; i < 400; i++) sim.tick();
  nodos.forEach((n) => { n.x = Math.max(90, Math.min(W - 90, n.x)); n.y = Math.max(24, Math.min(H - 34, n.y)); });
  svg.append("g").selectAll("line").data(aristas).join("line").attr("class", "arista")
    .attr("x1", (d) => d.source.x).attr("y1", (d) => d.source.y).attr("x2", (d) => d.target.x).attr("y2", (d) => d.target.y);
  const color = (n) => n.tipo === "autor" ? "var(--tinta)" : n.tipo === "escuela" ? "var(--acento)" : "var(--sello)";
  const forma = (n) => n.tipo === "autor" ? d3.symbolCircle : n.tipo === "escuela" ? d3.symbolDiamond : d3.symbolSquare;
  const nodo = svg.append("g").selectAll("g").data(nodos).join("g").attr("transform", (d) => `translate(${d.x},${d.y})`).style("cursor", "pointer")
    .on("click", (ev, d) => detalleRed(d, r, autores, obras));
  nodo.append("path").attr("class", "marca-dato").attr("d", (d) => d3.symbol(forma(d), d.tipo === "autor" ? 260 : 200)()).attr("fill", color);
  nodo.append("text").attr("class", "etiqueta").attr("y", 24).attr("text-anchor", "middle")
    .text((d) => estado.idioma === "ko" ? d.ko : estado.idioma === "en" && d.tipo !== "autor" ? d.en : d.es);
  $("#fig-red").insertAdjacentHTML("beforeend", `<div class="leyenda" style="padding:0 .8rem .6rem">
    <span><svg width="14" height="14"><circle cx="7" cy="7" r="6" fill="var(--tinta)"/></svg>${esc(t("autores"))}</span>
    <span><svg width="14" height="14"><rect x="1" y="1" width="12" height="12" fill="var(--sello)"/></svg>${esc(t("red_grupos"))}</span>
    <span><svg width="14" height="14"><path d="M7 0L14 7L7 14L0 7Z" fill="var(--acento)"/></svg>${esc(t("red_escuelas"))}</span></div>`);
}
function detalleRed(n, r, autores, obras) {
  const vecinos = r.aristas.filter((a) => a.a === n.id || a.b === n.id).map((a) => (a.a === n.id ? a.b : a.a));
  const nombre = (id) => { const x = r.nodos.find((z) => z.id === id); return estado.idioma === "ko" ? x.ko : estado.idioma === "en" ? x.en : x.es; };
  if (n.tipo === "autor") {
    const a = autores.find((z) => z.ko === n.id);
    $("#det-red").innerHTML = `<h3>${esc(nombreAutor(a))} <small lang="ko">${esc(a.ko)}</small></h3><div class="meta">${a.nac}–${a.muerte}</div>
      <p>${esc(campo(a, "nota"))}</p><p>${vecinos.map((v) => esc(nombre(v))).join(" · ")}</p>
      <ul class="lista-obras">${a.obras.map((id) => { const o = obras.find((x) => x.id === id); return `<li><a href="#leer/${encod(id)}">${esc(o.titulo)}</a> · ${esc(tituloObra(o))}</li>`; }).join("")}</ul>`;
  } else {
    $("#det-red").innerHTML = `<div class="nota-ed">${esc(t("nota_ed"))}</div><h3>${esc(nombre(n.id))} <small lang="ko">${esc(n.ko)}</small></h3>
      ${n.anio ? `<div class="meta">${n.anio}</div>` : ""}<p>${esc(campo(n, "nota"))}</p><p>${vecinos.map((v) => esc(nombre(v))).join(" · ")}</p>`;
  }
}

// ---------- Estilo ----------
async function estilo() {
  vista().innerHTML = `<h2>${esc(t("estilo_t"))}</h2><p class="intro">${esc(t("estilo_p"))}</p>
    <div class="lienzo"><div><div class="figura" id="fig-estilo"></div>${leyendaGeneros()}</div><aside class="detalle" id="det-estilo"><p class="vacio">${esc(t("estilo_p"))}</p></aside></div>
    <h3>${esc(t("tabla"))}</h3><div class="tabla-env" id="tabla-estilo"></div>`;
  const obras = await datos("obras.json");
  const W = 900, H = 600, M = 40;
  const x = d3.scaleLinear().domain(d3.extent(obras, (o) => o.estilo[0])).nice().range([M, W - M]);
  const y = d3.scaleLinear().domain(d3.extent(obras, (o) => o.estilo[1])).nice().range([H - M, M]);
  const svg = d3.select("#fig-estilo").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", t("estilo_t"));
  svg.append("g").attr("class", "rejilla").selectAll("line").data(x.ticks(8)).join("line").attr("x1", x).attr("x2", x).attr("y1", M).attr("y2", H - M);
  svg.append("g").attr("class", "eje").attr("transform", `translate(0,${H - M})`).call(d3.axisBottom(x).ticks(8).tickSize(0)).call((g) => g.select(".domain").remove());
  svg.append("text").attr("class", "banda-t").attr("x", W - M).attr("y", H - 8).attr("text-anchor", "end").text(t("eje_x"));
  svg.append("text").attr("class", "banda-t").attr("x", M).attr("y", M - 12).text(t("eje_y"));
  const pts = svg.append("g").selectAll("path").data(obras).join("path").attr("class", "marca-dato")
    .attr("transform", (o) => `translate(${x(o.estilo[0])},${y(o.estilo[1])})`).attr("d", (o) => d3.symbol(simboloGenero(o.genero), 110)()).attr("fill", (o) => colorGenero(o.genero))
    .on("mousemove", (ev, o) => tooltip(`<b lang="ko">${esc(o.titulo)}</b> ${esc(estado.idioma === "ko" ? "" : tituloObra(o))}<br>${esc(nombreAutorObra(o))} · ${o.anio}`, ev))
    .on("mouseleave", () => tooltip(null)).on("click", function (ev, o) { pts.classed("activa", false); d3.select(this).classed("activa", true); detalleEstilo(o); });
  const puestas = [], fe = escalaTexto(W, "#fig-estilo");
  svg.append("g").selectAll("text").data(obras).join("text").attr("class", "etiqueta").attr("lang", "ko").text((o) => o.titulo).style("font-size", 11 * fe + "px")
    .attr("x", (o) => x(o.estilo[0]) + 8).attr("y", (o) => y(o.estilo[1]) + 4)
    .each(function (o) {
      const b = this.getBBox(), caja = [b.x, b.y, b.x + b.width, b.y + b.height];
      const choca = puestas.some((p) => !(caja[2] < p[0] || caja[0] > p[2] || caja[3] < p[1] || caja[1] > p[3]));
      if (choca) d3.select(this).attr("display", "none"); else puestas.push(caja);
    });
  tablaEstilo(obras);
}
function detalleEstilo(o) {
  const s = o.stats;
  $("#det-estilo").innerHTML = `<h3 lang="ko">${esc(o.titulo)}</h3><div>${esc(estado.idioma === "ko" ? "" : tituloObra(o))}</div>
    <div class="meta">${esc(nombreAutorObra(o))} · ${o.anio} · ${esc(generoT(o.genero))}</div>
    <table><tr><td>${esc(t("col_pal"))}</td><td class="num">${nf(s.palabras)}</td></tr><tr><td>${esc(t("col_pxf"))}</td><td class="num">${s.palabras_por_frase}</td></tr>
    <tr><td>${esc(t("col_div"))}</td><td class="num">${s.diversidad}</td></tr><tr><td>${esc(t("col_hanja"))}</td><td class="num">${s.hanja_pct}</td></tr>
    <tr><td>${esc(t("col_dial"))}</td><td class="num">${s.dialogo_pct}</td></tr></table>
    <h4>${esc(t("distintivas"))}</h4><p lang="ko">${o.distintivas.map((w) => `<a href="#buscar?q=${encod(w)}">${esc(w)}</a>`).join(" · ")}</p>
    <a class="boton" href="#leer/${encod(o.id)}">${esc(t("nav_leer"))}</a>`;
}
function tablaEstilo(obras) {
  const cols = [["titulo", "col_obra"], ["palabras", "col_pal"], ["palabras_por_frase", "col_pxf"], ["diversidad", "col_div"], ["hanja_pct", "col_hanja"], ["dialogo_pct", "col_dial"]];
  let orden = "palabras", asc = false;
  const pintar = () => {
    const filas = [...obras].sort((a, b) => { const va = orden === "titulo" ? a.titulo : a.stats[orden], vb = orden === "titulo" ? b.titulo : b.stats[orden]; return (asc ? 1 : -1) * d3.ascending(va, vb); });
    $("#tabla-estilo").innerHTML = `<table><thead><tr>${cols.map(([k, l]) => `<th data-k="${k}" class="${k === "titulo" ? "" : "num"}">${esc(t(l))}${k === orden ? (asc ? " ↑" : " ↓") : ""}</th>`).join("")}</tr></thead>
      <tbody>${filas.map((o) => `<tr><td><a href="#leer/${encod(o.id)}" lang="ko">${esc(o.titulo)}</a> <small>${esc(nombreAutorObra(o))}</small></td>${cols.slice(1).map(([k]) => `<td class="num">${k === "palabras" ? nf(o.stats[k]) : o.stats[k]}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    document.querySelectorAll("#tabla-estilo th").forEach((th) => th.onclick = () => { if (orden === th.dataset.k) asc = !asc; else { orden = th.dataset.k; asc = orden === "titulo"; } pintar(); });
  };
  pintar();
}

// ---------- Traducciones al español ----------
const PAISES = {
  "Spain": ["España", 40.4, -3.7], "España": ["España", 40.4, -3.7], "Mexico": ["México", 19.4, -99.1], "México": ["México", 19.4, -99.1],
  "Argentina": ["Argentina", -34.6, -58.4], "Chile": ["Chile", -33.45, -70.66], "Colombia": ["Colombia", 4.71, -74.07], "Peru": ["Perú", -12.05, -77.04],
  "Perú": ["Perú", -12.05, -77.04], "Venezuela": ["Venezuela", 10.48, -66.9], "Uruguay": ["Uruguay", -34.9, -56.16], "Cuba": ["Cuba", 23.11, -82.37],
  "Ecuador": ["Ecuador", -0.18, -78.47], "Bolivia": ["Bolivia", -16.5, -68.15], "Paraguay": ["Paraguay", -25.26, -57.58], "Costa Rica": ["Costa Rica", 9.93, -84.08],
  "Guatemala": ["Guatemala", 14.63, -90.51], "Dominican Republic": ["Rep. Dominicana", 18.49, -69.93], "Puerto Rico": ["Puerto Rico", 18.47, -66.1],
  "USA": ["Estados Unidos", 38.9, -77.0], "United States": ["Estados Unidos", 38.9, -77.0], "Korea": ["Corea", 37.56, 126.98], "South Korea": ["Corea", 37.56, 126.98],
};
async function traducciones() {
  const d = await datos("traducciones_es.json");
  if (d.pendiente || !d.registros?.length) {
    vista().innerHTML = `<h2>${esc(t("trad_t"))}</h2><p class="intro">${esc(t("trad_p"))}</p>
      <p class="aviso">${esc(t("trad_pend"))}</p><pre class="aviso">python -m atlas.traducciones_lti\npython -m atlas.construir</pre>`;
    return;
  }
  const regs = d.registros;
  vista().innerHTML = `<h2>${esc(t("trad_t"))}</h2><p class="intro">${esc(t("trad_p"))}</p>
    <div class="cifras"><div class="cifra"><b>${nf(regs.length)}</b><span>${esc(t("titulos"))}</span></div>
      <div class="cifra"><b>${nf(new Set(regs.map((r) => r.publisher).filter(Boolean)).size)}</b><span>${esc(t("editoriales"))}</span></div>
      <div class="cifra"><b>${nf(new Set(regs.flatMap((r) => String(r.translator || "").split(/[,;\/]| y | and /).map((s) => s.trim())).filter(Boolean)).size)}</b><span>${esc(t("traductores"))}</span></div></div>
    <div class="columnas"><section><h3>${esc(t("por_pais"))}</h3><div class="figura" id="fig-paises"></div></section>
      <section><h3>${esc(t("por_anio"))}</h3><div class="figura" id="fig-anios"></div></section></div>
    <h3>${esc(t("editoriales"))}</h3><div class="figura" id="fig-edit"></div>
    <h3>${esc(t("titulos"))}</h3><div class="buscador"><input id="filtro" placeholder="${esc(t("filtrar"))}"></div><div class="tabla-env" id="tabla-trad"></div>
    <p class="pie">${esc(d.fuente || "")} · ${esc(d.licencia || "")} · ${esc(d.descargado || "")}</p>`;
  graficoPaises(regs); graficoAnios(regs); graficoEditoriales(regs);
  const pintar = () => {
    const q = $("#filtro").value.toLowerCase();
    const f = regs.filter((r) => !q || [r.title, r.originalTitle, r.author, r.authorKor, r.translator, r.publisher].join(" ").toLowerCase().includes(q));
    $("#tabla-trad").innerHTML = `<table><thead><tr><th>${esc(t("col_obra"))}</th><th>${esc(t("autores"))}</th><th>${esc(t("traductores"))}</th><th>${esc(t("editoriales"))}</th><th class="num">${esc(t("anio"))}</th></tr></thead>
      <tbody>${f.slice(0, 400).map((r) => `<tr><td>${esc(r.title)}<br><small lang="ko">${esc(r.originalTitle)}</small></td><td>${esc(r.author)}<br><small lang="ko">${esc(r.authorKor)}</small></td><td>${esc(r.translator)}</td><td>${esc(r.publisher)}<br><small>${esc(r.country)}</small></td><td class="num">${esc(r.publishedYear)}</td></tr>`).join("")}</tbody></table>`;
  };
  $("#filtro").oninput = pintar; pintar();
}
function graficoAnios(regs) {
  const c = d3.rollups(regs.filter((r) => +r.publishedYear > 1900), (v) => v.length, (r) => +r.publishedYear).sort((a, b) => a[0] - b[0]);
  const W = 520, H = 240, M = { l: 32, r: 10, t: 10, b: 26 };
  const x = d3.scaleBand().domain(d3.range(d3.min(c, (d) => d[0]), d3.max(c, (d) => d[0]) + 1)).range([M.l, W - M.r]).padding(.15);
  const y = d3.scaleLinear().domain([0, d3.max(c, (d) => d[1])]).nice().range([H - M.b, M.t]);
  const svg = d3.select("#fig-anios").append("svg").attr("viewBox", `0 0 ${W} ${H}`);
  svg.append("g").attr("class", "eje").attr("transform", `translate(0,${H - M.b})`).call(d3.axisBottom(x).tickValues(x.domain().filter((v) => v % 5 === 0)));
  svg.append("g").attr("class", "eje").attr("transform", `translate(${M.l},0)`).call(d3.axisLeft(y).ticks(4));
  svg.append("g").selectAll("rect").data(c).join("rect").attr("x", (d) => x(d[0])).attr("width", x.bandwidth()).attr("y", (d) => y(d[1])).attr("height", (d) => y(0) - y(d[1]))
    .attr("rx", 2).attr("fill", "var(--acento)").on("mousemove", (ev, d) => tooltip(`<b>${d[0]}</b> · ${d[1]} ${esc(t("titulos"))}`, ev)).on("mouseleave", () => tooltip(null));
}
function graficoEditoriales(regs) {
  const c = d3.rollups(regs.filter((r) => r.publisher), (v) => v.length, (r) => r.publisher).sort((a, b) => b[1] - a[1]).slice(0, 15);
  const W = 900, fila = 22, H = c.length * fila + 20, M = 240;
  const x = d3.scaleLinear().domain([0, d3.max(c, (d) => d[1])]).range([M, W - 40]);
  const svg = d3.select("#fig-edit").append("svg").attr("viewBox", `0 0 ${W} ${H}`);
  c.forEach(([p, n], i) => {
    const y = 10 + i * fila;
    svg.append("text").attr("class", "etiqueta sec").attr("x", M - 8).attr("y", y + 13).attr("text-anchor", "end").text(p.length > 36 ? p.slice(0, 35) + "…" : p);
    svg.append("rect").attr("x", M).attr("y", y + 3).attr("height", fila - 8).attr("width", x(n) - M).attr("rx", 3).attr("fill", "var(--sello)");
    svg.append("text").attr("class", "etiqueta").attr("x", x(n) + 5).attr("y", y + 13).text(n);
  });
}
function graficoPaises(regs) {
  const porPais = d3.rollups(regs, (v) => ({ titulos: v.length, editoriales: new Set(v.map((r) => r.publisher)).size }), (r) => r.country || "?");
  const pts = porPais.map(([p, v]) => ({ p, v, info: PAISES[p] })).filter((d) => d.info && d.info[2] < 0);
  const W = 520, H = 360;
  const proy = d3.geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: "MultiPoint", coordinates: [[-118, 33], [-35, -56], [5, 45]] });
  const svg = d3.select("#fig-paises").append("svg").attr("viewBox", `0 0 ${W} ${H}`);
  if (mundo) svg.append("path").attr("class", "tierra").attr("d", d3.geoPath(proy)(topojson.feature(mundo, mundo.objects.countries)));
  const r = d3.scaleSqrt().domain([0, d3.max(pts, (d) => d.v.editoriales) || 1]).range([0, 22]);
  svg.selectAll("circle").data(pts).join("circle").attr("class", "marca-dato").attr("fill", "var(--sello)").attr("fill-opacity", .85)
    .attr("cx", (d) => proy([d.info[2], d.info[1]])[0]).attr("cy", (d) => proy([d.info[2], d.info[1]])[1]).attr("r", (d) => r(d.v.editoriales))
    .on("mousemove", (ev, d) => tooltip(`<b>${esc(d.info[0])}</b><br>${d.v.editoriales} ${esc(t("editoriales"))} · ${d.v.titulos} ${esc(t("titulos"))}`, ev)).on("mouseleave", () => tooltip(null));
  svg.selectAll("text").data(pts).join("text").attr("class", "etiqueta").attr("x", (d) => proy([d.info[2], d.info[1]])[0] + r(d.v.editoriales) + 3).attr("y", (d) => proy([d.info[2], d.info[1]])[1] + 4).text((d) => d.info[0]);
  if (!mundo) fetch("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json").then((x) => x.json()).then((m) => { mundo = m; });
}

// ---------- Lector ----------
async function leer(id, params) {
  const obras = await datos("obras.json");
  const filtro = estado.filtroGenero || "";
  const lista = obras.filter((o) => !filtro || o.genero === filtro);
  const porAutor = d3.groups(lista, (o) => o.autor);
  vista().innerHTML = `<div class="lector"><nav class="indice" aria-label="${esc(t("elegir"))}">
      <select id="filtro-genero" aria-label="${esc(t("genero"))}"><option value="">${esc(t("genero"))}: ${esc(t("todos"))}</option>${["poesía", "narrativa", "ensayo"].map((g) => `<option value="${g}" ${g === filtro ? "selected" : ""}>${esc(generoT(g))}</option>`).join("")}</select>
      <details id="lista-obras" ${!id || innerWidth > 900 ? "open" : ""}><summary>${esc(t("obras"))} (${lista.length})</summary><ul>${porAutor.map(([a, os]) => `<li class="autor-g">${esc(estado.idioma === "ko" ? a : os[0].autor_es)}</li>${os.map((o) => `<li><a href="#leer/${encod(o.id)}" ${o.id === id ? 'aria-current="true"' : ""}><span lang="ko">${esc(o.titulo)}</span>${estado.idioma === "ko" ? "" : ` <small>${esc(tituloObra(o))}</small>`}</a></li>`).join("")}`).join("")}</ul></details>
    </nav><article id="obra"><h2>${esc(t("elegir"))}</h2></article></div>`;
  $("#filtro-genero").onchange = (e) => { estado.filtroGenero = e.target.value; leer(id, params); };
  if (!id) { $("#obra").innerHTML = `<h2>${esc(t("elegir"))}</h2><div class="tarjetas">${obras.slice(0, 12).map(tarjeta).join("")}</div>`; return; }
  const meta = obras.find((o) => o.id === id);
  if (!meta) return;
  const o = await datos("obra/" + id + ".json");
  if (estado.obraActual?.meta.id !== id) chat.historial = [];
  estado.obraActual = { meta, o };
  const tieneTrad = Object.keys(o.traduccion).length > 0;
  const pref = (k, def) => { const v = guardado("lector_" + k); return v === null ? def : v === "1"; };
  const op = { paralelo: tieneTrad && pref("paralelo", true), notas: pref("notas", true), original: false };
  $("#obra").innerHTML = `<header class="ficha"><h1 lang="ko">${esc(meta.titulo)}</h1>
      <div class="sub">${estado.idioma === "ko" ? "" : esc(tituloObra(meta)) + " · "}${esc(nombreAutorObra(meta))} · ${meta.anio}</div>
      <div class="meta"><span>${esc(t("genero"))}: ${esc(generoT(meta.genero))}</span><span>${esc(t("col_pal"))}: ${nf(meta.stats.palabras)}</span>
        <span>${esc(t("fuente"))}: <a href="${esc(meta.fuente)}" target="_blank" rel="noopener">Wikisource</a></span><span>${esc(t("licencia"))}: ${esc(t("dominio_publico"))}</span></div></header>
    <div class="barra">
      ${tieneTrad ? `<label class="interruptor"><input type="checkbox" id="op-paralelo" ${op.paralelo ? "checked" : ""}>${esc(t("paralelo"))}</label>` : ""}
      ${o.notas.length ? `<label class="interruptor"><input type="checkbox" id="op-notas" ${op.notas ? "checked" : ""}>${esc(t("notas"))}</label>` : ""}
      ${o.original ? `<label class="interruptor"><input type="checkbox" id="op-original">${esc(t("original"))}</label>` : ""}
      <button class="boton" id="abrir-chat">${esc(t("abrir_chat"))}</button>
    </div>
    ${meta.stats.arcaico ? `<p class="aviso">${esc(t("arcaico"))}</p>` : ""}
    ${tieneTrad ? `<p class="aviso" id="aviso-trad">${esc(t("trad_trabajo"))}</p>` : ""}
    <div id="texto"></div>`;
  const pintar = () => pintarTexto(o, meta, op, params.has("l") ? +params.get("l") : -1);
  const enlazar = (sel, k) => { const el = $(sel); if (el) el.onchange = (e) => { op[k] = e.target.checked; if (k !== "original") guardado("lector_" + k, op[k] ? "1" : "0"); pintar(); }; };
  enlazar("#op-paralelo", "paralelo"); enlazar("#op-notas", "notas"); enlazar("#op-original", "original");
  $("#abrir-chat").onclick = () => abrirChat();
  pintar();
}
function pintarTexto(o, meta, op, lineaDestacada) {
  const caja = $("#texto");
  if (op.original) { caja.innerHTML = `<div class="original" lang="ko">${esc(o.original)}</div>`; return; }
  const prosa = meta.genero !== "poesía";
  const terminos = op.notas ? o.notas : [];
  caja.className = "texto" + (prosa ? " prosa" : "") + (op.paralelo ? " paralelo" : "");
  caja.setAttribute("lang", "ko");
  caja.innerHTML = o.lineas.map((ln, k) => {
    if (!ln.length) return `<div class="linea vacia"></div>`;
    const palabras = ln.map(([w], j) => {
      const nota = terminos.findIndex((n) => w.includes(n.t) || n.t.includes(w) && n.t.split(" ")[0] === w);
      return `<span class="pal${nota >= 0 ? " nota" : ""}" data-k="${k}" data-j="${j}" ${nota >= 0 ? `data-n="${nota}"` : ""} tabindex="0">${esc(w)}</span>`;
    }).join(" ");
    const es = op.paralelo ? `<div class="es" lang="es">${esc(o.traduccion[k] || "")}</div>` : "";
    return `<div class="linea${k === lineaDestacada ? " resaltada" : ""}" id="l${k}"><button class="preg" data-k="${k}" aria-label="${esc(t("preguntar"))}" title="${esc(t("preguntar"))}">?</button><div>${palabras}</div>${es}</div>`;
  }).join("");
  caja.onclick = (ev) => {
    const p = ev.target.closest(".pal"), q = ev.target.closest(".preg");
    if (q) { abrirChat(+q.dataset.k); return; }
    if (p) mostrarGlosa(p, o, terminos);
  };
  caja.onkeydown = (ev) => { if (ev.key === "Enter" && ev.target.classList.contains("pal")) mostrarGlosa(ev.target, o, terminos); };
  if (lineaDestacada >= 0 && $("#l" + lineaDestacada)) $("#l" + lineaDestacada).scrollIntoView({ block: "center" });
}
const ETIQUETAS = {
  es: { NNG: "sustantivo", NNP: "nombre propio", NNB: "sust. dependiente", NP: "pronombre", NR: "numeral", VV: "verbo", VA: "adjetivo", VX: "auxiliar", VCP: "cópula", VCN: "cópula negativa", MM: "determinante", MAG: "adverbio", MAJ: "conjunción", IC: "interjección", JKS: "partícula de sujeto", JKC: "partícula complemento", JKG: "partícula posesiva", JKO: "partícula de objeto", JKB: "partícula adverbial", JKV: "vocativo", JKQ: "partícula de cita", JX: "partícula auxiliar", JC: "partícula conjuntiva", EP: "terminación prefinal", EF: "terminación final", EC: "terminación conectiva", ETN: "nominalizador", ETM: "adnominal", XPN: "prefijo", XSN: "sufijo nominal", XSV: "sufijo verbal", XSA: "sufijo adjetival", XR: "raíz", SF: "puntuación", SP: "puntuación", SS: "signo", SE: "signo", SO: "signo", SW: "símbolo", SH: "hanja", SL: "letra latina", SN: "número" },
  en: { NNG: "noun", NNP: "proper noun", NNB: "bound noun", NP: "pronoun", NR: "numeral", VV: "verb", VA: "adjective", VX: "auxiliary", VCP: "copula", VCN: "negative copula", MM: "determiner", MAG: "adverb", MAJ: "conjunction", IC: "interjection", JKS: "subject particle", JKC: "complement particle", JKG: "possessive particle", JKO: "object particle", JKB: "adverbial particle", JKV: "vocative", JKQ: "quotative", JX: "auxiliary particle", JC: "conjunctive particle", EP: "pre-final ending", EF: "final ending", EC: "connective ending", ETN: "nominalizer", ETM: "adnominal ending", XPN: "prefix", XSN: "noun suffix", XSV: "verb suffix", XSA: "adjective suffix", XR: "root", SF: "punctuation", SP: "punctuation", SS: "sign", SE: "sign", SO: "sign", SW: "symbol", SH: "hanja", SL: "Latin letters", SN: "number" },
  ko: { NNG: "일반 명사", NNP: "고유 명사", NNB: "의존 명사", NP: "대명사", NR: "수사", VV: "동사", VA: "형용사", VX: "보조 용언", VCP: "긍정 지정사", VCN: "부정 지정사", MM: "관형사", MAG: "일반 부사", MAJ: "접속 부사", IC: "감탄사", JKS: "주격 조사", JKC: "보격 조사", JKG: "관형격 조사", JKO: "목적격 조사", JKB: "부사격 조사", JKV: "호격 조사", JKQ: "인용격 조사", JX: "보조사", JC: "접속 조사", EP: "선어말 어미", EF: "종결 어미", EC: "연결 어미", ETN: "명사형 전성 어미", ETM: "관형형 전성 어미", XPN: "접두사", XSN: "명사 파생 접미사", XSV: "동사 파생 접미사", XSA: "형용사 파생 접미사", XR: "어근", SF: "문장 부호", SP: "문장 부호", SS: "부호", SE: "부호", SO: "부호", SW: "기호", SH: "한자", SL: "외국어", SN: "숫자" },
};
// Funciones gramaticales de partículas y terminaciones frecuentes (para quien aprende coreano).
const GRAMATICA = {
  "이/JKS": "sujeto", "가/JKS": "sujeto", "은/JX": "tópico / contraste", "는/JX": "tópico / contraste", "을/JKO": "objeto directo", "를/JKO": "objeto directo",
  "의/JKG": "«de» (posesivo)", "에/JKB": "«en, a» (lugar, tiempo)", "에서/JKB": "«en, desde» (lugar de la acción)", "에게/JKB": "«a» (destinatario)", "로/JKB": "«hacia, con» (dirección, medio)",
  "으로/JKB": "«hacia, con» (dirección, medio)", "와/JKB": "«con»", "과/JKB": "«con»", "와/JC": "«y»", "과/JC": "«y»", "도/JX": "«también, incluso»", "만/JX": "«solo»",
  "까지/JX": "«hasta»", "부터/JX": "«desde»", "처럼/JKB": "«como»", "같이/JKB": "«como»", "보다/JKB": "«que» (comparación)", "야/JKV": "vocativo", "아/JKV": "vocativo", "여/JKV": "vocativo poético", "이여/JKV": "vocativo poético",
  "다/EF": "final declarativo", "습니다/EF": "final declarativo formal", "ᆸ니다/EF": "final declarativo formal", "어요/EF": "final cortés", "아요/EF": "final cortés",
  "고/EC": "«y» (conector)", "어서/EC": "«y entonces, porque»", "아서/EC": "«y entonces, porque»", "면/EC": "«si» (condición)", "으면/EC": "«si» (condición)", "지만/EC": "«pero»",
  "는데/EC": "«y, pero» (contexto)", "니/EC": "«como» (causa)", "으니/EC": "«como» (causa)", "게/EC": "resultado, manera", "어/EC": "conector", "아/EC": "conector", "지/EC": "conector",
  "었/EP": "pasado", "았/EP": "pasado", "였/EP": "pasado", "겠/EP": "futuro, conjetura", "시/EP": "honorífico", "으시/EP": "honorífico",
  "는/ETM": "adnominal presente", "ᆫ/ETM": "adnominal pasado", "은/ETM": "adnominal pasado", "ᆯ/ETM": "adnominal futuro", "을/ETM": "adnominal futuro", "던/ETM": "adnominal retrospectivo",
  "기/ETN": "nominalizador", "음/ETN": "nominalizador", "ᆷ/ETN": "nominalizador", "하/XSV": "verbalizador «hacer»", "하/XSA": "adjetivador", "들/XSN": "plural",
};
function mostrarGlosa(el, o, terminos) {
  document.querySelectorAll(".popover").forEach((p) => p.remove());
  document.querySelectorAll(".pal.activa").forEach((p) => p.classList.remove("activa"));
  el.classList.add("activa");
  const k = +el.dataset.k, j = +el.dataset.j, [w, morfs] = o.lineas[k][j];
  const et = ETIQUETAS[estado.idioma] || ETIQUETAS.es;
  const bloques = morfs.filter((m) => !/^S[FPSEOW]/.test(m[1])).map((m) => {
    const lema = m[2] || m[0], g = o.glosario[lema], gram = GRAMATICA[m[0] + "/" + m[1]];
    let cuerpo = "";
    if (g) {
      const es = g.es ? `<div><b>${esc(t("glosa_es"))}:</b> ${esc(g.es)}<span class="badge">${esc(t(g.es_fuente === "auto" ? "auto" : "wikcionario"))}</span></div>` : "";
      const en = g.en ? `<div><b>${esc(t("glosa_en"))}:</b> ${esc(g.en)}</div>` : "";
      cuerpo = (estado.idioma === "en" ? en + es : es + en) || `<div class="rr">${esc(t("sin_glosa"))}</div>`;
      cuerpo += `<div class="rr">${esc(g.rr || "")}${g.hanja ? ` · <span lang="zh">${esc(g.hanja)}</span>` : ""} · ${nf(g.f)} ${esc(t("frec"))}</div>`;
    } else if (gram && estado.idioma === "es") cuerpo = `<div>${esc(gram)}</div>`;
    return `<div class="morf"><span class="lema" lang="ko">${esc(lema)}</span> <span class="pos">${esc(et[m[1].split("-")[0]] || m[1])}</span>${cuerpo}
      ${g && /^(NN|VV|VA|MAG|XR)/.test(m[1]) && lema.length > 1 ? `<div class="acciones"><button data-q="${esc(lema)}">${esc(t("ver_conc"))}</button></div>` : ""}</div>`;
  }).join("");
  const n = el.dataset.n !== undefined ? terminos[+el.dataset.n] : null;
  const nota = n ? `<div class="morf"><div class="nota-ed">${esc(t("nota_ed"))}</div>${esc(estado.idioma === "en" ? n.en : n.es)}</div>` : "";
  const pop = document.createElement("div");
  pop.className = "popover"; pop.setAttribute("role", "dialog");
  pop.innerHTML = `<button class="cerrar" aria-label="${esc(t("cerrar"))}">×</button><div class="w" lang="ko">${esc(w)}</div><div class="rr">${esc(t("morfemas"))}</div>${nota}${bloques}
    <div class="acciones"><button data-chat="${k}">${esc(t("preguntar"))}</button></div>`;
  document.body.appendChild(pop);
  const r = el.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(r.left + scrollX, scrollX + innerWidth - pop.offsetWidth - 8)) + "px";
  pop.style.top = (r.bottom + scrollY + 6) + "px";
  pop.querySelector(".cerrar").onclick = () => { pop.remove(); el.classList.remove("activa"); el.focus(); };
  pop.querySelectorAll("[data-q]").forEach((b) => b.onclick = () => { pop.remove(); location.hash = "buscar?q=" + encod(b.dataset.q); });
  pop.querySelector("[data-chat]").onclick = () => { pop.remove(); abrirChat(k); };
}
document.addEventListener("click", (ev) => { if (!ev.target.closest(".popover, .pal")) document.querySelectorAll(".popover").forEach((p) => p.remove()); });
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") document.querySelectorAll(".popover").forEach((p) => p.remove()); });

// ---------- Concordancias ----------
async function buscar(_, params) {
  const q = params.get("q") || "", modo = params.get("m") || "lema";
  vista().innerHTML = `<h2>${esc(t("buscar_t"))}</h2><p class="intro">${esc(t("buscar_p"))}</p>
    <form class="buscador" id="f-buscar"><input id="q" lang="ko" value="${esc(q)}" list="sugerencias" autocomplete="off" aria-label="${esc(t("buscar"))}">
      <select id="modo"><option value="lema" ${modo === "lema" ? "selected" : ""}>${esc(t("modo_lema"))}</option><option value="literal" ${modo === "literal" ? "selected" : ""}>${esc(t("modo_literal"))}</option></select>
      <button class="boton principal">${esc(t("buscar"))}</button></form><datalist id="sugerencias"></datalist><div id="res"></div>`;
  const [conc, textos, obras] = await Promise.all([datos("concordancia.json"), datos("textos.json"), datos("obras.json")]);
  $("#q").oninput = (e) => {
    const v = e.target.value.trim(); if (!v || $("#modo").value !== "lema") return;
    $("#sugerencias").innerHTML = Object.keys(conc.lemas).filter((l) => l.startsWith(v)).slice(0, 12).map((l) => `<option value="${esc(l)}">`).join("");
  };
  $("#f-buscar").onsubmit = (e) => { e.preventDefault(); location.hash = `buscar?q=${encod($("#q").value.trim())}&m=${$("#modo").value}`; };
  if (!q) return;
  const porId = Object.fromEntries(obras.map((o) => [o.id, o]));
  let hits = [];
  if (modo === "lema") {
    const raiz = /(다)$/.test(q) && q.length > 1 ? q.slice(0, -1) : q;
    hits = (conc.lemas[q] || []).map(([i, k]) => ({ id: conc.obras[i], k, clave: raiz }));
  } else {
    for (const [id, lineas] of Object.entries(textos)) lineas.forEach((ln, k) => { if (ln.includes(q)) hits.push({ id, k, clave: q }); });
  }
  // Una fila por aparición: una línea larga puede contener la clave varias veces.
  const ocurrencias = [];
  for (const h of hits) {
    const ln = textos[h.id][h.k] || "";
    let clave = h.clave, i = ln.indexOf(clave);
    if (i < 0 && clave.length > 1) { clave = clave.slice(0, -1); i = ln.indexOf(clave); }
    if (i < 0) { ocurrencias.push({ ...h, ln, i: -1, largo: 0 }); continue; }
    for (; i >= 0; i = ln.indexOf(clave, i + clave.length)) ocurrencias.push({ ...h, ln, i, largo: clave.length });
  }
  hits = ocurrencias;
  const filas = hits.slice(0, 500).map((h) => {
    const { ln, i, largo } = h;
    const izq = i < 0 ? ln.slice(0, 40) : ln.slice(Math.max(0, i - 40), i), der = i < 0 ? "" : ln.slice(i + largo, i + largo + 40);
    const o = porId[h.id];
    return `<div class="resultado" lang="ko"><div class="izq"><span>${esc(izq)}</span></div><div class="clave">${esc(i < 0 ? "" : ln.slice(i, i + largo))}</div><div class="der">${esc(der)}</div>
      <div class="ref"><a href="#leer/${encod(h.id)}?l=${h.k}">${esc(o.titulo)}</a> · ${esc(nombreAutorObra(o))} · ${o.anio}</div></div>`;
  });
  const porObra = d3.rollups(hits, (v) => v.length, (h) => h.id).sort((a, b) => b[1] - a[1]);
  $("#res").innerHTML = hits.length ? `<p class="resumen-res">${nf(hits.length)} ${esc(t("resultados"))} · ${porObra.slice(0, 8).map(([id, n]) => `${esc(porId[id].titulo)} ${n}`).join(" · ")}</p>${filas.join("")}` : `<p>${esc(t("sin_resultados"))}</p>`;
}

// ---------- Chat (clave propia, cualquier servicio compatible con OpenAI) ----------
const chat = { historial: [], modo: "inv", linea: null };
function configChat() {
  try { return JSON.parse(guardado("chat_config") || "null") || { endpoint: "http://localhost:11434/v1", modelo: "qwen2.5:7b", clave: "" }; }
  catch (e) { return { endpoint: "http://localhost:11434/v1", modelo: "qwen2.5:7b", clave: "" }; }
}
function abrirChat(linea) {
  const panel = $("#chat"), oa = estado.obraActual;
  chat.linea = linea ?? null;
  const cfg = configChat();
  const lineaTxt = oa && linea != null ? oa.o.texto[linea] : "";
  panel.hidden = false;
  panel.innerHTML = `<header><h2 id="chat-titulo">${esc(t("chat_t"))}</h2><button class="icono" id="cerrar-chat" aria-label="${esc(t("cerrar"))}">×</button></header>
    ${oa ? `<div class="contexto" lang="ko">${esc(oa.meta.titulo)} · ${esc(oa.meta.autor)}${lineaTxt ? `<br>«${esc(lineaTxt)}»` : ""}</div>` : ""}
    <div class="segmento" style="padding:.6rem 1rem 0;display:flex;gap:.4rem"><button data-m="inv" aria-pressed="${chat.modo === "inv"}">${esc(t("chat_modo_inv"))}</button><button data-m="apr" aria-pressed="${chat.modo === "apr"}">${esc(t("chat_modo_apr"))}</button></div>
    <details ${cfg.endpoint ? "" : "open"}><summary>${esc(t("chat_config"))}</summary>
      <label>${esc(t("chat_endpoint"))}<input id="c-end" value="${esc(cfg.endpoint)}"></label>
      <label>${esc(t("chat_modelo"))}<input id="c-mod" value="${esc(cfg.modelo)}"></label>
      <label>${esc(t("chat_clave"))}<input id="c-key" type="password" value="${esc(cfg.clave)}" autocomplete="off"></label>
      <p class="rr" style="color:var(--tinta-3)">${esc(t("chat_aviso"))}</p><button class="boton" id="c-guardar">${esc(t("guardar"))}</button></details>
    <div class="cuerpo" id="c-cuerpo">${chat.historial.map(burbuja).join("") || `<div class="msg sis">${esc(t("chat_vacio"))}</div>`}</div>
    <form class="enviar" id="c-form"><input id="c-q" placeholder="${esc(t("chat_ph"))}" autocomplete="off"><button class="boton principal">${esc(t("chat_enviar"))}</button></form>`;
  $("#cerrar-chat").onclick = () => { panel.hidden = true; };
  panel.querySelectorAll("[data-m]").forEach((b) => b.onclick = () => { chat.modo = b.dataset.m; abrirChat(chat.linea); });
  $("#c-guardar").onclick = () => { guardado("chat_config", JSON.stringify({ endpoint: $("#c-end").value.trim(), modelo: $("#c-mod").value.trim(), clave: $("#c-key").value.trim() })); panel.querySelector("details").open = false; };
  $("#c-form").onsubmit = (e) => { e.preventDefault(); const q = $("#c-q").value.trim(); if (q) preguntar(q); };
  $("#c-q").focus();
}
const burbuja = (m) => `<div class="msg ${m.role === "user" ? "yo" : "ia"}">${esc(m.content)}</div>`;
function sistemaChat() {
  const oa = estado.obraActual, idioma = { es: "español", ko: "한국어", en: "English" }[estado.idioma];
  const rol = chat.modo === "apr"
    ? "Eres un profesor de coreano. Explica vocabulario, gramática (partículas, terminaciones, conjugaciones), registro y ortografía de época con ejemplos del texto. Da la romanización cuando ayude."
    : "Eres un asistente de investigación en literatura coreana. Responde con precisión, distingue lo que dice el texto de la interpretación crítica y señala cuando algo es incierto. No inventes citas ni datos bibliográficos.";
  let ctx = "";
  if (oa) {
    const texto = oa.o.texto.join("\n");
    ctx = `\n\nObra: «${oa.meta.titulo}» (${oa.meta.titulo_es}), de ${oa.meta.autor} (${oa.meta.autor_es}), ${oa.meta.anio}, ${oa.meta.genero}.\nTexto (dominio público):\n${texto.length > 14000 ? texto.slice(0, 14000) + "\n[…]" : texto}`;
    if (chat.linea != null) ctx += `\n\nLa persona pregunta en particular por esta línea: «${oa.o.texto[chat.linea]}»` + (oa.o.traduccion[chat.linea] ? ` (traducción de trabajo: «${oa.o.traduccion[chat.linea]}»)` : "");
  }
  return `${rol}\nResponde en ${idioma}.${ctx}`;
}
async function preguntar(q) {
  const cfg = configChat(), cuerpo = $("#c-cuerpo");
  chat.historial.push({ role: "user", content: q });
  $("#c-q").value = "";
  cuerpo.querySelector(".sis")?.remove();
  cuerpo.insertAdjacentHTML("beforeend", burbuja({ role: "user", content: q }) + `<div class="msg ia" id="c-resp">…</div>`);
  const resp = $("#c-resp"); resp.removeAttribute("id");
  try {
    const r = await fetch(cfg.endpoint.replace(/\/$/, "") + "/chat/completions", {
      method: "POST", headers: { "Content-Type": "application/json", ...(cfg.clave ? { Authorization: "Bearer " + cfg.clave } : {}) },
      body: JSON.stringify({ model: cfg.modelo, stream: true, messages: [{ role: "system", content: sistemaChat() }, ...chat.historial.slice(-12)] }),
    });
    if (!r.ok || !r.body) throw new Error(r.status + " " + (await r.text()).slice(0, 200));
    const lector = r.body.getReader(), dec = new TextDecoder();
    let buf = "", texto = "";
    for (;;) {
      const { value, done } = await lector.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      const partes = buf.split("\n"); buf = partes.pop();
      for (const p of partes) {
        const s = p.replace(/^data:\s*/, "").trim();
        if (!s || s === "[DONE]") continue;
        try { texto += JSON.parse(s).choices?.[0]?.delta?.content || ""; } catch (e) { /* fragmento incompleto */ }
      }
      resp.textContent = texto; cuerpo.scrollTop = cuerpo.scrollHeight;
    }
    chat.historial.push({ role: "assistant", content: texto });
  } catch (e) {
    resp.className = "msg sis"; resp.textContent = t("chat_error") + ": " + e.message;
    chat.historial.pop();
  }
}

// ---------- Arranque ----------
document.querySelectorAll("[data-idioma]").forEach((b) => b.onclick = () => { estado.idioma = b.dataset.idioma; guardado("idioma", estado.idioma); aplicarIdioma(); enrutar(); });
$("#tema").onclick = () => aplicarTema(document.documentElement.dataset.tema === "oscuro" ? "claro" : "oscuro");
aplicarTema(guardado("tema") || (matchMedia("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro"));
aplicarIdioma();
addEventListener("hashchange", () => { enrutar(); scrollTo(0, 0); });
enrutar();
