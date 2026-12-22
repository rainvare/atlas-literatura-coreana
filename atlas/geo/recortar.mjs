import fs from "fs";
import * as tc from "topojson-client";
import * as ts from "topojson-server";
import * as tsimp from "topojson-simplify";
import pc from "polygon-clipping";
function recortar(archivo, [x0, y0, x1, y1], peso, salida) {
  const topo = JSON.parse(fs.readFileSync(`node_modules/world-atlas/${archivo}`));
  const caja = [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
  const feats = tc.feature(topo, topo.objects.countries).features.filter((f) => !["242", "010"].includes(String(f.id))).map((f) => { // Fiyi cruza el antimeridiano; la Antártida no hace falta
    const polys = f.geometry?.type === "Polygon" ? [f.geometry.coordinates] : f.geometry?.type === "MultiPolygon" ? f.geometry.coordinates : [];
    if (!polys.length) return null;
    let r; try { r = pc.intersection(polys, [caja]); } catch (e) { return null; }
    return r.length ? { type: "Feature", id: f.id, properties: {}, geometry: { type: "MultiPolygon", coordinates: r.map((poly) => poly.map((ring) => ring.slice().reverse())) } } : null; // d3 usa el sentido horario para el anillo exterior
  }).filter(Boolean);
  let t = ts.topology({ countries: { type: "FeatureCollection", features: feats } }, 1e4);
  t = tsimp.presimplify(t); t = tsimp.simplify(t, peso); t = tsimp.filter(t, tsimp.filterWeight(t, peso * 4));
  fs.writeFileSync(salida, JSON.stringify(t));
  console.log(salida, feats.length, fs.statSync(salida).size);
}
recortar("countries-50m.json", [60, 10, 152, 62], 0.008, "asia.json");
recortar("countries-110m.json", [-130, -58, 20, 62], 0.08, "hispano.json");
