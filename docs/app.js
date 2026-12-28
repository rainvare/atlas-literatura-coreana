/* Atlas de la literatura coreana · interfaz «chaekgeori tech». Dependencias: d3 y topojson-client. */
"use strict";

// ---------- Estado, idioma y utilidades ----------
const guardado = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
const estado = { idioma: guardado("idioma") || (navigator.language || "es").slice(0, 2), cache: {} };
if (!TEXTOS[estado.idioma]) estado.idioma = "es";
const t = (k) => (TEXTOS[estado.idioma][k] ?? TEXTOS.es[k] ?? k);
const $ = (s, r = document) => r.querySelector(s);
// los separadores ornamentales de Wikisource (🙝🙟) no existen en muchas fuentes: se ven como cuadritos
const esc = (s) => String(s ?? "").replace(/[\u{1F650}-\u{1F67F}]+/gu, "· · ·").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = (n) => new Intl.NumberFormat(estado.idioma).format(n);
const vista = () => $("#vista");
const encod = (id) => encodeURIComponent(id);
const MOV = !matchMedia("(prefers-reduced-motion: reduce)").matches;
const DUR = MOV ? 650 : 0;
const cap = (s) => String(s).replace(/^./, (c) => c.toUpperCase());

async function datos(nombre) {
  if (!estado.cache[nombre]) estado.cache[nombre] = fetch("datos/" + nombre).then((r) => { if (!r.ok) throw new Error(nombre); return r.json(); });
  return estado.cache[nombre];
}
function clave(s) { const c = s.codePointAt(0); return c >= 0xac00 && c <= 0xd7a3 ? String(Math.floor((c - 0xac00) / 28)) : "x"; }
const lemaDe = (f, tag) => (/^(VV|VA|VX|VCP|VCN)/.test(tag) ? f + "다" : f);

