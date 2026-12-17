"use client";

import { useEffect, useRef } from "react";
import type { GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { BELGIUM_CENTER } from "@/lib/geo";
import { MAP_STYLE } from "./map-style";

export type ClubPin = {
  key: string;
  lat: number;
  lng: number;
  name: string;
  initials: string;
  logoUrl?: string;
  /** Small chip under the pin, e.g. "Vanavond 23:00" or "Vr 18 dec". */
  chip?: string;
  tonight: boolean;
  approximate: boolean;
  /** Geocoded position: only then do we light up the building it is in. */
  exact: boolean;
};

const LIME = "#b7ff35";

/**
 * 3D map (MapLibre GL + OpenFreeMap, free and keyless). Every club is a round
 * pin; the building it sits in lights up in lime.
 */
export function ClubMap({
  pins,
  selected,
  onSelect,
  me,
  interactiveList = true,
}: {
  pins: ClubPin[];
  selected: string | null;
  onSelect: (key: string | null) => void;
  /** The visitor's position ("Dichtbij mij"). */
  me?: { lat: number; lng: number } | null;
  /** On a club page there is one pin and nothing to deselect. */
  interactiveList?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const markers = useRef(new Map<string, { marker: Marker; node: HTMLButtonElement }>());
  const ready = useRef(false);
  const pinsRef = useRef(pins);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
    pinsRef.current = pins;
  });

  // ---- create the map once ----
  useEffect(() => {
    let cancelled = false;
    let lib: typeof import("maplibre-gl");
    import("maplibre-gl").then((mod) => {
      lib = (mod.default ?? mod) as typeof import("maplibre-gl");
      if (cancelled || !el.current) return;
      const m = new lib.Map({
        container: el.current,
        style: MAP_STYLE,
        center: [BELGIUM_CENTER.lng, BELGIUM_CENTER.lat],
        zoom: 7.3,
        pitch: 45,
        bearing: -12,
        maxPitch: 70,
        minZoom: 6.5,
        maxBounds: [
          [1.5, 48.8],
          [7.3, 52.3],
        ],
        attributionControl: { compact: true },
        cooperativeGestures: false,
      });
      m.addControl(new lib.NavigationControl({ visualizePitch: true }), "top-right");
      m.on("load", () => {
        // The club buildings themselves, in lime, drawn over the grey ones.
        m.addSource("club-buildings", { type: "geojson", data: emptyFc() });
        m.addLayer({
          id: "club-buildings-3d",
          type: "fill-extrusion",
          source: "club-buildings",
          paint: {
            "fill-extrusion-color": [
              "case",
              ["boolean", ["get", "selected"], false],
              "#ffffff",
              LIME,
            ],
            "fill-extrusion-height": ["+", ["coalesce", ["get", "h"], 8], 0.6],
            "fill-extrusion-base": ["coalesce", ["get", "b"], 0],
            "fill-extrusion-opacity": 0.95,
          },
        });
        ready.current = true;
        el.current?.dispatchEvent(new Event("rr-ready"));
      });
      // Zoomed out: only the round pins, no date chips (they would overlap).
      const setFar = () => {
        if (el.current) el.current.dataset.far = String(m.getZoom() < 10.5);
      };
      m.on("zoom", setFar);
      setFar();
      // Find club buildings whenever new tiles are on screen.
      m.on("idle", () => highlightBuildings(m));
      m.on("click", (e) => {
        if (!interactiveList || (e.originalEvent.target as HTMLElement).closest(".rr-club-pin")) return;
        onSelectRef.current(null);
      });
      map.current = m;
    });
    const all = markers.current;
    return () => {
      cancelled = true;
      all.clear();
      map.current?.remove();
      map.current = null;
      ready.current = false;
    };
  }, []);

  function highlightBuildings(m: MlMap) {
    if (!ready.current || m.getZoom() < 13.5) return setBuildings(m, []);
    const features: GeoJSON.Feature[] = [];
    for (const p of pinsRef.current) {
      // Only geocoded clubs, and only the building that really contains the club:
      // better no highlight than a neighbour in lime.
      if (!p.exact) continue;
      const pt = m.project([p.lng, p.lat]);
      const box: [[number, number], [number, number]] = [
        [pt.x - 2, pt.y - 2],
        [pt.x + 2, pt.y + 2],
      ];
      const hits = m.queryRenderedFeatures(box, { layers: ["building-footprint"] });
      const hit = hits.find((f) => contains(f.geometry, [p.lng, p.lat]));
      if (!hit) continue;
      features.push({
        type: "Feature",
        geometry: hit.geometry,
        properties: { h: hit.properties.render_height, b: hit.properties.render_min_height, key: p.key, selected: false },
      });
    }
    setBuildings(m, features);
  }

  function setBuildings(m: MlMap, features: GeoJSON.Feature[]) {
    const src = m.getSource("club-buildings") as GeoJSONSource | undefined;
    if (!src) return;
    const sel = selectedRef.current;
    src.setData({ type: "FeatureCollection", features: features.map((f) => ({ ...f, properties: { ...f.properties, selected: f.properties?.key === sel } })) });
  }

  const selectedRef = useRef(selected);
  useEffect(() => {
    selectedRef.current = selected;
  });

  // ---- pins ----
  useEffect(() => {
    const draw = async () => {
      const m = map.current;
      if (!m || !ready.current) return;
      const lib = (await import("maplibre-gl")).default;
      const keep = new Set(pins.map((p) => p.key));
      for (const [key, { marker }] of markers.current) {
        if (!keep.has(key)) {
          marker.remove();
          markers.current.delete(key);
        }
      }
      for (const p of pins) {
        let entry = markers.current.get(p.key);
        if (!entry) {
          const node = document.createElement("button");
          node.type = "button";
          node.className = "rr-club-pin";
          node.addEventListener("click", (ev) => {
            ev.stopPropagation();
            onSelectRef.current(p.key);
          });
          const marker = new lib.Marker({ element: node, anchor: "top", offset: [0, -22] }).setLngLat([p.lng, p.lat]).addTo(m);
          entry = { marker, node };
          markers.current.set(p.key, entry);
        }
        entry.marker.setLngLat([p.lng, p.lat]);
        entry.node.setAttribute("aria-label", `${p.name}${p.chip ? `, ${p.chip}` : ""}`);
        entry.node.dataset.selected = String(p.key === selected);
        entry.node.dataset.tonight = String(p.tonight);
        entry.node.dataset.approx = String(p.approximate);
        entry.node.innerHTML = `<span class="rr-club-pin__disc">${
          p.logoUrl ? `<img src="${encodeURI(p.logoUrl)}" alt="" />` : `<span>${escapeHtml(p.initials)}</span>`
        }</span>${p.chip ? `<span class="rr-club-pin__chip">${escapeHtml(p.chip)}</span>` : ""}`;
        entry.node.style.zIndex = p.key === selected ? "3" : p.tonight ? "2" : "1";
      }
      highlightBuildings(m);
    };
    draw();
    const node = el.current;
    node?.addEventListener("rr-ready", draw);
    return () => node?.removeEventListener("rr-ready", draw);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pins, selected]);

  // ---- camera: fit all pins when the set changes ----
  // Sorted: re-ordering the list (e.g. by distance) must not move the camera.
  const pinKeys = pins.map((p) => p.key).sort().join("|");
  useEffect(() => {
    const fit = async () => {
      const m = map.current;
      if (!m || !ready.current) return;
      const lib = (await import("maplibre-gl")).default;
      if (pins.length === 0) return m.easeTo({ center: [BELGIUM_CENTER.lng, BELGIUM_CENTER.lat], zoom: 7.3, pitch: 45 });
      if (pins.length === 1) return m.flyTo({ center: [pins[0].lng, pins[0].lat], zoom: 16, pitch: 55 });
      const b = new lib.LngLatBounds();
      for (const p of pins) b.extend([p.lng, p.lat]);
      m.fitBounds(b, { padding: { top: 80, bottom: 60, left: 60, right: 60 }, maxZoom: 15.5, pitch: 45, bearing: -12, duration: 900 });
    };
    fit();
    const node = el.current;
    node?.addEventListener("rr-ready", fit);
    return () => node?.removeEventListener("rr-ready", fit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinKeys]);

  // ---- "Dichtbij mij": a dot for the visitor, and show the nearest clubs ----
  const meMarker = useRef<Marker | null>(null);
  useEffect(() => {
    const show = async () => {
      const m = map.current;
      if (!m || !ready.current) return;
      meMarker.current?.remove();
      meMarker.current = null;
      if (!me) return;
      const lib = (await import("maplibre-gl")).default;
      const dot = document.createElement("span");
      dot.className = "rr-me";
      dot.setAttribute("aria-label", "Jouw locatie");
      meMarker.current = new lib.Marker({ element: dot }).setLngLat([me.lng, me.lat]).addTo(m);
      const near = [...pinsRef.current]
        .sort((a, b) => Math.hypot(a.lat - me.lat, a.lng - me.lng) - Math.hypot(b.lat - me.lat, b.lng - me.lng))
        .slice(0, 3);
      const b = new lib.LngLatBounds([me.lng, me.lat], [me.lng, me.lat]);
      for (const p of near) b.extend([p.lng, p.lat]);
      m.fitBounds(b, { padding: 90, maxZoom: 15.5, pitch: 50, duration: 1200 });
    };
    show();
    const node = el.current;
    node?.addEventListener("rr-ready", show);
    return () => node?.removeEventListener("rr-ready", show);
  }, [me]);

  // ---- camera: fly to the selected club ----
  useEffect(() => {
    const m = map.current;
    const p = pins.find((x) => x.key === selected);
    if (!m || !ready.current || !p) return;
    m.flyTo({ center: [p.lng, p.lat], zoom: Math.max(m.getZoom(), 16.2), pitch: 58, bearing: -20, duration: 1200, essential: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  return <div ref={el} className="rr-map h-full w-full" role="region" aria-label="Kaart met clubs en events" />;
}

function emptyFc(): GeoJSON.FeatureCollection {
  return { type: "FeatureCollection", features: [] };
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function contains(g: GeoJSON.Geometry, pt: [number, number]) {
  if (g.type === "Polygon") return pointInPolygon(pt, g.coordinates);
  if (g.type === "MultiPolygon") return g.coordinates.some((poly) => pointInPolygon(pt, poly));
  return false;
}

/** Ray casting on the outer ring. */
function pointInPolygon([x, y]: [number, number], rings: number[][][]) {
  const ring = rings[0];
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
