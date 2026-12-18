"use client";

import { useEffect, useRef } from "react";
import type { GeoJSONSource, LngLatBoundsLike, Map as MLMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { BELGIUM_CENTER } from "@/lib/geo";
import { isRoundLogo } from "@/lib/logo";
import { MAP_STYLE } from "./map-style";
import type { RegionKey } from "@/lib/regions";

export type ClubPin = {
  key: string;
  lat: number;
  lng: number;
  name: string;
  initials: string;
  logoUrl?: string;
  /** Short line under the name, e.g. "Vanavond 23:00" or "Vr 18 dec". */
  chip?: string;
  tonight: boolean;
  approximate: boolean;
  exact: boolean;
  count?: number;
};

type View = { bounds: LngLatBoundsLike | null; minZoom: number; center: [number, number]; zoom: number };
/**
 * What the map may show per country choice. België: Belgium plus a little margin, so you can't pan
 * off into empty Europe. Nederland the same for the Netherlands. Rest van de wereld: free.
 */
const VIEWS: Record<RegionKey, View> = {
  belgie: { bounds: [[1.6, 49.0], [7.2, 52.0]], minZoom: 6.5, center: [BELGIUM_CENTER.lng, BELGIUM_CENTER.lat], zoom: 7.4 },
  nederland: { bounds: [[2.4, 50.3], [8.2, 54.0]], minZoom: 6.2, center: [5.3, 52.15], zoom: 6.8 },
  wereld: { bounds: null, minZoom: 1.5, center: [9, 48.5], zoom: 3.6 },
};
const inBelgium = (p: { lat: number; lng: number }) => p.lng > 1.6 && p.lng < 7.2 && p.lat > 49 && p.lat < 52;
/** Below this zoom only the round markers are shown, without name labels. */
const LABEL_ZOOM = 11;

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function boundsOf(pins: ClubPin[]): [[number, number], [number, number]] {
  let w = 180, s = 90, e = -180, n = -90;
  for (const p of pins) {
    w = Math.min(w, p.lng);
    e = Math.max(e, p.lng);
    s = Math.min(s, p.lat);
    n = Math.max(n, p.lat);
  }
  return [
    [w, s],
    [e, n],
  ];
}

function pinElement(p: ClubPin, onClick: () => void) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "rr-pin";
  el.dataset.key = p.key;
  el.dataset.tonight = String(p.tonight);
  el.dataset.approx = String(p.approximate);
  el.setAttribute("aria-label", `${p.name}${p.chip ? `, ${p.chip}` : ""}`);
  // The logo is a CSS background so it always fills the circle the same way.
  const disc = p.logoUrl
    ? `<span class="rr-pin__logo${isRoundLogo(p.logoUrl) ? " is-round" : ""}" style="background-image:url('${encodeURI(p.logoUrl).replace(/'/g, "%27")}')"></span>`
    : `<span class="rr-pin__initials">${escapeHtml(p.initials)}</span>`;
  el.innerHTML =
    `<span class="rr-pin__disc">${disc}</span>` +
    (p.tonight ? '<span class="rr-pin__live" title="Vanavond"></span>' : "") +
    `<span class="rr-pin__label"><b>${escapeHtml(p.name)}</b>${p.chip ? `<i>${escapeHtml(p.chip)}</i>` : ""}</span>`;
  el.addEventListener("click", (ev) => {
    ev.stopPropagation();
    onClick();
  });
  return el;
}

function clusterElement(count: number, logos: string[], onClick: () => void) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "rr-cluster";
  el.setAttribute("aria-label", `${count} clubs, inzoomen`);
  el.innerHTML =
    `<span class="rr-cluster__logos">${logos
      .slice(0, 3)
      .map((u) => `<span style="background-image:url('${encodeURI(u).replace(/'/g, "%27")}')"></span>`)
      .join("")}</span><span class="rr-cluster__count">${count}</span>`;
  el.addEventListener("click", (ev) => {
    ev.stopPropagation();
    onClick();
  });
  return el;
}

/**
 * The club map: MapLibre GL (WebGL) on free OpenFreeMap vector tiles with our own
 * small dark style. Vector tiles are drawn on the GPU and scale smoothly between
 * zoom levels, so zooming never waits for new images. Clubs are HTML markers
 * (real logos), grouped into clusters by the map itself when they are close.
 *
 * React only passes data in; the map keeps its own markers and is never
 * re-created, and selecting a club just flips an attribute on its marker.
 */