async function catalogo() {
  if (!estado.cat) {
    const [obras, autores, periodos] = await Promise.all([datos("obras.json"), datos("autores.json"), datos("periodos.json")]);
    estado.cat = { obras, autores, periodos, porId: Object.fromEntries(obras.map((o) => [o.id, o])), autor: Object.fromEntries(autores.map((a) => [a.ko, a])) };
  }
  return estado.cat;
}
const sinWiki = (s) => String(s || "").replace(/\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]/g, "$1").replace(/\[\[(?:[^:\]]*:)?([^\]]*)$/g, "$1").replace(/'''?|''/g, "");
const significadoHanja = (s) => String(s || "").replace(/hanja form of \S+ \((?:“|")?([^”")]+)(?:”|")?\)/g, "$1");
const vida = (a) => `${a.nac ?? "?"}–${a.muerte ?? "?"}`;
function tituloObra(o) { if (estado.idioma === "ko") return o.t; return (estado.idioma === "en" ? o.en : o.es) || ""; }
function nombreAutor(a) { return estado.idioma === "ko" ? a.ko : a.es; }
function nombreKo(ko) { const a = estado.cat?.autor[ko]; return a ? nombreAutor(a) : ko; }
function campo(o, base) { return o[base + "_" + estado.idioma] || o[base + "_es"] || o[base] || ""; }
const nombreP = (p) => (p ? (estado.idioma === "ko" ? p.ko : estado.idioma === "en" ? p.en : p.es) : "");
const GENEROS = ["poesía", "narrativa", "ensayo", "infantil", "teatro"];
const claveGen = { "poesía": "poesia", "narrativa": "narrativa", "ensayo": "ensayo", "infantil": "infantil", "teatro": "teatro" };
const generoT = (g) => t(claveGen[g] || g);
const colorGenero = (g) => `var(--g-${claveGen[g] || "poesia"})`;
const simboloGenero = (g) => ({ "poesía": d3.symbolCircle, "narrativa": d3.symbolSquare, "ensayo": d3.symbolTriangle, "infantil": d3.symbolDiamond, "teatro": d3.symbolStar }[g] || d3.symbolCircle);
const escalaTexto = (anchoVista, sel) => Math.min(2.4, Math.max(1, anchoVista / ($(sel)?.clientWidth || anchoVista)));
function chocan(caja, puestas) { return puestas.some((p) => !(caja[2] < p[0] || caja[0] > p[2] || caja[3] < p[1] || caja[1] > p[3])); }
const enlaceObra = (o, extra = "") => `<a href="#leer/${encod(o.id)}${extra}" lang="ko">${esc(o.t)}</a>`;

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
  document.documentElement.dataset.tema = tema; guardado("tema", tema);
  $('meta[name="theme-color"]')?.setAttribute("content", tema === "claro" ? "#ffffff" : "#0d2422");
  const bt = $("#tema"); if (bt) bt.innerHTML = ico(tema === "claro" ? "luna" : "sol");
}
function leyendaGeneros(gs = GENEROS, interactiva = false) {
  const s = (g) => `<svg width="14" height="14" aria-hidden="true"><path transform="translate(7,7)" d="${d3.symbol(simboloGenero(g), 70)()}" fill="${colorGenero(g)}"/></svg>`;
  return `<div class="leyenda">${gs.map((g) => interactiva
    ? `<button data-gen="${g}" aria-pressed="${estado.f.gen.has(g)}">${s(g)}${esc(generoT(g))}</button>`
    : `<span>${s(g)}${esc(generoT(g))}</span>`).join("")}</div>`;
}
// Números que suben al aparecer.
function contar(raiz = document) {
  raiz.querySelectorAll("[data-cuenta]").forEach((el) => {
    const fin = +el.dataset.cuenta, dec = Number.isInteger(fin) ? 0 : 1;
    const fmt = (v) => new Intl.NumberFormat(estado.idioma, { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v);
    if (!MOV) { el.textContent = fmt(fin); return; }
    const t0 = performance.now(), d = 900;
    const paso = (ahora) => { const k = Math.min(1, (ahora - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(dec ? fin * e : Math.round(fin * e)); if (k < 1) requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  });
}
const kpi = (n, etiqueta, color) => `<div class="kpi entra" style="--k:${color || "var(--oro)"}"><b data-cuenta="${n}">${nf(n)}</b><span>${esc(etiqueta)}</span></div>`;
function cabeza(etq, titulo, intro, extra = "") {
  return `<div class="cabeza-vista entra"><div><div class="etiqueta-vista">${esc(etq)}</div><h1>${esc(titulo)}</h1>${intro ? `<p class="intro">${esc(intro)}</p>` : ""}</div>${extra}</div>`;
}

// ---------- Filtros compartidos entre vistas ----------
estado.f = { ep: "todo", gen: new Set(GENEROS), per: "", autor: "", y0: null, y1: null };
function filtrar(obras, f = estado.f) {
  return obras.filter((o) => (f.ep === "todo" || o.ep === f.ep) && f.gen.has(o.g) && (!f.per || o.p === f.per) && (!f.autor || o.a === f.autor)
    && (f.y0 == null || (o.y && o.y >= f.y0)) && (f.y1 == null || (o.y && o.y <= f.y1)));
}
function hayFiltros() { const f = estado.f; return f.ep !== "todo" || f.gen.size < GENEROS.length || f.per || f.autor || f.y0 != null || f.y1 != null; }
/* Barra de filtros: se pinta una vez por vista; cada cambio llama a alCambiar() para repintar solo los paneles. */
function barraFiltros(alCambiar, opciones = {}) {
  const { autores, periodos, obras } = estado.cat, f = estado.f;
  const ps = periodos.filter((p) => f.ep === "todo" || !!p.clasico === (f.ep === "clasico"));
  const lista = [...autores].sort((a, b) => d3.ascending(nombreAutor(a), nombreAutor(b)));
  const html = `<div class="filtros entra" id="filtros">
    <div class="grupo"><div class="segmento" role="group">${["todo", "moderno", "clasico"].map((e) => `<button data-ep="${e}" aria-pressed="${f.ep === e}">${esc(t("ep_" + e))}</button>`).join("")}</div></div>
    <div class="grupo">${GENEROS.map((g) => `<button class="chip-f" data-g="${g}" style="--c:${colorGenero(g)}" aria-pressed="${f.gen.has(g)}"><i></i>${esc(generoT(g))}</button>`).join("")}</div>
    <button class="btn fantasma" id="f-mas" style="display:none">${esc(t("mas_filtros"))}</button>
    <div class="grupo secundario">
      <select id="f-per" aria-label="${esc(t("periodo"))}"><option value="">${esc(t("periodo"))}: ${esc(t("todos"))}</option>${ps.map((p) => `<option value="${p.id}" ${p.id === f.per ? "selected" : ""}>${esc(nombreP(p))}</option>`).join("")}</select>
      ${opciones.sinAutor ? "" : `<select id="f-autor" aria-label="${esc(t("autor_elegir"))}"><option value="">${esc(t("todos_autores"))}</option>${lista.map((a) => `<option value="${esc(a.ko)}" ${a.ko === f.autor ? "selected" : ""}>${esc(nombreAutor(a))}</option>`).join("")}</select>`}
      ${opciones.sinAnios ? "" : `<span class="grupo"><label class="min" for="f-y0">${esc(t("anio"))}</label><input type="number" id="f-y0" placeholder="${esc(t("desde"))}" value="${f.y0 ?? ""}" min="500" max="1962"><input type="number" id="f-y1" placeholder="${esc(t("hasta"))}" value="${f.y1 ?? ""}" min="500" max="1962"></span>`}
      <button class="btn fantasma" id="f-reset" ${hayFiltros() ? "" : "disabled"}>${esc(t("limpiar"))}</button>
    </div>
    <span class="cargando" id="f-cuenta" style="margin-left:auto"></span></div>`;
  const montar = () => {
    const raiz = $("#filtros");
    const cambio = (repintarBarra = false) => {
      if (repintarBarra) { raiz.outerHTML = barraFiltros(alCambiar, opciones).html; barraFiltros(alCambiar, opciones).montar(); }
      $("#f-reset") && ($("#f-reset").disabled = !hayFiltros());
      $("#f-cuenta").textContent = `${nf(filtrar(obras).length)} ${t("obra_n")}`;
      alCambiar();
    };
    raiz.querySelectorAll("[data-ep]").forEach((b) => b.onclick = () => { f.ep = b.dataset.ep; f.per = ""; cambio(true); });
    raiz.querySelectorAll("[data-g]").forEach((b) => b.onclick = () => {
      const g = b.dataset.g;
      if (f.gen.size === GENEROS.length) { f.gen = new Set([g]); } else if (f.gen.has(g)) { f.gen.delete(g); if (!f.gen.size) f.gen = new Set(GENEROS); } else f.gen.add(g);
      raiz.querySelectorAll("[data-g]").forEach((x) => x.setAttribute("aria-pressed", f.gen.has(x.dataset.g)));
      cambio();
    });
    $("#f-per").onchange = (e) => { f.per = e.target.value; cambio(); };
    if ($("#f-autor")) $("#f-autor").onchange = (e) => { f.autor = e.target.value; cambio(); };
    const anio = (el, k) => { if (el) el.onchange = () => { const v = parseInt(el.value, 10); f[k] = Number.isFinite(v) ? v : null; cambio(); }; };
    anio($("#f-y0"), "y0"); anio($("#f-y1"), "y1");
    $("#f-reset").onclick = () => { estado.f = { ep: "todo", gen: new Set(GENEROS), per: "", autor: "", y0: null, y1: null }; Object.assign(f, estado.f); cambio(true); };
    if (innerWidth <= 900) { const m = $("#f-mas"); m.style.display = ""; m.onclick = () => raiz.classList.toggle("abierto"); }
    $("#f-cuenta").textContent = `${nf(filtrar(obras).length)} ${t("obra_n")}`;
  };
  return { html, montar };
}

// ---------- Enrutado ----------
const VISTAS = { inicio, clasica, mapa, tiempo, red, estilo, fuera, traducciones, leer, buscar, acerca };
async function enrutar() {
  const [nombre, ...resto] = (location.hash.slice(1) || "inicio").split("/");
  const crudo = resto.join("/");
  const [base] = nombre.split("?");
  const [idParte, query] = (resto.length ? crudo : nombre).split("?");
  const f = VISTAS[base] || inicio;
  document.querySelectorAll("#pestanas a").forEach((a) => {
    const on = a.getAttribute("href") === "#" + (VISTAS[base] ? base : "inicio");
    a.setAttribute("aria-current", on ? "page" : "false");
    if (on) a.scrollIntoView({ inline: "center", block: "nearest" });
  });
  tooltip(null);
  redSim?.stop(); redSim = null;
  if (base !== "leer") estado.obraActual = null;
  $("#chat").hidden = true;
  const v = vista();
  v.classList.add("cambiando");
  const params = new URLSearchParams(query || "");
  try { await catalogo(); await f(resto.length ? decodeURIComponent(idParte) : "", params); }
  catch (e) { console.error(e); v.innerHTML = `<p class="aviso">Error: ${esc(e.message)}</p>`; }
  requestAnimationFrame(() => v.classList.remove("cambiando"));
  contar(v);
  revelar();
}

// ---------- Inicio ----------
/* Chaekgeori: estante pintado al estilo de las pinturas de libros coreanas.
   Cada lomo es una obra del corpus y abre el lector. */
const LIBROS_HERO = ["김소월-진달래꽃", "윤동주-서시", "한용운-님의_침묵", "이상-날개", "이효석-메밀꽃_필_무렵", "현진건-운수_좋은_날", "김동인-감자",
  "허균-홍길동전", "김만중-구운몽", "작자_미상-청산별곡", "김유정-봄봄", "김유정-동백꽃", "윤동주-별_헤는_밤", "이육사-광야", "이육사-청포도", "이상화-나의_침실로",
  "김소월-산유화", "작자_미상-심청전", "작자_미상-흥부전", "작자_미상-가시리", "심훈-상록수", "이광수-무정", "채만식-탁류", "채만식-태평천하", "현진건-빈처",
  "나도향-물레방아", "나도향-벙어리_삼룡이", "김동인-배따라기", "이상-봉별기", "김소월-엄마야_누나야", "윤동주-소년", "이육사-절정", "현진건-B사감과_러브레터",
  "채만식-레디메이드_인생", "노천명-자화상", "김기림-유리창"];
const TAPAS = ["#26364f", "#2b2724", "#b48a4e", "#ece2cb", "#7f8fa3", "#9aa88c", "#5b3a2e", "#3f5a6b", "#d9c9a4", "#8a5a44", "#46413a", "#c7b07a"];
// Texturas y luces del chaekgeori: madera veteada, papel hanji, tela de los lomos, latón, sombras.
const CG_DEFS = `<defs>
  <linearGradient id="cg-madera" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6a4730"/><stop offset=".55" stop-color="#4e3322"/><stop offset="1" stop-color="#36231a"/></linearGradient>
  <linearGradient id="cg-madera-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5e3f2b"/><stop offset="1" stop-color="#3f2a1d"/></linearGradient>
  <filter id="cg-f-veta" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.006 0.09" numOctaves="4" seed="7"/>
    <feColorMatrix values="0 0 0 0 .22  0 0 0 0 .13  0 0 0 0 .07  0 0 0 -1.6 1.15"/></filter>
  <pattern id="cg-veta" patternUnits="userSpaceOnUse" width="640" height="540"><rect width="640" height="540" filter="url(#cg-f-veta)"/></pattern>
  <filter id="cg-f-hanji" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3"/>
    <feColorMatrix values="0 0 0 0 .45  0 0 0 0 .36  0 0 0 0 .22  0 0 0 -.9 .55"/></filter>
  <pattern id="cg-hanji" patternUnits="userSpaceOnUse" width="200" height="200"><rect width="200" height="200" filter="url(#cg-f-hanji)"/></pattern>
  <filter id="cg-f-tela" x="0" y="0" width="100%" height="100%"><feTurbulence type="turbulence" baseFrequency="1.4 .35" numOctaves="1" seed="9"/>
    <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.2 .9"/></filter>
  <pattern id="cg-tela" patternUnits="userSpaceOnUse" width="160" height="160"><rect width="160" height="160" filter="url(#cg-f-tela)"/></pattern>
  <filter id="cg-f-grano" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="2"/>
    <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -.7 .38"/></filter>
  <pattern id="cg-grano" patternUnits="userSpaceOnUse" width="240" height="240"><rect width="240" height="240" filter="url(#cg-f-grano)"/></pattern>
  <linearGradient id="cg-lomo" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".18" stop-color="#000" stop-opacity=".05"/>
    <stop offset=".38" stop-color="#fff" stop-opacity=".22"/><stop offset=".55" stop-color="#fff" stop-opacity=".04"/><stop offset=".85" stop-color="#000" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
  <linearGradient id="cg-lomo-h" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset=".35" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>
  <linearGradient id="cg-oro" x1="0" x2="1"><stop offset="0" stop-color="#8a6420"/><stop offset=".4" stop-color="#f3d488"/><stop offset=".6" stop-color="#d3a94e"/><stop offset="1" stop-color="#6e4e16"/></linearGradient>
  <linearGradient id="cg-laton" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1d58c"/><stop offset=".5" stop-color="#b98a35"/><stop offset="1" stop-color="#6b4e1f"/></linearGradient>
  <pattern id="cg-hojas" patternUnits="userSpaceOnUse" width="4" height="1.6"><rect width="4" height="1.6" fill="#efe6d0"/><rect y="1.1" width="4" height=".5" fill="#b9ab8c"/></pattern>
  <radialGradient id="cg-fondo" cx=".5" cy=".3" r=".95"><stop offset="0" stop-color="#f2e7cd"/><stop offset=".7" stop-color="#dccaa3"/><stop offset="1" stop-color="#c4ae82"/></radialGradient>
  <linearGradient id="cg-ao" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#2a1a10" stop-opacity=".55"/><stop offset=".22" stop-color="#2a1a10" stop-opacity=".08"/><stop offset=".85" stop-color="#2a1a10" stop-opacity="0"/><stop offset="1" stop-color="#2a1a10" stop-opacity=".25"/></linearGradient>
  <linearGradient id="cg-ao-l" x1="0" x2="1"><stop offset="0" stop-color="#2a1a10" stop-opacity=".35"/><stop offset=".1" stop-color="#2a1a10" stop-opacity="0"/><stop offset=".9" stop-color="#2a1a10" stop-opacity="0"/><stop offset="1" stop-color="#2a1a10" stop-opacity=".3"/></linearGradient>
  <linearGradient id="cg-canto" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".25" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
  <radialGradient id="cg-luz" cx=".32" cy=".12" r="1"><stop offset="0" stop-color="#fff6dc" stop-opacity=".18"/><stop offset=".5" stop-color="#fff6dc" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>
  <radialGradient id="cg-celadon" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#cfe6d2"/><stop offset=".55" stop-color="#9fc3a6"/><stop offset="1" stop-color="#6f9a7a"/></radialGradient>
  <radialGradient id="cg-granada" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#d9545b"/><stop offset=".6" stop-color="#a3242c"/><stop offset="1" stop-color="#5e1218"/></radialGradient>
  <filter id="cg-sombra" x="-20%" y="-20%" width="150%" height="140%"><feDropShadow dx="3" dy="1.5" stdDeviation="2.2" flood-color="#1d0f06" flood-opacity=".45"/></filter>
  <filter id="cg-blur"><feGaussianBlur stdDeviation="2"/></filter>
</defs>`;
function chaekgeori() {
  const { porId } = estado.cat;
  const vistos = new Set(LIBROS_HERO);
  const extra = estado.cat.obras.filter((o) => !vistos.has(o.id) && o.t.replace(/\s/g, "").length <= 7 && !/[a-zA-Z0-9(]/.test(o.t) && estado.cat.autor[o.a]?.obras.length >= 25)
    .sort((a, b) => d3.ascending(a.t.length * 7 + a.id.length, b.t.length * 7 + b.id.length));
  const cola = [...LIBROS_HERO.map((id) => porId[id]).filter(Boolean), ...d3.shuffler(d3.randomLcg(5))(extra.slice())];
  let n = 0;
  const sig = () => cola[n++ % cola.length];
  const az = d3.randomLcg(11);
  const R = (a, b) => a + az() * (b - a);
  const W = 640, H = 540, F = 9; // F = grosor de la madera
  const out = [];
  const titulo = (o) => `${o.t} — ${nombreKo(o.a)}${o.y ? ", " + o.y : ""}`;
  const claro = (c) => ["#ece2cb", "#d9c9a4", "#c7b07a", "#b48a4e", "#9aa88c"].includes(c);
  // caja con profundidad: fondo, techo sombreado, lateral y piso
  const caja = (x, y, w, h) => {
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#cg-fondo)"/>`,
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#cg-hanji)" opacity=".55"/>`,
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#cg-ao)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#cg-ao-l)"/>`,
      `<path d="M${x} ${y}h${w}l-10 10H${x + 10}V${y + h - 6}L${x} ${y + h}z" fill="#000" opacity=".13"/>`,
      `<path d="M${x} ${y + h}l10 -6H${x + w - 6}l6 6z" fill="#fff" opacity=".22"/>`);
  };
  // libros de pie, de izquierda a derecha; devuelve la x final
  const dePie = (x, base, ancho, hmin, hmax, inclinarUltimo = false) => {
    out.push(`<g filter="url(#cg-sombra)">`);
    const fin = dePie0(x, base, ancho, hmin, hmax, inclinarUltimo);
    out.push(`</g>`);
    return fin;
  };
  const dePie0 = (x, base, ancho, hmin, hmax, inclinarUltimo) => {
    let cx = x;
    while (cx < x + ancho - 14) {
      const o = sig(), w = Math.min(Math.round(R(15, 23)), x + ancho - cx), h = Math.round(R(hmin, hmax)), c = TAPAS[Math.floor(az() * TAPAS.length)];
      if (w < 12) break;
      const y = base - h, txt = claro(c) ? "#2b2724" : "#efe6d2";
      const chars = [...o.t.replace(/\s+/g, "")].slice(0, Math.floor((h - 22) / 10));
      const ultimo = inclinarUltimo && cx + w + 26 > x + ancho;
      const rot = ultimo ? `rotate(14 ${cx + w} ${base})` : "";
      out.push(`<a href="#leer/${encod(o.id)}" class="cg-libro" style="--d:${n * 35}ms"><title>${esc(titulo(o))}</title><g transform="${rot}">
        <rect x="${cx}" y="${y}" width="${w}" height="${h}" rx="2" fill="${c}"/>
        <rect x="${cx}" y="${y}" width="${w}" height="${h}" rx="2" fill="url(#cg-tela)" opacity=".5" style="mix-blend-mode:multiply"/>
        <rect x="${cx}" y="${y}" width="${w}" height="${h}" rx="2" fill="url(#cg-lomo)"/>
        <rect x="${cx + .5}" y="${y + 5}" width="${w - 1}" height="2.2" fill="url(#cg-oro)"/><rect x="${cx + .5}" y="${y + 8.6}" width="${w - 1}" height=".8" fill="url(#cg-oro)" opacity=".8"/>
        <rect x="${cx + .5}" y="${base - 11}" width="${w - 1}" height="2.2" fill="url(#cg-oro)"/>
        ${az() < .25 && h > 100 ? `<rect x="${cx + w / 2 - 2.5}" y="${base - 26}" width="5" height="5" rx=".8" fill="#b3342b" opacity=".85"/>` : ""}
        ${chars.map((ch, i) => `<text x="${cx + w / 2}" y="${y + 21 + i * 10}" text-anchor="middle" font-size="9" fill="${txt}" font-family="Gowun Batang, serif" class="cg-letra">${esc(ch)}</text>`).join("")}</g></a>`);
      cx += w + 1;
      if (ultimo) break;
    }
    return cx;
  };
  // pila de libros acostados
  const pila = (x, base, k, wmin, wmax) => {
    out.push(`<g filter="url(#cg-sombra)">`);
    const top = pila0(x, base, k, wmin, wmax);
    out.push(`</g>`);
    return top;
  };
  const pila0 = (x, base, k, wmin, wmax) => {
    let y = base;
    for (let i = 0; i < k; i++) {
      const o = sig(), h = Math.round(R(10, 15)), w = Math.round(R(wmin, wmax)), dx = Math.round(R(-6, 6)), c = TAPAS[Math.floor(az() * TAPAS.length)];
      const txt = claro(c) ? "#2b2724" : "#efe6d2";
      y -= h;
      out.push(`<a href="#leer/${encod(o.id)}" class="cg-libro" style="--d:${n * 35}ms"><title>${esc(titulo(o))}</title>
        <rect x="${x + dx}" y="${y}" width="${w}" height="${h - 1}" rx="2" fill="${c}"/>
        <rect x="${x + dx}" y="${y}" width="${w}" height="${h - 1}" rx="2" fill="url(#cg-tela)" opacity=".5" style="mix-blend-mode:multiply"/>
        <rect x="${x + dx}" y="${y}" width="${w}" height="${h - 1}" rx="2" fill="url(#cg-lomo-h)"/>
        <rect x="${x + dx + w - 5}" y="${y + 1.5}" width="4" height="${h - 4}" fill="url(#cg-hojas)"/>
        <rect x="${x + dx + 8}" y="${y}" width="1.6" height="${h - 1}" fill="${txt}" opacity=".5"/>
        <text x="${x + dx + 14}" y="${y + h / 2 + 3}" font-size="8" fill="${txt}" font-family="Gowun Batang, serif">${esc(o.t.slice(0, Math.floor((w - 20) / 8)))}</text></a>`);
    }
    return y;
  };
  const jarron = (cx, base, s = 1) => out.push(`<ellipse cx="${cx}" cy="${base}" rx="${16 * s}" ry="3" fill="#000" opacity=".28" filter="url(#cg-blur)"/><g transform="translate(${cx} ${base}) scale(${s})" class="cg-obj" filter="url(#cg-sombra)">
      <path d="M-9 0c-14-8-16-30-6-40 3-3 3-8 1-12h12c-2 4-2 9 1 12 10 10 8 32-6 40z" fill="#f4efe4" stroke="#c9bfa8" stroke-width=".8"/>
      <path d="M-12-22c6 4 18 4 24 0M-11-12c7 4 15 4 22 0" stroke="#2f4f8f" stroke-width="1.6" fill="none"/>
      <circle cx="-4" cy="-30" r="3" fill="none" stroke="#2f4f8f" stroke-width="1.2"/><circle cx="5" cy="-6" r="2.4" fill="#2f4f8f" opacity=".8"/>
      <path d="M0-52c-4-18-14-26-24-34M0-52c3-16 10-30 20-38M-12-70c-6-4-10-4-14-2" stroke="#5a3d2b" stroke-width="1.6" fill="none"/>
      ${[[-24, -86], [-18, -76], [-26, -72], [20, -90], [14, -80], [8, -66], [-8, -64], [24, -82]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#d9465a"/><circle cx="${x}" cy="${y}" r="1" fill="#f6d36b"/>`).join("")}</g>`);
  const celadon = (cx, base) => out.push(`<ellipse cx="${cx}" cy="${base}" rx="16" ry="3" fill="#000" opacity=".28" filter="url(#cg-blur)"/><g class="cg-obj" filter="url(#cg-sombra)"><path d="M${cx - 8} ${base}c-14-6-16-26-4-34h24c12 8 10 28-4 34z" fill="url(#cg-celadon)"/><path d="M${cx - 8} ${base - 34}h16v-5h-16z" fill="#86ad8f"/>
      <path d="M${cx - 12} ${base - 20}c8 5 16 5 24 0" stroke="#7aa184" fill="none"/><ellipse cx="${cx - 6}" cy="${base - 22}" rx="3" ry="6" fill="#fff" opacity=".3"/></g>`);
  const granadas = (x, base) => out.push(`<g class="cg-obj" filter="url(#cg-sombra)">${[[0, 13], [24, 12]].map(([dx, r]) => `<circle cx="${x + dx}" cy="${base - r}" r="${r}" fill="url(#cg-granada)"/>
      <circle cx="${x + dx - r / 3}" cy="${base - r * 1.3}" r="${r / 3.5}" fill="#fff" opacity=".25"/><path d="M${x + dx - 3} ${base - 2 * r}l1-5 2 3 2-3 1 5z" fill="#6e1a1f"/>`).join("")}</g>`);
  const caja_laca = (x, base) => out.push(`<g class="cg-obj" filter="url(#cg-sombra)"><rect x="${x}" y="${base - 18}" width="34" height="18" rx="2" fill="#7a3b2a"/><rect x="${x - 2}" y="${base - 22}" width="38" height="6" rx="2" fill="#5e2b1f"/>
      <rect x="${x + 14}" y="${base - 12}" width="6" height="6" fill="#d1a650"/><rect x="${x + 3}" y="${base - 40}" width="28" height="18" rx="2" fill="#2e4a3c"/><rect x="${x + 1}" y="${base - 43}" width="32" height="5" rx="2" fill="#24392e"/>
      <circle cx="${x + 17}" cy="${base - 31}" r="3" fill="#d1a650"/></g>`);
  // tigre dormido al estilo de la pintura popular: ocre plano, rayas y contorno de tinta
  const tigre = (x, base) => out.push(`<g transform="translate(${x} ${base}) scale(1.35)" filter="url(#cg-sombra)"><g class="cg-tigre" stroke="#2a1c13" stroke-width=".9" stroke-linejoin="round">
      <path d="M58 -1c9 0 15-5 13-12" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M58 -1c9 0 15-5 13-12" stroke="#e3963c" stroke-width="4.2" fill="none" stroke-linecap="round" stroke-dasharray="3 3"/>
      <path d="M2 0c-2-14 10-21 27-21 17 0 29 6 29 17 0 3-1 4-2 4z" fill="#e3963c"/>
      <path d="M8 -1c10 2 30 2 46 0" stroke="none" fill="none"/><path d="M6 0c8-5 34-5 48 0z" fill="#f7ecd2" stroke="none"/>
      ${[16, 23, 30, 37, 44, 51].map((sx, i) => `<path d="M${sx} -20c3 4 2 9 -1 13c0-4-1-8-3-12z" fill="#2a1c13" stroke="none"/>`).join("")}
      <path d="M-6 -15a4 4 0 1 1 6 -4M7 -20a4 4 0 1 1 6 3" fill="#e3963c"/>
      <ellipse cx="4" cy="-9" rx="12" ry="10" fill="#e3963c"/><path d="M-7 -4q6 7 18 2q-1-5-8-5q-6-1-10 3z" fill="#f7ecd2"/>
      <path d="M0 -17q1 3 0 5M4 -18q1 3 0 5M-7 -10q3 0 4 3" fill="none" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M-3 -9q2 2 4 0M6 -9q2 2 4 0" fill="none" stroke-width="1.1" stroke-linecap="round"/><path d="M2.5 -5.5l2 1l-2 1z" fill="#2a1c13"/></g></g>`);
  const orquidea = (cx, base) => out.push(`<g class="cg-obj" filter="url(#cg-sombra)"><path d="M${cx - 11} ${base}l-3-18h28l-3 18z" fill="#c9cfd6"/><path d="M${cx - 14} ${base - 18}h28" stroke="#2f4f8f" stroke-width="2"/>
      <path d="M${cx} ${base - 18}c-6-14-16-18-26-20M${cx} ${base - 18}c4-16 12-24 24-28M${cx} ${base - 18}c-1-14 2-24 6-34" stroke="#4f7a4a" stroke-width="2" fill="none"/>
      <circle cx="${cx + 7}" cy="${base - 52}" r="3" fill="#f2efe6"/><circle cx="${cx + 12}" cy="${base - 48}" r="2.5" fill="#f2efe6"/></g>`);
  // puertas del mueble con miniaturas de tinta
  const puerta = (x, y, w, h, i) => {
    const m = [`<path d="M${x + 6} ${y + h - 10}l${w * .3} ${-h * .5}l${w * .15} ${h * .2}l${w * .2} ${-h * .35}l${w * .25} ${h * .65}" fill="none" stroke="#5a5348" stroke-width="1.3"/><path d="M${x + w * .2} ${y + h - 12}h${w * .5}" stroke="#8a8172" stroke-width=".8"/>`,
      `<path d="M${x + 8} ${y + h - 8}c${w * .3}-10 ${w * .2}-${h * .5} ${w * .6}-${h * .7}" stroke="#4a3a2c" stroke-width="1.6" fill="none"/>${[.3, .45, .6, .72].map((k, j) => `<circle cx="${x + w * k}" cy="${y + h * (.75 - k * .55)}" r="2.4" fill="#d9465a" opacity=".85"/>`).join("")}`,
      `<circle cx="${x + w * .7}" cy="${y + h * .3}" r="7" fill="#efe3c2" stroke="#a89c80" stroke-width=".8"/><path d="M${x + w * .25} ${y + h - 6}v${-h * .6}M${x + w * .25} ${y + h * .5}l-8 -6M${x + w * .25} ${y + h * .55}l9 -8" stroke="#4f6a4a" stroke-width="1.3"/>`,
      `${[.3, .5, .68].map((k) => `<path d="M${x + w * k} ${y + h - 6}v${-h * .7}" stroke="#5f7a52" stroke-width="2"/><path d="M${x + w * k} ${y + h * .4}l8 -5" stroke="#5f7a52" stroke-width="1.2"/>`).join("")}`,
      `${[0, 1, 2].map((k) => `<path d="M${x + 6} ${y + h * .45 + k * 8}q${w * .2}-6 ${w * .4} 0t${w * .4} 0" stroke="#3f5a6b" stroke-width="1.1" fill="none"/>`).join("")}`,
      `<path d="M${x + w * .2} ${y + h - 8}c4-${h * .4} 10-${h * .55} ${w * .5}-${h * .62}" stroke="#4f7a4a" stroke-width="1.4" fill="none"/><circle cx="${x + w * .66}" cy="${y + h * .32}" r="3" fill="#7d5ba6"/>`][i % 6];
    const hx = i % 2 ? x + 8 : x + w - 8;
    out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#cg-madera-v)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#cg-veta)" opacity=".6" style="mix-blend-mode:multiply"/>
      <rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" fill="#f1e7cf"/><rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" fill="url(#cg-hanji)"/>
      <rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="1.2"/><path d="M${x + 5} ${y + h - 5}h${w - 10}v${-(h - 10)}" fill="none" stroke="#fff" stroke-opacity=".35"/>
      <g class="cg-pintura" opacity=".85">${m}</g>
      <rect x="${hx - 3.5}" y="${y + h / 2 - 9}" width="7" height="18" rx="3" fill="url(#cg-laton)" stroke="#6b4e1f" stroke-width=".5"/><circle cx="${hx}" cy="${y + h / 2}" r="2.4" fill="url(#cg-laton)" stroke="#6b4e1f" stroke-width=".5"/>`);
  };

  // --- composición ---
  out.push(`<rect x="0" y="0" width="${W}" height="${H}" rx="6" fill="url(#cg-madera)"/><rect x="0" y="0" width="${W}" height="${H}" rx="6" fill="url(#cg-veta)" style="mix-blend-mode:multiply"/>`);
  const filas = [[F, 150], [150 + 2 * F, 150], [300 + 3 * F, 112]];
  // fila 1
  let [y, h] = filas[0], b = y + h - 6;
  caja(F, y, 180, h); dePie(F + 14, b, 160, 92, 128, true);
  caja(F * 2 + 180, y, 104, h); jarron(F * 2 + 232, b, 1);
  caja(F * 3 + 284, y, 166, h); dePie(F * 3 + 296, b, 150, 100, 134);
  caja(F * 4 + 450, y, W - (F * 5 + 450), h); { const top = pila(F * 4 + 464, b, 5, 104, 132); tigre(F * 4 + 474, top); }
  // fila 2
  [y, h] = filas[1]; b = y + h - 6;
  caja(F, y, 140, h); { const top = pila(F + 14, b, 4, 96, 118); orquidea(F + 60, top); }
  caja(F * 2 + 140, y, 96, (h - F) / 2); celadon(F * 2 + 190, y + (h - F) / 2 - 6);
  caja(F * 2 + 140, y + (h + F) / 2, 96, (h - F) / 2); granadas(F * 2 + 166, b);
  caja(F * 3 + 236, y, 214, h); dePie(F * 3 + 248, b, 200, 96, 132, true);
  caja(F * 4 + 450, y, W - (F * 5 + 450), h); dePie(F * 4 + 462, b, 70, 104, 128); granadas(F * 4 + 548, b);
  // fila 3
  [y, h] = filas[2]; b = y + h - 6;
  caja(F, y, 226, h); dePie(F + 12, b, 214, 76, 96, true);
  caja(F * 2 + 226, y, 160, h); jarron(F * 2 + 270, b, .82); caja_laca(F * 2 + 318, b);
  caja(F * 3 + 386, y, W - (F * 4 + 386), h); pila(F * 3 + 398, b, 5, 112, 132); dePie(F * 3 + 546, b, W - 2 * F - 8 - (F * 3 + 546), 80, 96);
  // mueble inferior
  const yP = 412 + 4 * F, hP = H - yP - F, wP = (W - 7 * F) / 6;
  for (let i = 0; i < 6; i++) puerta(F + i * (wP + F), yP, wP, hP, i);
  // cantos de los tableros: luz arriba, sombra abajo
  for (const yb of [F + 150, 150 + 2 * F + 150, 300 + 3 * F + 112, yP - F]) out.push(`<rect x="0" y="${yb}" width="${W}" height="${F}" fill="url(#cg-canto)"/>`);
  out.push(`<rect x="0" y="0" width="${W}" height="${H}" rx="6" fill="none" stroke="#1d130d" stroke-width="3"/><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="5" fill="none" stroke="#fff" stroke-opacity=".12"/>`,
    `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#cg-luz)" pointer-events="none"/><rect x="0" y="0" width="${W}" height="${H}" fill="url(#cg-grano)" opacity=".5" style="mix-blend-mode:multiply" pointer-events="none"/>`);
  const defs = CG_DEFS;
  return `<figure class="chaekgeori entra" aria-label="${esc(t("cg_aria"))}"><svg viewBox="0 0 ${W} ${H}" role="img">${defs}${out.join("")}</svg>
    <figcaption>${esc(t("cg_pie"))}</figcaption></figure>`;
}
async function inicio() {
  const res = await datos("resumen.json"), { obras, autores, porId, periodos } = estado.cat;
  const ligero = await datos("lit_inicio.json").catch(() => ({ n: 0, poemas: {} })), lit = ligero.poemas;
  const destacadas = ["김소월-진달래꽃", "윤동주-서시", "이효석-메밀꽃_필_무렵", "현진건-운수_좋은_날", "이상-날개", "한용운-님의_침묵", "김만중-구운몽", "작자_미상-가시리"].map((id) => porId[id]).filter(Boolean);
  const porAutor = d3.rollup(obras, (v) => v.length, (o) => o.a);
  vista().innerHTML = `
    <section class="hero">
      <div class="entra"><div class="insignia"><i></i>${nf(res.obras)} ${esc(t("obras"))} · ${nf(res.autores)} ${esc(t("autores"))} · 1.300 ${esc(t("anios"))}</div>
        <h1>${esc(t("hero_t1"))} <span>${esc(t("hero_t2"))}</span></h1><p>${esc(t("hero_p"))}</p>
        <blockquote class="poema" id="poema-hero" lang="ko"></blockquote>
        <div class="botones"><a class="btn principal magnetico" href="#leer/${encod("김소월-진달래꽃")}">${esc(t("empezar_leer"))} ${ico("flecha")}</a><a class="btn magnetico" href="#clasica">${esc(t("nav_clasica"))}</a><button class="btn fantasma magnetico" id="ir-chat">${ico("chat")} ${esc(t("abrir_chat"))}</button></div></div>
      ${chaekgeori()}
      <div class="jamo-lluvia" aria-hidden="true">${[..."ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅓㅗㅜㅡㅣ"].map((c, i) => `<span style="--x:${(i * 53) % 100}%;--d:${8 + (i * 7) % 11}s;--r:${(i * 37) % 20}s">${c}</span>`).join("")}</div>
    </section>
    <div class="kpis">${kpi(res.obras, t("obras"), "var(--coral)")}${kpi(res.autores, t("autores"), "var(--lapis)")}${kpi(res.palabras, t("palabras"), "var(--oro)")}${kpi(ligero.n, t("trad_literarias_k"), "var(--celadon)")}</div>
    <div class="rejilla">
      <section class="panel c12 entra" style="--i:1"><div class="panel-cab"><h3>${esc(t("poema_azar"))}</h3><button class="btn" id="otro-poema">↻ ${esc(t("otro_poema"))}</button></div><div id="poema-azar" class="poema-azar"></div></section>
      <section class="panel c7 entra" style="--i:3"><div class="panel-cab"><h3>${esc(t("obras_por_periodo"))}</h3><small>${esc(t("por_genero"))}</small></div><div class="figura" id="fig-per"></div>${leyendaGeneros()}</section>
      <section class="panel c5 entra" style="--i:4"><div class="panel-cab"><h3>${esc(t("autores_mas"))}</h3><small>${esc(t("obra_n"))}</small></div><div class="ranking" id="rk-autores"></div></section>
      <section class="panel c12 entra" style="--i:5"><div class="panel-cab"><h3>${esc(t("destacadas"))}</h3></div><div class="tarjetas">${destacadas.map(tarjeta).join("")}</div></section>
      <details class="panel c12 entra desplegable" style="--i:6"><summary><h3>${esc(t("lista_autores"))}</h3><small>${nf(autores.length)} · ${esc(t("ver_todos"))}</small></summary>
        ${["moderno", "clasico"].map((ep) => `<h4 style="margin-top:.6rem">${esc(t(ep === "moderno" ? "modernos" : "clasicos"))}</h4><div class="autores-lista">${autores.filter((a) => a.ep === ep).sort((a, b) => d3.ascending(nombreAutor(a), nombreAutor(b))).map((a) =>
          `<a href="#leer?a=${encod(a.ko)}">${esc(nombreAutor(a))} <small>${estado.idioma === "ko" ? "" : esc(a.ko) + " · "}${vida(a)} · ${porAutor.get(a.ko) || 0}</small></a>`).join("")}</div>`).join("")}</details>
    </div>`;
  $("#ir-chat").onclick = () => abrirChat();
  // Poema al azar entre las traducciones literarias, con giro de tarjeta.
  const ids = Object.keys(lit).filter((id) => porId[id] && lit[id].length <= 40);
  const mostrar = (anim) => {
    const id = ids[Math.floor(Math.random() * ids.length)], o = porId[id], caja = $("#poema-azar");
    if (!o || !caja) return;
    datos(`texto/${o.i}-0.json`).then((pz) => {
      const pares = pz.lineas.map((l, k) => [l, lit[id][k]]).filter(([l]) => l.trim()).slice(0, 12);
      caja.classList.remove("gira"); void caja.offsetWidth; if (anim) caja.classList.add("gira");
      caja.innerHTML = `<div class="pa-cab"><a href="#leer/${encod(id)}"><b lang="ko">${esc(o.t)}</b> · ${esc(nombreKo(o.a))}${o.y ? " · " + o.y : ""}</a></div>
        <div class="pa-cuerpo">${pares.map(([k, e]) => `<p><span lang="ko">${esc(k)}</span>${estado.idioma === "es" ? `<span lang="es">${esc(e)}</span>` : ""}</p>`).join("")}</div>
        <a class="btn" href="#leer/${encod(id)}">${esc(t("leer_completo"))} →</a>`;
    });
  };
  mostrar(false);
  $("#otro-poema").onclick = () => mostrar(true);
  // Cita del encabezado: versos que rotan con su traducción.
  const citas = [["윤동주-서시", 0, 2], ["김소월-진달래꽃", 2, 3], ["이육사-광야", 13, 3], ["한용운-님의_침묵", 0, 1], ["김기림-바다와_나비", 0, 2]];
  let ci = 0;
  const rotar = async () => {
    const el = $("#poema-hero"); if (!el) return;
    const [id, desde, n] = citas[ci++ % citas.length], o = porId[id]; if (!o) return;
    const pz = await datos(`texto/${o.i}-0.json`);
    el.classList.add("sale");
    setTimeout(() => {
      el.innerHTML = `${pz.lineas.slice(desde, desde + n).map(esc).join("<br>")}${estado.idioma === "es" && lit[id] ? `<em lang="es">${lit[id].slice(desde, desde + n).map(esc).join(" / ")}</em>` : ""}<small>${esc(nombreKo(o.a))}, 「${esc(o.t)}」${o.y ? ` (${o.y})` : ""}</small>`;
      el.classList.remove("sale");
    }, MOV ? 350 : 0);
  };
  rotar();
  clearInterval(estado.relojHero); estado.relojHero = setInterval(() => { if (!$("#poema-hero")) return clearInterval(estado.relojHero); rotar(); }, 9000);
  const ps = periodos.filter((p) => obras.some((o) => o.p === p.id));
  const filas = ps.map((p) => { const f = { p }; GENEROS.forEach((g) => f[g] = obras.filter((o) => o.p === p.id && o.g === g).length); return f; });
  barrasApiladasH("#fig-per", filas, (f) => nombreP(f.p), (f) => { estado.f.per = f.p.id; estado.f.ep = f.p.clasico ? "clasico" : "moderno"; location.hash = f.p.clasico ? "clasica" : "tiempo"; });
  ranking("#rk-autores", d3.rollups(obras, (v) => v.length, (o) => o.a).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([a, n]) => ({ k: a, etq: nombreKo(a), n })), (d) => { location.hash = "leer?a=" + encod(d.k); });
}
const entradaBlog = (e) => `<li><a href="${esc(e.u)}" target="_blank" rel="noopener"><b>${esc(e.t)}</b><small>${new Date(e.f + "T12:00").toLocaleDateString({ es: "es", ko: "ko", en: "en" }[estado.idioma], { year: "numeric", month: "short" })} ↗</small></a></li>`;
async function blogDe({ autor, obra, tema }) {
  const blog = await datos("blog.json").catch(() => []);
  const es = blog.filter((e) => (autor && e.a.includes(autor)) || (obra && e.o.includes(obra)) || (tema && e.tema === tema));
  return es.length ? `<aside class="del-blog"><h4>✎ ${esc(t("en_el_blog"))}</h4><ul class="lista-blog">${es.slice(0, 8).map(entradaBlog).join("")}</ul></aside>` : "";
}

// ---------- Acerca del Atlas ----------
async function acerca() {
  const secciones = [["leer", "leer"], ["clasica", "clasica"], ["mapa", "mapa"], ["tiempo", "tiempo"], ["red", "red"], ["estilo", "estilo"], ["buscar", "buscar"], ["fuera", "fuera"], ["traducciones", "traducciones"]];
  vista().innerHTML = `${cabeza("소개 · About", t("acerca_t"), t("acerca_p"))}
    <div class="rejilla">
      <section class="panel c12 entra"><div class="panel-cab"><h3>${esc(t("acerca_que"))}</h3></div>
        <div class="funciones">${secciones.map(([k, ic], i) => `<a class="funcion" style="--i:${i}" href="#${k}"><span class="ic">${ico(ic)}</span><b>${esc(t("nav_" + (k === "buscar" ? "buscar" : k === "traducciones" ? "trad" : k)))}</b><small>${esc(t("fn_" + k))}</small></a>`).join("")}</div></section>
      <section class="panel c7 entra"><div class="panel-cab"><h3>${esc(t("metodo_t"))}</h3></div><ul class="metodo">${t("metodo").map((m) => `<li>${esc(m)}</li>`).join("")}</ul></section>
      <section class="panel c5 entra autora"><div class="panel-cab"><h3>${esc(t("sobre_autora"))}</h3></div>
        <div class="autora-cab"><img src="logo.png" width="56" height="56" alt=""><div><b>R. Indira Valentina Réquiz Molina</b><small>${esc(t("pie_rol"))}</small></div></div>
        <p>${esc(t("bio_autora"))}</p>
        <nav class="pie-enlaces"><a href="https://literaturacoreana.wordpress.com/" target="_blank" rel="noopener">Blog</a><a href="https://ula.academia.edu/RIndiraValentinaR%C3%A9quiz" target="_blank" rel="noopener">Academia.edu</a><a href="https://www.researchgate.net/profile/R-Indira-Valentina-Requiz" target="_blank" rel="noopener">ResearchGate</a><a href="https://github.com/rainvare" target="_blank" rel="noopener">GitHub</a></nav></section>
      <section class="panel c7 entra"><div class="panel-cab"><h3>${esc(t("datos_lic_t"))}</h3></div><p class="intro">${esc(t("datos_lic_p"))}</p>
        <p><a class="btn" href="https://github.com/rainvare/atlas-literatura-coreana" target="_blank" rel="noopener">${esc(t("codigo_datos"))}${ico("externo", "ext")}</a></p></section>
      <section class="panel c5 entra"><div class="panel-cab"><h3>${esc(t("como_citar"))}</h3></div>
        <p class="cita" id="cita">Réquiz Molina, R. I. V. (${new Date().getFullYear()}). <i>Atlas computacional de la literatura coreana</i> [sitio web]. https://rainvare.github.io/atlas-literatura-coreana/</p>
        <button class="btn" id="copiar-cita">${esc(t("copiar"))}</button></section>
    </div>`;
  $("#copiar-cita").onclick = (ev) => { navigator.clipboard?.writeText($("#cita").textContent).then(() => { ev.target.textContent = "✓ " + t("copiado"); }); };
}
function tarjeta(o) {
  return `<a class="tarjeta" style="--c:${colorGenero(o.g)}" href="#leer/${encod(o.id)}"><div class="ko" lang="ko">${esc(o.t)}</div><div>${esc(tituloObra(o))}</div>
    <div class="meta">${esc(nombreKo(o.a))}${o.y ? " · " + o.y : ""} · ${esc(generoT(o.g))}</div></a>`;
}
/* Barras horizontales apiladas por género (una fila por categoría), con animación de crecimiento. */
function barrasApiladasH(sel, filas, etq, alClic) {
  const caja = $(sel); if (!caja) return;
  caja.innerHTML = "";
  const W = 680, fila = 30, M = { l: 250, r: 50 }, H = filas.length * fila + 10;
  const total = (f) => d3.sum(GENEROS, (g) => f[g]);
  const x = d3.scaleLinear().domain([0, d3.max(filas, total) || 1]).range([M.l, W - M.r]);
  const svg = d3.select(caja).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img");
  filas.forEach((f, i) => {
    const y = 6 + i * fila;
    const g = svg.append("g").style("cursor", alClic ? "pointer" : null).on("click", () => alClic && alClic(f));
    g.append("text").attr("class", "etiqueta sec").attr("x", M.l - 8).attr("y", y + 15).attr("text-anchor", "end").text(etq(f));
    let x0 = M.l;
    GENEROS.forEach((gn) => {
      if (!f[gn]) return;
      const w = x(f[gn]) - M.l;
      g.append("rect").attr("x", x0).attr("y", y + 3).attr("height", fila - 10).attr("rx", 3).attr("fill", colorGenero(gn)).attr("width", 0)
        .on("mousemove", (ev) => tooltip(`<b>${esc(etq(f))}</b><br>${esc(generoT(gn))}: ${nf(f[gn])}`, ev)).on("mouseleave", () => tooltip(null))
        .transition().duration(DUR).delay(i * 40).attr("width", Math.max(0, w - 1.5));
      x0 += w;
    });
    g.append("text").attr("class", "etiqueta").attr("x", x(total(f)) + 6).attr("y", y + 15).text(nf(total(f)));
  });
}
function ranking(sel, items, alClic) {
  const caja = $(sel); if (!caja) return;
  const max = d3.max(items, (d) => d.n) || 1;
  caja.innerHTML = items.map((d, i) => `<button data-i="${i}"><i class="barra-r" style="width:0"></i><span>${esc(d.etq)}</span><span class="n">${nf(d.n)}</span></button>`).join("") || `<p class="cargando">${esc(t("sin_resultados"))}</p>`;
  requestAnimationFrame(() => caja.querySelectorAll(".barra-r").forEach((b, i) => { b.style.width = (100 * items[i].n / max) + "%"; }));
  caja.querySelectorAll("button").forEach((b) => b.onclick = () => alClic && alClic(items[+b.dataset.i]));
}

// ---------- Literatura clásica ----------
async function clasica(_, params) {
  const formas = await datos("formas_clasicas.json"), { obras, autores, periodos } = estado.cat;
  const pc = periodos.filter((p) => p.clasico);
  const fF = params.get("f") || "", fA = params.get("a") || "", fP = params.get("p") || (estado.f.ep === "clasico" ? estado.f.per : "");
  const clasicas = obras.filter((o) => o.ep === "clasico");
  const nombreF = (k) => { const f = formas[k]; return f ? (estado.idioma === "ko" ? f.ko : estado.idioma === "en" ? f.en : f.es) : k; };
  const ir = (cambio) => { const q = new URLSearchParams({ p: fP, f: fF, a: fA, ...cambio }); [...q.keys()].forEach((k) => { if (!q.get(k)) q.delete(k); }); location.hash = "clasica" + (q.toString() ? "?" + q : ""); };
  const lista = clasicas.filter((o) => (!fP || o.p === fP) && (!fF || o.sg === fF) && (!fA || o.a === fA));
  const autoresCl = autores.filter((a) => a.ep === "clasico");
  vista().innerHTML = `${cabeza("고전 · Classics", t("cl_t"), t("cl_p"))}
    <div class="kpis">${kpi(clasicas.length, t("obras"), "var(--coral)")}${kpi(autoresCl.length - 1, t("autores"), "var(--lapis)")}${kpi(clasicas.filter((o) => o.a === "작자 미상").length, t("anonimas"), "var(--oro)")}${kpi(clasicas.filter((o) => !o.y).length, t("sin_fecha"), "var(--celadon)")}</div>
    <div class="rejilla">
      <section class="panel c5 entra"><div class="panel-cab"><h3>${esc(t("periodos"))}</h3><small>${esc(t("toca_filtrar"))}</small></div><div class="ranking" id="rk-per"></div></section>
      <section class="panel c7 entra" style="--i:1"><div class="panel-cab"><h3>${esc(t("formas"))}</h3><small>${esc(t("toca_filtrar"))}</small></div><div class="ranking" id="rk-formas"></div></section>
      <section class="panel c12 entra" style="--i:2"><div class="panel-cab"><h3>${esc(fF ? nombreF(fF) : t("formas"))}</h3><span class="nota-ed">${esc(t("nota_ed"))}</span></div>
        <div class="tarjetas">${Object.entries(formas).filter(([k]) => !fF || k === fF).sort((a, b) => a[1].orden - b[1].orden).map(([k, f]) => `<a class="tarjeta" style="--c:var(--oro)" href="javascript:void 0" data-f="${k}"><div class="ko"><span lang="ko">${esc(f.ko)}</span>${estado.idioma === "ko" ? "" : " · " + esc(nombreF(k))}</div><div class="meta">${nf(clasicas.filter((o) => o.sg === k).length)} ${esc(t("obra_n"))}</div><div class="meta" style="margin-top:.4rem;color:var(--texto-2)">${esc(campo(f, "nota"))}</div></a>`).join("")}</div></section>
      <section class="panel c12 entra" style="--i:3"><div class="panel-cab"><h3>${esc(cap(t("obras")))} · ${nf(lista.length)}</h3>
        <div class="grupo" style="display:flex;gap:.4rem;flex-wrap:wrap"><select id="c-a"><option value="">${esc(t("todos_autores"))}</option>${autoresCl.sort((a, b) => d3.ascending(nombreAutor(a), nombreAutor(b))).map((a) => `<option value="${esc(a.ko)}" ${a.ko === fA ? "selected" : ""}>${esc(nombreAutor(a))} (${a.obras.length})</option>`).join("")}</select>
        <input id="c-q" type="search" placeholder="${esc(t("buscar_obra"))}" lang="ko">${fP || fF || fA ? `<button class="btn fantasma" id="c-x">${esc(t("limpiar"))}</button>` : ""}</div></div>
        <div id="c-lista"></div></section>
      <section class="panel c12 entra">${await blogDe({ tema: "clasica" })}</section>
    </div>`;
  ranking("#rk-per", pc.map((p) => ({ k: p.id, etq: `${nombreP(p)} · ${p.desde}–${p.hasta}`, n: clasicas.filter((o) => o.p === p.id).length })), (d) => ir({ p: d.k === fP ? "" : d.k }));
  ranking("#rk-formas", Object.entries(formas).sort((a, b) => a[1].orden - b[1].orden).map(([k]) => ({ k, etq: nombreF(k), n: clasicas.filter((o) => o.sg === k && (!fP || o.p === fP)).length })), (d) => ir({ f: d.k === fF ? "" : d.k }));
  document.querySelectorAll("#rk-per button").forEach((b, i) => { if (pc[i].id === fP) b.style.outline = "1px solid var(--oro)"; });
  vista().querySelectorAll("[data-f]").forEach((el) => el.onclick = () => ir({ f: el.dataset.f === fF ? "" : el.dataset.f }));
  $("#c-a").onchange = (e) => ir({ a: e.target.value });
  if ($("#c-x")) $("#c-x").onclick = () => { location.hash = "clasica"; };
  const fecha = (o) => o.y ? String(o.y) : o.pa && o.p ? `≈ ${esc(nombreP(pc.find((p) => p.id === o.p)))}` : esc(t("sin_fecha"));
  const porAutor = d3.groups(lista, (o) => o.a).sort((a, b) => b[1].length - a[1].length);
  const pintar = () => {
    const q = $("#c-q").value.trim();
    $("#c-lista").innerHTML = porAutor.map(([ko, os]) => {
      const f = os.filter((o) => !q || o.t.includes(q)).sort((a, b) => (a.y || 9999) - (b.y || 9999) || d3.ascending(a.t, b.t));
      if (!f.length) return "";
      const a = estado.cat.autor[ko];
      return `<h4 style="margin-top:1rem"><a href="#leer?a=${encod(ko)}">${esc(nombreAutor(a))}</a> <small lang="ko" style="color:var(--texto-3)">${ko === "작자 미상" ? esc(ko) : `${esc(ko)} ${a.hanja ? esc(a.hanja) : ""} · ${vida(a)}`}</small></h4>
        <ul class="lista-obras">${f.slice(0, 200).map((o) => `<li><span class="chip"><i style="background:${colorGenero(o.g)}"></i></span> ${enlaceObra(o)}
          <small style="color:var(--texto-3)">· ${esc(nombreF(o.sg))} · <span title="${o.pa ? esc(t("aprox")) : ""}">${fecha(o)}</span>${o.hm ? " · 漢文" : ""}</small></li>`).join("")}</ul>`;
    }).join("");
  };
  $("#c-q").oninput = pintar; pintar();
}

// ---------- Mapa ----------
let mundo, mundoHisp, redSim;
// Mapas base recortados y simplificados (atlas/geo): Asia oriental y el mundo hispanohablante.
const mapaBase = (n) => datos(`${n}.json`).then((m) => topojson.feature(m, m.objects.countries)).catch(() => null);
async function mapa() {
  const barra = barraFiltros(() => pintar());
  vista().innerHTML = `${cabeza("지도 · Map", t("mapa_t"), t("mapa_p"))}${barra.html}
    <div class="kpis" id="kpis-mapa"></div>
    <div class="rejilla">
      <section class="panel c8 entra"><div class="panel-cab"><h3>${esc(t("mapa_t"))}</h3><small>${esc(t("zoom_ayuda"))}</small></div>
        <div class="figura mapa" id="fig-mapa"><div class="controles"><button data-z="todo">${esc(t("zoom_todo"))}</button><button data-z="seul">${esc(t("zoom_seul"))}</button><button data-z="pyong">${esc(t("zoom_pyong"))}</button></div></div>
        <div class="leyenda"><span><svg width="14" height="14"><circle cx="7" cy="7" r="5" fill="var(--lugar)"/></svg>${esc(t("lugar"))}</span><span><svg width="14" height="14"><rect x="2" y="2" width="10" height="10" fill="var(--nac)"/></svg>${esc(t("nacimiento"))}</span></div></section>
      <section class="panel c4 entra" style="--i:1"><div class="panel-cab"><h3>${esc(t("lugares_mas"))}</h3><small>${esc(t("menciones"))}</small></div><div class="ranking" id="rk-lugares"></div></section>
      <section class="panel c12 entra detalle" id="det-mapa" style="--i:2"><p class="vacio">${esc(t("toca_lugar"))}</p></section>
    </div>`;
  barra.montar();
  mundo = mundo || await mapaBase("asia");
  const lugares = await datos("lugares.json"), { autores } = estado.cat;
  const W = 900, H = 700;
  const proy = d3.geoMercator().fitExtent([[10, 10], [W - 10, H - 10]], { type: "MultiPoint", coordinates: [[115.5, 30.5], [141.5, 46.5]] });
  const svg = d3.select("#fig-mapa").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", t("mapa_t"));
  svg.append("rect").attr("width", W).attr("height", H).attr("fill", "var(--mar)");
  const g = svg.append("g");
  if (mundo) g.append("path").attr("class", "tierra").attr("d", d3.geoPath(proy)(mundo));
  const capaA = g.append("g"), capaL = g.append("g"), capaT = g.append("g");
  const fe = escalaTexto(W, "#fig-mapa");
  let k = 1, datosL = [];
  const r = d3.scaleSqrt().range([3, 20]);
  function dibujar() {
    capaL.selectAll("circle").attr("r", (d) => r(d.n) / Math.sqrt(k)).attr("stroke-width", 1.5 / k);
    capaA.selectAll("rect").each(function (d) {
      const [x, y] = proy([d[0].coord[1], d[0].coord[0]]), s = 9 / Math.sqrt(k);
      d3.select(this).attr("x", x - s / 2).attr("y", y - s / 2).attr("width", s).attr("height", s).attr("stroke-width", 1.5 / k);
    });
    const puestas = [];
    capaT.selectAll("text").style("font-size", 11 * fe / k + "px").style("stroke-width", 3 * fe / k + "px").attr("display", null).each(function (d) {
      const [x, y] = proy([d.lon, d.lat]), dx = r(d.n) / Math.sqrt(k) + 3 / k;
      const caja = [x + dx, y - 6 * fe / k, x + dx + this.getComputedTextLength(), y + 6 * fe / k];
      const ch = chocan(caja, puestas);
      d3.select(this).attr("x", x + dx).attr("y", y + 4 / k).attr("display", ch ? "none" : null);
      if (!ch) puestas.push(caja);
    });
  }
  function pintar() {
    const ids = new Set(filtrar(estado.cat.obras).map((o) => o.id));
    datosL = lugares.map((l) => { const m = Object.entries(l.menciones).filter(([id]) => ids.has(id)); return { ...l, n: d3.sum(m, (x) => x[1]), obrasF: m }; }).filter((l) => l.n > 0).sort((a, b) => b.n - a.n);
    r.domain([1, d3.max(datosL, (d) => d.n) || 1]);
    const autF = new Set(filtrar(estado.cat.obras).map((o) => o.a));
    const porLugar = [...d3.group(autores.filter((a) => a.coord && autF.has(a.ko)), (a) => a.coord.join()).values()];
    capaA.selectAll("rect").data(porLugar, (d) => d[0].coord.join()).join("rect").attr("class", "marca-dato").attr("fill", "var(--nac)")
      .on("mousemove", (ev, d) => tooltip(`<b>${esc(t("nacimiento"))}</b><br>${d.map((a) => esc(nombreAutor(a))).join(", ")}`, ev)).on("mouseleave", () => tooltip(null)).on("click", (ev, d) => detalleNacimiento(d));
    capaL.selectAll("circle").data(datosL, (d) => d.ko).join(
      (en) => en.append("circle").attr("class", "marca-dato").attr("fill", "var(--lugar)").attr("fill-opacity", .8).attr("cx", (d) => proy([d.lon, d.lat])[0]).attr("cy", (d) => proy([d.lon, d.lat])[1]).attr("r", 0),
      (ac) => ac, (sa) => sa.transition().duration(DUR / 2).attr("r", 0).remove())
      .on("mousemove", (ev, d) => tooltip(`<b>${esc(d.ko)}</b> ${esc(estado.idioma === "en" ? d.en : d.es)}<br>${nf(d.n)} ${esc(t("menciones"))} · ${d.obrasF.length} ${esc(t("obra_n"))}`, ev))
      .on("mouseleave", () => tooltip(null)).on("click", (ev, d) => detalleLugar(d))
      .transition().duration(DUR).attr("r", (d) => r(d.n) / Math.sqrt(k));
    capaT.selectAll("text").data(datosL, (d) => d.ko).join("text").attr("class", "etiqueta").text((d) => estado.idioma === "ko" ? d.ko : (estado.idioma === "en" ? d.en : d.es));
    setTimeout(dibujar, DUR + 20); dibujar();
    $("#kpis-mapa").innerHTML = kpi(datosL.length, t("lugares"), "var(--coral)") + kpi(d3.sum(datosL, (d) => d.n), t("menciones"), "var(--oro)") + kpi(new Set(datosL.flatMap((l) => l.obrasF.map((x) => x[0]))).size, t("obras_con_lugar"), "var(--celadon)") + kpi(porLugar.length, t("lugares_nac"), "var(--lapis)");
    contar($("#kpis-mapa"));
    ranking("#rk-lugares", datosL.slice(0, 15).map((l) => ({ k: l.ko, etq: `${l.ko} · ${estado.idioma === "en" ? l.en : l.es}`, n: l.n, l })), (d) => { detalleLugar(d.l); irA(d.l.lon, d.l.lat, 10); });
  }
  const zoom = d3.zoom().scaleExtent([1, 60]).on("zoom", (ev) => { k = ev.transform.k; g.attr("transform", ev.transform); dibujar(); });
  svg.call(zoom);
  const irA = (lon, lat, kk) => { const [x, y] = proy([lon, lat]); svg.transition().duration(DUR + 100).call(zoom.transform, d3.zoomIdentity.translate(W / 2, H / 2).scale(kk).translate(-x, -y)); };
  document.querySelectorAll("#fig-mapa [data-z]").forEach((b) => b.onclick = () => {
    if (b.dataset.z === "seul") irA(126.98, 37.565, 22); else if (b.dataset.z === "pyong") irA(125.755, 39.03, 30); else svg.transition().duration(DUR).call(zoom.transform, d3.zoomIdentity);
  });
  pintar();
  if (fe > 1.4) irA(127.4, 37.6, 2.6);
}
function detalleLugar(l) {
  const { porId } = estado.cat;
  const filas = (l.obrasF || Object.entries(l.menciones)).slice().sort((a, b) => b[1] - a[1]);
  const porAutor = d3.rollups(filas, (v) => d3.sum(v, (x) => x[1]), ([id]) => porId[id].a).sort((a, b) => b[1] - a[1]);
  $("#det-mapa").innerHTML = `<div class="panel-cab"><h3><span lang="ko">${esc(l.ko)}</span> · ${esc(estado.idioma === "en" ? l.en : l.es)}</h3><small>${esc(l.tipo)} ${l.wikidata ? `· <a href="https://www.wikidata.org/wiki/${l.wikidata}" target="_blank" rel="noopener">Wikidata</a>` : ""}</small></div>
    <p style="color:var(--texto-2)">${porAutor.slice(0, 8).map(([a, n]) => `${esc(nombreKo(a))} <b>${n}</b>`).join(" · ")}</p>
    <ul class="lista-obras" style="columns:2 280px">${filas.slice(0, 60).map(([id, n]) => { const o = porId[id]; return `<li>${enlaceObra(o, "?q=" + encod(l.ko))} <small style="color:var(--texto-3)">· ${esc(nombreKo(o.a))} · ${n}×</small></li>`; }).join("")}</ul>`;
  $("#det-mapa").scrollIntoView({ behavior: MOV ? "smooth" : "auto", block: "nearest" });
}
function detalleNacimiento(grupo) {
  $("#det-mapa").innerHTML = grupo.map((a) => `<h3>${esc(nombreAutor(a))} <small lang="ko">${esc(a.ko)}</small></h3>
    <div class="cargando">${esc(t("nacio_aqui"))}: ${esc(a.nac_lugar || "")} · ${vida(a)} · ${esc(a.nac_fuente || "")}</div>
    <p>${esc(campo(a, "nota") || sinWiki(a.desc_ko))}</p><p><a href="#leer?a=${encod(a.ko)}">${a.obras.length} ${esc(t("obra_n"))} →</a></p>`).join("");
}

// ---------- Tiempo ----------
async function tiempo() {
  const barra = barraFiltros(() => pintar());
  vista().innerHTML = `${cabeza("연표 · Timeline", t("tiempo_t"), t("tiempo_p"))}${barra.html}
    <div class="kpis" id="kpis-t"></div>
    <div class="rejilla">
      <section class="panel c12 entra"><div class="panel-cab"><h3 id="t-hist-t"></h3><small>${esc(t("arrastra_rango"))}</small></div><div class="figura" id="fig-hist"></div>${leyendaGeneros()}</section>
      <section class="panel c8 entra" style="--i:1"><div class="panel-cab"><h3>${esc(t("vidas"))}</h3>
        <div class="segmento" id="t-orden"><button data-o="nac" aria-pressed="true">${esc(t("orden_nac"))}</button><button data-o="obras" aria-pressed="false">${esc(t("orden_obras"))}</button></div></div>
        <div class="figura desplaza" id="fig-vidas"></div></section>
      <section class="panel c4 entra detalle" style="--i:2" id="det-tiempo"><p class="vacio">${esc(t("toca_barra"))}</p></section>
    </div>`;
  barra.montar();
  let orden = "nac";
  document.querySelectorAll("#t-orden button").forEach((b) => b.onclick = () => { orden = b.dataset.o; document.querySelectorAll("#t-orden button").forEach((x) => x.setAttribute("aria-pressed", x === b)); pintarVidas(); });
  const { obras, autores, periodos } = estado.cat;
  let lista, clasico;
  function pintar() {
    clasico = estado.f.ep === "clasico";
    const fsinA = { ...estado.f, y0: null, y1: null };
    lista = filtrar(obras);
    const base = filtrar(obras, fsinA);
    $("#t-hist-t").textContent = t(clasico ? "por_decada" : "obras_anio");
    $("#kpis-t").innerHTML = kpi(lista.length, t("obras"), "var(--coral)") + kpi(lista.filter((o) => o.y).length, t("con_anio"), "var(--oro)") + kpi(base.filter((o) => !o.y).length, t("sin_anio_col"), "var(--celadon)") + kpi(new Set(lista.map((o) => o.a)).size, t("autores"), "var(--lapis)");
    contar($("#kpis-t"));
    histograma(base, clasico);
    pintarVidas();
  }
  function histograma(base, clasico) {
    const caja = $("#fig-hist"); caja.innerHTML = "";
    const D0 = clasico ? 600 : 1876, D1 = clasico ? 1900 : 1963, paso = clasico ? 10 : 1;
    const fechadas = base.filter((o) => o.y && o.y >= D0 && o.y < D1);
    const W = 1100, H = 270, M = { l: 40, r: 16, t: 36, b: 26 };
    const x = d3.scaleLinear().domain([D0, D1]).range([M.l, W - M.r]);
    const tabla = d3.range(D0, D1, paso).map((y) => { const f = { y }; GENEROS.forEach((g) => f[g] = 0); return f; });
    fechadas.forEach((o) => { const f = tabla[Math.floor((o.y - D0) / paso)]; if (f) f[o.g]++; });
    const pila = d3.stack().keys(GENEROS)(tabla);
    const y = d3.scaleLinear().domain([0, d3.max(tabla, (f) => d3.sum(GENEROS, (g) => f[g])) || 1]).nice().range([H - M.b, M.t]);
    const svg = d3.select(caja).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", t("obras_anio"));
    periodos.filter((p) => !!p.clasico === clasico).forEach((p, i) => {
      const x0 = x(Math.max(p.desde, D0)), x1 = x(Math.min(p.hasta, D1));
      svg.append("rect").attr("class", "banda").attr("x", x0).attr("y", M.t - 16).attr("width", x1 - x0).attr("height", H - M.b - M.t + 16).attr("opacity", i % 2 ? .25 : .55);
      svg.append("text").attr("class", "banda-t").attr("x", x0 + 4).attr("y", M.t - 5 - (i % 2) * 11).text(nombreP(p)).append("title").text(campo(p, "nota"));
    });
    svg.append("g").attr("class", "eje").attr("transform", `translate(${M.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - M.l - M.r))).call((g) => g.select(".domain").remove()).call((g) => g.selectAll("line").attr("stroke-opacity", .35));
    const bw = Math.max(1, x(D0 + paso) - x(D0) - 1.5);
    svg.append("g").selectAll("g").data(pila).join("g").attr("fill", (s) => colorGenero(s.key)).selectAll("rect").data((s) => s.map((d) => ({ ...d, g: s.key }))).join("rect")
      .attr("x", (d) => x(d.data.y)).attr("width", bw).attr("y", y(0)).attr("height", 0)
      .on("mousemove", (ev, d) => tooltip(`<b>${d.data.y}${paso > 1 ? "–" + (d.data.y + paso - 1) : ""}</b><br>${GENEROS.filter((g) => d.data[g]).map((g) => `${esc(generoT(g))}: ${d.data[g]}`).join("<br>")}`, ev))
      .on("mouseleave", () => tooltip(null)).on("click", (ev, d) => detalleObras(`${d.data.y}${paso > 1 ? "–" + (d.data.y + paso - 1) : ""}`, fechadas.filter((o) => o.y >= d.data.y && o.y < d.data.y + paso)))
      .transition().duration(DUR).delay((d, i) => i * 4).attr("y", (d) => y(d[1])).attr("height", (d) => Math.max(0, y(d[0]) - y(d[1]) - (d[1] > d[0] ? .8 : 0)));
    svg.append("g").attr("class", "eje").attr("transform", `translate(0,${H - M.b})`).call(d3.axisBottom(x).tickFormat(d3.format("d")).ticks(clasico ? 13 : 18));
    // Pincel: arrastrar sobre el histograma fija el rango de años del filtro.
    const pincel = d3.brushX().extent([[M.l, M.t], [W - M.r, H - M.b]]).on("end", (ev) => {
      if (!ev.sourceEvent) return;
      if (!ev.selection) { estado.f.y0 = estado.f.y1 = null; } else { [estado.f.y0, estado.f.y1] = ev.selection.map((v) => Math.round(x.invert(v))); }
      if ($("#f-y0")) { $("#f-y0").value = estado.f.y0 ?? ""; $("#f-y1").value = estado.f.y1 ?? ""; }
      $("#f-reset").disabled = !hayFiltros(); $("#f-cuenta").textContent = `${nf(filtrar(obras).length)} ${t("obra_n")}`;
      lista = filtrar(obras); pintarVidas();
      $("#kpis-t").querySelector("b").textContent = nf(lista.length);
    });
    const gp = svg.append("g").call(pincel);
    gp.selectAll(".selection").attr("fill", "var(--oro)").attr("fill-opacity", .15).attr("stroke", "var(--oro)");
    if (estado.f.y0 != null || estado.f.y1 != null) gp.call(pincel.move, [x(Math.max(estado.f.y0 ?? D0, D0)), x(Math.min(estado.f.y1 ?? D1, D1))]);
  }
  function pintarVidas() {
    const caja = $("#fig-vidas"); caja.innerHTML = "";
    const D0 = clasico ? 600 : 1876, D1 = clasico ? 1900 : 1963;
    const porA = d3.group(lista, (o) => o.a);
    const sinA = d3.group(filtrar(obras, { ...estado.f, y0: null, y1: null }).filter((o) => !o.y), (o) => o.a);
    let vivos = autores.filter((a) => (porA.has(a.ko) || sinA.has(a.ko)) && (estado.f.ep === "todo" ? a.ep === (clasico ? "clasico" : "moderno") || true : a.ep === estado.f.ep));
    vivos = vivos.filter((a) => clasico ? a.ep === "clasico" : a.ep === "moderno");
    vivos.sort(orden === "nac" ? (a, b) => (a.nac ?? a.muerte ?? 9999) - (b.nac ?? b.muerte ?? 9999) : (a, b) => (porA.get(b.ko)?.length || 0) + (sinA.get(b.ko)?.length || 0) - (porA.get(a.ko)?.length || 0) - (sinA.get(a.ko)?.length || 0));
    const W = 900, M = { l: 130, r: 80, t: 22 }, fila = 16, H = M.t + vivos.length * fila + 30;
    const x = d3.scaleLinear().domain([D0, D1]).range([M.l, W - M.r]);
    const svg = d3.select(caja).append("svg").attr("viewBox", `0 0 ${W} ${H}`);
    const xS = W - 40;
    svg.append("text").attr("class", "banda-t").attr("x", xS).attr("y", 12).attr("text-anchor", "middle").text(t("sin_anio_col"));
    svg.append("g").attr("class", "eje").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).tickFormat(d3.format("d")).ticks(10));
    const rS = d3.scaleSqrt().domain([0, d3.max(vivos, (a) => sinA.get(a.ko)?.length || 0) || 1]).range([0, 7]);
    vivos.forEach((a, i) => {
      const yy = M.t + i * fila;
      const g = svg.append("g").attr("opacity", 0);
      g.transition().duration(DUR).delay(Math.min(i * 12, 600)).attr("opacity", 1);
      g.append("text").attr("class", "etiqueta sec").style("font-size", "10px").attr("x", M.l - 6).attr("y", yy + 3.5).attr("text-anchor", "end").text(nombreAutor(a));
      const sa = sinA.get(a.ko) || [];
      if (sa.length) {
        const gS = g.append("g").style("cursor", "pointer").on("click", () => detalleObras(`${nombreAutor(a)} · ${t("sin_anio_col")}`, sa))
          .on("mousemove", (ev) => tooltip(`<b>${esc(nombreAutor(a))}</b><br>${sa.length} ${esc(t("sin_anio_p"))}`, ev)).on("mouseleave", () => tooltip(null));
        gS.append("circle").attr("cx", xS - 12).attr("cy", yy).attr("r", Math.max(2.5, rS(sa.length))).attr("fill", "var(--texto-3)");
        gS.append("text").attr("class", "etiqueta sec").style("font-size", "10px").attr("x", xS).attr("y", yy + 3.5).text(sa.length);
      }
      if (a.nac || a.muerte) {
        const ini = a.nac ?? a.muerte - 1, fin = a.muerte ?? Math.min(a.nac + 60, D1);
        g.append("line").attr("class", "vida").attr("x1", x(Math.max(ini, D0))).attr("x2", x(Math.min(fin, D1))).attr("y1", yy).attr("y2", yy)
          .attr("stroke-dasharray", a.muerte == null || a.nac == null ? "3 3" : null).style("cursor", "pointer").on("click", () => { location.hash = "leer?a=" + encod(a.ko); })
          .on("mousemove", (ev) => tooltip(`<b>${esc(nombreAutor(a))}</b> ${vida(a)}<br>${(porA.get(a.ko) || []).length + sa.length} ${esc(t("obra_n"))}`, ev)).on("mouseleave", () => tooltip(null));
      }
      g.append("g").selectAll("path").data((porA.get(a.ko) || []).filter((o) => o.y >= D0 && o.y < D1)).join("path")
        .attr("transform", (o) => `translate(${x(o.y)},${yy})`).attr("d", (o) => d3.symbol(simboloGenero(o.g), 22)()).attr("fill", (o) => colorGenero(o.g));
    });
  }
  pintar();
}
function detalleObras(titulo, lista) {
  $("#det-tiempo").innerHTML = `<div class="panel-cab"><h3>${esc(titulo)}</h3><small>${lista.length} ${esc(t("obra_n"))}</small></div><ul class="lista-obras">${lista.slice(0, 200).map((o) =>
    `<li><span class="chip"><i style="background:${colorGenero(o.g)}"></i></span> ${enlaceObra(o)} <small style="color:var(--texto-3)">· ${esc(nombreKo(o.a))}${o.pa ? " ≈" : ""}</small></li>`).join("")}</ul>`;
  if (innerWidth < 1100) $("#det-tiempo").scrollIntoView({ behavior: MOV ? "smooth" : "auto", block: "nearest" });
}

// ---------- Red ----------
async function red() {
  const r = await datos("red.json");
  const tipos = ["revista", "grupo", "corriente", "escuela"];
  const activos = new Set(tipos);
  vista().innerHTML = `${cabeza("관계망 · Network", t("red_t"), t("red_p"))}
    <div class="filtros entra"><div class="grupo">${tipos.map((tp) => `<button class="chip-f" data-tp="${tp}" style="--c:${tp === "escuela" ? "var(--lapis)" : tp === "corriente" ? "var(--oro)" : "var(--coral)"}" aria-pressed="true"><i></i>${esc(t("tipo_" + tp))}</button>`).join("")}</div>
      <input type="search" id="r-buscar" placeholder="${esc(t("buscar_autor"))}" list="r-lista"><datalist id="r-lista">${r.nodos.filter((n) => n.tipo === "autor").map((n) => `<option value="${esc(nombreKo(n.id))}">`).join("")}</datalist>
      <button class="btn fantasma" id="r-centrar">${esc(t("zoom_todo"))}</button></div>
    <div class="kpis" id="kpis-red"></div>
    <div class="rejilla">
      <section class="panel c8 entra"><div class="panel-cab"><h3>${esc(t("red_t"))}</h3><small>${esc(t("zoom_ayuda"))}</small></div><div class="figura red" id="fig-red"></div>
        <div class="leyenda"><span><svg width="14" height="14"><circle cx="7" cy="7" r="6" fill="var(--crema)"/></svg>${esc(t("autores"))}</span>
        <span><svg width="14" height="14"><rect x="1" y="1" width="12" height="12" fill="var(--coral)"/></svg>${esc(t("tipo_revista"))} / ${esc(t("tipo_grupo"))}</span>
        <span><svg width="14" height="14"><path d="M7 0L14 7L7 14L0 7Z" fill="var(--oro)"/></svg>${esc(t("tipo_corriente"))}</span>
        <span><svg width="14" height="14"><path d="M7 0L14 7L7 14L0 7Z" fill="var(--lapis)"/></svg>${esc(t("tipo_escuela"))}</span></div></section>
      <section class="panel c4 entra detalle" style="--i:1" id="det-red"><p class="vacio">${esc(t("red_p"))}</p></section>
    </div>`;
  const estrecho = innerWidth < 700, W = estrecho ? 560 : 900, H = estrecho ? 980 : 640;
  const svg = d3.select("#fig-red").append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", t("red_t"));
  const g = svg.append("g");
  const zoom = d3.zoom().scaleExtent([.4, 5]).on("zoom", (ev) => g.attr("transform", ev.transform));
  svg.call(zoom);
  $("#r-centrar").onclick = () => svg.transition().duration(DUR).call(zoom.transform, d3.zoomIdentity);
  const nObras = (id) => estado.cat.autor[id]?.obras.length || 0;
  let sim;
  function pintar() {
    const grupos = r.nodos.filter((n) => n.tipo !== "autor" && activos.has(n.tipo));
    const ids = new Set(grupos.map((n) => n.id));
    const aristas = r.aristas.filter((a) => ids.has(a.b)).map((a) => ({ source: a.a, target: a.b }));
    const autoresV = new Set(aristas.map((a) => a.source));
    const nodos = [...r.nodos.filter((n) => n.tipo === "autor" && autoresV.has(n.id)), ...grupos].map((n) => ({ ...n }));
    $("#kpis-red").innerHTML = kpi(autoresV.size, t("autores"), "var(--crema)") + kpi(grupos.length, t("red_grupos"), "var(--coral)") + kpi(aristas.length, t("vinculos"), "var(--oro)");
    contar($("#kpis-red"));
    g.selectAll("*").remove();
    const ar = g.append("g").selectAll("line").data(aristas).join("line").attr("class", "arista");
    const color = (n) => n.tipo === "autor" ? "var(--crema)" : n.tipo === "escuela" ? "var(--lapis)" : n.tipo === "corriente" ? "var(--oro)" : "var(--coral)";
    const forma = (n) => n.tipo === "autor" ? d3.symbolCircle : n.tipo === "escuela" || n.tipo === "corriente" ? d3.symbolDiamond : d3.symbolSquare;
    const tam = (n) => n.tipo === "autor" ? 60 + Math.min(300, nObras(n.id) * 3) : 240;
    const nodo = g.append("g").selectAll("g").data(nodos).join("g").style("cursor", "pointer")
      .call(d3.drag().on("start", (ev, d) => { if (!ev.active) sim.alphaTarget(.2).restart(); d.fx = d.x; d.fy = d.y; })
        .on("drag", (ev, d) => { d.fx = ev.x; d.fy = ev.y; }).on("end", (ev, d) => { if (!ev.active) sim.alphaTarget(0); d.fx = d.fy = null; }))
      .on("click", (ev, d) => { resaltar(d.id); detalleRed(d, r); })
      .on("mousemove", (ev, d) => tooltip(`<b>${esc(d.tipo === "autor" ? nombreKo(d.id) : (estado.idioma === "ko" ? d.ko : estado.idioma === "en" ? d.en : d.es))}</b>${d.tipo === "autor" ? `<br>${nObras(d.id)} ${esc(t("obra_n"))}` : ""}`, ev)).on("mouseleave", () => tooltip(null));
    nodo.append("path").attr("class", "marca-dato").attr("d", (d) => d3.symbol(forma(d), tam(d))()).attr("fill", color);
    nodo.append("text").attr("class", "etiqueta").attr("y", (d) => d.tipo === "autor" ? 18 : 22).attr("text-anchor", "middle").style("font-size", (d) => (d.tipo === "autor" ? 10 : 11.5) * (estrecho ? 1.25 : 1) + "px").style("font-weight", (d) => d.tipo === "autor" ? 400 : 600)
      .text((d) => d.tipo === "autor" ? nombreKo(d.id) : estado.idioma === "ko" ? d.ko : estado.idioma === "en" ? d.en : d.es);
    sim?.stop();
    sim = d3.forceSimulation(nodos).force("link", d3.forceLink(aristas).id((d) => d.id).distance(64))
      .force("charge", d3.forceManyBody().strength(-260)).force("center", d3.forceCenter(W / 2, H / 2))
      .force("collide", d3.forceCollide(26)).force("x", d3.forceX(W / 2).strength(.07)).force("y", d3.forceY(H / 2).strength(.09))
      .on("tick", () => {
        nodos.forEach((d) => { d.x = Math.max(60, Math.min(W - 60, d.x)); d.y = Math.max(20, Math.min(H - 30, d.y)); });
        ar.attr("x1", (d) => d.source.x).attr("y1", (d) => d.source.y).attr("x2", (d) => d.target.x).attr("y2", (d) => d.target.y);
        nodo.attr("transform", (d) => `translate(${d.x},${d.y})`);
      });
    // Se calcula casi todo el reparto antes de pintar y solo se anima el asentamiento final (más liviano en móviles).
    sim.stop(); for (let i = 0; i < 260; i++) sim.tick(); sim.on("tick")();
    if (MOV) sim.alpha(.12).alphaDecay(.06).restart();
    redSim = sim;
    function resaltar(id) {
      const vec = new Set([id, ...aristas.filter((a) => a.source.id === id || a.target.id === id).flatMap((a) => [a.source.id, a.target.id])]);
      nodo.classed("atenuado", (d) => !vec.has(d.id));
      ar.classed("on", (a) => a.source.id === id || a.target.id === id).classed("atenuado", (a) => !(a.source.id === id || a.target.id === id));
    }
    svg.on("click", (ev) => { if (ev.target.tagName === "svg") { nodo.classed("atenuado", false); ar.classed("on", false).classed("atenuado", false); } });
    $("#r-buscar").onchange = (e) => {
      const n = nodos.find((x) => x.tipo === "autor" && (nombreKo(x.id) === e.target.value || x.id === e.target.value));
      if (n) { resaltar(n.id); detalleRed(n, r); svg.transition().duration(DUR).call(zoom.transform, d3.zoomIdentity.translate(W / 2, H / 2).scale(1.8).translate(-n.x, -n.y)); }
    };
  }
  document.querySelectorAll("[data-tp]").forEach((b) => b.onclick = () => {
    const tp = b.dataset.tp; if (activos.has(tp) && activos.size > 1) activos.delete(tp); else activos.add(tp);
    document.querySelectorAll("[data-tp]").forEach((x) => x.setAttribute("aria-pressed", activos.has(x.dataset.tp))); pintar();
  });
  pintar();
}
function detalleRed(n, r) {
  const vecinos = r.aristas.filter((a) => a.a === n.id || a.b === n.id).map((a) => (a.a === n.id ? a.b : a.a));
  const nombre = (id) => { const x = r.nodos.find((z) => z.id === id); return x.tipo === "autor" ? nombreKo(id) : estado.idioma === "ko" ? x.ko : estado.idioma === "en" ? x.en : x.es; };
  if (n.tipo === "autor") {
    const a = estado.cat.autor[n.id];
    $("#det-red").innerHTML = `<h3>${esc(nombreAutor(a))} <small lang="ko" style="color:var(--texto-3)">${esc(a.ko)}</small></h3><div class="cargando">${vida(a)}</div>
      <p>${esc(campo(a, "nota") || sinWiki(a.desc_ko))}</p><p>${vecinos.map((v) => `<span class="chip-f" style="cursor:default">${esc(nombre(v))}</span>`).join(" ")}</p>
      <p><a class="btn" href="#leer?a=${encod(a.ko)}">${a.obras.length} ${esc(t("obra_n"))} →</a></p>`;
  } else {
    $("#det-red").innerHTML = `<div class="nota-ed">${esc(t("nota_ed"))}</div><h3>${esc(nombre(n.id))} <small lang="ko" style="color:var(--texto-3)">${esc(n.ko)}</small></h3>
      ${n.anio ? `<div class="cargando">${n.anio}</div>` : ""}<p>${esc(campo(n, "nota"))}</p><p>${vecinos.map((v) => `<a class="chip-f" href="#leer?a=${encod(v)}">${esc(nombre(v))}</a>`).join(" ")}</p>`;
  }
  if (innerWidth < 1100) $("#det-red").scrollIntoView({ behavior: MOV ? "smooth" : "auto", block: "nearest" });
}

// ---------- Estilo ----------
async function estilo(_, params) {
  let modo = params.get("m") || "obras";
  const barra = barraFiltros(() => pintar(), { sinAnios: false });
  vista().innerHTML = `${cabeza("문체 · Stylometry", t("estilo_t"), t("estilo_p"), `<div class="segmento" id="e-modo"><button data-m="obras" aria-pressed="${modo === "obras"}">${esc(t("modo_obras"))}</button><button data-m="autores" aria-pressed="${modo === "autores"}">${esc(t("modo_autores"))}</button></div>`)}${barra.html}
    <div class="kpis" id="kpis-e"></div>
    <div class="rejilla">
      <section class="panel c8 entra"><div class="panel-cab"><h3 id="e-tit"></h3><small id="e-sub"></small></div><div class="figura" id="fig-estilo"></div><div id="e-ley"></div></section>
      <section class="panel c4 entra" style="--i:1"><div class="panel-cab"><h3>${esc(t("ppf_periodo"))}</h3><small>${esc(t("col_pxf"))}</small></div><div class="ranking" id="rk-ppf"></div>
        <div class="detalle" id="det-estilo" style="margin-top:1rem;border-top:1px solid var(--linea);padding-top:.8rem"><p class="vacio">${esc(t("toca_punto"))}</p></div></section>
      <section class="panel c12 entra" style="--i:2"><div class="panel-cab"><h3>${esc(t("tabla"))}</h3><small id="e-tab-n"></small></div><div class="tabla-env" id="tabla-estilo"></div></section>
    </div>`;
  barra.montar();
  document.querySelectorAll("#e-modo button").forEach((b) => b.onclick = () => { modo = b.dataset.m; document.querySelectorAll("#e-modo button").forEach((x) => x.setAttribute("aria-pressed", x === b)); pintar(); });
  const ea = await datos("estilo_autores.json");
  const { obras, periodos } = estado.cat;
  function pintar() {
    const lista = filtrar(obras).filter((o) => o.e);
    const caja = $("#fig-estilo"); caja.innerHTML = "";
    const W = 900, H = 560, M = 36;
    const svg = d3.select(caja).append("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", t("estilo_t"));
    const fe = escalaTexto(W, "#fig-estilo");
    const todos = obras.filter((o) => o.e);
    const x = d3.scaleLinear().domain(d3.extent(todos, (p) => p.e[0])).nice().range([M, W - M]);
    const y = d3.scaleLinear().domain(d3.extent(todos, (p) => p.e[1])).nice().range([H - M, M]);
    svg.append("g").attr("class", "rejilla-g").selectAll("line").data(x.ticks(10)).join("line").attr("x1", x).attr("x2", x).attr("y1", M).attr("y2", H - M);
    svg.append("g").attr("class", "rejilla-g").selectAll("line").data(y.ticks(8)).join("line").attr("y1", y).attr("y2", y).attr("x1", M).attr("x2", W - M);
    svg.append("text").attr("class", "banda-t").attr("x", W - M).attr("y", H - 10).attr("text-anchor", "end").text(t("eje_x"));
    svg.append("text").attr("class", "banda-t").attr("x", M).attr("y", M - 12).text(t("eje_y"));
    const puestas = [];
    if (modo === "autores") {
      const ex = d3.extent(Object.values(ea), (v) => v.e[0]), ey = d3.extent(Object.values(ea), (v) => v.e[1]);
      x.domain(ex).nice(); y.domain(ey).nice();
      const autF = new Set(lista.map((o) => o.a));
      const pts = Object.entries(ea).map(([ko, v]) => ({ ko, e: v.e, palabras: v.palabras })).filter((p) => autF.has(p.ko));
      const r = d3.scaleSqrt().domain([0, d3.max(pts, (p) => p.palabras) || 1]).range([3, 16]);
      svg.append("g").selectAll("circle").data(pts).join("circle").attr("class", "marca-dato").attr("fill", "var(--lapis)").attr("fill-opacity", .75)
        .attr("cx", (p) => x(p.e[0])).attr("cy", (p) => y(p.e[1])).attr("r", 0)
        .on("mousemove", (ev, p) => tooltip(`<b>${esc(nombreKo(p.ko))}</b><br>${nf(p.palabras)} ${esc(t("palabras"))}`, ev)).on("mouseleave", () => tooltip(null))
        .on("click", (ev, p) => { estado.f.autor = p.ko; modo = "obras"; if ($("#f-autor")) $("#f-autor").value = p.ko; document.querySelectorAll("#e-modo button").forEach((x) => x.setAttribute("aria-pressed", x.dataset.m === "obras")); $("#f-reset").disabled = false; pintar(); })
        .transition().duration(DUR).delay((d, i) => i * 8).attr("r", (p) => r(p.palabras));
      svg.append("g").selectAll("text").data([...pts].sort((a, b) => b.palabras - a.palabras)).join("text").attr("class", "etiqueta").style("font-size", 11 * fe + "px")
        .text((p) => nombreKo(p.ko)).attr("x", (p) => x(p.e[0]) + r(p.palabras) + 3).attr("y", (p) => y(p.e[1]) + 4)
        .each(function () { const b = this.getBBox(), c = [b.x, b.y, b.x + b.width, b.y + b.height]; if (chocan(c, puestas)) d3.select(this).attr("display", "none"); else puestas.push(c); });
      $("#e-tit").textContent = t("modo_autores"); $("#e-sub").textContent = t("estilo_autores_p"); $("#e-ley").innerHTML = "";
    } else {
      const ids = new Set(lista.map((o) => o.id));
      svg.append("g").selectAll("path").data(todos).join("path").attr("class", "marca-dato")
        .attr("transform", (o) => `translate(${x(o.e[0])},${y(o.e[1])})`).attr("d", (o) => d3.symbol(simboloGenero(o.g), ids.has(o.id) ? 70 : 30)())
        .attr("fill", (o) => colorGenero(o.g)).attr("stroke-width", .8).attr("opacity", 0)
        .on("mousemove", (ev, o) => tooltip(`<b lang="ko">${esc(o.t)}</b> ${esc(tituloObra(o))}<br>${esc(nombreKo(o.a))}${o.y ? " · " + o.y : ""}`, ev))
        .on("mouseleave", () => tooltip(null)).on("click", (ev, o) => detalleEstilo(o))
        .transition().duration(DUR).delay((d, i) => (i % 60) * 6).attr("opacity", (o) => ids.has(o.id) ? .92 : .07);
      if (estado.f.autor) svg.append("g").selectAll("text").data(lista).join("text").attr("class", "etiqueta").attr("lang", "ko").style("font-size", 10 * fe + "px")
        .text((o) => o.t).attr("x", (o) => x(o.e[0]) + 7).attr("y", (o) => y(o.e[1]) + 4)
        .each(function () { const b = this.getBBox(), c = [b.x, b.y, b.x + b.width, b.y + b.height]; if (chocan(c, puestas)) d3.select(this).attr("display", "none"); else puestas.push(c); });
      $("#e-tit").textContent = t("modo_obras"); $("#e-sub").textContent = t("estilo_obras_p"); $("#e-ley").innerHTML = leyendaGeneros();
    }
    const conTexto = lista.filter((o) => o.s.palabras >= 400);
    $("#kpis-e").innerHTML = kpi(lista.length, t("obras_medidas"), "var(--coral)") + kpi(Math.round(d3.mean(conTexto, (o) => o.s.ppf) * 10 || 0) / 10, t("col_pxf"), "var(--oro)") + kpi(Math.round(d3.mean(conTexto, (o) => o.s.dial) || 0), t("col_dial"), "var(--celadon)") + kpi(Math.round(d3.mean(conTexto, (o) => o.s.hanja) * 10 || 0) / 10, t("col_hanja"), "var(--lapis)");
    contar($("#kpis-e"));
    ranking("#rk-ppf", periodos.map((p) => { const v = conTexto.filter((o) => o.p === p.id); return { k: p.id, etq: `${nombreP(p)} (${v.length})`, n: Math.round(d3.mean(v, (o) => o.s.ppf) * 10 || 0) / 10 }; }).filter((d) => d.n > 0), (d) => { estado.f.per = d.k; enrutar(); });
    tablaEstilo(lista);
  }
  pintar();
}
function detalleEstilo(o) {
  const s = o.s;
  $("#det-estilo").innerHTML = `<h3 lang="ko">${esc(o.t)}</h3><div>${esc(tituloObra(o))}</div>
    <div class="cargando">${esc(nombreKo(o.a))}${o.y ? " · " + o.y : ""} · ${esc(generoT(o.g))}</div>
    <table><tr><td>${esc(t("col_pal"))}</td><td class="num">${nf(s.palabras)}</td></tr><tr><td>${esc(t("col_pxf"))}</td><td class="num">${s.ppf}</td></tr>
    <tr><td>${esc(t("col_div"))}</td><td class="num">${s.div}</td></tr><tr><td>${esc(t("col_hanja"))}</td><td class="num">${s.hanja}</td></tr>
    <tr><td>${esc(t("col_dial"))}</td><td class="num">${s.dial}</td></tr></table>
    <h4 style="margin-top:.7rem">${esc(t("distintivas"))}</h4><p lang="ko">${o.d.map((w) => `<a href="#buscar?q=${encod(w)}">${esc(w)}</a>`).join(" · ")}</p>
    <a class="btn" href="#leer/${encod(o.id)}">${esc(t("nav_leer"))} →</a>`;
}
function tablaEstilo(lista) {
  const cols = [["t", "col_obra"], ["palabras", "col_pal"], ["ppf", "col_pxf"], ["div", "col_div"], ["hanja", "col_hanja"], ["dial", "col_dial"]];
  let orden = "palabras", asc = false;
  const pintar = () => {
    const filas = [...lista].sort((a, b) => { const va = orden === "t" ? a.t : a.s[orden], vb = orden === "t" ? b.t : b.s[orden]; return (asc ? 1 : -1) * d3.ascending(va, vb); }).slice(0, 150);
    $("#e-tab-n").textContent = `${t("mostrando")} ${filas.length} ${t("de")} ${nf(lista.length)}`;
    $("#tabla-estilo").innerHTML = `<table><thead><tr>${cols.map(([k, l]) => `<th data-k="${k}" class="${k === "t" ? "" : "num"}">${esc(t(l))}${k === orden ? (asc ? " ↑" : " ↓") : ""}</th>`).join("")}</tr></thead>
      <tbody>${filas.map((o) => `<tr><td>${enlaceObra(o)} <small style="color:var(--texto-3)">${esc(nombreKo(o.a))}</small></td>${cols.slice(1).map(([k]) => `<td class="num">${k === "palabras" ? nf(o.s[k]) : o.s[k]}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    document.querySelectorAll("#tabla-estilo th").forEach((th) => th.onclick = () => { if (orden === th.dataset.k) asc = !asc; else { orden = th.dataset.k; asc = orden === "t"; } pintar(); });
  };
  pintar();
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

// ---------- Traducciones al español ----------
const PAISES = {
  "Spain": ["España", 40.4, -3.7], "España": ["España", 40.4, -3.7], "Mexico": ["México", 19.4, -99.1], "México": ["México", 19.4, -99.1],
  "Argentina": ["Argentina", -34.6, -58.4], "Chile": ["Chile", -33.45, -70.66], "Colombia": ["Colombia", 4.71, -74.07], "Peru": ["Perú", -12.05, -77.04],
  "Perú": ["Perú", -12.05, -77.04], "Venezuela": ["Venezuela", 10.48, -66.9], "Uruguay": ["Uruguay", -34.9, -56.16], "Cuba": ["Cuba", 23.11, -82.37],
  "Ecuador": ["Ecuador", -0.18, -78.47], "Bolivia": ["Bolivia", -16.5, -68.15], "Paraguay": ["Paraguay", -25.26, -57.58], "Costa Rica": ["Costa Rica", 9.93, -84.08],
  "Guatemala": ["Guatemala", 14.63, -90.51], "Dominican Republic": ["Rep. Dominicana", 18.49, -69.93], "Puerto Rico": ["Puerto Rico", 18.47, -66.1],
  "Corea del Sur": ["Corea del Sur", 37.57, 126.98], "Rep. Dominicana": ["Rep. Dominicana", 18.49, -69.93], "Italia": ["Italia", 41.9, 12.5],
  "USA": ["Estados Unidos", 38.9, -77.0], "United States": ["Estados Unidos", 38.9, -77.0],
  "스페인": ["España", 40.4, -3.7], "멕시코": ["México", 19.4, -99.1], "아르헨티나": ["Argentina", -34.6, -58.4], "칠레": ["Chile", -33.45, -70.66],
  "콜롬비아": ["Colombia", 4.71, -74.07], "페루": ["Perú", -12.05, -77.04], "베네수엘라": ["Venezuela", 10.48, -66.9], "우루과이": ["Uruguay", -34.9, -56.16],
  "쿠바": ["Cuba", 23.11, -82.37], "에콰도르": ["Ecuador", -0.18, -78.47], "미국": ["Estados Unidos", 38.9, -77.0], "코스타리카": ["Costa Rica", 9.93, -84.08],
};
const ESTUDIOS = [
  { t: "Literatura coreana 한국 문학", a: "Hernández Cueto, M. C. y Réquiz Molina, R. I. V.", d: "Centro de Investigación en Estudios Coreanos, Universidad Autónoma de Nayarit (México), y Centro de Estudios de Asia y África, Universidad de los Andes (Venezuela), 2023", u: "https://www.academia.edu/124984104" },
  { t: "Literatura coreana (blog)", a: "Réquiz Molina, R. I. V.", d: "Reseñas y estudios", u: "https://literaturacoreana.wordpress.com/" },
];
const colorTr = (g) => (GENEROS.includes(g) ? colorGenero(g) : "var(--texto-3)");
const generoTr = (g) => (GENEROS.includes(g) ? generoT(g) : t("otros"));
async function traducciones() {
  const d = await datos("traducciones_es.json");
  if (d.pendiente || !d.registros?.length) {
    vista().innerHTML = `${cabeza("번역 · Translations", t("trad_t"), t("trad_p"))}<div class="panel entra"><h3>${esc(t("trad_pend_t"))}</h3><p class="intro">${esc(t("trad_pend"))}</p><p><a class="btn principal" href="https://colab.research.google.com/github/rainvare/atlas-literatura-coreana/blob/main/notebooks/catalogo_lti.ipynb" target="_blank" rel="noopener">${esc(t("abrir_colab"))}${ico("externo", "ext")}</a></p></div>`;
    return;
  }
  const todos = d.registros;
  const gens = [...GENEROS, "otros"].filter((g) => todos.some((r) => r.genero === g));
  const paises = d3.rollups(todos.filter((r) => r.pais), (v) => v.length, (r) => r.pais).sort((x, y) => y[1] - x[1]).map((x) => x[0]);
  const f = { gen: new Set(gens), pais: "", q: "" };
  const cont = await datos("contemporaneos.json").catch(() => ({ autores: [], open_library: [] }));
  vista().innerHTML = `${cabeza("번역 · Translations", t("trad_t"), t("trad_p"))}
    <nav class="pestanas-sec entra" role="tablist">${["autores", "antologias", "catalogo"].map((p, i) => `<button role="tab" data-pest="${p}" aria-selected="${i === 0}">${esc(t("pest_" + p))}</button>`).join("")}</nav>
    <div id="pest-autores" class="pest">${vistaAutoresEs(cont, todos)}</div>
    <div id="pest-antologias" class="pest" hidden>${vistaAntologias(todos)}</div>
    <div id="pest-catalogo" class="pest" hidden>
    <div class="filtros entra"><div class="grupo">${gens.map((g) => `<button class="chip-f" data-g="${g}" style="--c:${colorTr(g)}" aria-pressed="true"><i></i>${esc(generoTr(g))}</button>`).join("")}</div>
      <select id="tr-pais" aria-label="${esc(t("pais"))}"><option value="">${esc(t("pais"))}: ${esc(t("todos"))}</option>${paises.map((p) => `<option>${esc(p)}</option>`).join("")}</select>
      <input id="filtro" type="search" placeholder="${esc(t("filtrar"))}"></div>
    <div class="kpis" id="tr-kpis"></div>
    <div class="rejilla">
      <section class="panel c7 entra"><div class="panel-cab"><h3>${esc(t("tit_por_pais"))}</h3></div><div class="figura" id="fig-paises"></div></section>
      <section class="panel c5 entra"><div class="panel-cab"><h3>${esc(t("en_atlas_t"))}</h3><span class="nota-cab">${esc(t("en_atlas_p"))}</span></div><ul class="lista-atlas" id="tr-atlas"></ul></section>
      <section class="panel c12 entra"><div class="panel-cab"><h3>${esc(t("por_anio"))}</h3><span class="nota-cab">${esc(t("por_genero"))}</span></div><div class="figura" id="fig-anios"></div><div id="tr-ley"></div></section>
      <section class="panel c6 entra"><div class="panel-cab"><h3>${esc(t("editoriales"))}</h3></div><div class="figura" id="fig-edit"></div></section>
      <section class="panel c6 entra"><div class="panel-cab"><h3>${esc(t("traductores"))}</h3></div><div class="figura" id="fig-trad"></div></section>
      <section class="panel c12 entra"><div class="panel-cab"><h3>${esc(t("titulos"))}</h3><span class="nota-cab" id="tr-n"></span></div><div class="tabla-env" id="tabla-trad"></div>
        <p class="cargando">${esc(d.fuente || "")} · ${esc(d.licencia || "")} · ${esc(d.descargado || "")}</p></section>
      <section class="panel c12 entra"><div class="panel-cab"><h3>${esc(t("estudios_t"))}</h3></div><ul class="lista-atlas">${ESTUDIOS.map((e) => `<li><a href="${e.u}" target="_blank" rel="noopener"><b>${esc(e.t)}</b></a><small>${esc(e.a)} · ${esc(e.d)}</small></li>`).join("")}</ul></section>
    </div></div>`;
  vista().querySelectorAll("[data-pest]").forEach((b) => b.onclick = () => {
    vista().querySelectorAll("[data-pest]").forEach((x) => x.setAttribute("aria-selected", x === b));
    vista().querySelectorAll(".pest").forEach((x) => { x.hidden = x.id !== "pest-" + b.dataset.pest; });
    if (b.dataset.pest === "catalogo") pintar();
  });
  activarAutoresEs(cont, todos);
  mundoHisp = mundoHisp || await mapaBase("hispano");
  const pintar = () => {
    const q = normEs(f.q.trim());
    const regs = todos.filter((r) => f.gen.has(r.genero) && (!f.pais || r.pais === f.pais) &&
      (!q || normEs([r.titulo, r.original, r.autor, r.autor_ko, r.traductores.join(" "), r.editorial, r.pais].join(" ")).includes(q)));
    const trads = new Set(regs.flatMap((r) => r.traductores));
    $("#tr-kpis").innerHTML = kpi(regs.length, t("titulos"), "var(--coral)") + kpi(new Set(regs.map((r) => r.editorial).filter(Boolean)).size, t("editoriales"), "var(--oro)") +
      kpi(trads.size, t("traductores"), "var(--lapis)") + kpi(new Set(regs.map((r) => r.pais).filter(Boolean)).size, t("paises"), "var(--jade)") + kpi(regs.filter((r) => r.en_atlas).length, t("de_autores_atlas"), "var(--sello)");
    contar($("#tr-kpis"));
    ["#fig-paises", "#fig-anios", "#fig-edit", "#fig-trad"].forEach((s) => { $(s).innerHTML = ""; });
    graficoPaises(regs); graficoAnios(regs, gens); barrasTr("#fig-edit", d3.rollups(regs.filter((r) => r.editorial), (v) => v.length, (r) => r.editorial), "var(--sello)");
    barrasTr("#fig-trad", d3.rollups(regs.flatMap((r) => r.traductores.map((x) => ({ x }))), (v) => v.length, (r) => r.x), "var(--lapis)");
    $("#tr-ley").innerHTML = `<div class="leyenda">${gens.filter((g) => f.gen.has(g)).map((g) => `<span><svg width="12" height="12" aria-hidden="true"><rect width="12" height="12" rx="3" fill="${colorTr(g)}"/></svg>${esc(generoTr(g))}</span>`).join("")}</div>`;
    const atl = d3.groups(regs.filter((r) => r.en_atlas), (r) => r.autor_ko);
    $("#tr-atlas").innerHTML = atl.length ? atl.map(([ko, v]) => `<li><a href="#leer?a=${encod(ko)}"><b>${esc(nombreKo(ko))}</b> <small lang="ko">${esc(ko)}</small></a>
      <small>${v.map((r) => `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.titulo)}</a> (${r.anio || "s. f."})`).join(" · ")}</small></li>`).join("") : `<li><small>${esc(t("sin_resultados"))}</small></li>`;
    $("#tr-n").textContent = `${regs.length}`;
    $("#tabla-trad").innerHTML = `<table><thead><tr><th>${esc(t("col_obra"))}</th><th>${esc(t("autores"))}</th><th>${esc(t("traductores"))}</th><th>${esc(t("editoriales"))}</th><th class="num">${esc(t("anio"))}</th></tr></thead>
      <tbody>${regs.map((r) => `<tr><td><span class="chip"><i style="background:${colorTr(r.genero)}"></i></span> <a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.titulo)}</a><br><small lang="ko">${esc(r.original)}</small></td>
        <td>${r.en_atlas ? `<a href="#leer?a=${encod(r.autor_ko)}">${esc(r.autor)}</a>` : esc(r.autor)}<br><small lang="ko">${esc(r.autor_ko)}</small></td><td>${esc(r.traductores.join(", "))}</td>
        <td>${esc(r.editorial)}<br><small>${esc(r.pais)}</small></td><td class="num">${r.anio || ""}</td></tr>`).join("")}</tbody></table>`;
  };
  vista().querySelectorAll("[data-g]").forEach((b) => b.onclick = () => {
    const g = b.dataset.g; f.gen.has(g) && f.gen.size > 1 ? f.gen.delete(g) : f.gen.add(g); b.setAttribute("aria-pressed", f.gen.has(g)); pintar();
  });
  $("#tr-pais").onchange = (e) => { f.pais = e.target.value; pintar(); };
  $("#filtro").oninput = (e) => { f.q = e.target.value; pintar(); };
}
// Una línea de libro: título, datos, descripción propia y enlaces (ficha LTI, editorial o tienda).
function libroEs(r) {
  const enl = [];
  if (r.url) enl.push(`<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.id?.startsWith("ol") ? t("ficha_ol") : t("ficha_lti"))}${ico("externo", "ext")}</a>`);
  if (r.fuente_url && r.fuente_tipo === "editorial") enl.push(`<a href="${esc(r.fuente_url)}" target="_blank" rel="noopener">${esc(t("en_editorial"))}${ico("externo", "ext")}</a>`);
  else if (r.editorial_web) enl.push(`<a href="${esc(r.editorial_web)}" target="_blank" rel="noopener">${esc(t("web_editorial"))}${ico("externo", "ext")}</a>`);
  if (r.fuente_url && r.fuente_tipo === "tienda") enl.push(`<a href="${esc(r.fuente_url)}" target="_blank" rel="noopener nofollow">${esc(t("donde_comprar"))}${ico("externo", "ext")}</a>`);
  const trad = (r.traductores || []).join(", ");
  return `<li class="libro-es"><b>${esc(r.titulo)}</b>${r.original ? ` <small lang="ko">${esc(r.original)}</small>` : ""}
    <small class="meta">${[r.editorial, r.pais, r.anio].filter(Boolean).map(esc).join(" · ")}${trad ? ` · ${esc(t("trad_por"))} ${esc(trad)}` : ""}</small>
    ${r.desc ? `<p>${esc(r["desc_" + estado.idioma] || r.desc)}</p>` : ""}<span class="enlaces">${enl.join("")}</span></li>`;
}
function vistaAutoresEs(cont, todos) {
  return `<div class="filtros entra"><div class="grupo">${["todos", "resena", "diaspora", "atlas"].map((k, i) => `<button class="chip-f" data-fa="${k}" aria-pressed="${i === 0}">${esc(t("fa_" + k))}</button>`).join("")}</div>
    <input id="fa-q" type="search" placeholder="${esc(t("filtrar"))}"></div>
    <p class="intro">${esc(t("autores_es_p"))}</p><div class="tarjetas-autor" id="fa-lista"></div>`;
}
function activarAutoresEs(cont, todos) {
  const blog = estado.cache["blog.json"] ? null : datos("blog.json");
  let entradas = [];
  (blog || datos("blog.json")).then((b) => { entradas = b || []; pintar(); }).catch(() => {});
  const porId = Object.fromEntries([...todos.map((r) => [r.id, r]), ...cont.open_library.map((r) => [r.id, r])]);
  let modo = "todos", q = "";
  const pintar = () => {
    const qq = normEs(q.trim());
    const as = cont.autores.filter((a) => (modo === "todos" || (modo === "resena" && a.bio) || (modo === "diaspora" && a.diaspora) || (modo === "atlas" && a.en_atlas)) &&
      (!qq || normEs([a.es, a.ko, ...a.libros.flatMap((i) => [porId[i]?.titulo, porId[i]?.editorial, (porId[i]?.traductores || []).join(" ")])].join(" ")).includes(qq)));
    $("#fa-lista").innerHTML = as.slice(0, 120).map((a) => `<article class="tarjeta-autor">
      <header><h4>${esc(a.es)}${/[가-힣]/.test(a.ko) ? ` <small lang="ko">${esc(a.ko)}</small>` : ""}</h4><span>${a.anios ? esc(a.anios) : ""}</span>
        ${a.diaspora ? `<em class="insig">${esc(t("fa_diaspora"))}</em>` : ""}${a.en_atlas ? `<a class="insig" href="#leer?a=${encod(a.ko)}">${esc(t("leer_en_atlas"))}</a>` : ""}</header>
      ${a.bio ? `<p>${esc(a["bio_" + estado.idioma] || a.bio)}</p>` : ""}
      ${entradas.filter((e) => e.a.includes(a.ko)).map((e) => `<a class="insig blog" href="${esc(e.u)}" target="_blank" rel="noopener">✎ ${esc(e.t)}</a>`).join(" ")}
      <ul>${a.libros.map((i) => porId[i]).filter(Boolean).sort((x, y) => (y.anio || 0) - (x.anio || 0)).map(libroEs).join("")}</ul></article>`).join("") || `<p class="intro">${esc(t("sin_resultados"))}</p>`;
  };
  vista().querySelectorAll("[data-fa]").forEach((b) => b.onclick = () => { modo = b.dataset.fa; vista().querySelectorAll("[data-fa]").forEach((x) => x.setAttribute("aria-pressed", x === b)); pintar(); });
  $("#fa-q").oninput = (e) => { q = e.target.value; pintar(); };
  pintar();
}
function vistaAntologias(todos) {
  const an = todos.filter((r) => r.antologia).sort((a, b) => (b.anio || 0) - (a.anio || 0));
  return `<p class="intro">${esc(t("antologias_p"))}</p><div class="panel entra"><ul class="lista-libros">${an.map((r) => libroEs({ ...r, original: "" }).replace("</b>", `</b> <small class="autores-ant">${esc(r.autor_ko.split(",").slice(0, 6).map((k) => nombreKo(k)).join(", "))}${r.autor_ko.split(",").length > 6 ? "…" : ""}</small>`)).join("")}</ul></div>`;
}
function barrasTr(sel, datos, color) {
  const c = datos.sort((a, b) => b[1] - a[1] || d3.ascending(a[0], b[0])).slice(0, 12);
  if (!c.length) return;
  const W = 520, fila = 24, H = c.length * fila + 8, M = 200;
  const x = d3.scaleLinear().domain([0, d3.max(c, (d) => d[1])]).range([M, W - 34]);
  const svg = d3.select(sel).append("svg").attr("viewBox", `0 0 ${W} ${H}`);
  c.forEach(([p, n], i) => {
    const y = 4 + i * fila;
    svg.append("text").attr("class", "etiqueta sec").attr("x", M - 8).attr("y", y + 14).attr("text-anchor", "end").text(p.length > 30 ? p.slice(0, 29) + "…" : p).append("title").text(p);
    svg.append("rect").attr("x", M).attr("y", y + 4).attr("height", fila - 10).attr("width", Math.max(2, x(n) - M)).attr("rx", 4).attr("fill", color);
    svg.append("text").attr("class", "etiqueta").attr("x", x(n) + 6).attr("y", y + 14).text(n);
  });
}
function graficoAnios(regs, gens) {
  const con = regs.filter((r) => r.anio > 1900);
  if (!con.length) return;
  const anios = d3.range(d3.min(con, (r) => r.anio), d3.max(con, (r) => r.anio) + 1);
  const tabla = anios.map((a) => { const o = { a }; gens.forEach((g) => { o[g] = con.filter((r) => r.anio === a && r.genero === g).length; }); return o; });
  const pila = d3.stack().keys(gens)(tabla);
  const W = 900, H = 240, M = { l: 32, r: 10, t: 10, b: 26 };
  const x = d3.scaleBand().domain(anios).range([M.l, W - M.r]).padding(.18);
  const y = d3.scaleLinear().domain([0, d3.max(tabla, (o) => d3.sum(gens, (g) => o[g]))]).nice().range([H - M.b, M.t]);
  const svg = d3.select("#fig-anios").append("svg").attr("viewBox", `0 0 ${W} ${H}`);
  svg.append("g").attr("class", "eje").attr("transform", `translate(0,${H - M.b})`).call(d3.axisBottom(x).tickValues(anios.filter((v) => v % 5 === 0)));
  svg.append("g").attr("class", "eje").attr("transform", `translate(${M.l},0)`).call(d3.axisLeft(y).ticks(4));
  svg.append("g").selectAll("g").data(pila).join("g").attr("fill", (s) => colorTr(s.key)).selectAll("rect").data((s) => s.map((v) => Object.assign(v, { key: s.key }))).join("rect")
    .attr("x", (v) => x(v.data.a)).attr("width", x.bandwidth()).attr("y", (v) => y(v[1])).attr("height", (v) => Math.max(0, y(v[0]) - y(v[1]) - (v[1] > v[0] ? 1 : 0)))
    .on("mousemove", (ev, v) => tooltip(`<b>${v.data.a}</b><br>${gens.filter((g) => v.data[g]).map((g) => `${esc(generoTr(g))}: ${v.data[g]}`).join("<br>")}`, ev)).on("mouseleave", () => tooltip(null));
}
function graficoPaises(regs) {
  const pts = d3.rollups(regs, (v) => ({ titulos: v.length, editoriales: new Set(v.map((r) => r.editorial)).size }), (r) => r.pais || "?")
    .map(([p, v]) => ({ p, v, info: PAISES[p] })).filter((d) => d.info);
  const W = 560, H = 340;
  const proy = d3.geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: "MultiPoint", coordinates: [[-112, 30], [-40, -50], [5, 46]] });
  const svg = d3.select("#fig-paises").append("svg").attr("viewBox", `0 0 ${W} ${H}`);
  if (mundoHisp) svg.append("path").attr("class", "tierra").attr("d", d3.geoPath(proy)(mundoHisp));
  const r = d3.scaleSqrt().domain([0, d3.max(pts, (d) => d.v.titulos) || 1]).range([0, 30]);
  const xy = (d) => proy([d.info[2], d.info[1]]);
  const vis = pts.filter((d) => { const [px, py] = xy(d); return px > 0 && px < W && py > 0 && py < H; }).sort((a, b) => b.v.titulos - a.v.titulos);
  svg.selectAll("circle").data(vis).join("circle").attr("class", "marca-dato").attr("fill", "var(--coral)").attr("fill-opacity", .8).attr("stroke", "var(--panel-solido, #10201e)").attr("stroke-width", 2)
    .attr("cx", (d) => xy(d)[0]).attr("cy", (d) => xy(d)[1]).attr("r", (d) => Math.max(4, r(d.v.titulos)))
    .on("mousemove", (ev, d) => tooltip(`<b>${esc(d.info[0])}</b><br>${d.v.titulos} ${esc(t("titulos"))} · ${d.v.editoriales} ${esc(t("editoriales"))}`, ev)).on("mouseleave", () => tooltip(null));
  svg.selectAll("text.et").data(vis.slice(0, 5)).join("text").attr("class", "etiqueta et").attr("x", (d) => xy(d)[0] + Math.max(4, r(d.v.titulos)) + 4).attr("y", (d) => xy(d)[1] + 4).text((d) => `${d.info[0]} ${d.v.titulos}`);
  const fuera = pts.filter((d) => !vis.includes(d));
  if (fuera.length) svg.append("text").attr("class", "etiqueta sec").attr("x", W - 8).attr("y", H - 8).attr("text-anchor", "end").text(fuera.map((d) => `${d.info[0]}: ${d.v.titulos}`).join(" · "));
}


// ---------- Fuera de Corea ----------
const MOTIVOS = { estudio: "var(--g-poesia)", exilio: "var(--g-narrativa)", migracion: "var(--g-ensayo)", viaje: "var(--g-infantil)", prision: "var(--g-teatro)" };
const REGIONES = ["japon", "china", "manchuria"];
async function fuera() {
  const [d, dia] = await Promise.all([datos("exterior.json"), datos("diaspora.json").catch(() => ({ autores: [], paises: {} }))]);
  const { porId } = estado.cat;
  const its = d.itinerarios;
  const f = { autor: "", motivos: new Set(Object.keys(MOTIVOS)) };
  const lugaresFuera = d3.rollups(d.obras.flatMap((o) => Object.keys(o.lugares).map((l) => ({ l, o }))), (v) => v.length, (x) => x.l).sort((a, b) => b[1] - a[1]);
  vista().innerHTML = `${cabeza("해외 · Diáspora", t("fuera_t"), t("fuera_p"))}
    <div class="filtros entra"><div class="grupo">${Object.keys(MOTIVOS).map((m) => `<button class="chip-f" data-m="${m}" style="--c:${MOTIVOS[m]}" aria-pressed="true"><i></i>${esc(t("mot_" + m))}</button>`).join("")}</div>
      <select id="fu-autor" aria-label="${esc(t("autores"))}"><option value="">${esc(t("autores"))}: ${esc(t("todos"))}</option>${its.map((a) => `<option value="${a.ko}">${esc(nombreKo(a.ko))}</option>`).join("")}</select></div>
    <div class="kpis" id="kpis-fu"></div>
    <div class="rejilla">
      <section class="panel c12 entra"><div class="panel-cab"><h3>${esc(t("fu_mapa"))}</h3><span class="nota-cab">${esc(t("fu_mapa_p"))}</span></div><div class="figura" id="fig-fuera"></div><div id="fu-ley"></div></section>
      <section class="panel c7 entra"><div class="panel-cab"><h3>${esc(t("fu_vidas"))}</h3></div><div class="figura" id="fig-vidas"></div></section>
      <section class="panel c5 entra"><div class="panel-cab"><h3>${esc(t("fu_ficha"))}</h3></div><div id="fu-ficha" class="ficha-fuera"></div></section>
      <section class="panel c6 entra"><div class="panel-cab"><h3>${esc(t("fu_lugares"))}</h3><span class="nota-cab">${esc(t("fu_lugares_p"))}</span></div><div class="figura" id="fig-lfuera"></div></section>
      <section class="panel c6 entra"><div class="panel-cab"><h3>${esc(t("fu_obras_t"))}</h3><span class="nota-cab" id="fu-lsel"></span></div><ul class="lista-atlas" id="fu-obras"></ul></section>
      <section class="panel c12 entra" id="diaspora"><div class="panel-cab"><h3>${esc(t("dia_t"))}</h3><span class="nota-cab">${esc(t("dia_nota"))}</span></div><p class="intro">${esc(t("dia_p"))}</p>
        <div class="filtros"><div class="grupo">${DIA_REG.map((r) => `<button class="chip-f" data-dr="${r}" aria-pressed="true">${esc(t("reg_" + r))}</button>`).join("")}</div>
          <div class="grupo">${Object.keys(DIA_PERFIL).map((k) => `<button class="chip-f" data-dp="${k}" style="--c:${DIA_PERFIL[k]}" aria-pressed="true"><i></i>${esc(t("per_" + k))}</button>`).join("")}</div>
          <input id="dia-q" type="search" placeholder="${esc(t("filtrar"))}"></div>
        <div class="figura" id="fig-dia"></div><p class="resumen-res" id="dia-n"></p><div class="tarjetas-autor" id="dia-lista"></div></section>
    </div>`;
  mundo = mundo || await mapaBase("asia");
  let lugarSel = "";
  const listaObras = () => {
    const os = d.obras.filter((o) => !lugarSel || o.lugares[lugarSel]).sort((a, b) => (b.lugares[lugarSel] || b.n) - (a.lugares[lugarSel] || a.n)).slice(0, 40);
    $("#fu-lsel").textContent = lugarSel || t("fu_todas");
    $("#fu-obras").innerHTML = os.map((o) => { const ob = porId[o.id]; if (!ob) return ""; return `<li><a href="#leer/${encod(o.id)}"><b>${esc(ob.t)}</b></a>
      <small>${esc(nombreKo(ob.a))}${ob.y ? " · " + ob.y : ""} · ${Object.entries(o.lugares).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([l, k]) => `${esc(l)} ${k}`).join(", ")}</small></li>`; }).join("");
  };
  const pintar = () => {
    const sel = its.filter((a) => !f.autor || a.ko === f.autor);
    const tramos = sel.flatMap((a) => a.tramos.filter((x) => f.motivos.has(x.m)).map((x) => ({ ...x, ko: a.ko })));
    mapaFuera(tramos);
    vidasFuera(its, f);
    const obrasSel = d.obras.filter((o) => !f.autor || porId[o.id]?.a === f.autor);
    $("#kpis-fu").innerHTML = kpi(new Set(tramos.map((x) => x.ko)).size, t("fu_autores"), "var(--coral)") + kpi(new Set(tramos.map((x) => x.l)).size, t("fu_ciudades"), "var(--lapis)") +
      kpi(obrasSel.length, t("fu_obras"), "var(--oro)") + kpi(dia.autores.length, t("fu_despues"), "var(--jade)") + kpi(new Set(dia.autores.map((a) => a.lengua)).size, t("dia_lenguas"), "var(--sello)");
    contar($("#kpis-fu"));
    $("#fu-ley").innerHTML = `<div class="leyenda">${Object.keys(MOTIVOS).map((m) => `<span><svg width="12" height="12" aria-hidden="true"><rect width="12" height="12" rx="3" fill="${MOTIVOS[m]}"/></svg>${esc(t("mot_" + m))}</span>`).join("")}</div>`;
    const a = its.find((x) => x.ko === f.autor);
    $("#fu-ficha").innerHTML = a ? `<h4><a href="#leer?a=${encod(a.ko)}">${esc(nombreKo(a.ko))}</a> <small lang="ko">${esc(a.ko)}</small></h4><ol>${a.tramos.map((x) => `<li style="--c:${MOTIVOS[x.m]}"><b>${esc(x.l)}</b> · ${x.d}${x.h !== x.d ? "–" + x.h : ""} · <span>${esc(t("mot_" + x.m))}</span><br><small>${esc(x.n)}</small></li>`).join("")}</ol>
      <p><a class="btn" href="#leer?a=${encod(a.ko)}">${esc(t("fu_leer"))} →</a></p>` : `<p class="intro">${esc(t("fu_ficha_p"))}</p><div class="chips-autores">${its.map((x) => `<button class="chip-f" data-elige="${x.ko}">${esc(nombreKo(x.ko))}</button>`).join("")}</div>`;
    vista().querySelectorAll("[data-elige]").forEach((b) => b.onclick = () => fuera.elegir(b.dataset.elige));
  };
  vista().querySelectorAll("[data-m]").forEach((b) => b.onclick = () => {
    const m = b.dataset.m; f.motivos.has(m) && f.motivos.size > 1 ? f.motivos.delete(m) : f.motivos.add(m); b.setAttribute("aria-pressed", f.motivos.has(m)); pintar();
  });
  $("#fu-autor").onchange = (e) => { f.autor = e.target.value; pintar(); };
  fuera.elegir = (ko) => { f.autor = f.autor === ko ? "" : ko; $("#fu-autor").value = f.autor; pintar(); };
  barrasLugaresFuera(lugaresFuera.slice(0, 12), (l) => { lugarSel = lugarSel === l ? "" : l; listaObras(); });
  pintar(); listaObras();
  mundoEntero = mundoEntero || await mapaBase("mundo");
  activarDiaspora(dia);
}
// ---------- Diáspora: autores coreanos o de ascendencia coreana que escriben en otras lenguas ----------
const DIA_REG = ["asia", "ex_urss", "america", "europa"];
const DIA_PERFIL = { migracion: "var(--g-ensayo)", exilio: "var(--g-narrativa)", adopcion: "var(--g-teatro)", segunda: "var(--g-poesia)", ascendencia: "var(--g-infantil)" };
let mundoEntero = null;
function activarDiaspora(dia) {
  const f = { reg: new Set(DIA_REG), per: new Set(Object.keys(DIA_PERFIL)), pais: "", q: "" };
  const pintar = () => {
    const q = normEs(f.q.trim());
    const base = dia.autores.filter((a) => f.reg.has(a.region) && f.per.has(a.perfil) &&
      (!q || normEs([a.es, a.ko, a.obra, a.lengua, a.pais_es, a.nota].join(" ")).includes(q)));
    const lista = base.filter((a) => !f.pais || a.pais === f.pais);
    mapaDiaspora(dia, base, f, pintar);
    $("#dia-n").textContent = `${lista.length} ${t("autores")}${f.pais ? " · " + dia.paises[f.pais].es : ""} · ${[...new Set(lista.map((a) => a.lengua))].join(", ")}`;
    $("#dia-lista").innerHTML = lista.map((a) => `<article class="tarjeta-autor">
      <header><h4>${esc(a.es)}${a.ko ? ` <small lang="ko">${esc(a.ko)}</small>` : ""}</h4><span>${esc(a.v)}</span>
        <em class="insig" style="--c:${DIA_PERFIL[a.perfil]}">${esc(t("per_" + a.perfil))}</em><em class="insig">${esc(a.pais_es)} · ${esc(a.lengua)}</em></header>
      <p><b><i>${esc(a.obra)}</i></b>${a.anio ? ` (${a.anio})` : ""} · ${esc(GENEROS.includes(a.g) ? generoT(a.g) : a.g)}</p>
      <p>${esc(a.nota)}</p>
      ${a.en_es.length ? `<p class="meta"><b>${esc(t("dia_en_es"))}:</b> ${a.en_es.map((r) => `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.titulo)}</a> (${[r.editorial, r.anio].filter(Boolean).map(esc).join(", ")})`).join(" · ")}</p>` : ""}
      <span class="enlaces"><a href="https://es.wikipedia.org/w/index.php?search=${encod(a.es)}" target="_blank" rel="noopener">Wikipedia${ico("externo", "ext")}</a></span></article>`).join("") || `<p class="intro">${esc(t("sin_resultados"))}</p>`;
  };
  vista().querySelectorAll("[data-dr]").forEach((b) => b.onclick = () => { const r = b.dataset.dr; f.reg.has(r) && f.reg.size > 1 ? f.reg.delete(r) : f.reg.add(r); b.setAttribute("aria-pressed", f.reg.has(r)); f.pais = ""; pintar(); });
  vista().querySelectorAll("[data-dp]").forEach((b) => b.onclick = () => { const k = b.dataset.dp; f.per.has(k) && f.per.size > 1 ? f.per.delete(k) : f.per.add(k); b.setAttribute("aria-pressed", f.per.has(k)); pintar(); });
  $("#dia-q").oninput = (e) => { f.q = e.target.value; pintar(); };
  pintar();
}
function mapaDiaspora(dia, lista, f, repintar) {
  const el = $("#fig-dia"); el.innerHTML = "";
  const W = 960, H = 430;
  const proy = d3.geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: "MultiPoint", coordinates: [[-125, 58], [150, 58], [-80, 15], [140, 25]] });
  const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`);
  if (mundoEntero) svg.append("path").attr("class", "tierra").attr("d", d3.geoPath(proy)(mundoEntero));
  const SEUL = [126.98, 37.57], ps = proy(SEUL);
  const grupos = d3.groups(lista, (a) => a.pais).map(([k, v]) => ({ k, v, p: proy([dia.paises[k].lon, dia.paises[k].lat]) }));
  svg.append("g").selectAll("path").data(grupos).join("path").attr("fill", "none").attr("stroke", "var(--oro)").attr("stroke-opacity", .45).attr("stroke-width", 1.5).attr("stroke-dasharray", "4 4")
    .attr("d", (g) => d3.geoPath(proy)({ type: "LineString", coordinates: [SEUL, [dia.paises[g.k].lon, dia.paises[g.k].lat]] }));
  const r = d3.scaleSqrt().domain([1, d3.max(grupos, (g) => g.v.length) || 1]).range([6, 22]);
  svg.append("g").selectAll("circle").data(grupos).join("circle").attr("class", "marca-dato").style("cursor", "pointer")
    .attr("cx", (g) => g.p[0]).attr("cy", (g) => g.p[1]).attr("r", (g) => r(g.v.length))
    .attr("fill", (g) => (!f.pais || f.pais === g.k ? "var(--coral)" : "var(--texto-3)")).attr("fill-opacity", .85).attr("stroke", "var(--fondo)").attr("stroke-width", 2)
    .on("mousemove", (ev, g) => tooltip(`<b>${esc(dia.paises[g.k].es)}</b><br>${g.v.map((a) => esc(a.es)).join(", ")}`, ev)).on("mouseleave", () => tooltip(null))
    .on("click", (ev, g) => { tooltip(null); f.pais = f.pais === g.k ? "" : g.k; repintar(); });
  svg.append("g").selectAll("text").data(grupos).join("text").attr("class", "etiqueta").attr("x", (g) => g.p[0] + r(g.v.length) + 4).attr("y", (g) => g.p[1] + 4).text((g) => `${dia.paises[g.k].es} ${g.v.length}`);
  svg.append("rect").attr("x", ps[0] - 5).attr("y", ps[1] - 5).attr("width", 10).attr("height", 10).attr("fill", "var(--sello)").attr("transform", `rotate(45 ${ps[0]} ${ps[1]})`);
  svg.append("text").attr("class", "etiqueta sec").attr("x", W - 10).attr("y", H - 10).attr("text-anchor", "end").text(t("dia_mapa_p"));
}
function mapaFuera(tramos) {
  const el = $("#fig-fuera"); el.innerHTML = "";
  const W = 960, H = 470, SEUL = [126.98, 37.57];
  const proy = d3.geoMercator().fitExtent([[10, 10], [W - 10, H - 10]], { type: "MultiPoint", coordinates: [[70, 56], [146, 28], [100, 25]] });
  const camino = d3.geoPath(proy);
  const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`);
  if (mundo) svg.append("path").attr("class", "tierra").attr("d", camino(mundo));
  const dentro = (x) => { const p = proy([x.lon, x.lat]); return p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H; };
  const vis = tramos.filter(dentro), lejos = tramos.filter((x) => !dentro(x));
  svg.append("g").selectAll("path").data(vis).join("path").attr("class", "arco-fuera").attr("fill", "none").attr("stroke", (x) => MOTIVOS[x.m]).attr("stroke-width", 2).attr("stroke-opacity", .75)
    .attr("d", (x) => camino({ type: "LineString", coordinates: [SEUL, [x.lon, x.lat]] }))
    .attr("stroke-dasharray", function () { const L = this.getTotalLength(); return `${L} ${L}`; }).attr("stroke-dashoffset", function () { return this.getTotalLength(); })
    .transition().duration(MOV ? 1100 : 0).delay((x, i) => i * 40).attr("stroke-dashoffset", 0);
  const ciudades = d3.rollups(vis, (v) => v, (x) => x.l).map(([l, v]) => ({ l, v, p: proy([v[0].lon, v[0].lat]) }));
  const r = d3.scaleSqrt().domain([1, d3.max(ciudades, (c) => new Set(c.v.map((x) => x.ko)).size) || 1]).range([4, 13]);
  svg.append("g").selectAll("circle").data(ciudades).join("circle").attr("class", "marca-dato").attr("cx", (c) => c.p[0]).attr("cy", (c) => c.p[1]).attr("r", (c) => r(new Set(c.v.map((x) => x.ko)).size))
    .attr("fill", "var(--crema)").attr("stroke", "var(--fondo)").attr("stroke-width", 2)
    .on("mousemove", (ev, c) => tooltip(`<b>${esc(c.l)}</b><br>${[...new Set(c.v.map((x) => x.ko))].map((ko) => esc(nombreKo(ko))).join(", ")}`, ev)).on("mouseleave", () => tooltip(null))
    .on("click", (ev, c) => fuera.elegir(c.v[0].ko));
  svg.append("g").selectAll("text").data(ciudades).join("text").attr("class", (c) => new Set(c.v.map((x) => x.ko)).size > 1 ? "etiqueta" : "etiqueta sec")
    .attr("x", (c) => c.p[0] + r(new Set(c.v.map((x) => x.ko)).size) + 4).attr("y", (c) => c.p[1] + 4).text((c) => c.l);
  const ps = proy(SEUL);
  svg.append("rect").attr("x", ps[0] - 5).attr("y", ps[1] - 5).attr("width", 10).attr("height", 10).attr("fill", "var(--coral)").attr("transform", `rotate(45 ${ps[0]} ${ps[1]})`);
  svg.append("text").attr("class", "etiqueta").attr("x", ps[0] - 10).attr("y", ps[1] + 4).attr("text-anchor", "end").text("Seúl");
  if (lejos.length) svg.append("text").attr("class", "etiqueta sec").attr("x", W - 12).attr("y", H - 12).attr("text-anchor", "end")
    .text(`${t("fu_mas_lejos")}: ${[...new Set(lejos.map((x) => `${x.l} (${nombreKo(x.ko)}, ${x.d})`))].join(" · ")}`);
}
function vidasFuera(its, f) {
  const el = $("#fig-vidas"); el.innerHTML = "";
  const orden = its.slice().sort((a, b) => a.tramos[0].d - b.tramos[0].d).filter((a) => a.tramos[0].d > 1800);
  const fila = 22, W = 640, M = 120, H = orden.length * fila + 30;
  const x = d3.scaleLinear().domain([1895, 1960]).range([M, W - 10]);
  const svg = d3.select(el).append("svg").attr("viewBox", `0 0 ${W} ${H}`);
  svg.append("g").attr("class", "eje").attr("transform", `translate(0,${H - 22})`).call(d3.axisBottom(x).tickFormat(d3.format("d")).ticks(7));
  [1910, 1919, 1945].forEach((y) => svg.append("line").attr("x1", x(y)).attr("x2", x(y)).attr("y1", 0).attr("y2", H - 22).attr("stroke", "var(--linea-2)").attr("stroke-dasharray", "3 3"));
  orden.forEach((a, i) => {
    const y = i * fila + 4, au = estado.cat.autor[a.ko], g = svg.append("g").attr("class", "fila-vida").style("cursor", "pointer").attr("opacity", !f.autor || f.autor === a.ko ? 1 : .3).on("click", () => fuera.elegir(a.ko));
    g.append("text").attr("class", "etiqueta").attr("x", M - 8).attr("y", y + 13).attr("text-anchor", "end").text(nombreKo(a.ko));
    if (au?.nac) g.append("line").attr("x1", x(Math.max(1895, au.nac))).attr("x2", x(Math.min(1960, au.muerte || 1960))).attr("y1", y + 9).attr("y2", y + 9).attr("stroke", "var(--linea-2)").attr("stroke-width", 2);
    a.tramos.filter((tr) => f.motivos.has(tr.m)).forEach((tr) => g.append("rect").attr("x", x(tr.d)).attr("y", y + 3).attr("width", Math.max(5, x(tr.h + 1) - x(tr.d) - 1)).attr("height", 12).attr("rx", 3).attr("fill", MOTIVOS[tr.m])
      .on("mousemove", (ev) => tooltip(`<b>${esc(nombreKo(a.ko))}</b><br>${esc(tr.l)} · ${tr.d}${tr.h !== tr.d ? "–" + tr.h : ""}<br>${esc(tr.n)}`, ev)).on("mouseleave", () => tooltip(null)));
  });
}
function barrasLugaresFuera(datos, alElegir) {
  const W = 520, fila = 26, H = datos.length * fila + 6, M = 170;
  const x = d3.scaleLinear().domain([0, d3.max(datos, (d) => d[1])]).range([M, W - 40]);
  const svg = d3.select("#fig-lfuera").append("svg").attr("viewBox", `0 0 ${W} ${H}`);
  const g = svg.selectAll("g").data(datos).join("g").attr("transform", (d, i) => `translate(0,${i * fila + 3})`).style("cursor", "pointer")
    .on("click", function (ev, d) { const act = this.classList.toggle("activa"); svg.selectAll("g").filter((o, j, n) => n[j] !== this).classed("activa", false).attr("opacity", act ? .45 : 1); d3.select(this).attr("opacity", 1); alElegir(d[0]); });
  g.append("text").attr("class", "etiqueta sec").attr("x", M - 8).attr("y", 15).attr("text-anchor", "end").text((d) => d[0]);
  g.append("rect").attr("x", M).attr("y", 5).attr("height", fila - 12).attr("rx", 4).attr("width", (d) => x(d[1]) - M).attr("fill", "var(--coral)");
  g.append("text").attr("class", "etiqueta").attr("x", (d) => x(d[1]) + 6).attr("y", 15).text((d) => d[0] && d[1]);
}

// ---------- Lector ----------
async function leer(id, params) {
  const { obras, autores, porId } = estado.cat;
  const meta = id ? porId[id] : null;
  const autorSel = params.get("a") || meta?.a || "";
  const genero = estado.filtroGenero || "";
  const lista = obras.filter((o) => (!autorSel || o.a === autorSel) && (!genero || o.g === genero));
  const grupos = d3.groups(lista, (o) => o.c || "");
  vista().innerHTML = `<div class="lector"><nav class="indice panel" aria-label="${esc(t("elegir"))}">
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
      ? `<div class="etiqueta-vista">${esc(t("autor_elegir"))}</div><h1>${esc(nombreAutor(a))} <small lang="ko">${esc(a.ko)}${a.hanja ? " " + esc(a.hanja) : ""}</small></h1><div class="sub">${vida(a)}${a.nac_lugar ? " · " + esc(a.nac_lugar) : ""}</div>
         <p>${esc(campo(a, "nota") || "")}</p><p lang="ko" class="aviso">${esc(sinWiki(a.desc_ko))}</p>${await blogDe({ autor: a.ko })}${leyendaGeneros([...new Set(lista.map((o) => o.g))])}
         <div class="kpis">${kpi(lista.length, t("obras"), "var(--coral)")}${kpi(lista.filter((o) => o.y).length, t("con_anio"), "var(--oro)")}${kpi(d3.sum(lista, (o) => o.s.palabras), t("palabras"), "var(--lapis)")}</div>
         <div class="tarjetas">${lista.slice(0, 24).map(tarjeta).join("")}</div>`
      : `<h2>${esc(t("elegir"))}</h2><div class="tarjetas">${["김소월-진달래꽃", "윤동주-서시", "이효석-메밀꽃_필_무렵", "현진건-운수_좋은_날", "이상-날개", "한용운-님의_침묵", "김유정-봄봄", "정지용-향수"].map((i) => porId[i]).filter(Boolean).map(tarjeta).join("")}</div>`;
    return;
  }
  const parte = Math.min(Math.max(0, +(params.get("p") || 0)), meta.np - 1);
  const [p0, pieza] = await Promise.all([datos(`texto/${meta.i}-0.json`), datos(`texto/${meta.i}-${parte}.json`)]);
  if (estado.obraActual?.meta.id !== id) chat.historial = [];
  estado.obraActual = { meta, p0, pieza, parte };
  const lit = await datos(`trad/${meta.i}-0.json`).catch(() => null);
  if (lit && parte === 0) p0.traduccion = lit;
  pieza.traduccion = parte === 0 ? p0.traduccion : await datos(`trad/${meta.i}-${parte}.json`).catch(() => null);
  const tipoTrad = lit || parte > 0 ? "literaria" : "trabajo";
  const tieneTrad = !!pieza.traduccion && Object.keys(pieza.traduccion).length > 0;
  const pref = (k, def) => { const v = guardado("lector_" + k); return v === null ? def : v === "1"; };
  const op = { paralelo: tieneTrad && pref("paralelo", true), notas: pref("notas", true), original: false };
  const autor = estado.cat.autor[meta.a];
  const selectorPartes = meta.np > 1 ? `<div class="partes">${esc(t("parte"))}
      <button class="btn" ${parte === 0 ? "disabled" : ""} data-p="${parte - 1}">←</button>
      <select id="sel-parte">${(p0.partes || d3.range(meta.np).map((k) => String(k + 1))).map((nm, k) => `<option value="${k}" ${k === parte ? "selected" : ""}>${k + 1}. ${esc(nm || "")}</option>`).join("")}</select>
      <button class="btn" ${parte >= meta.np - 1 ? "disabled" : ""} data-p="${parte + 1}">→</button> <span class="cargando">${parte + 1} / ${meta.np}</span></div>` : "";
  $("#obra").innerHTML = `<header class="ficha entra"><div class="etiqueta-vista">${esc(generoT(meta.g))}${meta.ep === "clasico" ? " · " + esc(t("ep_clasico")) : ""}</div><h1 lang="ko">${esc(meta.t)}</h1>
      <div class="sub">${tituloObra(meta) ? esc(tituloObra(meta)) + " · " : ""}<a href="#leer?a=${encod(meta.a)}">${esc(nombreAutor(autor))}</a>${meta.y ? " · " + meta.y : ""}${meta.c ? ` · <span lang="ko">${esc(meta.c)}</span>` : ""}</div>
      <div class="meta"><span>${esc(t("genero"))}: ${esc(generoT(meta.g))}</span><span>${esc(t("col_pal"))}: ${nf(meta.s.palabras)}</span>
        <span>${esc(t("fuente"))}: <a href="${esc(meta.src)}" target="_blank" rel="noopener">Wikisource</a></span><span>${esc(t("licencia"))}: ${esc(meta.lic)}</span></div></header>
    <div class="barra">
      ${tieneTrad ? `<label class="interruptor"><input type="checkbox" id="op-paralelo" ${op.paralelo ? "checked" : ""}>${esc(t("paralelo"))}</label>` : ""}
      ${p0.notas?.length && parte === 0 ? `<label class="interruptor"><input type="checkbox" id="op-notas" ${op.notas ? "checked" : ""}>${esc(t("notas"))}</label>` : ""}
      ${p0.original && parte === 0 ? `<label class="interruptor"><input type="checkbox" id="op-original">${esc(t(meta.ep === "clasico" ? "original_trad" : "original"))}</label>` : ""}
      <button class="btn" id="abrir-chat">${esc(t("abrir_chat"))}</button></div>
    ${selectorPartes}
    ${meta.hm ? `<p class="aviso">${esc(t("hanmun_aviso"))}</p>` : meta.s.arcaico ? `<p class="aviso">${esc(t("arcaico"))}</p>` : ""}
    ${tieneTrad ? `<p class="aviso ${tipoTrad === "literaria" ? "aviso-lit" : ""}">${esc(t(tipoTrad === "literaria" ? "trad_literaria" : "trad_trabajo"))}</p>` : `<p class="aviso">${esc(t("sin_trad"))}</p>`}
    <div class="hoja entra"><div id="texto"></div></div>${selectorPartes}${await blogDe({ obra: meta.id, autor: meta.a })}`;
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
    const es = op.paralelo ? `<div class="es" lang="es">${esc(pieza.traduccion?.[k] || "")}</div>` : "";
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
  pop.innerHTML = `<button class="cerrar" aria-label="${esc(t("cerrar"))}">${ico("cerrar")}</button><div class="w" lang="ko">${esc(w)}</div><div class="rr">${esc(t("morfemas"))}</div>${nota}${hanjaHtml}${bloques || (hanjaHtml ? "" : `<p class="rr">${esc(t("sin_glosa"))}</p>`)}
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
  vista().innerHTML = `${cabeza("용례 · Concordance", t("buscar_t"), t("buscar_p"))}<div class="panel entra">
    <form class="buscador" id="f-buscar"><input id="q" lang="ko" value="${esc(q)}" autocomplete="off" aria-label="${esc(t("buscar"))}">
      <select id="modo"><option value="lema" ${modo === "lema" ? "selected" : ""}>${esc(t("modo_lema"))}</option><option value="literal" ${modo === "literal" ? "selected" : ""}>${esc(t("modo_literal"))}</option></select>
      <select id="autor"><option value="">${esc(t("todos_autores"))}</option>${[...autores].sort((a, b) => d3.ascending(nombreAutor(a), nombreAutor(b))).map((a) => `<option value="${esc(a.ko)}" ${a.ko === autorSel ? "selected" : ""}>${esc(nombreAutor(a))}</option>`).join("")}</select>
      <button class="btn principal">${esc(t("buscar"))}</button></form><div id="res"></div></div>`;
  $("#f-buscar").onsubmit = (e) => { e.preventDefault(); location.hash = `buscar?q=${encod($("#q").value.trim())}&m=${$("#modo").value}&a=${encod($("#autor").value)}`; };
  if (!q) return glosarioTraduccion();
  if (!/[가-힣一-龥]/.test(q) && /[a-záéíóúüñ]/i.test(q)) return buscarEs(q, modo, autorSel, pag);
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
    return `<div class="resultado" lang="ko" style="--i:${k}"><div class="izq"><span>${esc(izq)}</span></div><div class="clave">${esc(i < 0 ? "" : ln.slice(i, i + largo))}</div><div class="der">${esc(der)}</div>
      <div class="ref"><a href="#leer/${encod(o.id)}?p=${h.p}&l=${h.l}">${esc(o.t)}</a> · ${esc(nombreKo(o.a))}${o.y ? " · " + o.y : ""}</div></div>`;
  });
  const porAutor = d3.rollups(hits, (v) => v.length, (h) => obras[h.i].a).sort((a, b) => b[1] - a[1]);
  const paginas = Math.ceil(hits.length / POR_PAGINA);
  const base = `buscar?q=${encod(q)}&m=${modo}&a=${encod(autorSel)}`;
  $("#res").innerHTML = `<p class="resumen-res">${nf(total)} ${esc(t("resultados"))}${hits.length < total ? ` · ${esc(t("muestra"))}: ${nf(hits.length)}` : ""} · ${porAutor.slice(0, 8).map(([a, n]) => `${esc(nombreKo(a))} ${n}`).join(" · ")}</p>
    ${filas.join("")}
    <div class="paginador">${pag > 0 ? `<a class="btn" href="#${base}&pg=${pag - 1}">${esc(t("anterior"))}</a>` : ""}<span>${pag + 1} / ${paginas}</span>${pag < paginas - 1 ? `<a class="btn" href="#${base}&pg=${pag + 1}">${esc(t("siguiente"))}</a>` : ""}</div>`;
}

// Glosario de traducción: cómo se tradujeron los términos sin equivalente directo.
async function glosarioTraduccion() {
  const g = await datos("glosario_traduccion.json").catch(() => []);
  if (!g.length) return;
  const orden = [...g].sort((a, b) => a.ko.localeCompare(b.ko, "ko"));
  $("#res").innerHTML = `<section class="glosario-trad"><h3>${esc(t("glosario_t"))}</h3><p class="nota-pie">${esc(t("glosario_p"))}</p>
    <dl>${orden.map((e) => `<div><dt><span lang="ko">${esc(e.ko)}</span>${e.hj ? ` <small lang="ko">${esc(e.hj)}</small>` : ""} → <b>${esc(e.es)}</b></dt><dd>${esc(e.nota)}</dd></div>`).join("")}</dl></section>`;
}

// Búsqueda en español: índice de las traducciones literarias (docs/datos/conc_es), sin tildes ni mayúsculas.
const normEs = (s) => String(s).toLowerCase().replace(/ñ/g, "\0").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\0/g, "ñ");
async function lineaEs(i, p, l) {
  const o = estado.cat.obras[i];
  return (await datos(`trad/${i}-${p}.json`).catch(() => []))[l] || "";
}
async function buscarEs(q, modo, autorSel, pag) {
  const { obras } = estado.cat;
  const nq = normEs(q).trim(), palabras = nq.match(/[a-zñ]+/g) || [];
  const larga = palabras.filter((w) => w.length >= 3).sort((a, b) => b.length - a.length)[0];
  if (!larga) { $("#res").innerHTML = `<p>${esc(t("sin_resultados"))}</p>`; return; }
  const ini = /[a-zñ]/.test(larga[0]) ? larga[0] : "x";
  const idx = await datos(`conc_es/${ini}.json`).catch(() => ({}));
  // Una sola palabra en modo lema: también sus formas (locura → locuras; mar → mares).
  const claves = modo === "lema" && palabras.length === 1 ? Object.keys(idx).filter((w) => w === larga || w === larga + "s" || w === larga + "es" || (/z$/.test(larga) && w === larga.slice(0, -1) + "ces")) : [larga];
  const vistos = new Set();
  let hits = claves.flatMap((w) => idx[w] || []).filter(([i, p, l]) => { const k = `${i}-${p}-${l}`; if (vistos.has(k)) return false; vistos.add(k); return true; })
    .map(([i, p, l]) => ({ i, p, l }));
  if (autorSel) hits = hits.filter((h) => obras[h.i].a === autorSel);
  if (palabras.length > 1 || modo === "literal") {
    const conTexto = await Promise.all(hits.map(async (h) => ({ ...h, es: await lineaEs(h.i, h.p, h.l) })));
    hits = conTexto.filter((h) => normEs(h.es).includes(nq));
  }
  hits.sort((a, b) => (obras[a.i].y || 9999) - (obras[b.i].y || 9999) || a.i - b.i || a.p - b.p || a.l - b.l);
  if (!hits.length) { $("#res").innerHTML = `<p>${esc(t("sin_resultados"))}</p>`; return; }
  const pagina = hits.slice(pag * POR_PAGINA, (pag + 1) * POR_PAGINA);
  const filas = await Promise.all(pagina.map(async (h, k) => {
    const es = h.es ?? await lineaEs(h.i, h.p, h.l), ko = (await datos(`texto/${h.i}-${h.p}.json`)).lineas[h.l] || "";
    const n = normEs(es), objetivos = palabras.length > 1 || modo === "literal" ? [nq] : claves;
    let pos = -1, fin = -1;
    for (const w of objetivos) {
      let j = n.indexOf(w);
      while (j >= 0 && j > 0 && /[a-zñ]/.test(n[j - 1])) j = n.indexOf(w, j + 1);
      if (j >= 0 && (pos < 0 || j < pos)) { pos = j; fin = j + w.length; }
    }
    if (pos >= 0 && objetivos.length === claves.length) while (fin < n.length && /[a-zñ]/.test(n[fin])) fin++;
    const o = obras[h.i];
    return `<div class="resultado res-es" style="--i:${k}"><div class="izq"><span>${esc(pos < 0 ? es.slice(0, 60) : es.slice(Math.max(0, pos - 60), pos))}</span></div><div class="clave">${esc(pos < 0 ? "" : es.slice(pos, fin))}</div><div class="der">${esc(pos < 0 ? "" : es.slice(fin, fin + 60))}</div>
      <div class="ref"><small lang="ko">${esc(ko)}</small><br><a href="#leer/${encod(o.id)}?p=${h.p}&l=${h.l}">${esc(o.es || o.t)}</a> · ${esc(nombreKo(o.a))}${o.y ? " · " + o.y : ""}</div></div>`;
  }));
  const porAutor = d3.rollups(hits, (v) => v.length, (h) => obras[h.i].a).sort((a, b) => b[1] - a[1]);
  const paginas = Math.ceil(hits.length / POR_PAGINA), base = `buscar?q=${encod(q)}&m=${modo}&a=${encod(autorSel)}`;
  $("#res").innerHTML = `<p class="resumen-res">${nf(hits.length)} ${esc(t("resultados"))} ${esc(t("busq_es"))} · ${porAutor.slice(0, 8).map(([a, n]) => `${esc(nombreKo(a))} ${n}`).join(" · ")}</p>
    ${filas.join("")}
    <div class="paginador">${pag > 0 ? `<a class="btn" href="#${base}&pg=${pag - 1}">${esc(t("anterior"))}</a>` : ""}<span>${pag + 1} / ${paginas}</span>${pag < paginas - 1 ? `<a class="btn" href="#${base}&pg=${pag + 1}">${esc(t("siguiente"))}</a>` : ""}</div>`;
}


// ---------- Chat: por defecto, el puente del Atlas (Cloudflare Worker con un modelo abierto en Groq); se puede cambiar ----------
// Dirección del puente desplegado desde servidor/worker.js; vacía mientras no exista.
const PUENTE = "https://atlas-chat.rainvare.workers.dev";
const chat = { historial: [], modo: "inv", linea: null, estado: null };
function configChat() {
  const def = { endpoint: PUENTE ? PUENTE + "/v1" : "", modelo: "auto", clave: "" };
  try { const c = JSON.parse(guardado("chat_config") || "null"); return c && c.endpoint ? c : def; } catch (e) { return def; }
}
async function comprobarPuente() {
  if (chat.estado) return chat.estado;
  chat.estado = fetch(PUENTE + "/", { cache: "no-store" }).then((r) => r.json()).catch(() => ({ estado: "dormido" }));
  return chat.estado;
}
function abrirChat(linea) {
  const panel = $("#chat"), oa = estado.obraActual;
  chat.linea = linea ?? null;
  const cfg = configChat();
  const lineaTxt = oa && linea != null ? oa.pieza.lineas[linea] : "";
  const sugerencias = oa ? (chat.modo === "apr" ? ["sug_apr1", "sug_apr2", "sug_apr3"] : ["sug_inv1", "sug_inv2", "sug_inv3"]) : ["sug_gen1", "sug_gen2", "sug_gen3"];
  panel.hidden = false;
  panel.innerHTML = `<header><h2 id="chat-titulo"><i class="estado-ia" id="c-dot"></i>${esc(t("chat_t"))}</h2><button class="icono" id="cerrar-chat" aria-label="${esc(t("cerrar"))}">${ico("cerrar")}</button></header>
    ${oa ? `<div class="contexto" lang="ko">${esc(oa.meta.t)} · ${esc(oa.meta.a)}${lineaTxt ? `<br>«${esc(lineaTxt.slice(0, 200))}»` : ""}</div>` : ""}
    <div style="padding:.7rem 1rem 0"><div class="segmento"><button data-m="inv" aria-pressed="${chat.modo === "inv"}">${esc(t("chat_modo_inv"))}</button><button data-m="apr" aria-pressed="${chat.modo === "apr"}">${esc(t("chat_modo_apr"))}</button></div></div>
    <div class="cuerpo" id="c-cuerpo">${chat.historial.map(burbuja).join("") || `<div class="msg sis" id="c-intro">${esc(t("chat_intro"))}</div><div class="sugerencias">${sugerencias.map((k) => `<button data-s="${esc(t(k))}">${esc(t(k))}</button>`).join("")}</div>`}</div>
    <details><summary>${esc(t("chat_config"))}</summary>
      <p class="cargando">${esc(t("chat_aviso"))}</p>
      <label>${esc(t("chat_endpoint"))}<input id="c-end" value="${esc(cfg.endpoint)}"></label>
      <label>${esc(t("chat_modelo"))}<input id="c-mod" value="${esc(cfg.modelo)}"></label>
      <label>${esc(t("chat_clave"))}<input id="c-key" type="password" value="${esc(cfg.clave)}" autocomplete="off"></label>
      <div style="display:flex;gap:.4rem;margin-top:.6rem"><button class="btn" id="c-guardar">${esc(t("guardar"))}</button><button class="btn fantasma" id="c-defecto">${esc(t("chat_defecto"))}</button></div></details>
    <form class="enviar" id="c-form"><input id="c-q" placeholder="${esc(t("chat_ph"))}" autocomplete="off"><button class="btn principal">${esc(t("chat_enviar"))}</button></form>`;
  $("#cerrar-chat").onclick = () => { panel.hidden = true; };
  panel.querySelectorAll("[data-m]").forEach((b) => b.onclick = () => { chat.modo = b.dataset.m; abrirChat(chat.linea); });
  panel.querySelectorAll("[data-s]").forEach((b) => b.onclick = () => preguntar(b.dataset.s));
  $("#c-guardar").onclick = () => { guardado("chat_config", JSON.stringify({ endpoint: $("#c-end").value.trim(), modelo: $("#c-mod").value.trim() || "auto", clave: $("#c-key").value.trim() })); panel.querySelector("details").open = false; };
  $("#c-defecto").onclick = () => { guardado("chat_config", ""); abrirChat(chat.linea); };
  $("#c-form").onsubmit = (e) => { e.preventDefault(); const q = $("#c-q").value.trim(); if (q) preguntar(q); };
  if (!configChat().endpoint) { $("#c-intro").textContent = t("chat_pendiente"); panel.querySelector("details").open = true; }
  else if (PUENTE && configChat().endpoint.startsWith(PUENTE)) comprobarPuente().then((s) => { const d = $("#c-dot"); if (d) { d.classList.toggle("ok", s.estado === "listo"); d.title = s.estado === "listo" ? `${s.proveedor} · ${s.modelo}` : t("chat_despertando"); } });
  if (innerWidth > 700) $("#c-q").focus();
}
// Formato básico de las respuestas (negritas, títulos, listas), siempre sobre texto ya escapado.
function md(texto) {
  return esc(texto).split(/\n{2,}/).map((bloque) => {
    const lineas = bloque.split("\n");
    if (lineas.every((l) => /^\s*([-*•]|\d+[.)])\s+/.test(l))) {
      const ord = /^\s*\d/.test(lineas[0]);
      return `<${ord ? "ol" : "ul"}>${lineas.map((l) => `<li>${l.replace(/^\s*([-*•]|\d+[.)])\s+/, "")}</li>`).join("")}</${ord ? "ol" : "ul"}>`;
    }
    if (/^#{1,4}\s/.test(bloque)) return `<h4>${bloque.replace(/^#{1,4}\s/, "")}</h4>`;
    if (/^-{3,}$/.test(bloque.trim())) return "<hr>";
    return `<p>${bloque.replace(/\n/g, "<br>")}</p>`;
  }).join("").replace(/\[([^\]]+)\]\((#[^)\s]+|https:\/\/[^)\s]+)\)/g, (m, txt, url) => `<a href="${url}"${url.startsWith("#") ? "" : ' target="_blank" rel="noopener"'}>${txt}</a>`).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>");
}
const burbuja = (m) => `<div class="msg ${m.role === "user" ? "yo" : "ia"}">${m.role === "user" ? esc(m.content) : md(m.content)}</div>`;
function sistemaChat() {
  const oa = estado.obraActual, idioma = { es: "español", ko: "한국어", en: "English" }[estado.idioma];
  const rol = chat.modo === "apr"
    ? "Eres un profesor de coreano. Explica vocabulario, gramática (partículas, terminaciones, conjugaciones), registro y ortografía de época con ejemplos del texto. Da la romanización cuando ayude. Sé claro y breve."
    : "Eres un asistente de investigación en literatura coreana dentro de un atlas digital. Responde con precisión, distingue lo que dice el texto de la interpretación crítica y di cuando algo es incierto.";
  const reglas = "\nReglas: apóyate en el texto y en los datos del Atlas que siguen. No inventes títulos de revistas, colecciones, fechas, lugares ni citas: si un dato no está aquí y no estás seguro, dilo. Sé conciso (unas 150–250 palabras) salvo que te pidan más; usa listas cortas si ayudan.";
  let ctx = "";
  if (oa) {
    const texto = oa.pieza.lineas.join("\n");
    const autor = estado.cat.autor[oa.meta.a];
    const notas = (oa.p0.notas || []).map((n) => `- ${n.t}: ${n.es}`).join("\n");
    ctx = `\n\nDatos del Atlas: obra «${oa.meta.t}»${oa.meta.es ? ` (${oa.meta.es})` : ""}, de ${oa.meta.a} (${autor.es}, ${vida(autor)})${oa.meta.y ? `, año según Wikisource ${oa.meta.y}` : ", sin año conocido"}, género ${oa.meta.g}${oa.meta.c ? `, del libro «${oa.meta.c}»` : ""}.`
      + (autor.nota_es ? `\nSobre el autor: ${autor.nota_es}` : "") + (autor.nac_lugar ? ` Nació en ${autor.nac_lugar}.` : "")
      + (notas ? `\nNotas editoriales del Atlas:\n${notas}` : "")
      + (oa.meta.np > 1 ? ` Parte ${oa.parte + 1} de ${oa.meta.np}.` : "")
      + `\nTexto (dominio público):\n${texto.length > 12000 ? texto.slice(0, 12000) + "\n[…]" : texto}`;
    if (chat.linea != null) ctx += `\n\nLa persona pregunta en particular por esta línea: «${oa.pieza.lineas[chat.linea]}»` + (oa.parte === 0 && oa.p0.traduccion?.[chat.linea] ? ` (traducción de trabajo: «${oa.p0.traduccion[chat.linea]}»)` : "");
  } else {
    const r = estado.cat;
    ctx = `\n\nEl atlas reúne ${r.obras.length} obras de dominio público de ${r.autores.length} autores coreanos, desde los hyangga de Silla hasta 1962. Secciones: Literatura clásica, Mapa, Tiempo, Red de revistas y escuelas, Estilo, Lector, Concordancias, Fuera de Corea y Traducciones al español.`;
  }
  if (!oa && chat.listas?.length) ctx += "\n\n" + chat.listas.join("\n");
  if (chat.pasajes?.length) ctx += `\n\nPasajes del corpus encontrados para esta pregunta (cítalos con enlaces markdown exactamente así: [título](#leer/ID)):\n` + chat.pasajes.map((p) => `- ID ${p.id} · «${p.t}» de ${p.a}${p.y ? " (" + p.y + ")" : ""}:\n${p.txt}`).join("\n");
  return `${rol}${reglas}\nCuando uses un pasaje, enlázalo como [título](#leer/ID).\nResponde en ${idioma}.${ctx}`;
}
// Recuperación sencilla: obras cuyo título, autor o palabras clave coinciden con la pregunta.
async function buscarPasajes(q) {
  const { obras, autor } = estado.cat;
  const ql = q.toLowerCase(), hangul = q.match(/[가-힣]+/g) || [];
  const palabras = (ql.match(/[a-záéíóúñü]{4,}/g) || []).map((w) => w.replace(/(es|s)$/, ""));
  const autoresQ = Object.values(autor).filter((a) => (a.es && ql.includes(a.es.toLowerCase())) || hangul.includes(a.ko)
    || (a.es && ql.includes(a.es.toLowerCase().replace(/-/g, " "))) || (a.es && ql.includes(a.es.toLowerCase().replace(/[- ]/g, ""))));
  const puntuar = (o) => (hangul.some((h) => h.length > 1 && o.t.includes(h)) ? 6 : 0)
    + palabras.filter((w) => `${o.es || ""} ${o.en || ""}`.toLowerCase().includes(w)).length * 4
    + (autoresQ.some((a) => a.ko === o.a) ? 3 : 0)
    + hangul.filter((h) => (o.d || []).some((w) => w.includes(h))).length * 2 + (hangul.some((h) => o.t.includes(h)) ? 2 : 0);
  const top = obras.map((o) => [o, puntuar(o)]).filter((x) => x[1] > 3 || (x[1] > 0 && !autoresQ.length)).sort((a, b) => b[1] - a[1] || a[0].s.palabras - b[0].s.palabras).slice(0, 5);
  const pasajes = await Promise.all(top.map(async ([o]) => {
    const pz = await datos(`texto/${o.i}-0.json`);
    let txt = pz.lineas.join("\n");
    const h = hangul.find((w) => txt.includes(w));
    if (h && txt.length > 1200) { const k = txt.indexOf(h); txt = txt.slice(Math.max(0, k - 400), k + 700); } else txt = txt.slice(0, 1100);
    return { id: o.id, t: o.t + (o.es ? ` (${o.es})` : ""), a: o.a, y: o.y, txt };
  }));
  // Para preguntas sobre un autor: la lista de sus obras en el Atlas.
  chat.listas = autoresQ.slice(0, 2).map((a) => `Obras de ${a.ko} (${a.es}, ${vida(a)}) en el Atlas: ` + obras.filter((o) => o.a === a.ko).slice(0, 120).map((o) => `${o.t}${o.es ? " / " + o.es : ""}${o.y ? " " + o.y : ""} [#leer/${o.id}]`).join("; "));
  return pasajes;
}
async function preguntar(q) {
  const cfg = configChat(), cuerpo = $("#c-cuerpo");
  chat.pasajes = estado.obraActual ? [] : await buscarPasajes(q).catch(() => []);
  chat.historial.push({ role: "user", content: q });
  $("#c-q").value = "";
  cuerpo.querySelectorAll("#c-intro, .sugerencias").forEach((e) => e.remove());
  cuerpo.insertAdjacentHTML("beforeend", burbuja({ role: "user", content: q }) + `<div class="msg ia escribiendo" id="c-resp"></div>`);
  const resp = $("#c-resp"); resp.removeAttribute("id");
  if (!cfg.endpoint) { resp.className = "msg sis"; resp.textContent = t("chat_pendiente"); chat.historial.pop(); return; }
  const esPuente = !!PUENTE && cfg.endpoint.startsWith(PUENTE);
  try {
    let r;
    for (let intento = 0; intento < (esPuente ? 3 : 1); intento++) {  // el Space gratuito puede estar dormido: se reintenta
      r = await fetch(cfg.endpoint.replace(/\/$/, "") + "/chat/completions", {
        method: "POST", headers: { "Content-Type": "application/json", ...(cfg.clave ? { Authorization: "Bearer " + cfg.clave } : {}) },
        body: JSON.stringify({ model: cfg.modelo || "auto", stream: true, messages: [{ role: "system", content: sistemaChat() }, ...chat.historial.slice(-10)] }),
      }).catch(() => null);
      if (r && r.status !== 502 && r.status !== 503) break;
      resp.textContent = t("chat_despertando");
      await new Promise((ok) => setTimeout(ok, 8000));
    }
    if (!r) throw new Error(t("chat_sin_red"));
    if (!r.ok || !r.body) { let d = ""; try { d = (await r.json()).detail; } catch (e) { d = r.statusText; } throw new Error(`${r.status} ${d || ""}`); }
    const lector = r.body.getReader(), dec = new TextDecoder();
    let buf = "", texto = "";
    resp.textContent = "";
    for (;;) {
      const { value, done } = await lector.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      const partes = buf.split("\n"); buf = partes.pop();
      for (const p of partes) {
        const s = p.replace(/^data:\s*/, "").trim();
        if (!s || s === "[DONE]") continue;
        try { const j = JSON.parse(s); if (j.error) throw new Error(typeof j.error === "string" ? j.error : j.error.message); texto += j.choices?.[0]?.delta?.content || ""; }
        catch (e) { if (e.message && !e.message.startsWith("Unexpected")) throw e; }
      }
      resp.innerHTML = md(texto.replace(/<think>[\s\S]*?<\/think>\s*/g, "")); cuerpo.scrollTop = cuerpo.scrollHeight;
    }
    resp.classList.remove("escribiendo");
    chat.historial.push({ role: "assistant", content: texto.replace(/<think>[\s\S]*?<\/think>\s*/g, "") });
  } catch (e) {
    resp.className = "msg sis"; resp.textContent = `${t("chat_error")}: ${e.message}`;
    chat.historial.pop();
  }
}

// ---------- Interacciones ----------
// Onda de tinta al tocar, botones que siguen al puntero, tarjetas que se inclinan, tigre que ruge,
// paneles que aparecen al desplazarse y barra de lectura.
function interacciones() {
  const fino = matchMedia("(pointer: fine)").matches;
  if (MOV) addEventListener("pointerdown", (ev) => {
    if (!ev.target.closest("a, button, .pal, .cg-libro, summary")) return;
    const o = document.createElement("i"); o.className = "onda"; o.style.left = ev.clientX + "px"; o.style.top = ev.clientY + "px";
    document.body.appendChild(o); setTimeout(() => o.remove(), 650);
  }, { passive: true });
  if (MOV && fino) {
    document.addEventListener("pointermove", (ev) => {
      const m = ev.target.closest?.(".magnetico");
      if (m) { const r = m.getBoundingClientRect(); m.style.transform = `translate(${(ev.clientX - r.left - r.width / 2) * .18}px, ${(ev.clientY - r.top - r.height / 2) * .25}px)`; }
      const c = ev.target.closest?.(".tarjeta, .funcion");
      if (c) { const r = c.getBoundingClientRect(); c.style.transform = `perspective(700px) rotateX(${-(ev.clientY - r.top - r.height / 2) / r.height * 8}deg) rotateY(${(ev.clientX - r.left - r.width / 2) / r.width * 10}deg) translateY(-3px)`; }
    }, { passive: true });
    document.addEventListener("pointerout", (ev) => { const el = ev.target.closest?.(".magnetico, .tarjeta, .funcion"); if (el && !el.contains(ev.relatedTarget)) el.style.transform = ""; });
  }
  document.addEventListener("click", (ev) => {
    const g = ev.target.closest?.(".cg-tigre"); if (!g) return;
    const svg = g.ownerSVGElement, b = g.getBBox(), p = svg.createSVGPoint(); p.x = b.x + b.width / 2; p.y = b.y - 4;
    const q = p.matrixTransform(g.getScreenCTM()).matrixTransform(svg.getScreenCTM().inverse());
    const txt = document.createElementNS("http://www.w3.org/2000/svg", "text");
    txt.setAttribute("x", q.x); txt.setAttribute("y", q.y); txt.setAttribute("text-anchor", "middle"); txt.setAttribute("class", "cg-miau");
    txt.textContent = ["어흥", "드르렁", "zzz"][Math.floor(Math.random() * 3)]; svg.appendChild(txt); setTimeout(() => txt.remove(), 1500);
  });
  const barra = document.createElement("div"); barra.className = "barra-progreso"; document.body.appendChild(barra);
  addEventListener("scroll", () => { const h = document.documentElement; barra.style.width = (100 * h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) + "%"; }, { passive: true });
}
const observadorRevela = "IntersectionObserver" in window && MOV ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visto"); observadorRevela.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }) : null;
function revelar() { if (!observadorRevela) return; vista().querySelectorAll(".panel, .tarjeta-autor, details.panel").forEach((el, i) => { if (el.getBoundingClientRect().top > innerHeight) { el.classList.add("revela"); observadorRevela.observe(el); } }); }

// ---------- Arranque ----------
interacciones();
document.querySelectorAll("[data-idioma]").forEach((b) => b.onclick = () => { estado.idioma = b.dataset.idioma; guardado("idioma", estado.idioma); aplicarIdioma(); enrutar(); });
$("#tema").onclick = () => aplicarTema(document.documentElement.dataset.tema === "claro" ? "oscuro" : "claro");
document.querySelectorAll("[data-ico]").forEach((e) => { e.innerHTML = ico(e.dataset.ico); });
aplicarTema(guardado("tema") || "claro");
aplicarIdioma();
// Visitas: sin cookies ni identificadores; solo la sección, el sitio de origen y el idioma.
function contarVisita() {
  if (!PUENTE || /localhost|127\.0\.0\.1/.test(location.hostname)) return;
  const ruta = (location.hash.slice(1).split(/[/?]/)[0] || "inicio").slice(0, 30);
  let nueva = false;
  try { nueva = !sessionStorage.getItem("sesion"); sessionStorage.setItem("sesion", "1"); } catch (e) { /* sin almacenamiento */ }
  const cuerpo = JSON.stringify({ ruta, ref: nueva ? document.referrer : "", idioma: estado.idioma, movil: matchMedia("(pointer: coarse)").matches, nueva });
  fetch(PUENTE + "/visita", { method: "POST", headers: { "Content-Type": "application/json" }, body: cuerpo, keepalive: true }).catch(() => {});
}
addEventListener("hashchange", () => { enrutar(); scrollTo({ top: 0, behavior: "instant" }); contarVisita(); });
contarVisita();
enrutar();
