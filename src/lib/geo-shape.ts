// Turns a GeoJSON Polygon / MultiPolygon ([lon, lat]) into an SVG path that
// fits a square viewBox, so a field's outline can be shown without a map.

type Ring = [number, number][];

function rings(geom: unknown): Ring[] {
  if (!geom || typeof geom !== "object") return [];
  const g = geom as { type?: string; coordinates?: unknown };
  const polys =
    g.type === "Polygon"
      ? [g.coordinates]
      : g.type === "MultiPolygon" && Array.isArray(g.coordinates)
        ? g.coordinates
        : [];
  const out: Ring[] = [];
  for (const poly of polys) {
    if (!Array.isArray(poly)) continue;
    for (const ring of poly) {
      if (!Array.isArray(ring)) continue;
      const points = ring.filter(
        (p): p is [number, number] =>
          Array.isArray(p) && typeof p[0] === "number" && typeof p[1] === "number",
      );
      if (points.length >= 3) out.push(points);
    }
  }
  return out;
}

export function geometryPath(geom: unknown, size = 100, padding = 6): string | null {
  const all = rings(geom);
  if (!all.length) return null;
  const lats = all.flatMap((ring) => ring.map((p) => p[1]));
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const k = Math.cos((midLat * Math.PI) / 180);
  const projected = all.map((ring) => ring.map((p) => [p[0] * k, p[1]] as [number, number]));
  const xs = projected.flatMap((ring) => ring.map((p) => p[0]));
  const ys = projected.flatMap((ring) => ring.map((p) => p[1]));
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY);
  if (!(span > 0)) return null;
  const scale = (size - padding * 2) / span;
  const offX = (size - (maxX - minX) * scale) / 2;
  const offY = (size - (maxY - minY) * scale) / 2;
  return projected
    .map(
      (ring) =>
        ring
          .map((p, i) => {
            const x = offX + (p[0] - minX) * scale;
            const y = size - offY - (p[1] - minY) * scale;
            return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
          })
          .join(" ") + " Z",
    )
    .join(" ");
}
