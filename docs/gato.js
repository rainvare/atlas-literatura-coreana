/* El gato del chaekgeori.
   Un minuto después de entrar, el gato de la estantería salta y recorre la web: camina sobre el menú,
   se sube a las tarjetas, se sienta, se lame la pata, se estira y juega con los gráficos y los títulos.
   Es un esqueleto en SVG (cadera, rodilla, corvejón, hombro, codo, cola de diez segmentos) animado con
   cinemática inversa y un ciclo de marcha de cuatro tiempos; el pelaje sale de un filtro de ruido.
   Un clic: maúlla. Doble clic: se va hasta la próxima visita. No aparece con «reducir movimiento». */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try { if (sessionStorage.getItem("gato-fuera")) return; } catch (e) {}

  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, at = {}, padre) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (padre) padre.appendChild(e); return e; };
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const azar = (a, b) => a + Math.random() * (b - a);
  const RAD = Math.PI / 180;
  const BLANCO = "#f3eee6", SOMBRA_PIEL = "#d9cfc1", NARANJA = "#d4843a", OSCURO = "#3d3029";

  // ---------- dibujo ----------
  const svg = el("svg", { class: "gato-paseo", "aria-hidden": "true" });
  const defs = el("defs", {}, svg);
  defs.innerHTML = `
    <filter id="gt-pelo" x="-15%" y="-15%" width="130%" height="130%">
      <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="3" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="1.9" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feMorphology in="d" operator="dilate" radius=".9" result="dil"/>
      <feFlood flood-color="#6b5a4a" flood-opacity=".5"/><feComposite in2="dil" operator="in" result="borde"/>
      <feTurbulence type="fractalNoise" baseFrequency=".3 1.4" numOctaves="2" seed="8" result="h"/>
      <feColorMatrix in="h" values="0 0 0 0 .2  0 0 0 0 .14  0 0 0 0 .09  0 0 0 -1.1 .62" result="hs"/>
      <feComposite in="hs" in2="d" operator="in" result="hebras"/>
      <feMerge><feMergeNode in="borde"/><feMergeNode in="d"/><feMergeNode in="hebras"/></feMerge>
    </filter>
    <radialGradient id="gt-cuerpo" cx=".45" cy=".25" r=".8"><stop offset="0" stop-color="#fffdf8"/><stop offset=".6" stop-color="${BLANCO}"/><stop offset="1" stop-color="${SOMBRA_PIEL}"/></radialGradient>
    <radialGradient id="gt-cabeza" cx=".4" cy=".3" r=".75"><stop offset="0" stop-color="#fffdf8"/><stop offset=".7" stop-color="${BLANCO}"/><stop offset="1" stop-color="#d6ccbd"/></radialGradient>
    <radialGradient id="gt-naranja" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#e9a25a"/><stop offset="1" stop-color="#b8692b"/></radialGradient>
    <radialGradient id="gt-ojo" cx=".4" cy=".4" r=".6"><stop offset="0" stop-color="#d7e48a"/><stop offset=".7" stop-color="#8fae3c"/><stop offset="1" stop-color="#5d7a22"/></radialGradient>
    <clipPath id="gt-silueta" clipPathUnits="userSpaceOnUse">
      <ellipse cx="-29" cy="-39" rx="20" ry="19"/><ellipse cx="0" cy="-40" rx="37" ry="16"/><ellipse cx="26" cy="-40" rx="17" ry="17.5"/>
    </clipPath>
    <filter id="gt-sombra-suelo"><feGaussianBlur stdDeviation="3"/></filter>`;
  const raiz = el("g", {}, svg);
  const sombra = el("ellipse", { rx: 46, ry: 5, fill: "#000", opacity: .18, filter: "url(#gt-sombra-suelo)" }, raiz);
  const gato = el("g", { class: "gato-cuerpo", filter: "url(#gt-pelo)" }, raiz);
  const trazo = (padre, color, ancho) => el("path", { fill: "none", stroke: color, "stroke-width": ancho, "stroke-linecap": "round", "stroke-linejoin": "round" }, padre);
  // patas lejanas (más oscuras, detrás)
  const lejos = el("g", {}, gato);
  const pataTL = { a: trazo(lejos, "#d6ccbe", 14), b: trazo(lejos, "#d6ccbe", 9), c: trazo(lejos, "#d6ccbe", 7.5), p: el("ellipse", { rx: 6, ry: 3.6, fill: "#d6ccbe" }, lejos) };
  const pataDL = { a: trazo(lejos, "#d6ccbe", 12), b: trazo(lejos, "#d6ccbe", 8.5), p: el("ellipse", { rx: 6, ry: 3.6, fill: "#d6ccbe" }, lejos) };
  // cola
  const colaG = el("g", {}, gato);
  const cola = trazo(colaG, BLANCO, 9), colaPunta = trazo(colaG, NARANJA, 8);
  // cuerpo (gira con la inclinación)
  const cuerpo = el("g", {}, gato);
  el("ellipse", { cx: -29, cy: -39, rx: 20, ry: 19, fill: "url(#gt-cuerpo)" }, cuerpo);
  el("ellipse", { cx: 0, cy: -40, rx: 37, ry: 16, fill: "url(#gt-cuerpo)" }, cuerpo);
  el("ellipse", { cx: 26, cy: -40, rx: 17, ry: 17.5, fill: "url(#gt-cuerpo)" }, cuerpo);
  const manchas = el("g", { "clip-path": "url(#gt-silueta)" }, cuerpo);
  el("ellipse", { cx: -8, cy: -52, rx: 24, ry: 9, fill: "url(#gt-naranja)" }, manchas);
  el("ellipse", { cx: -34, cy: -50, rx: 11, ry: 9, fill: OSCURO, opacity: .85 }, manchas);
  el("ellipse", { cx: 14, cy: -55, rx: 9, ry: 6, fill: "url(#gt-naranja)" }, manchas);
  el("ellipse", { cx: 2, cy: -27, rx: 30, ry: 4, fill: "#000", opacity: .06 }, manchas);
  // cuello y cabeza
  const cuello = trazo(gato, BLANCO, 17);
  const cabezaG = el("g", {}, gato), cabeza = el("g", { transform: "scale(1.12)" }, cabezaG);
  el("path", { d: "M-9 -9 L-6 -25 L3 -13 Z", fill: "#c9bfb0" }, cabeza); // oreja lejana
  el("ellipse", { cx: 1, cy: 3, rx: 15, ry: 11, fill: "url(#gt-cabeza)" }, cabeza); // mejillas
  el("circle", { cx: 0, cy: -2, r: 13, fill: "url(#gt-cabeza)" }, cabeza);
  el("path", { d: "M-7 -13 Q -6 -6 2 -9 Q 1 -14 -3 -15 Z", fill: "url(#gt-naranja)" }, cabeza); // mancha de la frente
  el("path", { d: "M-3 -10 L2 -27 L10 -11 Z", fill: "url(#gt-naranja)" }, cabeza); // oreja cercana
  el("path", { d: "M0 -12 L3 -22 L7 -12 Z", fill: "#e8a7a0" }, cabeza);
  el("ellipse", { cx: 10, cy: 4, rx: 6.5, ry: 5, fill: "#fbf8f2" }, cabeza); // hocico
  const ojo = el("g", { transform: "translate(5 -2)" }, cabeza);
  el("path", { d: "M-4.5 0 Q0 -4 4.5 0 Q0 3.2 -4.5 0 Z", fill: "url(#gt-ojo)", stroke: "#2b221c", "stroke-width": .7 }, ojo);
  const pupila = el("ellipse", { cx: .6, cy: 0, rx: .9, ry: 2.4, fill: "#120c08" }, ojo);
  el("circle", { cx: -1, cy: -1, r: .7, fill: "#fff", opacity: .9 }, ojo);
  el("path", { d: "M14.5 1.2 l2.4 1.4 l-2.6 1.2 z", fill: "#d98a8f" }, cabeza); // nariz
  el("path", { d: "M14.5 4 q-1 2.6 -3.6 2.4 M14.5 4 q.6 2.4 2.2 2.6", stroke: "#7a5a50", "stroke-width": .7, fill: "none" }, cabeza);
  const lengua = el("path", { d: "M12.6 6.6 q1.4 3 2.8 0 z", fill: "#e48a92", opacity: 0 }, cabeza);
  const bigotes = el("g", { stroke: "#fff", "stroke-width": .55, opacity: .9, "stroke-linecap": "round" }, cabeza);
  el("path", { d: "M12 4 q10 -3 20 -2 M12 5.4 q10 0 19 3 M11 6.4 q9 3 16 7" , fill: "none" }, bigotes);
  // patas cercanas (delante)
  const cerca = el("g", {}, gato);
  const pataTC = { a: trazo(cerca, BLANCO, 16), b: trazo(cerca, BLANCO, 9.5), c: trazo(cerca, BLANCO, 8), p: el("ellipse", { rx: 6.5, ry: 3.8, fill: "#fbf8f2" }, cerca) };
  const pataDC = { a: trazo(cerca, BLANCO, 12.5), b: trazo(cerca, BLANCO, 9), p: el("ellipse", { rx: 6.5, ry: 3.8, fill: "#fbf8f2" }, cerca) };
  // capa de interacción (sin filtro, para que el clic sea preciso)
  const tacto = el("ellipse", { cx: 0, cy: -42, rx: 52, ry: 30, fill: "transparent", class: "gato-tacto" }, raiz);
  const titulo = el("title", {}, tacto);

  // ---------- esqueleto ----------
  const CADERA_X = -31, LONG = 61; // del anca al hombro
  const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  // cinemática inversa de dos huesos; s = +1 codo hacia atrás, -1 rodilla hacia delante
  function ik(jx, jy, fx, fy, a, b, s) {
    let dx = fx - jx, dy = fy - jy, d = Math.hypot(dx, dy);
    const dmax = a + b - .5, dmin = Math.abs(a - b) + .5;
    if (d > dmax) { fx = jx + dx / d * dmax; fy = jy + dy / d * dmax; d = dmax; }
    if (d < dmin) d = dmin;
    const al = Math.atan2(dy, dx), be = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
    return [jx + a * Math.cos(al + s * be), jy + a * Math.sin(al + s * be), fx, fy];
  }
  function pataTrasera(P, jx, jy, fx, fy, corvejon) {
    const hx = fx + corvejon[0], hy = fy + corvejon[1];
    const [kx, ky, hx2, hy2] = ik(jx, jy, hx, hy, 19, 18, -1);
    P.a.setAttribute("d", `M${jx} ${jy}L${kx} ${ky}`);
    P.b.setAttribute("d", `M${kx} ${ky}L${hx2} ${hy2}`);
    P.c.setAttribute("d", `M${hx2} ${hy2}L${fx} ${fy}`);
    P.p.setAttribute("cx", fx + 2); P.p.setAttribute("cy", fy - 2);
  }
  function pataDelantera(P, jx, jy, fx, fy) {
    const [kx, ky, fx2, fy2] = ik(jx, jy, fx, fy - 2, 22, 24, 1);
    P.a.setAttribute("d", `M${jx} ${jy}L${kx} ${ky}`);
    P.b.setAttribute("d", `M${kx} ${ky}L${fx2} ${fy2}`);
    P.p.setAttribute("cx", fx2 + 2); P.p.setAttribute("cy", fy2 + .5);
  }

  // ---------- poses ----------
  // Cada pose devuelve números que se mezclan suavemente con la pose actual.
  const base = () => ({ cadY: -37, inc: 0, cabeza: 0, cabezaX: 0, colaA: -62, colaRizo: .35, colaVel: 1, ojos: 1, lengua: 0,
    tn: [-31, 0], tl: [-37, 0], dn: [32, 0], dl: [27, 0], corv: [-7, -12], ronroneo: 0 });
  function marcha(fase, rapido) {
    const P = base(), S = rapido ? 15 : 12;
    const pie = (jx, f) => { const p = ((f % 1) + 1) % 1;
      if (p < .62) return [jx + S * (1 - 2 * p / .62), 0];
      const q = (p - .62) / .38; return [jx - S + 2 * S * (q * q * (3 - 2 * q)), -9 * Math.sin(Math.PI * q)]; };
    P.tn = pie(-31, fase); P.dn = pie(31, fase + .25); P.tl = pie(-35, fase + .5); P.dl = pie(27, fase + .75);
    P.cadY = -37 + 1.3 * Math.sin(fase * 4 * Math.PI); P.inc = 1.2 * Math.sin(fase * 4 * Math.PI + 1);
    P.cabeza = -2 * Math.sin(fase * 4 * Math.PI + 2); P.colaA = -70; P.colaRizo = .55;
    return P;
  }
  const POSES = {
    parado: () => base(),
    sentado: () => ({ ...base(), cadY: -21, inc: 30, cabeza: -24, colaA: 172, colaRizo: -1.05, colaVel: .5, tn: [-16, 0], tl: [-20, 0], corv: [-16, -1], dn: [18, 0], dl: [13, 0] }),
    lamer: (t) => ({ ...POSES.sentado(), cabeza: -2 + 6 * Math.sin(t * 9), cabezaX: -2, lengua: (Math.sin(t * 9) > 0) ? 1 : 0, ojos: .35,
      dn: [32 + 2 * Math.sin(t * 9), -26 - 3 * Math.sin(t * 9)] }),
    zarpazo: (t) => { const g = Math.max(0, Math.sin(t * 11)); return { ...base(), cadY: -33, inc: 12, cabeza: -18, colaA: -40, colaRizo: .8, colaVel: 2.6,
      dn: [44 + 14 * g, -6 - 26 * g], ojos: 1.15 }; },
    estirar: () => ({ ...base(), cadY: -40, inc: -17, cabeza: 12, colaA: -100, colaRizo: .2, dn: [60, 0], dl: [55, 0], ojos: .25 }),
    agazapado: () => ({ ...base(), cadY: -25, inc: -6, cabeza: 6, colaA: -20, colaRizo: .1, tn: [-27, 0], tl: [-33, 0], corv: [-12, -6], dn: [36, 0], dl: [31, 0] }),
    aire: (vy) => ({ ...base(), cadY: -40, inc: clamp(-vy * .05, -30, 30), colaA: -15, colaRizo: .05, colaVel: 3,
      tn: [-48, -18], tl: [-52, -14], corv: [-4, -10], dn: [52, -22], dl: [48, -16] }),
    echado: () => ({ ...base(), cadY: -15, inc: 0, cabeza: -6, colaA: 176, colaRizo: -.8, colaVel: .3, ojos: .05,
      tn: [-14, 0], tl: [-18, 0], corv: [-17, 0], dn: [52, 0], dl: [46, 0], ronroneo: 1 }),
  };

  // ---------- estado ----------
  const st = { x: -200, y: 0, dir: 1, esc: 1, pose: base(), fase: 0, t: 0, parpadeo: 0,
    accion: null, plataforma: null, ox: 0, activo: false, visible: false };
  const escala = () => innerWidth < 600 ? .58 : innerWidth < 1000 ? .72 : .85;

  function dibujar(dt) {
    const P = st.pose, s = st.esc;
    const inc = P.inc * RAD, cy = P.cadY, cx = CADERA_X;
    const [hx, hy] = rot(LONG, -1, -inc), sx = cx + hx, sy = cy + hy; // hombro
    raiz.setAttribute("transform", `translate(${st.x.toFixed(1)} ${st.y.toFixed(1)}) scale(${st.dir * s} ${s})`);
    sombra.setAttribute("cx", 0); sombra.setAttribute("cy", st.enAire ? st.sueloRel / s : 0);
    sombra.setAttribute("opacity", st.enAire ? .08 : .2);
    const vib = P.ronroneo * .4 * Math.sin(st.t * 60);
    cuerpo.setAttribute("transform", `translate(0 ${cy + 37 + vib}) rotate(${-P.inc} ${cx} -37)`);
    // patas
    pataTrasera(pataTL, cx - 2, cy + 2, P.tl[0], P.tl[1], P.corv);
    pataDelantera(pataDL, sx - 3, sy + 4, P.dl[0], P.dl[1]);
    pataTrasera(pataTC, cx, cy + 3, P.tn[0], P.tn[1], P.corv);
    pataDelantera(pataDC, sx - 1, sy + 5, P.dn[0], P.dn[1]);
    // cabeza: sigue al hombro y compensa parte de la inclinación
    const [ax, ay] = rot(15, -15, -inc * .55), hcx = sx + ax + P.cabezaX, hcy = sy + ay + vib;
    cabezaG.setAttribute("transform", `translate(${hcx} ${hcy}) rotate(${-P.inc * .45 + P.cabeza})`);
    cuello.setAttribute("d", `M${sx - 6} ${sy - 2}Q${sx + 4} ${sy - 8} ${hcx - 3} ${hcy + 3}`);
    // ojos: parpadeo y pupila que se dilata cuando juega
    st.parpadeo -= dt; let abre = P.ojos;
    if (st.parpadeo < 0) { st.parpadeo = azar(2.5, 6); } else if (st.parpadeo < .14) abre *= Math.abs(st.parpadeo - .07) / .07;
    ojo.setAttribute("transform", `translate(5 -2) scale(1 ${clamp(abre, .05, 1.1)})`);
    pupila.setAttribute("rx", P.ojos > 1 ? 2.2 : .9);
    lengua.setAttribute("opacity", P.lengua);
    // cola: diez segmentos con una onda que viaja hacia la punta
    const [bx, by] = rot(-15, -6, -inc); let px = cx + bx, py = cy + by + 37 - 37, ang = P.colaA * RAD;
    const pts = [[px, py]];
    for (let i = 0; i < 10; i++) {
      ang += P.colaRizo * .16 + .1 * Math.sin(st.t * 1.7 * P.colaVel - i * .55);
      px += 5.6 * Math.cos(ang); py += 5.6 * Math.sin(ang); pts.push([px, py]);
    }
    const ruta = (a) => "M" + a.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L");
    cola.setAttribute("d", ruta(pts)); colaPunta.setAttribute("d", ruta(pts.slice(7)));
  }

  function mezclar(obj, k) {
    const P = st.pose;
    for (const key in obj) {
      const v = obj[key];
      if (Array.isArray(v)) { P[key][0] = lerp(P[key][0], v[0], k); P[key][1] = lerp(P[key][1], v[1], k); }
      else P[key] = lerp(P[key], v, k);
    }
  }

  // ---------- dónde puede pisar ----------
  const cabeceraAbajo = () => document.querySelector(".cabecera")?.getBoundingClientRect().bottom || 0;
  function plataformas() {
    const hb = cabeceraAbajo(), H = innerHeight, lista = [];
    const pest = document.querySelector(".pestanas");
    if (pest) { const r = pest.getBoundingClientRect(); if (r.width > 200) lista.push({ el: pest, tipo: "menu" }); }
    return lista;
  }
  const suelo = { el: null, tipo: "suelo" };
  function rectDe(p) {
    if (!p.el) return { left: 0, right: innerWidth, top: innerHeight - 3, width: innerWidth };
    const r = p.el.getBoundingClientRect();
    return p.tipo === "menu" ? { left: r.left, right: r.right, top: r.top + 1, width: r.width } : r;
  }
  function plataformaValida(p) {
    if (!p) return false; if (!p.el) return true;
    if (!p.el.isConnected) return false;
    const r = rectDe(p); if (r.width < 60) return false;
    return p.tipo === "menu" ? r.top > -5 : r.top > cabeceraAbajo() + 30 && r.top < innerHeight - 10;
  }

  // ---------- acciones ----------
  function hacer(tipo, extra = {}) { st.accion = { tipo, t: 0, ...extra }; }
  function decidir() {
    const p = st.plataforma, r = rectDe(p), margen = 45 * st.esc;
    const opciones = [["caminar", 34], ["sentarse", 14], ["mirar", 8], ["lamer", 9], ["saltar", 22]];
    if (p.tipo === "kpi" || p.tipo === "grafico" || p.tipo === "texto" || p.tipo === "panel") opciones.push(["jugar", 18]);
    if (p.tipo !== "menu" && p.tipo !== "suelo") opciones.push(["estirarse", 6], ["echarse", 5]);
    if (p.tipo === "menu") opciones.push(["caminar", 30], ["jugar", 14], ["estirarse", 5], ["echarse", 4]);
    if (st.paseo > st.duracion) return volver();
    let tot = opciones.reduce((a, o) => a + o[1], 0), r0 = Math.random() * tot, elegida = "caminar";
    for (const [n, w] of opciones) { if ((r0 -= w) < 0) { elegida = n; break; } }
    if (elegida === "caminar") {
      const destino = p.tipo === "menu" ? (st.ox < r.width / 2 ? r.width - margen : margen) : azar(margen, r.width - margen);
      if (Math.abs(destino - st.ox) < 30) return hacer("mirar", { dur: 2 });
      return hacer("caminar", { a: destino, rapido: Math.random() < .2 });
    }
    if (elegida === "saltar" && p.tipo === "menu") { // saltito de una pestaña a otra
      const ox = clamp(st.ox + (Math.random() < .5 ? -1 : 1) * azar(90, 220) * st.esc, margen, r.width - margen);
      if (Math.abs(ox - st.ox) < 50) return hacer("mirar", { dur: 2 });
      return saltarA(p, ox);
    }
    if (elegida === "saltar") { const ok = saltarA(elegirPlataforma()); if (!ok) hacer("sentarse", { dur: azar(3, 6) }); return; }
    if (elegida === "sentarse") return hacer("sentarse", { dur: azar(4, 9) });
    if (elegida === "mirar") return hacer("mirar", { dur: azar(1.5, 3.5) });
    if (elegida === "lamer") return hacer("lamer", { dur: azar(3, 5) });
    if (elegida === "jugar") return hacer("jugar", { dur: azar(1.6, 2.6) });
    if (elegida === "estirarse") return hacer("estirarse", { dur: 2.2 });
    if (elegida === "echarse") return hacer("echarse", { dur: azar(6, 12) });
  }
  function elegirPlataforma(excluir = st.plataforma) {
    const lista = plataformas().filter((p) => p.el !== excluir?.el);
    const cerca = lista.filter((p) => { const r = rectDe(p); return Math.abs(r.top - st.y) < 420; });
    const pool = cerca.length ? cerca : lista;
    // preferir el menú de vez en cuando: así recorre las pestañas
    const menu = pool.find((p) => p.tipo === "menu");
    if (menu && Math.random() < .25) return menu;
    return pool[Math.floor(Math.random() * pool.length)] || suelo;
  }
  function saltarA(p, ox) {
    if (!p) return false;
    const r = rectDe(p), m = 45 * st.esc;
    const destino = ox ?? clamp(st.x - r.left + azar(-140, 140), m, r.width - m);
    const tx = r.left + destino, ty = r.top;
    if (Math.hypot(tx - st.x, ty - st.y) > 1600) return false;
    hacer("saltar", { p, ox: destino, x0: st.x, y0: st.y, fase: "agazapar", alto: 40 + Math.max(0, st.y - ty) * .55 });
    st.dir = tx >= st.x ? 1 : -1;
    return true;
  }
  function caer() { // la plataforma desapareció o salió de la pantalla: baja al suelo
    st.plataforma = suelo; const ox = clamp(st.x, 40, innerWidth - 40);
    hacer("saltar", { p: suelo, ox, x0: st.x, y0: st.y, fase: "aire", alto: 10 + Math.max(0, st.y - innerHeight) * 0 });
  }

  // juego: la tarjeta, el gráfico o el título reaccionan al zarpazo
  function golpear() {
    const e = st.plataforma?.el; if (!e) return;
    const blanco = st.plataforma.tipo === "menu" ? tabPisada || e : st.plataforma.tipo === "kpi" ? e.querySelector("b") || e : st.plataforma.tipo === "grafico" ? e.querySelector("svg") || e : e;
    blanco.classList.remove("gato-golpe"); void blanco.getBoundingClientRect(); blanco.classList.add("gato-golpe");
    blanco.style.setProperty("--gx", (st.dir * 4) + "px");
    setTimeout(() => blanco.classList.remove("gato-golpe"), 700);
  }
  let tabPisada = null;
  function marcarPestana() {
    let nueva = null;
    if (st.plataforma?.tipo === "menu" && !st.enAire) {
      for (const a of st.plataforma.el.querySelectorAll("a")) { const r = a.getBoundingClientRect(); if (st.x >= r.left && st.x <= r.right) { nueva = a; break; } }
    }
    if (nueva !== tabPisada) { tabPisada?.classList.remove("gato-pisa"); nueva?.classList.add("gato-pisa"); tabPisada = nueva; }
  }

  // ---------- entrada y salida ----------
  function aparecer() {
    if (st.activo) return;
    st.activo = true; st.paseo = 0; st.duracion = azar(150, 210); st.esc = escala();
    svg.classList.add("visible");
    document.documentElement.classList.add("gato-suelto"); // un solo gato: el del estante se esconde
    const estante = document.querySelector(".chaekgeori .cg-gato");
    const r = estante?.getBoundingClientRect();
    if (r && r.width && r.top > cabeceraAbajo() && r.bottom < innerHeight) {
      // sale de la estantería: el dibujo del estante se apaga y el gato vivo toma su lugar
      st.x = r.left + r.width * .45; st.y = r.bottom - 2; st.dir = -1; st.plataforma = null;
      st.desdeEstante = estante.closest("svg");
      st.desdeEstante.classList.add("sin-gato");
      st.pose = { ...base(), ...POSES.echado() };
      hacer("despertar", { dur: 1.6 });
    } else {
      const menu = plataformas().find((p) => p.tipo === "menu");
      if (menu) {
        const rm = rectDe(menu);
        st.plataforma = menu; st.dir = -1; st.ox = rm.width + 90 * st.esc; st.x = rm.left + st.ox; st.y = rm.top;
        st.pose = base(); hacer("caminar", { a: rm.width * azar(.55, .8), libre: true });
      } else {
        st.plataforma = suelo; st.dir = -1; st.x = innerWidth + 90 * st.esc; st.y = innerHeight - 3; st.ox = st.x;
        st.pose = base(); hacer("caminar", { a: innerWidth * azar(.55, .8) });
      }
    }
    titulo.textContent = { es: "Un clic: maúlla. Doble clic: se va.", ko: "한 번 누르면 야옹, 두 번 누르면 떠나요.", en: "Click: meow. Double-click: it leaves." }[document.documentElement.lang] || "Miau";
  }
  function volver() {
    const estante = document.querySelector(".chaekgeori .cg-gato"), svgE = estante?.closest("svg");
    const r = estante?.getBoundingClientRect();
    if (r && r.width && r.top > cabeceraAbajo() && r.bottom < innerHeight) {
      return hacer("saltar", { p: null, destinoLibre: [r.left + r.width * .45, r.bottom - 2], x0: st.x, y0: st.y, fase: "agazapar", alto: 60, alFinal: "guardar" });
    }
    hacer("irse");
  }
  function ocultar(definitivo) {
    st.activo = false; svg.classList.remove("visible");
    document.documentElement.classList.remove("gato-suelto");
    document.querySelectorAll(".chaekgeori svg.sin-gato").forEach((s) => s.classList.remove("sin-gato"));
    tabPisada?.classList.remove("gato-pisa"); tabPisada = null;
    if (!definitivo) setTimeout(aparecer, azar(200, 300) * 1000);
  }

  // ---------- bucle ----------
  function paso(dt) {
    const a = st.accion; if (!a) return decidir();
    a.t += dt; st.paseo += dt;
    // la plataforma se mueve con el scroll; si se pierde, el gato baja
    if (st.plataforma && a.tipo !== "saltar") {
      if (!plataformaValida(st.plataforma)) return caer();
      const r = rectDe(st.plataforma); if (!a.libre) st.ox = clamp(st.ox, 10, r.width - 10); st.x = r.left + st.ox; st.y = r.top;
    }
    const k = 1 - Math.exp(-dt * 9);
    switch (a.tipo) {
      case "despertar": {
        mezclar(a.t < .9 ? POSES.estirar() : POSES.parado(), k * .8);
        if (a.t > a.dur) { const p = elegirPlataforma(null); if (!saltarA(p)) saltarA(suelo); }
        break;
      }
      case "caminar": {
        const vel = (a.rapido ? 120 : 62) * st.esc, d = a.a - st.ox;
        st.dir = d >= 0 ? 1 : -1;
        const mov = Math.min(Math.abs(d), vel * dt);
        st.ox += st.dir * mov; st.fase += mov / ((a.rapido ? 52 : 42) * st.esc);
        if (st.plataforma) st.x = rectDe(st.plataforma).left + st.ox; else st.x += st.dir * mov;
        mezclar(marcha(st.fase, a.rapido), 1 - Math.exp(-dt * 22));
        if (Math.abs(d) < 1) { st.accion = null; if ((st.plataforma === suelo || a.libre) && (st.x < -60 || st.x > innerWidth + 60)) ocultar(); }
        break;
      }
      case "sentarse": case "mirar": case "lamer": case "estirarse": case "echarse": {
        const pose = a.tipo === "sentarse" ? POSES.sentado() : a.tipo === "lamer" ? POSES.lamer(a.t) : a.tipo === "estirarse" ? (a.t < a.dur * .7 ? POSES.estirar() : POSES.parado()) : a.tipo === "echarse" ? POSES.echado() : { ...POSES.parado(), cabeza: 14 * Math.sin(a.t * 1.3), colaVel: .6 };
        mezclar(pose, k * (a.tipo === "echarse" ? .5 : 1));
        if (a.t > a.dur) st.accion = null;
        break;
      }
      case "jugar": {
        mezclar(a.t < .35 ? POSES.agazapado() : POSES.zarpazo(a.t), 1 - Math.exp(-dt * 16));
        const golpes = Math.floor((a.t - .35) * 11 / Math.PI);
        if (a.t > .35 && golpes !== a.ultimo) { a.ultimo = golpes; if (golpes % 2 === 0) golpear(); }
        if (a.t > a.dur) st.accion = null;
        break;
      }
      case "saltar": {
        if (a.fase === "agazapar") {
          mezclar(POSES.agazapado(), 1 - Math.exp(-dt * 14));
          if (a.t > .32) { a.fase = "aire"; a.t = 0; }
          break;
        }
        // destino móvil: la plataforma puede moverse mientras vuela
        let tx, ty;
        if (a.destinoLibre) [tx, ty] = a.destinoLibre;
        else if (a.p && a.p.el && !plataformaValida(a.p)) { a.p = suelo; a.ox = clamp(st.x, 40, innerWidth - 40); }
        if (!a.destinoLibre) { const r = rectDe(a.p); tx = r.left + a.ox; ty = r.top; }
        const dist = Math.hypot(tx - a.x0, ty - a.y0), T = .42 + dist / 1500;
        const u = clamp(a.t / T, 0, 1), alto = a.alto * st.esc + dist * .08;
        const yPrev = st.y;
        st.x = lerp(a.x0, tx, u); st.y = lerp(a.y0, ty, u) - 4 * alto * u * (1 - u);
        st.enAire = u < 1; st.sueloRel = Math.max(0, ty - st.y);
        mezclar(POSES.aire((st.y - yPrev) / Math.max(dt, .001)), 1 - Math.exp(-dt * 12));
        if (u >= 1) {
          st.enAire = false;
          if (a.alFinal === "guardar") { mezclar(POSES.echado(), 1); return ocultar(); }
          st.plataforma = a.p; st.ox = a.ox; hacer("aterrizar", { dur: .28 });
        }
        break;
      }
      case "aterrizar": mezclar(POSES.agazapado(), 1 - Math.exp(-dt * 18)); if (a.t > a.dur) st.accion = null; break;
      case "maullar": mezclar({ ...POSES.sentado(), cabeza: -34, ronroneo: a.t > .8 ? 1 : 0 }, k); if (a.t > a.dur) st.accion = null; break;
      case "irse": {
        if (st.plataforma?.tipo === "menu") { const rm = rectDe(st.plataforma); hacer("caminar", { a: st.x < innerWidth / 2 ? -rm.left - 150 : innerWidth - rm.left + 150, libre: true }); break; }
        if (st.plataforma !== suelo) { caer(); break; }
        hacer("caminar", { a: st.ox < innerWidth / 2 ? -150 : innerWidth + 150, rapido: false });
        break;
      }
    }
    marcarPestana();
  }

  let ultimo = 0, rafId = 0;
  function bucle(ts) {
    const dt = Math.min(.05, (ts - (ultimo || ts)) / 1000); ultimo = ts;
    if (st.activo) { st.t += dt; paso(dt); dibujar(dt); }
    rafId = requestAnimationFrame(bucle);
  }

  // ---------- interacción ----------
  function burbuja(texto) {
    const b = document.createElement("div"); b.className = "gato-burbuja"; b.textContent = texto;
    b.style.left = st.x + "px"; b.style.top = (st.y - 95 * st.esc) + "px"; document.body.appendChild(b);
    setTimeout(() => b.remove(), 1600);
  }
  let clicT = 0;
  tacto.addEventListener("click", () => {
    const ahora = performance.now();
    if (ahora - clicT < 350) { // doble clic: se despide
      clicT = 0; burbuja({ ko: "안녕!", en: "Bye!" }[document.documentElement.lang] || "¡Chau!");
      try { sessionStorage.setItem("gato-fuera", "1"); } catch (e) {}
      st.duracion = 0; volver(); st.definitivo = true; return;
    }
    clicT = ahora;
    setTimeout(() => { if (clicT === ahora && !st.enAire) { burbuja(["야옹", "냐옹", { es: "¡Miau!", en: "Meow!" }[document.documentElement.lang] || "Miau"][Math.floor(Math.random() * 3)]); hacer("maullar", { dur: 3.5 }); } }, 360);
  });
  const ocultarOriginal = ocultar;
  ocultar = (def) => ocultarOriginal(def || st.definitivo);

  addEventListener("hashchange", () => { if (st.activo && st.plataforma?.el && st.plataforma.tipo !== "menu") setTimeout(() => { if (!plataformaValida(st.plataforma)) caer(); }, 50); });
  addEventListener("resize", () => { st.esc = escala(); });
  document.addEventListener("visibilitychange", () => { ultimo = 0; });

  function iniciar() {
    document.body.appendChild(svg);
    rafId = requestAnimationFrame(bucle);
    const prueba = /[?&]gato=ya/.test(location.search);
    if (prueba) window.gatoAtlas = { st, hacer, POSES };
    const espera = prueba ? 1500 : 60000;
    setTimeout(aparecer, espera);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
