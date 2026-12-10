import L from "leaflet";

import { mapAccessToken } from "@/lib/matrikel-request";

type AbortableTile = HTMLImageElement & { _abort?: AbortController };

/** Danish aerial photos, fetched through the signed-in /api/ortofoto proxy. */
export function createOrtofotoLayer(options: L.TileLayerOptions): L.TileLayer {
  const Layer = L.TileLayer.extend({
    createTile(coords: L.Coords, done: L.DoneCallback) {
      const img = document.createElement("img") as AbortableTile;
      img.alt = "";
      img.setAttribute("role", "presentation");
      const controller = new AbortController();
      img._abort = controller;
      mapAccessToken()
        .then((token) =>
          fetch(`/api/ortofoto?z=${coords.z}&x=${coords.x}&y=${coords.y}`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          }),
        )
        .then((res) => {
          if (!res.ok) throw new Error(`Luftfoto ${res.status}`);
          return res.blob();
        })
        .then((blob) => {
          const objectUrl = URL.createObjectURL(blob);
          img.onload = () => {
            URL.revokeObjectURL(objectUrl);
            done(undefined, img);
          };
          img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            done(new Error("Luftfoto kunne ikke vises"), img);
          };
          img.src = objectUrl;
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          done(err instanceof Error ? err : new Error("Luftfoto kunne ikke hentes"), img);
        });
      return img;
    },
  });
  const layer = new (Layer as unknown as new (url: string, o: L.TileLayerOptions) => L.TileLayer)(
    "",
    options,
  );
  layer.on("tileunload", (e) => (e.tile as AbortableTile)._abort?.abort());
  return layer;
}