export function ClubMap({
  pins,
  selected,
  onSelect,
  me,
  interactiveList = true,
  region,
}: {
  pins: ClubPin[];
  selected: string | null;
  onSelect: (key: string | null) => void;
  /** The visitor's position ("Dichtbij mij"). */
  me?: { lat: number; lng: number } | null;
  /** On a club page there is one pin and nothing to deselect. */
  interactiveList?: boolean;
  /** Which part of the world the map may show. Default: Belgium, or anywhere for a pin abroad (club page). */
  region?: RegionKey;
}) {
  const view = VIEWS[region ?? (pins.every(inBelgium) ? "belgie" : "wereld")];
  const viewRef = useRef(view);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const meMarker = useRef<Marker | null>(null);
  const pinsRef = useRef(pins);
  const selectedRef = useRef(selected);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
    selectedRef.current = selected;
  });

  // ---- create the map once ----
  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    import("maplibre-gl").then((mod) => {
      const ml = (mod.default ?? mod) as typeof import("maplibre-gl");
      if (cancelled || !el.current || map.current) return;
      lib.current = ml;
      const start = pinsRef.current;
      const m = new ml.Map({
        container: el.current,
        style: MAP_STYLE,
        ...(start.length > 1
          ? { bounds: boundsOf(start), fitBoundsOptions: { padding: 70, maxZoom: 14 } }
          : { center: start[0] ? [start[0].lng, start[0].lat] : viewRef.current.center, zoom: start[0] ? 14.5 : viewRef.current.zoom }),
        minZoom: viewRef.current.minZoom,
        maxZoom: 18,
        ...(viewRef.current.bounds ? { maxBounds: viewRef.current.bounds } : {}),
        renderWorldCopies: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        scrollZoom: interactiveList,
        cooperativeGestures: false,
        attributionControl: { compact: true },
        fadeDuration: 150,
      });
      m.touchZoomRotate.disableRotation();
      m.keyboard.disableRotation();
      m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      m.on("click", () => interactiveList && onSelectRef.current(null));

      const setFar = () => {
        if (el.current) el.current.dataset.far = String(m.getZoom() < LABEL_ZOOM);
      };
      m.on("zoomend", setFar);
      setFar();

      m.on("load", () => {
        // Keep the credits folded into the (i) button so they don't cover the map.
        el.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
        m.addSource("clubs", { type: "geojson", data: toGeoJSON(pinsRef.current), cluster: true, clusterRadius: 46, clusterMaxZoom: 13 });
        // Invisible layer: makes the map load the source; the markers draw the clubs.
        m.addLayer({ id: "clubs-hit", type: "circle", source: "clubs", paint: { "circle-radius": 0, "circle-opacity": 0 } });
        // Keep markers in sync with clusters; only cheap work while the map moves.
        m.on("render", () => {
          if (m.isSourceLoaded("clubs")) syncMarkers();
        });
        syncMarkers();
      });
      map.current = m;
      ro = new ResizeObserver(() => m.resize());
      ro.observe(el.current);
    });

    function syncMarkers() {
      const m = map.current;
      const ml = lib.current;
      if (!m || !ml) return;
      const byKey = new Map(pinsRef.current.map((p) => [p.key, p]));
      const seen = new Set<string>();
      for (const f of m.querySourceFeatures("clubs")) {
        const props = f.properties as { cluster?: boolean; cluster_id?: number; point_count?: number; key?: string; logos?: string };
        const id = props.cluster ? `cluster-${props.cluster_id}` : props.key!;
        if (seen.has(id)) continue;
        seen.add(id);
        if (markers.current.has(id)) continue;
        const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates;
        let node: HTMLElement;
        if (props.cluster) {
          const clusterId = props.cluster_id!;
          node = clusterElement(props.point_count ?? 0, [], () => {
            (m.getSource("clubs") as GeoJSONSource).getClusterExpansionZoom(clusterId).then((z) => m.easeTo({ center: [lng, lat], zoom: z + 0.5, duration: 450 }));
          });
          // Show the logos of the first clubs inside the cluster.
          (m.getSource("clubs") as GeoJSONSource).getClusterLeaves(clusterId, 3, 0).then((leaves) => {
            const logos = leaves.map((l) => byKey.get(l.properties?.key)?.logoUrl).filter(Boolean) as string[];
            const holder = node.querySelector(".rr-cluster__logos");
            if (holder) holder.innerHTML = logos.map((u) => `<span style="background-image:url('${encodeURI(u).replace(/'/g, "%27")}')"></span>`).join("");
          });
        } else {
          const p = byKey.get(id);
          if (!p) continue;
          node = pinElement(p, () => onSelectRef.current(p.key));
          node.dataset.selected = String(p.key === selectedRef.current);
        }
        const mk = new ml.Marker({ element: node, anchor: props.cluster ? "center" : "top", offset: props.cluster ? [0, 0] : [0, -24] }).setLngLat([lng, lat]).addTo(m);
        if (!props.cluster && id === selectedRef.current) mk.getElement().style.zIndex = "3";
        markers.current.set(id, mk);
      }
      for (const [id, mk] of markers.current) {
        if (!seen.has(id)) {
          mk.remove();
          markers.current.delete(id);
        }
      }
    }

    const all = markers.current;
    return () => {
      cancelled = true;
      ro?.disconnect();
      for (const mk of all.values()) mk.remove();
      all.clear();
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- new data (filters changed): swap the source data, rebuild markers, fit ----
  const pinKeys = pins.map((p) => `${p.key}:${p.chip ?? ""}:${p.tonight}`).sort().join("|");
  // ---- another country chosen: other limits (before the pins below move the view) ----
  useEffect(() => {
    viewRef.current = view;
    const m = map.current;
    if (!m) return;
    m.setMaxBounds(null);
    m.setMinZoom(view.minZoom);
    if (view.bounds) m.setMaxBounds(view.bounds);
  }, [view]);

  useEffect(() => {
    pinsRef.current = pins;
    const m = map.current;
    if (!m) return;
    const src = m.getSource("clubs") as GeoJSONSource | undefined;
    if (!src) return;
    for (const mk of markers.current.values()) mk.remove();
    markers.current.clear();
    src.setData(toGeoJSON(pins));
    if (pins.length === 0) m.easeTo({ center: viewRef.current.center, zoom: viewRef.current.zoom, duration: 500 });
    else if (pins.length === 1) m.easeTo({ center: [pins[0].lng, pins[0].lat], zoom: 14.5, duration: 500 });
    else m.fitBounds(boundsOf(pins), { padding: 70, maxZoom: 14, duration: 500 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinKeys]);

  // ---- selection: flip attributes on existing markers, then glide there ----
  useEffect(() => {
    for (const [id, mk] of markers.current) {
      const node = mk.getElement();
      if (!node.classList.contains("rr-pin")) continue;
      node.dataset.selected = String(id === selected);
      node.style.zIndex = id === selected ? "3" : "";
    }
    const m = map.current;
    const p = pins.find((x) => x.key === selected);
    if (!m || !p) return;
    m.flyTo({ center: [p.lng, p.lat], zoom: Math.max(m.getZoom(), 15), speed: 1.6, curve: 1.3, essential: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  // ---- "Dichtbij mij": a dot for the visitor, and show the nearest clubs ----
  useEffect(() => {
    const show = () => {
      const m = map.current;
      const ml = lib.current;
      if (!m || !ml) return;
      meMarker.current?.remove();
      meMarker.current = null;
      if (!me) return;
      const dot = document.createElement("span");
      dot.className = "rr-me";
      dot.setAttribute("aria-label", "Jouw locatie");
      meMarker.current = new ml.Marker({ element: dot }).setLngLat([me.lng, me.lat]).addTo(m);
      const near = [...pinsRef.current].sort((a, b) => Math.hypot(a.lat - me.lat, a.lng - me.lng) - Math.hypot(b.lat - me.lat, b.lng - me.lng)).slice(0, 3);
      m.fitBounds(boundsOf([{ lat: me.lat, lng: me.lng } as ClubPin, ...near]), { padding: 80, maxZoom: 15, duration: 600 });
    };
    if (map.current?.loaded()) show();
    else {
      const t = setInterval(() => {
        if (map.current) {
          clearInterval(t);
          show();
        }
      }, 100);
      return () => clearInterval(t);
    }
  }, [me]);

  return <div ref={el} className="rr-map h-full w-full" role="region" aria-label="Kaart met clubs en events" />;
}

function toGeoJSON(pins: ClubPin[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: pins.map((p) => ({ type: "Feature", geometry: { type: "Point", coordinates: [p.lng, p.lat] }, properties: { key: p.key } })),
  };
}
