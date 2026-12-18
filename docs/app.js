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
const encod = (id) => encodeURIComponent(id);

async function datos(nombre) {
  if (!estado.cache[nombre]) estado.cache[nombre] = fetch("datos/" + nombre).then((r) => { if (!r.ok) throw new Error(nombre); return r.json(); });
  return estado.cache[nombre];
}
// Fragmento al que va una palabra o lema (igual que atlas/construir.py: sílaba inicial sin consonante final).
function clave(s) { const c = s.codePointAt(0); return c >= 0xac00 && c <= 0xd7a3 ? String(Math.floor((c - 0xac00) / 28)) : "x"; }
const lemaDe = (f, tag) => (/^(VV|VA|VX|VCP|VCN)/.test(tag) ? f + "다" : f);

async function catalogo() {
  if (!estado.cat) {
    const [obras, autores] = await Promise.all([datos("obras.json"), datos("autores.json")]);
    estado.cat = { obras, autores, porId: Object.fromEntries(obras.map((o) => [o.id, o])), autor: Object.fromEntries(autores.map((a) => [a.ko, a])) };
  }
  return estado.cat;
}

function tituloObra(o) {
  if (estado.idioma === "ko") return o.t;
  return (estado.idioma === "en" ? o.en : o.es) || "";
}
// Restos de marcado wiki en descripciones de Wikisource: [[저자:김소월|김소월]] → 김소월
const sinWiki = (s) => String(s || "").replace(/\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]/g, "$1").replace(/\[\[(?:[^:\]]*:)?([^\]]*)$/g, "$1").replace(/'''?|''/g, "");
const significadoHanja = (s) => String(s || "").replace(/hanja form of \S+ \((?:“|")?([^”")]+)(?:”|")?\)/g, "$1");
const vida = (a) => `${a.nac ?? "?"}–${a.muerte ?? "?"}`;
function nombreAutor(a) { return estado.idioma === "ko" ? a.ko : a.es; }
function nombreKo(ko) { const a = estado.cat?.autor[ko]; return a ? nombreAutor(a) : ko; }
function campo(o, base) { return o[base + "_" + estado.idioma] || o[base + "_es"] || o[base] || ""; }
const GENEROS = ["poesía", "narrativa", "ensayo", "infantil", "teatro"];
const claveGen = { "poesía": "poesia", "narrativa": "narrativa", "ensayo": "ensayo", "infantil": "infantil", "teatro": "teatro" };
const generoT = (g) => t(claveGen[g] || g);
const colorGenero = (g) => `var(--g-${claveGen[g] || "poesia"})`;
const simboloGenero = (g) => ({ "poesía": d3.symbolCircle, "narrativa": d3.symbolSquare, "ensayo": d3.symbolTriangle, "infantil": d3.symbolDiamond, "teatro": d3.symbolStar }[g] || d3.symbolCircle);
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
function aplicarTema(tema) { document.documentElement.dataset.tema = tema; guardado("tema", tema); }
function leyendaGeneros(gs = GENEROS) {
  const s = (g) => `<svg width="14" height="14"><path transform="translate(7,7)" d="${d3.symbol(simboloGenero(g), 70)()}" fill="${colorGenero(g)}"/></svg>`;
  return `<div class="leyenda">${gs.map((g) => `<span>${s(g)}${esc(generoT(g))}</span>`).join("")}</div>`;
}
function chocan(caja, puestas) { return puestas.some((p) => !(caja[2] < p[0] || caja[0] > p[2] || caja[3] < p[1] || caja[1] > p[3])); }
const enlaceObra = (o, extra = "") => `<a href="#leer/${encod(o.id)}${extra}" lang="ko">${esc(o.t)}</a>`;

// ---------- Enrutado ----------
const VISTAS = { inicio, clasica, mapa, tiempo, red, estilo, traducciones, leer, buscar };
async function enrutar() {
  const [nombre, ...resto] = (location.hash.slice(1) || "inicio").split("/");
  const crudo = resto.join("/");
  const [base] = nombre.split("?");
  const [idParte, query] = (resto.length ? crudo : nombre).split("?");
  const f = VISTAS[base] || inicio;
  document.querySelectorAll("#pestanas a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#" + (VISTAS[base] ? base : "inicio") ? "page" : "false"));
  tooltip(null);
  $("#chat").hidden = true;
  const params = new URLSearchParams(query || "");
  try { await catalogo(); await f(resto.length ? decodeURIComponent(idParte) : "", params); }
  catch (e) { console.error(e); vista().innerHTML = `<p class="aviso">Error: ${esc(e.message)}</p>`; }
}

// ---------- Objetos de la estantería (dibujos propios en SVG, al modo del chaekgeori) ----------
const COL = { libro: "#efe4c8", borde: "#cdbb92", lapis: "#22408a", berm: "#c4432b", hoja: "#3e6b3c", oro: "#b48a3a", blanco: "#f7f3ea", celadon: "#cfd8cc" };
// Un libro cosido visto de canto: cubierta de color arriba y abajo, hojas crema con rayas, hilo en el lomo.
function libro(x, y, w, h, color) {
  const rayas = d3.range(3, h - 3, 3).map((k) => `<line x1="${x + 3}" x2="${x + w - 3}" y1="${y + k}" y2="${y + k}" stroke="${COL.borde}" stroke-width=".6"/>`).join("");
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${COL.libro}" stroke="${COL.borde}"/>${rayas}
    <rect x="${x}" y="${y}" width="${w}" height="2.2" fill="${color}"/><rect x="${x}" y="${y + h - 2.2}" width="${w}" height="2.2" fill="${color}"/>
    <rect x="${x + w - 5}" y="${y}" width="5" height="${h}" fill="${color}" opacity=".9"/>`;
}
function pila(x, base, w, alturas, colores) {
  let y = base, out = "";
  alturas.forEach((h, i) => { y -= h; out += libro(x + (i % 2 ? 2 : 0), y, w, h, colores[i % colores.length]); });
  return out;
}
const OBJETOS = {
  libros: () => `<svg viewBox="0 0 200 120" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    ${pila(18, 120, 62, [16, 14, 18, 14, 16, 12], [COL.lapis, COL.hoja, COL.berm])}
    ${pila(86, 120, 50, [22, 22, 22], [COL.hoja, COL.lapis])}
    ${pila(142, 120, 44, [12, 14, 12, 14], [COL.berm, COL.lapis])}</svg>`,
  jarron: () => `<svg viewBox="0 0 120 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path d="M60 52 C46 40 30 30 18 26" stroke="${COL.hoja}" stroke-width="2" fill="none"/><path d="M60 52 C72 34 88 24 100 20" stroke="${COL.hoja}" stroke-width="2" fill="none"/>
    <path d="M60 60 L60 30" stroke="${COL.hoja}" stroke-width="2"/>
    ${[[18, 24], [100, 18], [60, 26]].map(([cx, cy]) => d3.range(12).map((k) => { const a = k * Math.PI / 6; return `<ellipse cx="${cx + Math.cos(a) * 7}" cy="${cy + Math.sin(a) * 7}" rx="6" ry="2.4" transform="rotate(${k * 30} ${cx + Math.cos(a) * 7} ${cy + Math.sin(a) * 7})" fill="${COL.blanco}" stroke="#d8d2c2" stroke-width=".5"/>`; }).join("") + `<circle cx="${cx}" cy="${cy}" r="3.2" fill="${COL.oro}"/>`).join("")}
    <path d="M52 62 h16 l-2 14 c14 10 22 28 20 52 c-1 22 -10 42 -22 50 h-8 c-12 -8 -21 -28 -22 -50 c-2 -24 6 -42 20 -52 z" fill="${COL.lapis}"/>
    <path d="M50 120 c8 -8 16 6 24 -2 M46 140 c10 -6 18 6 28 -2" stroke="${COL.oro}" stroke-width="1.4" fill="none"/>
    <rect x="50" y="192" width="20" height="6" fill="#1b2f66"/></svg>`,
  pincelero: () => `<svg viewBox="0 0 120 140" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    ${[[40, 10, -6, COL.berm], [52, 2, 0, "#2b2620"], [64, 8, 5, COL.hoja], [74, 16, 10, COL.oro]].map(([x, y, r, c]) => `<g transform="rotate(${r} ${x} 90)"><rect x="${x - 2}" y="${y}" width="4" height="70" fill="${c}"/><path d="M${x - 2} ${y} q2 -12 4 0 z" fill="#2b2620"/></g>`).join("")}
    <path d="M30 70 h60 l-4 64 h-52 z" fill="${COL.oro}"/><path d="M34 84 c8 6 14 -4 22 2 s14 -4 22 2" stroke="#7a5a1e" stroke-width="1.4" fill="none"/>
    <path d="M36 106 c8 6 14 -4 22 2 s14 -4 22 2" stroke="#7a5a1e" stroke-width="1.4" fill="none"/></svg>`,
  cuenco: () => `<svg viewBox="0 0 160 110" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    ${[50, 70, 92, 110].map((x, i) => `<path d="M${x} 78 C${x - 2} 50 ${x + 4} 30 ${x + (i % 2 ? 6 : -4)} 12" stroke="${COL.hoja}" stroke-width="2.4" fill="none"/>`).join("")}
    ${[[46, 14], [76, 8], [96, 18], [116, 10]].map(([cx, cy]) => d3.range(6).map((k) => `<ellipse cx="${cx + Math.cos(k * Math.PI / 3) * 5}" cy="${cy + Math.sin(k * Math.PI / 3) * 5}" rx="4.4" ry="2.4" transform="rotate(${k * 60} ${cx + Math.cos(k * Math.PI / 3) * 5} ${cy + Math.sin(k * Math.PI / 3) * 5})" fill="${COL.blanco}"/>`).join("") + `<circle cx="${cx}" cy="${cy}" r="2.6" fill="${COL.oro}"/>`).join("")}
    <path d="M22 76 h116 c-4 20 -26 32 -58 32 s-54 -12 -58 -32 z" fill="${COL.berm}"/><path d="M30 84 c16 8 34 -6 50 2 s34 -6 50 2" stroke="${COL.oro}" stroke-width="1.4" fill="none"/></svg>`,
  jarra: () => `<svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path d="M38 20 h24 v8 c14 8 22 26 20 52 c-2 30 -12 50 -32 58 c-20 -8 -30 -28 -32 -58 c-2 -26 6 -44 20 -52 z" fill="${COL.celadon}" stroke="#9fae9c"/>
    ${d3.range(8).map((k) => `<path d="M${30 + k * 6} ${40 + (k % 3) * 20} l${k % 2 ? 6 : -5} ${14 + k % 4 * 4} l${k % 2 ? -3 : 4} 10" stroke="#8f9b8d" stroke-width=".7" fill="none"/>`).join("")}
    <path d="M36 12 h28 v9 h-28 z" fill="${COL.berm}"/><circle cx="50" cy="9" r="4" fill="${COL.berm}"/></svg>`,
  incensario: () => `<svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <path d="M50 4 c8 10 -8 14 0 24 c6 8 -6 12 0 18" stroke="#9aa39b" stroke-width="1.6" fill="none" opacity=".8"/>
    <path d="M26 50 h48 l-6 40 h-36 z" fill="#8a4a24"/><rect x="22" y="46" width="56" height="6" fill="#6b3518"/>
    <path d="M32 90 l-8 44 M68 90 l8 44 M50 90 v44" stroke="#6b3518" stroke-width="4"/><path d="M34 62 c6 6 12 -4 16 2 s10 -4 16 2" stroke="${COL.oro}" stroke-width="1.4" fill="none"/></svg>`,
};
function estanteria() {
  const celdas = [
    { href: "#leer/" + encod("김소월-진달래꽃"), t: "nav_leer", o: "libros", c: "ancho" },
    { href: "#clasica", t: "nav_clasica", o: "jarron", c: "alto" },
    { href: "#mapa", t: "nav_mapa", o: "cuenco" },
    { href: "#tiempo", t: "nav_tiempo", o: "jarra" },
    { href: "#red", t: "nav_red", o: "pincelero" },
    { href: "#buscar", t: "nav_buscar", o: "incensario" },
    { href: "#estilo", t: "nav_estilo", o: "libros", c: "ancho" },
    { href: "#traducciones", t: "nav_trad", o: "libros", c: "ancho" },
  ];
  return `<nav class="estanteria" aria-label="${esc(t("titulo"))}">${celdas.map((c) =>
    `<a class="compartimento ${c.c || ""}" href="${c.href}"><span class="placa">${esc(t(c.t))}</span>${OBJETOS[c.o]()}</a>`).join("")}</nav>`;
}

// ---------- Inicio ----------
async function inicio() {
  const res = await datos("resumen.json"), { obras, autores, porId } = estado.cat;
  const destacadas = ["김소월-진달래꽃", "윤동주-서시", "이효석-메밀꽃_필_무렵", "현진건-운수_좋은_날", "이상-날개", "한용운-님의_침묵"].map((id) => porId[id]).filter(Boolean);
  const porAutor = d3.rollup(obras, (v) => v.length, (o) => o.a);
  vista().innerHTML = `
    <section class="hero-chaek">
      <div><h1>${esc(t("hero_t"))}</h1><p>${esc(t("hero_p"))}</p>
        <blockquote class="poema" lang="ko">죽는 날까지 하늘을 우러러<br>한 점 부끄럼이 없기를,<small>윤동주, 「서시」 (1941)</small></blockquote>
        <div class="botones"><a class="boton principal" href="#leer/${encod("김소월-진달래꽃")}">${esc(t("empezar_leer"))}</a><a class="boton" href="#clasica">${esc(t("nav_clasica"))}</a></div></div>
      ${estanteria()}
    </section>
    <div class="cifras">
      <div class="cifra"><b>${nf(res.obras)}</b><span>${esc(t("obras"))}</span></div>
      <div class="cifra"><b>${nf(res.autores)}</b><span>${esc(t("autores"))}</span></div>
      <div class="cifra"><b>${nf(res.palabras)}</b><span>${esc(t("palabras"))}</span></div>
      <div class="cifra"><b>${nf(res.lugares)}</b><span>${esc(t("lugares"))}</span></div>
      <div class="cifra"><b>${nf(res.glosados)}</b><span>${esc(t("lemas"))}</span></div>
    </div>
    ${leyendaGeneros()}<p class="intro">${GENEROS.map((g) => `${esc(generoT(g))}: ${nf(res.generos[g] || 0)}`).join(" · ")}<br>${esc(t("modernos"))}: ${nf(obras.filter((o) => o.ep === "moderno").length)} · ${esc(t("clasicos"))}: ${nf(obras.filter((o) => o.ep === "clasico").length)}</p>
    <div class="columnas">
      <section><h2>${esc(t("destacadas"))}</h2><div class="tarjetas">${destacadas.map(tarjeta).join("")}</div></section>
      <section><h2>${esc(t("metodo_t"))}</h2><ul class="metodo">${t("metodo").map((m) => `<li>${esc(m)}</li>`).join("")}</ul></section>
    </div>
    <h2>${esc(t("lista_autores"))}</h2>
    ${["moderno", "clasico"].map((ep) => `<h3>${esc(t(ep === "moderno" ? "modernos" : "clasicos"))}</h3>
    <div class="autores-lista">${autores.filter((a) => a.ep === ep).sort((a, b) => d3.ascending(nombreAutor(a), nombreAutor(b))).map((a) =>
      `<a href="#leer?a=${encod(a.ko)}">${esc(nombreAutor(a))} <small>${estado.idioma === "ko" ? "" : esc(a.ko) + " · "}${vida(a)} · ${porAutor.get(a.ko) || 0}</small></a>`).join("")}</div>`).join("")}`;
}
function tarjeta(o) {
  return `<a class="tarjeta" href="#leer/${encod(o.id)}"><div class="ko" lang="ko">${esc(o.t)}</div><div>${esc(tituloObra(o))}</div>
    <div class="meta">${esc(nombreKo(o.a))}${o.y ? " · " + o.y : ""} · <span class="chip"><i style="background:${colorGenero(o.g)}"></i>${esc(generoT(o.g))}</span></div></a>`;
}

// ---------- Literatura clásica ----------
async function clasica(_, params) {
  const formas = await datos("formas_clasicas.json"), periodos = (await datos("periodos.json")).filter((p) => p.clasico);
  const { obras, autores } = estado.cat;
  const fP = params.get("p") || "", fF = params.get("f") || "", fA = params.get("a") || "";
  const clasicas = obras.filter((o) => o.ep === "clasico");
  const lista = clasicas.filter((o) => (!fP || o.p === fP) && (!fF || o.sg === fF) && (!fA || o.a === fA));
  const ir = (cambio) => { const q = new URLSearchParams({ p: fP, f: fF, a: fA, ...cambio }); [...q.keys()].forEach((k) => { if (!q.get(k)) q.delete(k); }); location.hash = "clasica" + (q.toString() ? "?" + q : ""); };
  const nombreP = (p) => estado.idioma === "ko" ? p.ko : estado.idioma === "en" ? p.en : p.es;
  const nombreF = (k) => { const f = formas[k]; return f ? (estado.idioma === "ko" ? f.ko : `${estado.idioma === "en" ? f.en : f.es}`) : k; };
  const contar = (fn) => clasicas.filter(fn).length;
  const autoresCl = autores.filter((a) => a.ep === "clasico");
  const porAutor = d3.groups(lista, (o) => o.a).sort((a, b) => b[1].length - a[1].length);
  vista().innerHTML = `<h1>${esc(t("cl_t"))}</h1><p class="intro">${esc(t("cl_p"))}</p>
    <div class="cifras"><div class="cifra"><b>${nf(clasicas.length)}</b><span>${esc(t("obras"))}</span></div>
      <div class="cifra"><b>${nf(autoresCl.length - 1)}</b><span>${esc(t("autores"))}</span></div>
      <div class="cifra"><b>${nf(contar((o) => o.a === "작자 미상"))}</b><span>${esc(t("anonimas"))}</span></div>
      <div class="cifra"><b>${nf(contar((o) => !o.y))}</b><span>${esc(t("sin_fecha"))}</span></div></div>
    <h2>${esc(t("periodos"))}</h2>
    <div class="tarjetas">${periodos.map((p) => `<a class="tarjeta" href="javascript:void 0" data-p="${p.id}" ${p.id === fP ? 'style="border-color:var(--sello)"' : ""}>
      <div class="ko">${esc(nombreP(p))}</div><div class="meta">${p.desde}–${p.hasta} · ${nf(contar((o) => o.p === p.id))} ${esc(t("obra_n"))}</div>
      <div class="meta" style="margin-top:.4rem">${esc(campo(p, "nota"))}</div></a>`).join("")}</div>
    <h2 style="margin-top:1.5rem">${esc(t("formas"))}</h2>
    <div class="tarjetas">${Object.entries(formas).sort((a, b) => a[1].orden - b[1].orden).map(([k, f]) => `<a class="tarjeta" href="javascript:void 0" data-f="${k}" ${k === fF ? 'style="border-color:var(--sello)"' : ""}>
      <div class="ko"><span lang="ko">${esc(f.ko)}</span>${estado.idioma === "ko" ? "" : " · " + esc(nombreF(k))}</div><div class="meta">${nf(contar((o) => o.sg === k))} ${esc(t("obra_n"))}</div>
      <div class="meta" style="margin-top:.4rem">${esc(campo(f, "nota"))}</div></a>`).join("")}</div>
    <p class="nota-ed" style="margin-top:.6rem">${esc(t("nota_ed"))}</p>
    <h2 style="margin-top:1.5rem">${esc(t("obras").replace(/^./, (c) => c.toUpperCase()))} (${nf(lista.length)})</h2>
    <div class="fila-filtros">
      <select id="c-p"><option value="">${esc(t("periodo"))}: ${esc(t("todos"))}</option>${periodos.map((p) => `<option value="${p.id}" ${p.id === fP ? "selected" : ""}>${esc(nombreP(p))}</option>`).join("")}</select>
      <select id="c-f"><option value="">${esc(t("forma"))}: ${esc(t("todas"))}</option>${Object.keys(formas).map((k) => `<option value="${k}" ${k === fF ? "selected" : ""}>${esc(nombreF(k))}</option>`).join("")}</select>
      <select id="c-a"><option value="">${esc(t("autor_elegir"))}: ${esc(t("todos_autores"))}</option>${autoresCl.sort((a, b) => d3.ascending(nombreAutor(a), nombreAutor(b))).map((a) => `<option value="${esc(a.ko)}" ${a.ko === fA ? "selected" : ""}>${esc(nombreAutor(a))} (${a.obras.length})</option>`).join("")}</select>
      <input id="c-q" placeholder="${esc(t("buscar_obra"))}" lang="ko">
      ${fP || fF || fA ? `<button class="boton" id="c-x">${esc(t("limpiar"))}</button>` : ""}</div>
    <div id="c-lista"></div>`;
  vista().querySelectorAll("[data-p]").forEach((el) => el.onclick = () => ir({ p: el.dataset.p === fP ? "" : el.dataset.p }));
  vista().querySelectorAll("[data-f]").forEach((el) => el.onclick = () => ir({ f: el.dataset.f === fF ? "" : el.dataset.f }));
  $("#c-p").onchange = (e) => ir({ p: e.target.value }); $("#c-f").onchange = (e) => ir({ f: e.target.value }); $("#c-a").onchange = (e) => ir({ a: e.target.value });
  if ($("#c-x")) $("#c-x").onclick = () => { location.hash = "clasica"; };
  const fecha = (o) => o.y ? String(o.y) : o.pa && o.p ? `≈ ${esc(nombreP(periodos.find((p) => p.id === o.p) || {}))}` : esc(t("sin_fecha"));
  const pintar = () => {
    const q = $("#c-q").value.trim();
    $("#c-lista").innerHTML = porAutor.map(([ko, os]) => {
      const f = os.filter((o) => !q || o.t.includes(q)).sort((a, b) => (a.y || 9999) - (b.y || 9999) || d3.ascending(a.t, b.t));
      if (!f.length) return "";
      const a = estado.cat.autor[ko];
      return `<h3><a href="#leer?a=${encod(ko)}">${esc(nombreAutor(a))}</a> <small lang="ko">${ko === "작자 미상" ? esc(ko) : `${esc(ko)} ${a.hanja ? esc(a.hanja) : ""} · ${vida(a)}`}</small></h3>
        <ul class="lista-obras">${f.slice(0, 200).map((o) => `<li><span class="chip"><i style="background:${colorGenero(o.g)}"></i></span> ${enlaceObra(o)}
          <small>· ${esc(nombreF(o.sg))} · <span title="${o.pa ? esc(t("aprox")) : ""}">${fecha(o)}</span>${o.hm ? " · 漢文" : ""}</small></li>`).join("")}</ul>`;
    }).join("");
  };
  $("#c-q").oninput = pintar; pintar();
}

// ---------- Mapa ----------
let mundo;
const MUNDO_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json";
async function mapa() {
  vista().innerHTML = `<h2>${esc(t("mapa_t"))}</h2><p class="intro">${esc(t("mapa_p"))}</p>
    <div class="lienzo"><div class="figura" id="fig-mapa">
      <div class="controles"><button data-z="todo">${esc(t("zoom_todo"))}</button><button data-z="seul">${esc(t("zoom_seul"))}</button><button data-z="pyong">${esc(t("zoom_pyong"))}</button></div>
    </div><aside class="detalle" id="det-mapa"><p class="vacio">${esc(t("mapa_p"))}</p></aside></div>
    <div class="leyenda"><span><svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="var(--lugar)"/></svg>${esc(t("lugar"))}</span>
      <span><svg width="14" height="14"><rect x="2" y="2" width="10" height="10" fill="var(--nac)"/></svg>${esc(t("nacimiento"))}</span></div>`;
  mundo = mundo || await fetch(MUNDO_URL).then((r) => r.json()).catch(() => null);
  const lugares = await datos("lugares.json"), { autores } = estado.cat;
  const W = 900, H = 720;
  const proy = d3.geoMercator().fitExtent([[10, 10], [W - 10, H - 10]], { type: "MultiPoint", coordinates: [[115.5, 30.5], [141.5, 46.5]] });
  const svg = d3.select("#fig-mapa").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", t("mapa_t"));
  svg.append("rect").attr("width", W).attr("height", H).attr("fill", "var(--mar)");
  const g = svg.append("g");
  if (mundo) g.append("path").attr("class", "tierra").attr("d", d3.geoPath(proy)(topojson.feature(mundo, mundo.objects.countries)));
  const total = (l) => d3.sum(Object.values(l.menciones));
  const r = d3.scaleSqrt().domain([1, d3.max(lugares, total)]).range([3, 18]);
  const nodosL = g.append("g").selectAll("circle").data([...lugares].sort((a, b) => total(b) - total(a))).join("circle")
    .attr("class", "marca-dato").attr("fill", "var(--lugar)").attr("fill-opacity", .85)
    .attr("cx", (d) => proy([d.lon, d.lat])[0]).attr("cy", (d) => proy([d.lon, d.lat])[1])
    .on("mousemove", (ev, d) => tooltip(`<b>${esc(d.ko)}</b> ${esc(estado.idioma === "en" ? d.en : d.es)}<br>${nf(total(d))} ${esc(t("menciones"))} · ${Object.keys(d.menciones).length} ${esc(t("obra_n"))}`, ev))
    .on("mouseleave", () => tooltip(null)).on("click", (ev, d) => detalleLugar(d));
  const porLugar = d3.group(autores.filter((a) => a.coord), (a) => a.coord.join());
  const nodosA = g.append("g").selectAll("rect").data([...porLugar.values()]).join("rect").attr("class", "marca-dato").attr("fill", "var(--nac)")
    .on("mousemove", (ev, d) => tooltip(`<b>${esc(t("nacimiento"))}</b><br>${d.map((a) => esc(nombreAutor(a))).join(", ")}`, ev))
    .on("mouseleave", () => tooltip(null)).on("click", (ev, d) => detalleNacimiento(d));
  const etiquetas = g.append("g").selectAll("text").data([...lugares].sort((a, b) => total(b) - total(a))).join("text").attr("class", "etiqueta")
    .text((d) => estado.idioma === "ko" ? d.ko : (estado.idioma === "en" ? d.en : d.es));
  const fe = escalaTexto(W, "#fig-mapa");
  function dibujar(k) {
    nodosL.attr("r", (d) => r(total(d)) / Math.sqrt(k)).attr("stroke-width", 2 / k);
    nodosA.each(function (d) {
      const [x, y] = proy([d[0].coord[1], d[0].coord[0]]), s = 9 / Math.sqrt(k);
      d3.select(this).attr("x", x - s / 2).attr("y", y - s / 2).attr("width", s).attr("height", s).attr("stroke-width", 2 / k);
    });
    const puestas = [];
    etiquetas.style("font-size", 11 * fe / k + "px").style("stroke-width", 3 * fe / k + "px").attr("display", null).each(function (d) {
      const [x, y] = proy([d.lon, d.lat]), dx = (r(total(d)) / Math.sqrt(k)) + 3 / k;
      const caja = [x + dx, y - 6 * fe / k, x + dx + this.getComputedTextLength(), y + 6 * fe / k];
      const ch = chocan(caja, puestas);
      d3.select(this).attr("x", x + dx).attr("y", y + 4 / k).attr("display", ch ? "none" : null);
      if (!ch) puestas.push(caja);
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
function detalleLugar(l) {
  const { porId } = estado.cat;
  const filas = Object.entries(l.menciones).sort((a, b) => b[1] - a[1]);
  const porAutor = d3.rollups(filas, (v) => d3.sum(v, (x) => x[1]), ([id]) => porId[id].a).sort((a, b) => b[1] - a[1]);
  $("#det-mapa").innerHTML = `<h3><span lang="ko">${esc(l.ko)}</span> · ${esc(estado.idioma === "en" ? l.en : l.es)}</h3>
    <div class="meta">${esc(l.tipo)} ${l.wikidata ? `· <a href="https://www.wikidata.org/wiki/${l.wikidata}" target="_blank" rel="noopener">Wikidata</a>` : ""}</div>
    <p>${porAutor.slice(0, 8).map(([a, n]) => `${esc(nombreKo(a))} ${n}`).join(" · ")}</p>
    <h4>${esc(t("en_obras"))} (${filas.length})</h4><ul class="lista-obras">${filas.slice(0, 60).map(([id, n]) => {
      const o = porId[id]; return `<li>${enlaceObra(o, "?q=" + encod(l.ko))} · ${esc(nombreKo(o.a))} · ${n}×</li>`; }).join("")}</ul>`;
}
function detalleNacimiento(grupo) {
  const { obras } = estado.cat;
  $("#det-mapa").innerHTML = grupo.map((a) => `<h3>${esc(nombreAutor(a))} <small lang="ko">${esc(a.ko)}</small></h3>
    <div class="meta">${esc(t("nacio_aqui"))}: ${esc(a.nac_lugar || "")} · ${vida(a)} · ${esc(a.nac_fuente || "")}</div>
    <p>${esc(campo(a, "nota") || a.desc_ko)}</p><p><a href="#leer?a=${encod(a.ko)}">${a.obras.length} ${esc(t("obra_n"))} →</a></p>`).join("");
}

// ---------- Línea de tiempo ----------
async function tiempo(_, params) {
  const clasico = params.get("m") === "clasico";
  vista().innerHTML = `<h2>${esc(t("tiempo_t"))}</h2><p class="intro">${esc(t("tiempo_p"))} ${esc(t("con_anio_nota"))}</p>
    <div class="segmento fila-filtros"><button data-m="moderno" aria-pressed="${!clasico}">${esc(t("modernos"))}</button><button data-m="clasico" aria-pressed="${clasico}">${esc(t("clasicos"))}</button></div>
    <div class="lienzo"><div><div class="figura ancha" id="fig-tiempo"></div>${leyendaGeneros()}</div><aside class="detalle" id="det-tiempo"><p class="vacio">${esc(t(clasico ? "por_decada" : "obras_anio"))}</p></aside></div>`;
  document.querySelectorAll("[data-m]").forEach((b) => b.onclick = () => { location.hash = "tiempo?m=" + b.dataset.m; });
  const periodos = (await datos("periodos.json")).filter((p) => !!p.clasico === clasico), { obras, autores } = estado.cat;
  const D0 = clasico ? 600 : 1876, D1 = clasico ? 1900 : 1963, paso = clasico ? 10 : 1;
  const bin = (y) => D0 + Math.floor((y - D0) / paso) * paso;
  const fechadas = obras.filter((o) => o.y && o.y >= D0 && o.y < D1);
  // Los autores sin fechas también entran: sus obras sin año van a la columna de la derecha.
  const vivos = autores.filter((a) => a.ep === (clasico ? "clasico" : "moderno"));
  const W = 1000, M = { l: 130, r: 90, t: 44 }, altoH = 200, fila = 15, H = M.t + altoH + 30 + vivos.length * fila + 30;
  const xS = W - 45;
  const x = d3.scaleLinear().domain([D0, D1]).range([M.l, W - M.r]);
  const svg = d3.select("#fig-tiempo").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", t("tiempo_t"));
  periodos.forEach((p, i) => {
    const x0 = x(Math.max(p.desde, D0)), x1 = x(Math.min(p.hasta, D1));
    svg.append("rect").attr("class", "banda").attr("x", x0).attr("y", M.t - 18).attr("width", x1 - x0).attr("height", H - M.t).attr("opacity", i % 2 ? .45 : .9);
    svg.append("text").attr("class", "banda-t").attr("x", x0 + 4).attr("y", M.t - 5 + (i % 2) * 14).text(estado.idioma === "ko" ? p.ko : estado.idioma === "en" ? p.en : p.es).append("title").text(campo(p, "nota"));
  });
  const tabla = d3.range(D0, D1, paso).map((y) => { const f = { y }; GENEROS.forEach((g) => f[g] = 0); return f; });
  fechadas.forEach((o) => { const f = tabla[(bin(o.y) - D0) / paso]; if (f) f[o.g]++; });
  const pila = d3.stack().keys(GENEROS)(tabla);
  const base = M.t + altoH;
  const y = d3.scaleLinear().domain([0, d3.max(tabla, (f) => d3.sum(GENEROS, (g) => f[g])) || 1]).nice().range([base, M.t + 10]);
  const bw = x(D0 + paso) - x(D0) - 1.5;
  svg.append("g").selectAll("g").data(pila).join("g").attr("fill", (s) => colorGenero(s.key)).selectAll("rect").data((s) => s.map((d) => ({ ...d, g: s.key }))).join("rect")
    .attr("x", (d) => x(d.data.y)).attr("width", bw).attr("y", (d) => y(d[1])).attr("height", (d) => Math.max(0, y(d[0]) - y(d[1]) - (d[1] > d[0] ? 1 : 0)))
    .style("cursor", "pointer")
    .on("mousemove", (ev, d) => tooltip(`<b>${d.data.y}${paso > 1 ? "–" + (d.data.y + paso - 1) : ""}</b><br>${GENEROS.filter((g) => d.data[g]).map((g) => `${esc(generoT(g))}: ${d.data[g]}`).join("<br>")}`, ev))
    .on("mouseleave", () => tooltip(null)).on("click", (ev, d) => detalleAnio(d.data.y, paso, fechadas));
  svg.append("g").attr("class", "eje").attr("transform", `translate(${M.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - M.l - M.r))).call((g) => g.select(".domain").remove()).call((g) => g.selectAll("line").attr("stroke-opacity", .3));
  svg.append("g").attr("class", "eje").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).tickFormat(d3.format("d")).ticks(16));
  const sinAnio = (a) => a.obras.map((i) => obras[i]).filter((o) => !o.y);
  const rS = d3.scaleSqrt().domain([0, d3.max(vivos, (a) => sinAnio(a).length) || 1]).range([0, 7]);
  svg.append("text").attr("class", "banda-t").attr("x", xS).attr("y", base + 16).attr("text-anchor", "middle").text(t("sin_anio_col"));
  svg.append("line").attr("x1", xS - 38).attr("x2", xS - 38).attr("y1", base + 4).attr("y2", H - 30).attr("stroke", "var(--linea)");
  vivos.forEach((a, i) => {
    const yy = base + 30 + i * fila;
    svg.append("text").attr("class", "etiqueta sec").style("font-size", "10px").attr("x", M.l - 6).attr("y", yy + 3.5).attr("text-anchor", "end").text(nombreAutor(a));
    const sa = sinAnio(a);
    if (sa.length) {
      const gS = svg.append("g").style("cursor", "pointer").on("click", () => detalleSinAnio(a, sa))
        .on("mousemove", (ev) => tooltip(`<b>${esc(nombreAutor(a))}</b><br>${sa.length} ${esc(t("sin_anio_p"))}`, ev)).on("mouseleave", () => tooltip(null));
      gS.append("circle").attr("cx", xS - 14).attr("cy", yy).attr("r", Math.max(2.5, rS(sa.length))).attr("fill", "var(--tinta-3)");
      gS.append("text").attr("class", "etiqueta sec").style("font-size", "10px").attr("x", xS - 2).attr("y", yy + 3.5).text(sa.length);
    }
    if (!a.nac && !a.muerte) return;
    const ini = a.nac ?? a.muerte - 1, fin = a.muerte ?? Math.min(a.nac + 60, D1);
    svg.append("line").attr("class", "vida").attr("x1", x(Math.max(ini, D0))).attr("x2", x(Math.min(fin, D1))).attr("y1", yy).attr("y2", yy)
      .attr("stroke-dasharray", a.muerte == null || a.nac == null ? "3 3" : null).style("cursor", "pointer").on("click", () => { location.hash = "leer?a=" + encod(a.ko); })
      .on("mousemove", (ev) => tooltip(`<b>${esc(nombreAutor(a))}</b> ${vida(a)}<br>${a.obras.length} ${esc(t("obra_n"))}`, ev)).on("mouseleave", () => tooltip(null));
    const conAnio = a.obras.map((i) => obras[i]).filter((o) => o.y && o.y >= D0 && o.y < D1);
    svg.append("g").selectAll("circle").data(conAnio).join("circle").attr("cx", (o) => x(o.y)).attr("cy", yy).attr("r", 2.6).attr("fill", (o) => colorGenero(o.g));
  });
  const el = $("#fig-tiempo"); el.scrollLeft = clasico ? 0 : el.scrollWidth;
}
function detalleSinAnio(a, lista) {
  $("#det-tiempo").innerHTML = `<h3>${esc(nombreAutor(a))}</h3><p>${lista.length} ${esc(t("sin_anio_p"))}</p><ul class="lista-obras">${lista.map((o) =>
    `<li><span class="chip"><i style="background:${colorGenero(o.g)}"></i></span> ${enlaceObra(o)}${o.pa ? ` <small>≈</small>` : ""}</li>`).join("")}</ul>`;
}
function detalleAnio(y, paso, fechadas) {
  const lista = fechadas.filter((o) => o.y >= y && o.y < y + paso);
  $("#det-tiempo").innerHTML = `<h3>${y}${paso > 1 ? "–" + (y + paso - 1) : ""}</h3><p>${lista.length} ${esc(t("obra_n"))}</p><ul class="lista-obras">${lista.map((o) =>
    `<li><span class="chip"><i style="background:${colorGenero(o.g)}"></i></span> ${enlaceObra(o)} · ${esc(nombreKo(o.a))}</li>`).join("")}</ul>`;
}

// ---------- Red ----------
async function red() {
  vista().innerHTML = `<h2>${esc(t("red_t"))}</h2><p class="intro">${esc(t("red_p"))}</p>
    <div class="lienzo"><div class="figura ancha" id="fig-red"></div><aside class="detalle" id="det-red"><p class="vacio">${esc(t("red_p"))}</p></aside></div>`;
  const r = await datos("red.json");
  const nodos = r.nodos.map((n) => ({ ...n })), aristas = r.aristas.map((a) => ({ source: a.a, target: a.b }));
  const W = 1000, H = 760;
  const svg = d3.select("#fig-red").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", t("red_t"));
  const sim = d3.forceSimulation(nodos).force("link", d3.forceLink(aristas).id((d) => d.id).distance(70))
    .force("charge", d3.forceManyBody().strength(-300)).force("center", d3.forceCenter(W / 2, H / 2))
    .force("collide", d3.forceCollide(30)).force("x", d3.forceX(W / 2).strength(.06)).force("y", d3.forceY(H / 2).strength(.09)).stop();
  for (let i = 0; i < 500; i++) sim.tick();
  nodos.forEach((n) => { n.x = Math.max(80, Math.min(W - 80, n.x)); n.y = Math.max(20, Math.min(H - 30, n.y)); });
  svg.append("g").selectAll("line").data(aristas).join("line").attr("class", "arista")
    .attr("x1", (d) => d.source.x).attr("y1", (d) => d.source.y).attr("x2", (d) => d.target.x).attr("y2", (d) => d.target.y);
  const color = (n) => n.tipo === "autor" ? "var(--tinta)" : n.tipo === "escuela" ? "var(--acento)" : "var(--sello)";
  const forma = (n) => n.tipo === "autor" ? d3.symbolCircle : n.tipo === "escuela" ? d3.symbolDiamond : d3.symbolSquare;
  const nodo = svg.append("g").selectAll("g").data(nodos).join("g").attr("transform", (d) => `translate(${d.x},${d.y})`).style("cursor", "pointer")
    .on("click", (ev, d) => detalleRed(d, r));
  nodo.append("path").attr("class", "marca-dato").attr("d", (d) => d3.symbol(forma(d), d.tipo === "autor" ? 180 : 220)()).attr("fill", color);
  nodo.append("text").attr("class", "etiqueta").attr("y", 20).attr("text-anchor", "middle").style("font-size", (d) => d.tipo === "autor" ? "10px" : "11px")
    .text((d) => estado.idioma === "ko" ? d.ko : estado.idioma === "en" && d.tipo !== "autor" ? d.en : d.es);
  $("#fig-red").insertAdjacentHTML("beforeend", `<div class="leyenda" style="padding:0 .8rem .6rem">
    <span><svg width="14" height="14"><circle cx="7" cy="7" r="6" fill="var(--tinta)"/></svg>${esc(t("autores"))}</span>
    <span><svg width="14" height="14"><rect x="1" y="1" width="12" height="12" fill="var(--sello)"/></svg>${esc(t("red_grupos"))}</span>
    <span><svg width="14" height="14"><path d="M7 0L14 7L7 14L0 7Z" fill="var(--acento)"/></svg>${esc(t("red_escuelas"))}</span></div>`);
}
function detalleRed(n, r) {
  const vecinos = r.aristas.filter((a) => a.a === n.id || a.b === n.id).map((a) => (a.a === n.id ? a.b : a.a));
  const nombre = (id) => { const x = r.nodos.find((z) => z.id === id); return estado.idioma === "ko" ? x.ko : estado.idioma === "en" ? x.en : x.es; };
  if (n.tipo === "autor") {
    const a = estado.cat.autor[n.id];
    $("#det-red").innerHTML = `<h3>${esc(nombreAutor(a))} <small lang="ko">${esc(a.ko)}</small></h3><div class="meta">${vida(a)}</div>
      <p>${esc(campo(a, "nota") || a.desc_ko)}</p><p>${vecinos.map((v) => esc(nombre(v))).join(" · ")}</p>
      <p><a href="#leer?a=${encod(a.ko)}">${a.obras.length} ${esc(t("obra_n"))} →</a></p>`;
  } else {
    $("#det-red").innerHTML = `<div class="nota-ed">${esc(t("nota_ed"))}</div><h3>${esc(nombre(n.id))} <small lang="ko">${esc(n.ko)}</small></h3>
      ${n.anio ? `<div class="meta">${n.anio}</div>` : ""}<p>${esc(campo(n, "nota"))}</p><p>${vecinos.map((v) => esc(nombre(v))).join(" · ")}</p>`;
  }
}

// ---------- Estilo ----------
async function estilo(_, params) {
  const modo = params.get("m") || "autores", autorSel = params.get("a") || "";
  const { obras, autores } = estado.cat;
  vista().innerHTML = `<h2>${esc(t("estilo_t"))}</h2><p class="intro">${esc(t("estilo_p"))}</p>
    <div class="segmento fila-filtros"><button data-m="autores" aria-pressed="${modo === "autores"}">${esc(t("modo_autores"))}</button><button data-m="obras" aria-pressed="${modo === "obras"}">${esc(t("modo_obras"))}</button>
    ${modo === "obras" ? `<select id="f-autor"><option value="">${esc(t("todos_autores"))}</option>${autores.map((a) => `<option value="${esc(a.ko)}" ${a.ko === autorSel ? "selected" : ""}>${esc(nombreAutor(a))}</option>`).join("")}</select>` : ""}</div>
    <p class="intro">${esc(t(modo === "autores" ? "estilo_autores_p" : "estilo_obras_p"))}</p>
    <div class="lienzo"><div><div class="figura" id="fig-estilo"></div>${modo === "obras" ? leyendaGeneros() : ""}</div><aside class="detalle" id="det-estilo"><p class="vacio">${esc(t("estilo_p"))}</p></aside></div>
    <h3>${esc(t("tabla"))}</h3><div class="tabla-env" id="tabla-estilo"></div>`;
  document.querySelectorAll("[data-m]").forEach((b) => b.onclick = () => { location.hash = `estilo?m=${b.dataset.m}`; });
  if ($("#f-autor")) $("#f-autor").onchange = (e) => { location.hash = `estilo?m=obras&a=${encod(e.target.value)}`; };
  const W = 900, H = 600, M = 40;
  const svg = d3.select("#fig-estilo").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", t("estilo_t"));
  const fe = escalaTexto(W, "#fig-estilo");
  let puntos;
  if (modo === "autores") {
    const ea = await datos("estilo_autores.json");
    puntos = Object.entries(ea).map(([ko, v]) => ({ ko, e: v.e, palabras: v.palabras }));
  } else puntos = obras.filter((o) => o.e);
  const x = d3.scaleLinear().domain(d3.extent(puntos, (p) => p.e[0])).nice().range([M, W - M]);
  const y = d3.scaleLinear().domain(d3.extent(puntos, (p) => p.e[1])).nice().range([H - M, M]);
  svg.append("g").attr("class", "rejilla").selectAll("line").data(x.ticks(8)).join("line").attr("x1", x).attr("x2", x).attr("y1", M).attr("y2", H - M);
  svg.append("text").attr("class", "banda-t").attr("x", W - M).attr("y", H - 8).attr("text-anchor", "end").text(t("eje_x"));
  svg.append("text").attr("class", "banda-t").attr("x", M).attr("y", M - 12).text(t("eje_y"));
  const puestas = [];
  if (modo === "autores") {
    const r = d3.scaleSqrt().domain([0, d3.max(puntos, (p) => p.palabras)]).range([3, 14]);
    svg.append("g").selectAll("circle").data(puntos).join("circle").attr("class", "marca-dato").attr("fill", "var(--acento)").attr("fill-opacity", .8)
      .attr("cx", (p) => x(p.e[0])).attr("cy", (p) => y(p.e[1])).attr("r", (p) => r(p.palabras))
      .on("mousemove", (ev, p) => tooltip(`<b>${esc(nombreKo(p.ko))}</b><br>${nf(p.palabras)} ${esc(t("palabras"))}`, ev)).on("mouseleave", () => tooltip(null))
      .on("click", (ev, p) => { location.hash = `estilo?m=obras&a=${encod(p.ko)}`; });
    svg.append("g").selectAll("text").data([...puntos].sort((a, b) => b.palabras - a.palabras)).join("text").attr("class", "etiqueta").style("font-size", 11 * fe + "px")
      .text((p) => nombreKo(p.ko)).attr("x", (p) => x(p.e[0]) + r(p.palabras) + 3).attr("y", (p) => y(p.e[1]) + 4)
      .each(function () { const b = this.getBBox(), c = [b.x, b.y, b.x + b.width, b.y + b.height]; if (chocan(c, puestas)) d3.select(this).attr("display", "none"); else puestas.push(c); });
    tablaEstilo(obras.filter((o) => o.s.palabras >= 400));
  } else {
    const sel = (o) => !autorSel || o.a === autorSel;
    const pts = svg.append("g").selectAll("path").data([...puntos].sort((a, b) => sel(a) - sel(b))).join("path").attr("class", "marca-dato")
      .attr("transform", (o) => `translate(${x(o.e[0])},${y(o.e[1])})`).attr("d", (o) => d3.symbol(simboloGenero(o.g), sel(o) && autorSel ? 120 : 60)())
      .attr("fill", (o) => colorGenero(o.g)).attr("fill-opacity", (o) => sel(o) ? .9 : .12).attr("stroke-width", (o) => sel(o) ? 1.5 : 0)
      .on("mousemove", (ev, o) => tooltip(`<b lang="ko">${esc(o.t)}</b> ${esc(tituloObra(o))}<br>${esc(nombreKo(o.a))}${o.y ? " · " + o.y : ""}`, ev))
      .on("mouseleave", () => tooltip(null)).on("click", function (ev, o) { pts.classed("activa", false); d3.select(this).classed("activa", true); detalleEstilo(o); });
    if (autorSel) svg.append("g").selectAll("text").data(puntos.filter(sel)).join("text").attr("class", "etiqueta").attr("lang", "ko").style("font-size", 10 * fe + "px")
      .text((o) => o.t).attr("x", (o) => x(o.e[0]) + 7).attr("y", (o) => y(o.e[1]) + 4)
      .each(function () { const b = this.getBBox(), c = [b.x, b.y, b.x + b.width, b.y + b.height]; if (chocan(c, puestas)) d3.select(this).attr("display", "none"); else puestas.push(c); });
    tablaEstilo(puntos.filter(sel));
  }
}
function detalleEstilo(o) {
  const s = o.s;
  $("#det-estilo").innerHTML = `<h3 lang="ko">${esc(o.t)}</h3><div>${esc(tituloObra(o))}</div>
    <div class="meta">${esc(nombreKo(o.a))}${o.y ? " · " + o.y : ""} · ${esc(generoT(o.g))}</div>
    <table><tr><td>${esc(t("col_pal"))}</td><td class="num">${nf(s.palabras)}</td></tr><tr><td>${esc(t("col_pxf"))}</td><td class="num">${s.ppf}</td></tr>
    <tr><td>${esc(t("col_div"))}</td><td class="num">${s.div}</td></tr><tr><td>${esc(t("col_hanja"))}</td><td class="num">${s.hanja}</td></tr>
    <tr><td>${esc(t("col_dial"))}</td><td class="num">${s.dial}</td></tr></table>
    <h4>${esc(t("distintivas"))}</h4><p lang="ko">${o.d.map((w) => `<a href="#buscar?q=${encod(w)}">${esc(w)}</a>`).join(" · ")}</p>
    <a class="boton" href="#leer/${encod(o.id)}">${esc(t("nav_leer"))}</a>`;
}
function tablaEstilo(lista) {
  const cols = [["t", "col_obra"], ["palabras", "col_pal"], ["ppf", "col_pxf"], ["div", "col_div"], ["hanja", "col_hanja"], ["dial", "col_dial"]];
  let orden = "palabras", asc = false;
  const pintar = () => {
    const filas = [...lista].sort((a, b) => { const va = orden === "t" ? a.t : a.s[orden], vb = orden === "t" ? b.t : b.s[orden]; return (asc ? 1 : -1) * d3.ascending(va, vb); }).slice(0, 150);
    $("#tabla-estilo").innerHTML = `<p class="cargando">${esc(t("mostrando"))} ${filas.length} ${esc(t("de"))} ${nf(lista.length)}</p><table><thead><tr>${cols.map(([k, l]) => `<th data-k="${k}" class="${k === "t" ? "" : "num"}">${esc(t(l))}${k === orden ? (asc ? " ↑" : " ↓") : ""}</th>`).join("")}</tr></thead>
      <tbody>${filas.map((o) => `<tr><td>${enlaceObra(o)} <small>${esc(nombreKo(o.a))}</small></td>${cols.slice(1).map(([k]) => `<td class="num">${k === "palabras" ? nf(o.s[k]) : o.s[k]}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    document.querySelectorAll("#tabla-estilo th").forEach((th) => th.onclick = () => { if (orden === th.dataset.k) asc = !asc; else { orden = th.dataset.k; asc = orden === "t"; } pintar(); });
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
  "USA": ["Estados Unidos", 38.9, -77.0], "United States": ["Estados Unidos", 38.9, -77.0],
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
  mundo = mundo || await fetch(MUNDO_URL).then((r) => r.json()).catch(() => null);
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
  if (!c.length) return;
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
  const pts = porPais.map(([p, v]) => ({ p, v, info: PAISES[p] })).filter((d) => d.info);
  const W = 520, H = 360;
  const proy = d3.geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: "MultiPoint", coordinates: [[-118, 33], [-35, -56], [5, 45]] });
  const svg = d3.select("#fig-paises").append("svg").attr("viewBox", `0 0 ${W} ${H}`);
  if (mundo) svg.append("path").attr("class", "tierra").attr("d", d3.geoPath(proy)(topojson.feature(mundo, mundo.objects.countries)));
  const r = d3.scaleSqrt().domain([0, d3.max(pts, (d) => d.v.editoriales) || 1]).range([0, 22]);
  svg.selectAll("circle").data(pts).join("circle").attr("class", "marca-dato").attr("fill", "var(--sello)").attr("fill-opacity", .85)
    .attr("cx", (d) => proy([d.info[2], d.info[1]])[0]).attr("cy", (d) => proy([d.info[2], d.info[1]])[1]).attr("r", (d) => r(d.v.editoriales))
    .on("mousemove", (ev, d) => tooltip(`<b>${esc(d.info[0])}</b><br>${d.v.editoriales} ${esc(t("editoriales"))} · ${d.v.titulos} ${esc(t("titulos"))}`, ev)).on("mouseleave", () => tooltip(null));
  svg.selectAll("text").data(pts).join("text").attr("class", "etiqueta").attr("x", (d) => proy([d.info[2], d.info[1]])[0] + r(d.v.editoriales) + 3).attr("y", (d) => proy([d.info[2], d.info[1]])[1] + 4).text((d) => d.info[0]);
}

// ---------- Lector ----------
async function leer(id, params) {
  const { obras, autores, porId } = estado.cat;
  const meta = id ? porId[id] : null;
  const autorSel = params.get("a") || meta?.a || "";
  const genero = estado.filtroGenero || "";
  const lista = obras.filter((o) => (!autorSel || o.a === autorSel) && (!genero || o.g === genero));
  const grupos = d3.groups(lista, (o) => o.c || "");
  vista().innerHTML = `<div class="lector"><nav class="indice" aria-label="${esc(t("elegir"))}">
      <select id="f-autor" aria-label="${esc(t("autor_elegir"))}"><option value="">${esc(t("autor_elegir"))}: ${esc(t("todos_autores"))}</option>${[...autores].sort((a, b) => d3.ascending(nombreAutor(a), nombreAutor(b))).map((a) =>
        `<option value="${esc(a.ko)}" ${a.ko === autorSel ? "selected" : ""}>${esc(nombreAutor(a))} (${a.obras.length})</option>`).join("")}</select>
      <div class="fila-filtros" style="margin-top:.5rem"><select id="f-genero" aria-label="${esc(t("genero"))}"><option value="">${esc(t("genero"))}: ${esc(t("todos"))}</option>${GENEROS.map((g) => `<option value="${g}" ${g === genero ? "selected" : ""}>${esc(generoT(g))}</option>`).join("")}</select>
      <input id="f-titulo" placeholder="${esc(t("buscar_obra"))}" lang="ko" style="flex:1;min-width:8rem"></div>
      <details id="lista-obras" ${!id || innerWidth > 900 ? "open" : ""}><summary>${esc(t("obras"))} (${lista.length})</summary><ul id="ul-obras"></ul></details>
    </nav><article id="obra"></article></div>`;
  const pintarLista = () => {
    const q = $("#f-titulo").value.trim();
    const html = [];
    let n = 0;
    for (const [col, os] of grupos) {
      const f = os.filter((o) => !q || o.t.includes(q) || (tituloObra(o) || "").toLowerCase().includes(q.toLowerCase()));
      if (!f.length || n > 600) continue;
      if (col) html.push(`<li class="coleccion" lang="ko">${esc(col)}</li>`);
      for (const o of f) { if (n++ > 600) break; html.push(`<li><a href="#leer/${encod(o.id)}" ${o.id === id ? 'aria-current="true"' : ""}><span lang="ko">${esc(o.t)}</span>${autorSel ? "" : ` <small>${esc(nombreKo(o.a))}</small>`}${tituloObra(o) ? ` <small>${esc(tituloObra(o))}</small>` : ""}</a></li>`); }
    }
    $("#ul-obras").innerHTML = html.join("");
  };
  pintarLista();
  $("#f-titulo").oninput = pintarLista;
  $("#f-autor").onchange = (e) => { location.hash = "leer" + (e.target.value ? "?a=" + encod(e.target.value) : ""); };
  $("#f-genero").onchange = (e) => { estado.filtroGenero = e.target.value; leer(id, params); };
  if (!meta) {
    const a = autorSel && estado.cat.autor[autorSel];
    $("#obra").innerHTML = a
      ? `<h1>${esc(nombreAutor(a))} <small lang="ko">${esc(a.ko)}${a.hanja ? " " + esc(a.hanja) : ""}</small></h1><div class="sub">${vida(a)}${a.nac_lugar ? " · " + esc(a.nac_lugar) : ""}</div>
         <p>${esc(campo(a, "nota") || "")}</p><p lang="ko" class="aviso">${esc(sinWiki(a.desc_ko))}</p>${leyendaGeneros([...new Set(lista.map((o) => o.g))])}
         <div class="tarjetas">${lista.slice(0, 24).map(tarjeta).join("")}</div>`
      : `<h2>${esc(t("elegir"))}</h2><div class="tarjetas">${["김소월-진달래꽃", "윤동주-서시", "이효석-메밀꽃_필_무렵", "현진건-운수_좋은_날", "이상-날개", "한용운-님의_침묵", "김유정-봄봄", "정지용-향수"].map((i) => porId[i]).filter(Boolean).map(tarjeta).join("")}</div>`;
    return;
  }
  const parte = Math.min(Math.max(0, +(params.get("p") || 0)), meta.np - 1);
  const [p0, pieza] = await Promise.all([datos(`texto/${meta.i}-0.json`), datos(`texto/${meta.i}-${parte}.json`)]);
  if (estado.obraActual?.meta.id !== id) chat.historial = [];
  estado.obraActual = { meta, p0, pieza, parte };
  const tieneTrad = parte === 0 && p0.traduccion && Object.keys(p0.traduccion).length > 0;
  const pref = (k, def) => { const v = guardado("lector_" + k); return v === null ? def : v === "1"; };
  const op = { paralelo: tieneTrad && pref("paralelo", true), notas: pref("notas", true), original: false };
  const autor = estado.cat.autor[meta.a];
  const selectorPartes = meta.np > 1 ? `<div class="partes">${esc(t("parte"))}
      <button class="boton" ${parte === 0 ? "disabled" : ""} data-p="${parte - 1}">←</button>
      <select id="sel-parte">${(p0.partes || d3.range(meta.np).map((k) => String(k + 1))).map((nm, k) => `<option value="${k}" ${k === parte ? "selected" : ""}>${k + 1}. ${esc(nm || "")}</option>`).join("")}</select>
      <button class="boton" ${parte >= meta.np - 1 ? "disabled" : ""} data-p="${parte + 1}">→</button> <span class="cargando">${parte + 1} / ${meta.np}</span></div>` : "";
  $("#obra").innerHTML = `<header class="ficha"><h1 lang="ko">${esc(meta.t)}</h1>
      <div class="sub">${tituloObra(meta) ? esc(tituloObra(meta)) + " · " : ""}<a href="#leer?a=${encod(meta.a)}">${esc(nombreAutor(autor))}</a>${meta.y ? " · " + meta.y : ""}${meta.c ? ` · <span lang="ko">${esc(meta.c)}</span>` : ""}</div>
      <div class="meta"><span>${esc(t("genero"))}: ${esc(generoT(meta.g))}</span><span>${esc(t("col_pal"))}: ${nf(meta.s.palabras)}</span>
        <span>${esc(t("fuente"))}: <a href="${esc(meta.src)}" target="_blank" rel="noopener">Wikisource</a></span><span>${esc(t("licencia"))}: ${esc(meta.lic)}</span></div></header>
    <div class="barra">
      ${tieneTrad ? `<label class="interruptor"><input type="checkbox" id="op-paralelo" ${op.paralelo ? "checked" : ""}>${esc(t("paralelo"))}</label>` : ""}
      ${p0.notas?.length && parte === 0 ? `<label class="interruptor"><input type="checkbox" id="op-notas" ${op.notas ? "checked" : ""}>${esc(t("notas"))}</label>` : ""}
      ${p0.original && parte === 0 ? `<label class="interruptor"><input type="checkbox" id="op-original">${esc(t(meta.ep === "clasico" ? "original_trad" : "original"))}</label>` : ""}
      <button class="boton" id="abrir-chat">${esc(t("abrir_chat"))}</button></div>
    ${selectorPartes}
    ${meta.hm ? `<p class="aviso">${esc(t("hanmun_aviso"))}</p>` : meta.s.arcaico ? `<p class="aviso">${esc(t("arcaico"))}</p>` : ""}
    ${tieneTrad ? `<p class="aviso">${esc(t("trad_trabajo"))}</p>` : ""}
    <div id="texto"></div>${selectorPartes}`;
  document.querySelectorAll("[data-p]").forEach((b) => b.onclick = () => { location.hash = `leer/${encod(id)}?p=${b.dataset.p}`; });
  document.querySelectorAll("#sel-parte").forEach((s) => s.onchange = (e) => { location.hash = `leer/${encod(id)}?p=${e.target.value}`; });
  const notas = parte === 0 ? (p0.notas || []) : [];
  const pintar = () => pintarTexto(pieza, p0, meta, op, notas, params.has("l") ? +params.get("l") : -1, params.get("q") || "");
  const enlazar = (sel, k) => { const el = $(sel); if (el) el.onchange = (e) => { op[k] = e.target.checked; if (k !== "original") guardado("lector_" + k, op[k] ? "1" : "0"); pintar(); }; };
  enlazar("#op-paralelo", "paralelo"); enlazar("#op-notas", "notas"); enlazar("#op-original", "original");
  $("#abrir-chat").onclick = () => abrirChat();
  pintar();
}
function pintarTexto(pieza, p0, meta, op, notas, lineaDestacada, busq) {
  const caja = $("#texto");
  if (op.original) { caja.className = ""; caja.innerHTML = `<div class="original" lang="ko">${esc(p0.original)}</div>`; return; }
  const terminos = op.notas ? notas : [];
  caja.className = "texto" + (meta.g !== "poesía" ? " prosa" : "") + (op.paralelo ? " paralelo" : "");
  caja.setAttribute("lang", "ko");
  const marcar = (w) => (busq && w.includes(busq) ? esc(w).replace(esc(busq), `<mark class="busq">${esc(busq)}</mark>`) : esc(w));
  let primera = -1;
  caja.innerHTML = pieza.lineas.map((ln, k) => {
    if (!ln.trim()) return `<div class="linea vacia"></div>`;
    if (busq && primera < 0 && ln.includes(busq)) primera = k;
    let j = 0;
    const unidades = meta.hm ? ln.split(/\s+/).filter(Boolean).flatMap((w) => w.match(/[\u3400-\u9fff\uf900-\ufaff]|[^\u3400-\u9fff\uf900-\ufaff]+/g) || [w]) : ln.split(/\s+/).filter(Boolean);
    const palabras = unidades.map((w) => {
      const nota = terminos.findIndex((n) => w.includes(n.t) || (n.t.includes(" ") && n.t.split(" ")[0] === w));
      return `<span class="pal${nota >= 0 ? " nota" : ""}" data-k="${k}" data-j="${j++}" ${nota >= 0 ? `data-n="${nota}"` : ""} tabindex="0">${marcar(w)}</span>`;
    }).join(meta.hm ? "" : " ");
    const es = op.paralelo ? `<div class="es" lang="es">${esc(p0.traduccion?.[k] || "")}</div>` : "";
    return `<div class="linea${k === lineaDestacada ? " resaltada" : ""}" id="l${k}"><button class="preg" data-k="${k}" aria-label="${esc(t("preguntar"))}" title="${esc(t("preguntar"))}">?</button><div>${palabras}</div>${es}</div>`;
  }).join("");
  caja.onclick = (ev) => {
    const p = ev.target.closest(".pal"), q = ev.target.closest(".preg");
    if (q) { abrirChat(+q.dataset.k); return; }
    if (p) mostrarGlosa(p, pieza, terminos);
  };
  caja.onkeydown = (ev) => { if (ev.key === "Enter" && ev.target.classList.contains("pal")) mostrarGlosa(ev.target, pieza, terminos); };
  const destino = lineaDestacada >= 0 ? lineaDestacada : primera;
  if (destino >= 0 && $("#l" + destino)) { $("#l" + destino).classList.add("resaltada"); $("#l" + destino).scrollIntoView({ block: "center" }); }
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
async function mostrarGlosa(el, pieza, terminos) {
  document.querySelectorAll(".popover").forEach((p) => p.remove());
  document.querySelectorAll(".pal.activa").forEach((p) => p.classList.remove("activa"));
  el.classList.add("activa");
  const k = +el.dataset.k, w = el.textContent;
  const pop = document.createElement("div");
  pop.className = "popover"; pop.setAttribute("role", "dialog");
  pop.innerHTML = `<div class="w" lang="ko">${esc(w)}</div><p class="cargando">${esc(t("cargando"))}</p>`;
  document.body.appendChild(pop);
  const r = el.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(r.left + scrollX, scrollX + innerWidth - pop.offsetWidth - 8)) + "px";
  pop.style.top = (r.bottom + scrollY + 6) + "px";
  const analisis = (await datos(`morf/${clave(w)}.json`).catch(() => ({})))[w] || "";
  const morfs = analisis ? analisis.split("+").map((s) => { const i = s.lastIndexOf("/"); return [s.slice(0, i), s.slice(i + 1)]; }) : [];
  const lemas = morfs.filter((m) => !/^S[FPSEOWH]/.test(m[1])).map(([f, tg]) => [f, tg, lemaDe(f, tg)]);
  const glos = {};
  await Promise.all([...new Set(lemas.map((m) => clave(m[2])))].map(async (c) => Object.assign(glos, await datos(`glosa/${c}.json`).catch(() => ({})))));
  const et = ETIQUETAS[estado.idioma] || ETIQUETAS.es;
  const bloques = lemas.map(([f, tg, lema]) => {
    const g = glos[lema], gram = GRAMATICA[f + "/" + tg];
    let cuerpo = "";
    if (g && (g.es || g.en)) {
      const es = g.es ? `<div><b>${esc(t("glosa_es"))}:</b> ${esc(g.es)}<span class="badge">${esc(t(g.es_fuente === "auto" ? "auto" : "wikcionario"))}</span></div>` : "";
      const en = g.en ? `<div><b>${esc(t("glosa_en"))}:</b> ${esc(g.en)}</div>` : "";
      cuerpo = estado.idioma === "en" ? en + es : es + en;
      cuerpo += `<div class="rr">${esc(g.rr || "")}${g.hanja ? ` · <span lang="zh">${esc(g.hanja)}</span>` : ""} · ${nf(g.f)} ${esc(t("frec"))}</div>`;
    } else if (gram && estado.idioma === "es") cuerpo = `<div>${esc(gram)}</div>`;
    else if (g) cuerpo = `<div class="rr">${esc(t("sin_glosa"))} · ${nf(g.f)} ${esc(t("frec"))}</div>`;
    return `<div class="morf"><span class="lema" lang="ko">${esc(lema)}</span> <span class="pos">${esc(et[tg.split("-")[0]] || tg)}</span>${cuerpo}
      ${/^(NN|VV|VA|MAG|XR)/.test(tg) && lema.length > 1 ? `<div class="acciones"><button data-q="${esc(lema)}">${esc(t("ver_conc"))}</button></div>` : ""}</div>`;
  }).join("");
  const chars = [...new Set(w.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g) || [])];
  let hanjaHtml = "";
  if (chars.length) {
    const hj = await datos("hanja.json").catch(() => ({}));
    hanjaHtml = `<div class="morf"><div class="rr">${esc(t("caracteres"))}</div>${chars.map((c) => `<div><span class="lema" lang="zh">${esc(c)}</span> <b lang="ko">${esc(hj[c]?.[0] || "")}</b> ${esc(significadoHanja(hj[c]?.[1]))}</div>`).join("")}</div>`;
  }
  const n = el.dataset.n !== undefined ? terminos[+el.dataset.n] : null;
  const nota = n ? `<div class="morf"><div class="nota-ed">${esc(t("nota_ed"))}</div>${esc(estado.idioma === "en" ? n.en : n.es)}</div>` : "";
  if (!pop.isConnected) return;
  pop.innerHTML = `<button class="cerrar" aria-label="${esc(t("cerrar"))}">×</button><div class="w" lang="ko">${esc(w)}</div><div class="rr">${esc(t("morfemas"))}</div>${nota}${hanjaHtml}${bloques || (hanjaHtml ? "" : `<p class="rr">${esc(t("sin_glosa"))}</p>`)}
    <div class="acciones"><button data-chat="${k}">${esc(t("preguntar"))}</button></div>`;
  pop.style.left = Math.max(8, Math.min(r.left + scrollX, scrollX + innerWidth - pop.offsetWidth - 8)) + "px";
  pop.querySelector(".cerrar").onclick = () => { pop.remove(); el.classList.remove("activa"); el.focus(); };
  pop.querySelectorAll("[data-q]").forEach((b) => b.onclick = () => { pop.remove(); location.hash = "buscar?q=" + encod(b.dataset.q); });
  pop.querySelector("[data-chat]").onclick = () => { pop.remove(); abrirChat(k); };
}
document.addEventListener("click", (ev) => { if (!ev.target.closest(".popover, .pal")) document.querySelectorAll(".popover").forEach((p) => p.remove()); });
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") document.querySelectorAll(".popover").forEach((p) => p.remove()); });

// ---------- Concordancias ----------
const POR_PAGINA = 25;
async function buscar(_, params) {
  const q = params.get("q") || "", modo = params.get("m") || "lema", autorSel = params.get("a") || "", pag = +(params.get("pg") || 0);
  const { obras, autores } = estado.cat;
  vista().innerHTML = `<h2>${esc(t("buscar_t"))}</h2><p class="intro">${esc(t("buscar_p"))}</p>
    <form class="buscador" id="f-buscar" style="grid-template-columns:1fr auto auto auto"><input id="q" lang="ko" value="${esc(q)}" autocomplete="off" aria-label="${esc(t("buscar"))}">
      <select id="modo"><option value="lema" ${modo === "lema" ? "selected" : ""}>${esc(t("modo_lema"))}</option><option value="literal" ${modo === "literal" ? "selected" : ""}>${esc(t("modo_literal"))}</option></select>
      <select id="autor"><option value="">${esc(t("todos_autores"))}</option>${[...autores].sort((a, b) => d3.ascending(nombreAutor(a), nombreAutor(b))).map((a) => `<option value="${esc(a.ko)}" ${a.ko === autorSel ? "selected" : ""}>${esc(nombreAutor(a))}</option>`).join("")}</select>
      <button class="boton principal">${esc(t("buscar"))}</button></form><div id="res"></div>`;
  $("#f-buscar").onsubmit = (e) => { e.preventDefault(); location.hash = `buscar?q=${encod($("#q").value.trim())}&m=${$("#modo").value}&a=${encod($("#autor").value)}`; };
  if (!q) return;
  let hits = [], total = 0;
  if (modo === "lema") {
    const entrada = (await datos(`conc/${clave(q)}.json`).catch(() => ({})))[q];
    if (entrada) { total = entrada[0]; hits = entrada[1].map(([i, p, l]) => ({ i, p, l })).sort((a, b) => (obras[a.i].y || 9999) - (obras[b.i].y || 9999)); }
    if (autorSel) hits = hits.filter((h) => obras[h.i].a === autorSel);
  } else {
    if (!autorSel) { $("#res").innerHTML = `<p class="aviso">${esc(t("literal_autor"))}</p>`; return; }
    const a = estado.cat.autor[autorSel];
    for (const i of a.obras) {
      for (let p = 0; p < obras[i].np; p++) {
        $("#res").innerHTML = `<p class="cargando">${esc(t("cargando"))} ${esc(obras[i].t)}</p>`;
        const pz = await datos(`texto/${i}-${p}.json`);
        pz.lineas.forEach((ln, l) => { if (ln.includes(q)) hits.push({ i, p, l }); });
      }
    }
    total = hits.length;
  }
  if (!hits.length) { $("#res").innerHTML = `<p>${esc(t("sin_resultados"))}</p>`; return; }
  const raiz = modo === "lema" && /다$/.test(q) && q.length > 1 ? q.slice(0, -1) : q;
  const pagina = hits.slice(pag * POR_PAGINA, (pag + 1) * POR_PAGINA);
  const piezas = await Promise.all(pagina.map((h) => datos(`texto/${h.i}-${h.p}.json`)));
  const filas = pagina.map((h, k) => {
    const ln = piezas[k].lineas[h.l] || "";
    let clv = raiz, i = ln.indexOf(clv);
    if (i < 0 && clv.length > 1) { clv = clv.slice(0, -1); i = ln.indexOf(clv); }
    const largo = i < 0 ? 0 : clv.length;
    const izq = i < 0 ? ln.slice(0, 50) : ln.slice(Math.max(0, i - 50), i), der = i < 0 ? "" : ln.slice(i + largo, i + largo + 50);
    const o = obras[h.i];
    return `<div class="resultado" lang="ko"><div class="izq"><span>${esc(izq)}</span></div><div class="clave">${esc(i < 0 ? "" : ln.slice(i, i + largo))}</div><div class="der">${esc(der)}</div>
      <div class="ref"><a href="#leer/${encod(o.id)}?p=${h.p}&l=${h.l}">${esc(o.t)}</a> · ${esc(nombreKo(o.a))}${o.y ? " · " + o.y : ""}</div></div>`;
  });
  const porAutor = d3.rollups(hits, (v) => v.length, (h) => obras[h.i].a).sort((a, b) => b[1] - a[1]);
  const paginas = Math.ceil(hits.length / POR_PAGINA);
  const base = `buscar?q=${encod(q)}&m=${modo}&a=${encod(autorSel)}`;
  $("#res").innerHTML = `<p class="resumen-res">${nf(total)} ${esc(t("resultados"))}${hits.length < total ? ` · ${esc(t("muestra"))}: ${nf(hits.length)}` : ""} · ${porAutor.slice(0, 8).map(([a, n]) => `${esc(nombreKo(a))} ${n}`).join(" · ")}</p>
    ${filas.join("")}
    <div class="paginador">${pag > 0 ? `<a class="boton" href="#${base}&pg=${pag - 1}">${esc(t("anterior"))}</a>` : ""}<span>${pag + 1} / ${paginas}</span>${pag < paginas - 1 ? `<a class="boton" href="#${base}&pg=${pag + 1}">${esc(t("siguiente"))}</a>` : ""}</div>`;
}

// ---------- Chat (clave propia, cualquier servicio compatible con OpenAI) ----------
const chat = { historial: [], modo: "inv", linea: null };
function configChat() {
  const def = { endpoint: "http://localhost:11434/v1", modelo: "qwen2.5:7b", clave: "" };
  try { return JSON.parse(guardado("chat_config") || "null") || def; } catch (e) { return def; }
}
function abrirChat(linea) {
  const panel = $("#chat"), oa = estado.obraActual;
  chat.linea = linea ?? null;
  const cfg = configChat();
  const lineaTxt = oa && linea != null ? oa.pieza.lineas[linea] : "";
  panel.hidden = false;
  panel.innerHTML = `<header><h2 id="chat-titulo">${esc(t("chat_t"))}</h2><button class="icono" id="cerrar-chat" aria-label="${esc(t("cerrar"))}">×</button></header>
    ${oa ? `<div class="contexto" lang="ko">${esc(oa.meta.t)} · ${esc(oa.meta.a)}${lineaTxt ? `<br>«${esc(lineaTxt.slice(0, 200))}»` : ""}</div>` : ""}
    <div class="segmento" style="padding:.6rem 1rem 0;display:flex;gap:.4rem"><button data-m="inv" aria-pressed="${chat.modo === "inv"}">${esc(t("chat_modo_inv"))}</button><button data-m="apr" aria-pressed="${chat.modo === "apr"}">${esc(t("chat_modo_apr"))}</button></div>
    <details><summary>${esc(t("chat_config"))}</summary>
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
    const texto = oa.pieza.lineas.join("\n");
    const autor = estado.cat.autor[oa.meta.a];
    ctx = `\n\nObra: «${oa.meta.t}»${oa.meta.es ? ` (${oa.meta.es})` : ""}, de ${oa.meta.a} (${autor.es}, ${autor.nac}–${autor.muerte})${oa.meta.y ? ", " + oa.meta.y : ""}, ${oa.meta.g}.`
      + (oa.meta.np > 1 ? ` Parte ${oa.parte + 1} de ${oa.meta.np}.` : "")
      + `\nTexto (dominio público):\n${texto.length > 14000 ? texto.slice(0, 14000) + "\n[…]" : texto}`;
    if (chat.linea != null) ctx += `\n\nLa persona pregunta en particular por esta línea: «${oa.pieza.lineas[chat.linea]}»` + (oa.parte === 0 && oa.p0.traduccion?.[chat.linea] ? ` (traducción de trabajo: «${oa.p0.traduccion[chat.linea]}»)` : "");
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
