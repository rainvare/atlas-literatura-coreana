/* El tigre y la urraca (까치호랑이), como en la pintura popular coreana.
   Un minuto después de entrar, el tigre dormido de la estantería despierta, salta al menú y lo recorre;
   una urraca llega, se posa delante de él y se le burla, y cuando el tigre la acecha o se acerca, vuela.
   Es un esqueleto en SVG (cadera, rodilla, corvejón, hombro, codo, cola de diez segmentos) animado con
   cinemática inversa; colores planos, rayas a pincel y contorno de tinta.
   Un clic: ruge. Doble clic: se va hasta la próxima visita. No aparece con «reducir movimiento». */
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try { if (sessionStorage.getItem("tigre-fuera")) return; } catch (e) {}

  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, at = {}, padre) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (padre) padre.appendChild(e); return e; };
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const azar = (a, b) => a + Math.random() * (b - a);
  const RAD = Math.PI / 180;
  const OCRE = "#e3963c", OCRE_OSC = "#c8742a", CREMA = "#f7ecd2", TINTA = "#2a1c13";

  // ---------- dibujo: el tigre de la pintura popular (minhwa), colores planos y contorno de tinta ----------
  const svg = el("svg", { class: "tigre-paseo", "aria-hidden": "true" });
  const defs = el("defs", {}, svg);
  defs.innerHTML = `
    <filter id="gt-tinta" x="-15%" y="-20%" width="130%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="5" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="1.3" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feMorphology in="d" operator="dilate" radius="1.15" result="dil"/>
      <feFlood flood-color="${TINTA}"/><feComposite in2="dil" operator="in" result="borde"/>
      <feTurbulence type="fractalNoise" baseFrequency=".05 .9" numOctaves="2" seed="2" result="p"/>
      <feColorMatrix in="p" values="0 0 0 0 .55  0 0 0 0 .38  0 0 0 0 .2  0 0 0 -.9 .45" result="ps"/>
      <feComposite in="ps" in2="d" operator="in" result="pincel"/>
      <feMerge><feMergeNode in="borde"/><feMergeNode in="d"/><feMergeNode in="pincel"/></feMerge>
    </filter>
    <linearGradient id="gt-lomo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d98530"/><stop offset=".55" stop-color="${OCRE}"/><stop offset="1" stop-color="#eeb466"/></linearGradient>
    <clipPath id="gt-silueta" clipPathUnits="userSpaceOnUse">
      <ellipse cx="-29" cy="-39" rx="19" ry="17"/><ellipse cx="0" cy="-40" rx="38" ry="14"/><ellipse cx="26" cy="-40" rx="17" ry="16"/>
    </clipPath>
    <filter id="gt-sombra-suelo"><feGaussianBlur stdDeviation="3"/></filter>`;
  if (matchMedia("(max-width: 900px), (pointer: coarse)").matches) // en el teléfono, solo el contorno: el ruido animado es caro
    defs.querySelector("#gt-tinta").innerHTML = `<feMorphology in="SourceGraphic" operator="dilate" radius="1.15" result="dil"/><feFlood flood-color="${TINTA}"/><feComposite in2="dil" operator="in" result="borde"/><feMerge><feMergeNode in="borde"/><feMergeNode in="SourceGraphic"/></feMerge>`;
  const raiz = el("g", {}, svg);
  const sombra = el("ellipse", { rx: 50, ry: 5, fill: "#000", opacity: .18, filter: "url(#gt-sombra-suelo)" }, raiz);
  const tigre = el("g", { class: "tigre-cuerpo", filter: "url(#gt-tinta)" }, raiz);
  const trazo = (padre, color, ancho, extra = {}) => el("path", { fill: "none", stroke: color, "stroke-width": ancho, "stroke-linecap": "round", "stroke-linejoin": "round", ...extra }, padre);
  // cada pata: hueso de color + rayas de tinta encima (un trazo punteado sobre el mismo recorrido)
  const pata = (padre, col, anchos, trasera) => {
    const P = { a: trazo(padre, col, anchos[0]), b: trazo(padre, col, anchos[1]) };
    if (trasera) P.c = trazo(padre, col, anchos[2]);
    P.r = trazo(padre, TINTA, anchos[1] * .9, { "stroke-dasharray": "2.6 7", "stroke-dashoffset": 4, "stroke-linecap": "butt", opacity: .9 });
    P.p = el("ellipse", { rx: 7, ry: 4, fill: col === OCRE ? CREMA : "#e6d6b4" }, padre);
    return P;
  };
  const lejos = el("g", {}, tigre);
  const pataTL = pata(lejos, OCRE_OSC, [15, 10, 8.5], true), pataDL = pata(lejos, OCRE_OSC, [12.5, 9.5]);
  // cola larga, anillada, con la punta de tinta, como en los 호작도
  const colaG = el("g", {}, tigre);
  const cola = trazo(colaG, OCRE, 9.5), colaRayas = trazo(colaG, TINTA, 9, { "stroke-dasharray": "3.2 6.5", "stroke-linecap": "butt" }), colaPunta = trazo(colaG, TINTA, 9.5);
  // cuerpo
  const cuerpo = el("g", {}, tigre);
  el("ellipse", { cx: -29, cy: -39, rx: 19, ry: 17, fill: "url(#gt-lomo)" }, cuerpo);
  el("ellipse", { cx: 0, cy: -40, rx: 38, ry: 14, fill: "url(#gt-lomo)" }, cuerpo);
  el("ellipse", { cx: 26, cy: -40, rx: 17, ry: 16, fill: "url(#gt-lomo)" }, cuerpo);
  const pelaje = el("g", { "clip-path": "url(#gt-silueta)" }, cuerpo);
  el("ellipse", { cx: 2, cy: -25, rx: 40, ry: 6.5, fill: CREMA }, pelaje); // vientre claro
  // rayas a pincel: cuñas que bajan desde el lomo, cada una un poco distinta
  [-46, -38, -30, -21, -13, -4, 5, 14, 22, 31, 39].forEach((x, i) => {
    const l = 13 + (i % 3) * 3, c = (i % 2 ? 3 : -2);
    el("path", { d: `M${x - 2.4} -58 c${4 + c} ${l * .35} ${3} ${l * .7} ${-1 + c * .4} ${l} c${-1} ${-l * .45} ${-1.6} ${-l * .7} ${-3} ${-l} z`, fill: TINTA }, pelaje);
    if (i % 3 === 1) el("path", { d: `M${x + 4} -32 q2 -5 -1 -9 q4 3 3 9 z`, fill: TINTA, opacity: .85 }, pelaje);
  });
  // cuello y cabeza grande, de ojos saltones y sonrisa, como en la pintura popular
  const cuello = trazo(tigre, OCRE, 19);
  const cabezaG = el("g", {}, tigre), cabeza = el("g", { transform: "scale(1.38)" }, cabezaG);
  el("circle", { cx: -7, cy: -12, r: 5, fill: OCRE_OSC }, cabeza); // oreja lejana
  el("ellipse", { cx: 0, cy: -1, rx: 15, ry: 13, fill: OCRE }, cabeza);
  el("path", { d: "M-13 3 q2 9 12 10 q9 0 15 -5 q-2 -6 -9 -6 q-10 -2 -18 1 z", fill: CREMA }, cabeza); // barba blanca
  el("circle", { cx: 2, cy: -13, r: 5.6, fill: OCRE }, cabeza); el("circle", { cx: 2.3, cy: -12.6, r: 3, fill: CREMA }, cabeza); // oreja cercana
  el("path", { d: "M-6 -13 q2 4 0 8 M-1 -14 q2 4 0 7 M-11 -8 q3 2 2 7 M-12 2 q4 -1 7 2 M-11 6 q4 0 6 3", stroke: TINTA, "stroke-width": 1.7, fill: "none", "stroke-linecap": "round" }, cabeza); // rayas de la frente
  el("path", { d: "M1 -9 q4 -3 9 -1", stroke: TINTA, "stroke-width": 1.6, fill: "none", "stroke-linecap": "round" }, cabeza); // ceja
  el("ellipse", { cx: 12, cy: 3, rx: 6.5, ry: 5, fill: CREMA }, cabeza); // hocico
  const ojo = el("g", { transform: "translate(6 -3)" }, cabeza);
  el("circle", { r: 4.4, fill: "#f2c94c", stroke: TINTA, "stroke-width": 1.1 }, ojo);
  const pupila = el("circle", { cx: 1.2, cy: .2, r: 2.1, fill: TINTA }, ojo);
  el("circle", { cx: -.6, cy: -1.4, r: .9, fill: "#fff" }, ojo);
  el("path", { d: "M15 -.5 q3 0 3.4 2.4 q-2 1.4 -4 .2 z", fill: TINTA }, cabeza); // nariz
  el("path", { d: "M17.5 3.5 q-1 4 -9 4.2", stroke: TINTA, "stroke-width": 1.2, fill: "none", "stroke-linecap": "round" }, cabeza); // sonrisa
  el("path", { d: "M10.5 7.4 l1 2.2 l1.2 -2.3 z M14.4 6.6 l.9 2 l1.1 -2.2 z", fill: "#fff", stroke: TINTA, "stroke-width": .4 }, cabeza); // colmillos
  const lengua = el("path", { d: "M11.5 7.8 q2 3.2 4 -.4 z", fill: "#d9534f", opacity: 0 }, cabeza);
  const bigotes = el("g", { fill: TINTA }, cabeza);
  [[11, 2], [13, 1.5], [12, 4.2], [14.2, 3.6]].forEach(([x, y]) => el("circle", { cx: x, cy: y, r: .55 }, bigotes));
  el("path", { d: "M13 3 q8 -3 15 -2 M13 4.4 q8 1 13 4", stroke: TINTA, "stroke-width": .5, fill: "none" }, bigotes);
  const cerca = el("g", {}, tigre);
  const pataTC = pata(cerca, OCRE, [17, 10.5, 9], true), pataDC = pata(cerca, OCRE, [13.5, 10]);
  // para la lectura: gat (갓) de crin negra y pipa larga (장죽), como el tigre fumador de la pintura popular
  const atuendo = el("g", { opacity: 0 }, cabeza);
  const pipa = el("g", {}, atuendo);
  el("path", { d: "M13 7.5 L50 3", stroke: "#4a3424", "stroke-width": 1.8, "stroke-linecap": "round" }, pipa);
  el("path", { d: "M13 7.5 L17 7", stroke: "#c9a24a", "stroke-width": 2.4, "stroke-linecap": "round" }, pipa);
  el("path", { d: "M47 -1 l7 0 l-1 6 l-5 0 z", fill: "#c9a24a", stroke: TINTA, "stroke-width": .5 }, pipa);
  const brasa = el("ellipse", { cx: 50.5, cy: -.8, rx: 2.6, ry: 1, fill: "#ff7a2a" }, pipa);
  const gat = el("g", {}, atuendo);
  el("path", { d: "M-6 -14 L-12 12 M10 -14 L14 12", stroke: TINTA, "stroke-width": .6, "stroke-dasharray": "1.2 1.6", fill: "none" }, gat); // 갓끈
  el("ellipse", { cx: 2, cy: -15.5, rx: 19, ry: 3.6, fill: "#1b1b1f", "fill-opacity": .72 }, gat);
  el("path", { d: "M-4 -16 L-3.4 -27 Q2 -29 7.4 -27 L8 -16 Z", fill: "#1b1b1f", "fill-opacity": .85 }, gat);
  el("path", { d: "M-3.6 -22 Q2 -23.5 7.6 -22", stroke: "#55555c", "stroke-width": .6, fill: "none" }, gat);
  const tacto = el("ellipse", { cx: 0, cy: -42, rx: 56, ry: 32, fill: "transparent", class: "tigre-tacto" }, raiz);
  const titulo = el("title", {}, tacto);

  // humo: bocanadas suaves que suben, crecen y se deshacen
  defs.insertAdjacentHTML("beforeend", `<filter id="gt-humo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.8"/></filter>`);
  const humoG = el("g", { filter: "url(#gt-humo)" }, svg);
  const humo = [];
  function soplar(x, y, n, vx, r0) {
    for (let i = 0; i < n; i++) {
      const c = el("circle", { fill: "#cfd4d6" }, humoG);
      humo.push({ c, x: x + azar(-2, 2), y: y + azar(-2, 2), vx: vx + azar(-4, 4), vy: azar(-16, -9), r: r0 * azar(.7, 1.2), t: 0, vida: azar(2.6, 4) });
    }
  }
  function moverHumo(dt) {
    for (let i = humo.length - 1; i >= 0; i--) {
      const h = humo[i]; h.t += dt;
      if (h.t > h.vida) { h.c.remove(); humo.splice(i, 1); continue; }
      h.vx *= Math.exp(-dt * .8); h.x += (h.vx + 5 * Math.sin(h.t * 1.6 + i)) * dt; h.y += h.vy * dt; h.r += dt * 4.5;
      h.c.setAttribute("cx", h.x.toFixed(1)); h.c.setAttribute("cy", h.y.toFixed(1)); h.c.setAttribute("r", h.r.toFixed(1));
      h.c.setAttribute("opacity", (.55 * Math.min(1, h.t * 3) * (1 - h.t / h.vida)).toFixed(2));
    }
  }
  const centro = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const leyendo = () => /^#(leer|lector)\/./.test(location.hash);

  // ---------- la urraca (까치): negra, blanca y azul tornasol, de cola larga ----------
  const urracaG = el("g", { class: "urraca", opacity: 0 }, svg);
  const urraca = el("g", { filter: "url(#gt-tinta)" }, urracaG);
  const uCola = el("path", { d: "M-6 -11 L-31 -3 L-29 0 L-5 -7 z", fill: "#22355e" }, urraca);
  el("path", { d: "M-1 -5 l-1.5 5 M2 -5 l.5 5", stroke: TINTA, "stroke-width": 1.1 }, urraca);
  el("ellipse", { cx: 0, cy: -11, rx: 10, ry: 6.8, fill: "#16161c" }, urraca);
  el("ellipse", { cx: 2.5, cy: -8, rx: 6.2, ry: 4.2, fill: "#fbfaf6" }, urraca);
  const uCabeza = el("g", {}, urraca);
  el("circle", { cx: 9, cy: -16.5, r: 4.6, fill: "#16161c" }, uCabeza);
  el("path", { d: "M12.8 -17.8 L18.6 -16.4 L12.8 -15 z", fill: "#3a3a40" }, uCabeza);
  el("circle", { cx: 10.4, cy: -17.6, r: .9, fill: "#fff" }, uCabeza);
  const uGat = el("g", { opacity: 0 }, uCabeza);
  el("ellipse", { cx: 9, cy: -20.5, rx: 7.5, ry: 1.5, fill: "#1b1b1f", "fill-opacity": .75 }, uGat);
  el("path", { d: "M6.6 -21 L7 -26 Q9 -27 11 -26 L11.4 -21 Z", fill: "#1b1b1f", "fill-opacity": .9 }, uGat);
  const uAla = el("g", {}, urraca);
  el("path", { d: "M5 -13 Q-4 -19 -13 -12 Q-4 -8 5 -10 z", fill: "#22355e" }, uAla);
  el("path", { d: "M1 -12.5 Q-3 -15 -7 -12.5 Q-3 -10.5 1 -11 z", fill: "#fbfaf6" }, uAla);
  const uTacto = el("circle", { cx: 0, cy: -11, r: 16, fill: "transparent", class: "tigre-tacto" }, urracaG);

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
    P.r.setAttribute("d", `M${jx} ${jy}L${kx} ${ky}L${hx2} ${hy2}L${fx} ${fy}`);
    P.p.setAttribute("cx", fx + 2); P.p.setAttribute("cy", fy - 2);
  }
  function pataDelantera(P, jx, jy, fx, fy) {
    const [kx, ky, fx2, fy2] = ik(jx, jy, fx, fy - 2, 22, 24, 1);
    P.a.setAttribute("d", `M${jx} ${jy}L${kx} ${ky}`);
    P.b.setAttribute("d", `M${kx} ${ky}L${fx2} ${fy2}`);
    P.r.setAttribute("d", `M${jx} ${jy}L${kx} ${ky}L${fx2} ${fy2}`);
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
    lamer: (t) => ({ ...POSES.sentado(), cabeza: -2 + 6 * Math.sin(t * 4.5), cabezaX: -2, lengua: (Math.sin(t * 4.5) > 0) ? 1 : 0, ojos: .35,
      dn: [32 + 2 * Math.sin(t * 4.5), -26 - 3 * Math.sin(t * 4.5)] }),
    zarpazo: (t) => { const g = Math.max(0, Math.sin(t * 5.5)); return { ...base(), cadY: -33, inc: 12, cabeza: -18, colaA: -40, colaRizo: .8, colaVel: 2.6,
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
  const escala = () => { // que sentado quepa entre el menú y el borde superior de la pantalla
    const tope = document.querySelector(".pestanas")?.getBoundingClientRect().top || 60;
    return Math.min(innerWidth < 600 ? .5 : .85, Math.max(.36, (tope - 4) / 92));
  };

  function dibujar(dt) {
    const P = st.pose, s = st.esc;
    const inc = P.inc * RAD, cy = P.cadY, cx = CADERA_X;
    const [hx, hy] = rot(LONG, -1, -inc), sx = cx + hx, sy = cy + hy; // hombro
    raiz.setAttribute("transform", `translate(${st.x.toFixed(1)} ${st.y.toFixed(1)}) scale(${st.dir * s} ${s})`);
    sombra.setAttribute("cx", 0); sombra.setAttribute("cy", st.enAire ? st.sueloRel / s : 0);
    sombra.setAttribute("opacity", st.enAire ? .08 : .2);
    const vib = P.ronroneo * .35 * Math.sin(st.t * 50) + (P.resp || .6) * Math.sin(st.t * (P.respVel || 1.7));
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
    ojo.setAttribute("transform", `translate(6 -3) scale(1 ${clamp(abre, .05, 1.1)})`);
    pupila.setAttribute("r", P.ojos > 1 ? 3 : 2.1);
    lengua.setAttribute("opacity", P.lengua);
    st.atuendo = lerp(st.atuendo || 0, st.accion?.tipo === "fumar" ? 1 : 0, 1 - Math.exp(-dt * 3));
    atuendo.setAttribute("opacity", st.atuendo.toFixed(2));
    gat.setAttribute("transform", `translate(0 ${((1 - st.atuendo) * -10).toFixed(1)})`);
    // cola: diez segmentos con una onda que viaja hacia la punta
    const [bx, by] = rot(-15, -6, -inc); let px = cx + bx, py = cy + by + 37 - 37, ang = P.colaA * RAD;
    const pts = [[px, py]];
    for (let i = 0; i < 10; i++) {
      ang += P.colaRizo * .16 + .1 * Math.sin(st.t * .95 * P.colaVel - i * .5);
      px += 6.2 * Math.cos(ang); py += 6.2 * Math.sin(ang); pts.push([px, py]);
    }
    const ruta = (a) => "M" + a.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L");
    cola.setAttribute("d", ruta(pts)); colaRayas.setAttribute("d", ruta(pts.slice(0, 9))); colaPunta.setAttribute("d", ruta(pts.slice(8)));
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

  // Tramo del menú por el que anda: entre el título y los botones (no se para sobre los botones ni el logo).
  function zona(pad, sobreTitulo) {
    const m = menuPlat(); if (!m) return [pad, innerWidth - pad];
    const r = rectDe(m), marca = document.querySelector(".marca b")?.getBoundingClientRect(), aj = document.querySelector(".ajustes")?.getBoundingClientRect();
    let a = (marca && !sobreTitulo ? marca.right - r.left : 0) + pad, b = (aj ? aj.left - r.left : r.width) - pad;
    if (b - a < 16) { a = pad; } // si no hay sitio, puede pasar sobre el título, nunca sobre los botones
    if (b < a) b = a;
    return [a, b];
  }
  const zonaT = () => zona(50 * st.esc), zonaU = () => zona(22 * st.esc, true); // la urraca, liviana, también se posa sobre el título

  // ---------- acciones ----------
  function hacer(tipo, extra = {}) { st.accion = { tipo, t: 0, ...extra }; }
  function decidir() {
    if (leyendo() && st.plataforma?.tipo === "menu") return hacer("fumar", { dur: 1e9, prox: 1.2 });
    const p = st.plataforma, r = rectDe(p), margen = 45 * st.esc;
    const opciones = [["caminar", 26], ["sentarse", 22], ["mirar", 14], ["lamer", 10], ["saltar", 10]];
    if (p.tipo === "kpi" || p.tipo === "grafico" || p.tipo === "texto" || p.tipo === "panel") opciones.push(["jugar", 18]);
    if (p.tipo !== "menu" && p.tipo !== "suelo") opciones.push(["estirarse", 6], ["echarse", 5]);
    if (p.tipo === "menu") opciones.push(["caminar", 14], ["jugar", 7], ["estirarse", 6], ["echarse", 8]);
    if (p.tipo === "menu" && u.estado === "posada" && Math.abs(u.x - st.x) < 330 * st.esc) opciones.push(["acechar", 22]);
    if (st.paseo > st.duracion) return st.salir ? volver() : hacer("reposar", { mira: azar(4, 8), cab: 0 }); // a los tres minutos se sienta y se queda tranquilo
    let tot = opciones.reduce((a, o) => a + o[1], 0), r0 = Math.random() * tot, elegida = "caminar";
    for (const [n, w] of opciones) { if ((r0 -= w) < 0) { elegida = n; break; } }
    if (elegida === "caminar") {
      const [za, zb] = zonaT();
      const destino = p.tipo === "menu" ? (Math.random() < .5 ? azar(za, zb) : (st.ox < (za + zb) / 2 ? zb : za)) : azar(margen, r.width - margen);
      if (Math.abs(destino - st.ox) < 30) return hacer("mirar", { dur: 2 });
      return hacer("caminar", { a: destino, rapido: Math.random() < .2 });
    }
    if (elegida === "saltar" && p.tipo === "menu") { // saltito de una pestaña a otra
      const ox = clamp(st.ox + (Math.random() < .5 ? -1 : 1) * azar(90, 220) * st.esc, ...zonaT());
      if (Math.abs(ox - st.ox) < 50) return hacer("mirar", { dur: 2 });
      return saltarA(p, ox);
    }
    if (elegida === "saltar") { const ok = saltarA(elegirPlataforma()); if (!ok) hacer("sentarse", { dur: azar(3, 6) }); return; }
    if (elegida === "acechar") { st.dir = Math.sign(u.x - st.x) || 1; return hacer("acechar", { dur: azar(2.2, 3.8) }); }
    if (elegida === "mirar" && u.estado === "posada") st.dir = Math.sign(u.x - st.x) || 1;
    if (elegida === "sentarse") return hacer("sentarse", { dur: azar(7, 14) });
    if (elegida === "mirar") return hacer("mirar", { dur: azar(3, 6) });
    if (elegida === "lamer") return hacer("lamer", { dur: azar(4, 7) });
    if (elegida === "jugar") return hacer("jugar", { dur: azar(2.4, 3.6) });
    if (elegida === "estirarse") return hacer("estirarse", { dur: 3.6 });
    if (elegida === "echarse") return hacer("echarse", { dur: azar(10, 20) });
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
    const destino = p.tipo === "menu" ? clamp(ox ?? st.x - r.left + azar(-140, 140), ...zonaT()) : ox ?? clamp(st.x - r.left + azar(-140, 140), m, r.width - m);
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
    blanco.classList.remove("tigre-golpe"); void blanco.getBoundingClientRect(); blanco.classList.add("tigre-golpe");
    blanco.style.setProperty("--gx", (st.dir * 4) + "px");
    setTimeout(() => blanco.classList.remove("tigre-golpe"), 700);
  }
  let tabPisada = null;
  function marcarPestana() {
    let nueva = null;
    if (st.plataforma?.tipo === "menu" && !st.enAire) {
      for (const a of st.plataforma.el.querySelectorAll("a")) { const r = a.getBoundingClientRect(); if (st.x >= r.left && st.x <= r.right) { nueva = a; break; } }
    }
    if (nueva !== tabPisada) { tabPisada?.classList.remove("tigre-pisa"); nueva?.classList.add("tigre-pisa"); tabPisada = nueva; }
  }

  // ---------- entrada y salida ----------
  function aparecer() {
    if (st.activo) return;
    st.activo = true; st.paseo = 0; st.duracion = azar(170, 195); st.esc = escala();
    svg.classList.add("visible");
    document.documentElement.classList.add("tigre-suelto"); // un solo tigre: el del estante se esconde
    const estante = document.querySelector(".chaekgeori .cg-tigre");
    const r = estante?.getBoundingClientRect();
    if (r && r.width && r.top > cabeceraAbajo() && r.bottom < innerHeight) {
      // sale de la estantería: el dibujo del estante se apaga y el tigre vivo toma su lugar
      st.x = r.left + r.width * .45; st.y = r.bottom - 2; st.dir = -1; st.plataforma = null;
      st.desdeEstante = estante.closest("svg");
      st.desdeEstante.classList.add("sin-tigre");
      st.pose = { ...base(), ...POSES.echado() };
      hacer("despertar", { dur: 2.8 });
    } else {
      const menu = plataformas().find((p) => p.tipo === "menu");
      if (menu) {
        const rm = rectDe(menu), [za, zb] = zonaT(), ox = azar(za, zb);
        st.plataforma = null; st.dir = -1; st.x = rm.left + ox + 70 * st.esc; st.y = -120 * st.esc;
        st.pose = { ...base(), ...POSES.aire(200) };
        hacer("saltar", { p: menu, ox, x0: st.x, y0: st.y, fase: "aire", alto: 8 });
      } else {
        st.plataforma = suelo; st.dir = -1; st.x = innerWidth + 90 * st.esc; st.y = innerHeight - 3; st.ox = st.x;
        st.pose = base(); hacer("caminar", { a: innerWidth * azar(.55, .8) });
      }
    }
    titulo.textContent = { es: "Un clic: ruge. Doble clic: se va.", ko: "한 번 누르면 어흥, 두 번 누르면 떠나요.", en: "Click: roar. Double-click: it leaves." }[document.documentElement.lang] || "어흥";
    setTimeout(urracaLlega, azar(3.5, 5) * 1000);
  }
  function volver() {
    const estante = document.querySelector(".chaekgeori .cg-tigre"), svgE = estante?.closest("svg");
    const r = estante?.getBoundingClientRect();
    if (r && r.width && r.top > cabeceraAbajo() && r.bottom < innerHeight) {
      return hacer("saltar", { p: null, destinoLibre: [r.left + r.width * .45, r.bottom - 2], x0: st.x, y0: st.y, fase: "agazapar", alto: 60, alFinal: "guardar" });
    }
    hacer("irse");
  }
  function ocultar(definitivo) {
    st.activo = false; svg.classList.remove("visible");
    document.documentElement.classList.remove("tigre-suelto");
    if (u.estado !== "fuera") urracaVolar(0, true);
    document.querySelectorAll(".chaekgeori svg.sin-tigre").forEach((s) => s.classList.remove("sin-tigre"));
    tabPisada?.classList.remove("tigre-pisa"); tabPisada = null;
    if (!definitivo) setTimeout(aparecer, azar(200, 300) * 1000);
  }

  // ---------- bucle ----------
  function paso(dt) {
    const a = st.accion; if (!a) return decidir();
    a.t += dt; if (a.tipo !== "fumar") st.paseo += dt;
    // la plataforma se mueve con el scroll; si se pierde, el tigre baja
    if (st.plataforma && a.tipo !== "saltar") {
      if (!plataformaValida(st.plataforma)) return caer();
      const r = rectDe(st.plataforma);
      if (!a.libre) { const [za, zb] = st.plataforma.tipo === "menu" ? zonaT() : [10, r.width - 10]; if (st.ox < za - 1 || st.ox > zb + 1) { if (a.tipo !== "caminar") hacer("caminar", { a: clamp(st.ox, za, zb) }); } } st.x = r.left + st.ox; st.y = r.top;
    }
    const k = 1 - Math.exp(-dt * 4);
    switch (a.tipo) {
      case "despertar": {
        mezclar(a.t < a.dur * .55 ? POSES.estirar() : POSES.parado(), k * .8);
        if (a.t > a.dur) {
          if (st.plataforma?.tipo === "menu") { st.accion = null; if (u.estado === "fuera") setTimeout(urracaLlega, azar(3, 6) * 1000); }
          else { const p = elegirPlataforma(null); if (!saltarA(p)) saltarA(suelo); }
        }
        break;
      }
      case "caminar": {
        const vmax = (a.rapido ? 68 : 34) * st.esc, d = a.a - st.ox;
        st.dir = d >= 0 ? 1 : -1;
        a.v = lerp(a.v || 0, Math.min(vmax, Math.abs(d) * 1.6 + 4 * st.esc), 1 - Math.exp(-dt * 1.8)); // arranca y frena despacio
        const mov = Math.min(Math.abs(d), a.v * dt);
        st.ox += st.dir * mov; st.fase += mov / ((a.rapido ? 54 : 46) * st.esc);
        if (st.plataforma) st.x = rectDe(st.plataforma).left + st.ox; else st.x += st.dir * mov;
        mezclar(marcha(st.fase, a.rapido), 1 - Math.exp(-dt * 9));
        if (Math.abs(d) < .6) { st.accion = null; if ((st.plataforma === suelo || a.libre) && (st.x < -60 || st.x > innerWidth + 60)) ocultar(); }
        break;
      }
      case "sentarse": case "mirar": case "lamer": case "estirarse": case "echarse": {
        const pose = a.tipo === "sentarse" ? POSES.sentado() : a.tipo === "lamer" ? POSES.lamer(a.t) : a.tipo === "estirarse" ? (a.t < a.dur * .7 ? POSES.estirar() : POSES.parado()) : a.tipo === "echarse" ? POSES.echado() : { ...POSES.parado(), cabeza: 12 * Math.sin(a.t * .6), colaVel: .5 };
        mezclar(pose, k * (a.tipo === "echarse" ? .5 : 1));
        if (a.t > a.dur) st.accion = null;
        break;
      }
      case "jugar": {
        mezclar(a.t < .8 ? POSES.agazapado() : POSES.zarpazo(a.t - .8), 1 - Math.exp(-dt * 8));
        const golpes = Math.floor((a.t - .8) * 5.5 / Math.PI);
        if (a.t > .8 && golpes !== a.ultimo) { a.ultimo = golpes; if (golpes % 2 === 0) golpear(); }
        if (a.t > a.dur) st.accion = null;
        break;
      }
      case "saltar": {
        if (a.fase === "agazapar") {
          mezclar(POSES.agazapado(), 1 - Math.exp(-dt * 6));
          if (a.t > .65) { a.fase = "aire"; a.t = 0; }
          break;
        }
        // destino móvil: la plataforma puede moverse mientras vuela
        let tx, ty;
        if (a.destinoLibre) [tx, ty] = a.destinoLibre;
        else if (a.p && a.p.el && !plataformaValida(a.p)) { a.p = suelo; a.ox = clamp(st.x, 40, innerWidth - 40); }
        if (!a.destinoLibre) { const r = rectDe(a.p); tx = r.left + a.ox; ty = r.top; }
        const dist = Math.hypot(tx - a.x0, ty - a.y0), T = .6 + dist / 950;
        const u = clamp(a.t / T, 0, 1), alto = a.alto * st.esc + dist * .08;
        const yPrev = st.y;
        st.x = lerp(a.x0, tx, u); st.y = lerp(a.y0, ty, u) - 4 * alto * u * (1 - u);
        st.enAire = u < 1; st.sueloRel = Math.max(0, ty - st.y);
        mezclar(POSES.aire((st.y - yPrev) / Math.max(dt, .001)), 1 - Math.exp(-dt * 12));
        if (u >= 1) {
          st.enAire = false;
          if (a.alFinal === "guardar") { mezclar(POSES.echado(), 1); return ocultar(); }
          st.plataforma = a.p; st.ox = a.ox; hacer("aterrizar", { dur: .6 });
        }
        break;
      }
      case "acechar": { // se agazapa mirando a la urraca, mueve la cola, y salta hacia ella
        mezclar({ ...POSES.agazapado(), cabeza: -4, colaVel: 2, colaRizo: .5, ojos: 1.15 }, 1 - Math.exp(-dt * 4));
        if (a.t > a.dur) {
          const r = rectDe(st.plataforma), m = 45 * st.esc;
          if (u.estado === "posada") saltarA(st.plataforma, u.x - r.left - Math.sign(u.x - st.x) * 20 * st.esc);
          else st.accion = null;
        }
        break;
      }
      case "fumar": { // sentado, tranquilo, ojos entornados; aspira (la brasa se aviva) y suelta el humo
        if (!leyendo()) { st.accion = null; break; }
        a.prox -= dt;
        const aspira = a.prox < .9 && a.prox > 0;
        mezclar({ ...POSES.echado(), cabeza: aspira ? -12 : -6, ojos: aspira ? .1 : .5, colaVel: .25, ronroneo: 0, dn: [44, 0], dl: [38, 0] }, k * .6);
        brasa.setAttribute("fill", aspira ? "#ffb347" : "#ff7a2a"); brasa.setAttribute("rx", aspira ? 3 : 2.6);
        if (st.atuendo > .9 && Math.random() < dt * 1.6) { const [bx, by] = centro(brasa); soplar(bx, by - 2, 1, 0, 1.6 * st.esc); } // hilo de la pipa
        if (a.prox < 0) {
          a.prox = azar(3.5, 6.5);
          if (st.atuendo > .9) { const [mx, my] = centro(lengua); soplar(mx + st.dir * 4, my, 6, st.dir * 22, 3 * st.esc); } // bocanada
        }
        break;
      }
      case "reposar": { // sentado y quieto: respira, parpadea y de vez en cuando gira la cabeza despacio
        if (leyendo()) { st.accion = null; break; }
        if ((a.mira -= dt) < 0) { a.mira = azar(5, 10); a.cab = Math.random() < .4 ? azar(-22, -6) : 0; if (Math.random() < .25 && u.estado === "posada") st.dir = Math.sign(u.x - st.x) || 1; }
        mezclar({ ...POSES.sentado(), cabeza: -10 + a.cab, ojos: .8, colaVel: .3, resp: .9, respVel: 1.4 }, k * .4);
        break;
      }
      case "aterrizar": mezclar(POSES.agazapado(), 1 - Math.exp(-dt * 8)); if (a.t > a.dur) st.accion = null; break;
      case "maullar": mezclar({ ...POSES.sentado(), cabeza: -34, lengua: a.t < .9 ? 1 : 0, ronroneo: a.t > .9 ? .6 : 0 }, k); if (a.t > a.dur) st.accion = null; break;
      case "irse": {
        if (st.plataforma?.tipo === "menu") { hacer("saltar", { p: null, destinoLibre: [st.x + st.dir * 90 * st.esc, -160 * st.esc], x0: st.x, y0: st.y, fase: "agazapar", alto: 30, alFinal: "guardar" }); break; }
        if (st.plataforma !== suelo) { caer(); break; }
        hacer("caminar", { a: st.ox < innerWidth / 2 ? -150 : innerWidth + 150, rapido: false });
        break;
      }
    }
    marcarPestana();
  }

  // ---------- la urraca ----------
  // En los 까치호랑이 la urraca, mensajera de buenas noticias, se burla del tigre desde una rama.
  // Aquí se posa en el menú, delante del tigre; cuando él se acerca o la acecha, vuela un poco más allá.
  const u = { estado: "fuera", x: 0, y: 0, ox: 0, dir: -1, t: 0, prox: 2, salto: 0, cola: 0, pico: 0, canto: azar(10, 18), vuelo: null };
  const menuPlat = () => plataformas().find((p) => p.tipo === "menu");
  function urracaVolar(ox, salir) {
    const m = menuPlat(); if (!m && !salir) return;
    const r = m ? rectDe(m) : { left: 0, top: 0, width: innerWidth };
    const tx = salir ? (u.x < innerWidth / 2 ? -60 : innerWidth + 60) : r.left + ox, ty = salir ? -40 : r.top;
    const dist = Math.hypot(tx - u.x, ty - u.y);
    u.vuelo = { x0: u.x, y0: u.y, ox, salir, t: 0, T: .85 + dist / 430, alto: salir ? 10 : 34 + dist * .12 };
    u.estado = "volando"; u.dir = tx >= u.x ? 1 : -1;
  }
  function urracaLlega() {
    if (!st.activo || u.estado !== "fuera") return;
    const m = menuPlat(); if (!m) return;
    const r = rectDe(m), lado = st.x > r.left + r.width / 2 ? -1 : 1;
    u.x = lado > 0 ? innerWidth + 40 : -40; u.y = r.top - 120;
    urracaVolar(clamp(st.x - r.left + lado * azar(170, 260) * st.esc, ...zonaU()));
    urracaG.setAttribute("opacity", 1);
  }
  function urracaHuye() {
    const m = menuPlat(); if (!m) return urracaVolar(0, true);
    const r = rectDe(m), lejos = Math.sign(u.x - st.x) || 1;
    let ox = u.ox + lejos * azar(170, 290) * st.esc;
    const [ua, ub] = zonaU();
    if (ox < ua || ox > ub) ox = st.x - r.left - lejos * azar(170, 260) * st.esc; // del otro lado del tigre
    urracaVolar(clamp(ox, ua, ub));
  }
  function urracaCanta() { burbuja(Math.random() < .5 ? "깍깍" : "깍!", u.x, u.y - 30 * st.esc); u.pico = .5; }
  function actualizarUrraca(dt) {
    u.t += dt; const e = st.esc * 1.55;
    let ala = 0;
    if (u.estado === "volando") {
      const v = u.vuelo; v.t += dt;
      let tx, ty;
      if (v.salir) { tx = v.x0 < innerWidth / 2 ? -60 : innerWidth + 60; ty = -40; }
      else { const m = menuPlat(); if (!m) { v.salir = true; return; } const r = rectDe(m); tx = r.left + v.ox; ty = r.top; }
      const k = clamp(v.t / v.T, 0, 1), q = k * k * (3 - 2 * k);
      u.x = lerp(v.x0, tx, q); u.y = lerp(v.y0, ty, q) - 4 * v.alto * k * (1 - k);
      ala = 55 * Math.sin(u.t * 19) * (1 - Math.pow(k, 6) * .7);
      if (k >= 1) {
        if (v.salir) { u.estado = "fuera"; urracaG.setAttribute("opacity", 0); return; }
        u.estado = "posada"; u.ox = v.ox; u.prox = azar(.6, 1.5); u.salto = .3;
      }
    } else if (u.estado === "posada") {
      const m = menuPlat(); if (!m) return urracaVolar(0, true);
      const r = rectDe(m); u.x = r.left + u.ox; u.y = r.top;
      u.prox -= dt; u.salto = Math.max(0, u.salto - dt); u.cola *= Math.exp(-dt * 6); u.pico = Math.max(0, u.pico - dt);
      if (u.prox < 0) {
        u.prox = azar(1.6, 4.2); const z = Math.random();
        if (z < .35) { u.salto = .3; u.ox = clamp(u.ox + (Math.random() < .5 ? -1 : 1) * azar(6, 16), ...zonaU()); }
        else if (z < .6) u.cola = 1; else if (z < .8) u.pico = .45;
        u.dir = Math.random() < .75 ? (Math.sign(st.x - u.x) || 1) : -u.dir; // casi siempre mira al tigre
      }
      const lee = leyendo() && st.accion?.tipo === "fumar";
      u.gat = lerp(u.gat || 0, lee ? 1 : 0, 1 - Math.exp(-dt * 3)); uGat.setAttribute("opacity", u.gat.toFixed(2));
      if (lee) { // se queda quieta junto al tigre, de cara a él
        const quiero = clamp(st.ox + st.dir * 175 * st.esc, ...zonaU());
        u.cal = (u.cal || 0) - dt;
        if (Math.abs(quiero - u.ox) > 60 * st.esc && u.cal < 0) { u.cal = 3; urracaVolar(quiero); return; }
        u.dir = Math.sign(st.x - u.x) || 1; u.prox = Math.max(u.prox, 1);
      }
      else if ((u.canto -= dt) < 0) { u.canto = azar(12, 25); urracaCanta(); }
      // el tigre se acerca, salta o la acecha: vuela
      const cerca = Math.abs(st.x - u.x) < (st.enAire ? 140 : 80) * st.esc;
      if (st.activo && cerca && !lee) urracaHuye();
    }
    const brinco = u.salto > 0 ? -6 * Math.sin(Math.PI * u.salto / .3) : 0;
    urracaG.setAttribute("transform", `translate(${u.x.toFixed(1)} ${(u.y + brinco).toFixed(1)}) scale(${u.dir * e} ${e})`);
    uAla.setAttribute("transform", `rotate(${ala.toFixed(1)} 4 -12)`);
    uCola.setAttribute("transform", `rotate(${(-18 * u.cola * Math.sin(u.t * 18)).toFixed(1)} -6 -9)`);
    uCabeza.setAttribute("transform", u.pico > 0 ? `rotate(${18 * Math.sin(Math.PI * u.pico / .5)} 7 -14)` : "");
  }

  let ultimo = 0, rafId = 0;
  function bucle(ts) {
    const dt = Math.min(.05, (ts - (ultimo || ts)) / 1000); ultimo = ts;
    if (st.activo) { st.t += dt; paso(dt); dibujar(dt); }
    if (humo.length) moverHumo(dt);
    if (u.estado !== "fuera") actualizarUrraca(dt);
    rafId = requestAnimationFrame(bucle);
  }

  // ---------- interacción ----------
  function burbuja(texto, x = st.x, y = st.y - 100 * st.esc) {
    const b = document.createElement("div"); b.className = "tigre-burbuja"; b.textContent = texto;
    b.style.left = x + "px"; b.style.top = y + "px"; document.body.appendChild(b);
    setTimeout(() => b.remove(), 1600);
  }
  let clicT = 0;
  tacto.addEventListener("click", () => {
    const ahora = performance.now();
    if (ahora - clicT < 350) { // doble clic: se despide
      clicT = 0; burbuja({ ko: "안녕!", en: "Bye!" }[document.documentElement.lang] || "¡Chau!");
      try { sessionStorage.setItem("tigre-fuera", "1"); } catch (e) {}
      st.duracion = 0; st.salir = true; volver(); st.definitivo = true; return;
    }
    clicT = ahora;
    setTimeout(() => { if (clicT === ahora && st.accion?.tipo === "reposar") st.paseo = 0; // al tocarlo, ruge y vuelve a pasear
      if (clicT === ahora && !st.enAire) { burbuja(["어흥!", "어흥", { es: "¡Grrr!", en: "Roar!" }[document.documentElement.lang] || "¡Grrr!"][Math.floor(Math.random() * 3)]); hacer("maullar", { dur: 3.5 }); } }, 360);
  });
  uTacto.addEventListener("click", () => { if (u.estado === "posada") { urracaCanta(); setTimeout(urracaHuye, 350); } });
  const ocultarOriginal = ocultar;
  ocultar = (def) => ocultarOriginal(def || st.definitivo);

  addEventListener("hashchange", () => { if (st.activo && st.plataforma?.el && st.plataforma.tipo !== "menu") setTimeout(() => { if (!plataformaValida(st.plataforma)) caer(); }, 50); });
  addEventListener("resize", () => { st.esc = escala(); });
  document.addEventListener("visibilitychange", () => { ultimo = 0; });

  function iniciar() {
    document.body.appendChild(svg);
    rafId = requestAnimationFrame(bucle);
    const prueba = /[?&](tigre|gato)=ya/.test(location.search);
    if (prueba) window.tigreAtlas = { st, hacer, POSES, zonaT, zonaU, u };
    const espera = prueba ? 1500 : 60000;
    setTimeout(aparecer, espera);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
