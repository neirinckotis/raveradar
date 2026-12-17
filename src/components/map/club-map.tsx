"use client";

import { useEffect, useRef } from "react";
import type { LayerGroup, Map as LMap, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";
import { BELGIUM_CENTER } from "@/lib/geo";
import { isRoundLogo } from "@/lib/logo";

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
  exact: boolean;
  /** Number of upcoming events: drives the size of the glow under the pin. */
  count?: number;
};


function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function pinHtml(p: ClubPin) {
  // A background image, not an <img>: Leaflet's own CSS forces marker images to their natural size.
  const disc = p.logoUrl
    ? `<span class="rr-club-pin__logo${isRoundLogo(p.logoUrl) ? " is-round" : ""}" style="background-image:url('${encodeURI(p.logoUrl).replace(/'/g, "%27")}')"></span>`
    : `<span>${escapeHtml(p.initials)}</span>`;
  const label = `<span class="rr-club-pin__label"><b>${escapeHtml(p.name)}</b>${p.chip ? `<i>${escapeHtml(p.chip)}</i>` : ""}</span>`;
  return `<span class="rr-club-pin__disc">${disc}</span>${label}`;
}

/** Soft lime glow under a club: bigger when more is going on. */
function heatSize(p: ClubPin) {
  return Math.min(70 + (p.count ?? 1) * 16, 200);
}

/**
 * Light 2D map: Leaflet (40 kB) with CARTO's free image tiles (OpenStreetMap data),
 * tinted in CSS, with playful bubble pins and glows. Free, no key, quick on a phone.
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
  const map = useRef<LMap | null>(null);
  const L = useRef<typeof import("leaflet") | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const meMarker = useRef<Marker | null>(null);
  /** Pins that already popped in, so re-drawing on a click doesn't replay the animation. */
  const shown = useRef(new Set<string>());
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  // ---- create the map once ----
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((mod) => {
      const leaflet = (mod.default ?? mod) as typeof import("leaflet");
      if (cancelled || !el.current || map.current) return;
      L.current = leaflet;
      const m = leaflet.map(el.current, {
        center: [BELGIUM_CENTER.lat, BELGIUM_CENTER.lng],
        zoom: 8,
        minZoom: 7,
        maxZoom: 18,
        zoomControl: false,
        maxBounds: [
          [48.9, 1.8],
          [52.2, 7.0],
        ],
        scrollWheelZoom: interactiveList,
        // Smooth, game-like zooming.
        zoomSnap: 0.25,
        zoomDelta: 0.5,
        wheelPxPerZoomLevel: 90,
        wheelDebounceTime: 20,
      });
      m.attributionControl.setPrefix(false);
      leaflet.control.zoom({ position: "topright", zoomInTitle: "Inzoomen", zoomOutTitle: "Uitzoomen" }).addTo(m);
      // CARTO's free basemap (OpenStreetMap data): a clean dark base without labels,
      // tinted in CSS, with the street and city names as a separate layer on top.
      const attribution =
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
      leaflet
        .tileLayer("https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png", {
          subdomains: "abcd",
          maxZoom: 19,
          attribution,
          className: "rr-tiles",
          keepBuffer: 4,
        })
        .addTo(m);
      m.createPane("rr-labels");
      const labels = m.getPane("rr-labels");
      if (labels) {
        labels.style.zIndex = "450";
        labels.style.pointerEvents = "none";
      }
      leaflet
        .tileLayer("https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}{r}.png", {
          subdomains: "abcd",
          maxZoom: 19,
          pane: "rr-labels",
          className: "rr-labels",
          keepBuffer: 4,
        })
        .addTo(m);
      m.on("click", () => interactiveList && onSelectRef.current(null));
      // Zoomed out: only the round pins, no date chips (they would overlap).
      const setFar = () => {
        if (el.current) el.current.dataset.far = String(m.getZoom() < 11);
      };
      m.on("zoomend", setFar);
      setFar();
      layer.current = leaflet.layerGroup().addTo(m);
      map.current = m;
      el.current.dispatchEvent(new Event("rr-ready"));
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- pins ----
  useEffect(() => {
    const draw = () => {
      const leaflet = L.current;
      if (!leaflet || !map.current || !layer.current) return;
      layer.current.clearLayers();
      for (const p of pins) {
        if (p.count) {
          const size = heatSize(p);
          leaflet
            .marker([p.lat, p.lng], {
              icon: leaflet.divIcon({ className: "", iconSize: [0, 0], html: `<span class="rr-heat" data-tonight="${p.tonight}" style="--s:${size}px"></span>` }),
              interactive: false,
              keyboard: false,
              zIndexOffset: -1000,
            })
            .addTo(layer.current);
        }
      }
      pins.forEach((p, i) => {
        const icon = leaflet.divIcon({
          className: "",
          iconSize: [0, 0],
          html: `<button type="button" class="rr-club-pin" data-selected="${p.key === selected}" data-tonight="${p.tonight}" data-approx="${p.approximate}" data-pop="${!shown.current.has(p.key)}" style="--i:${i}" aria-label="${escapeHtml(
            `${p.name}${p.chip ? `, ${p.chip}` : ""}`,
          )}">${pinHtml(p)}</button>`,
        });
        leaflet
          .marker([p.lat, p.lng], { icon, keyboard: false, zIndexOffset: p.key === selected ? 1000 : p.tonight ? 500 : 0 })
          .on("click", (ev) => {
            leaflet.DomEvent.stopPropagation(ev);
            onSelectRef.current(p.key);
          })
          .addTo(layer.current!);
        shown.current.add(p.key);
      });
    };
    draw();
    const node = el.current;
    node?.addEventListener("rr-ready", draw);
    return () => node?.removeEventListener("rr-ready", draw);
  }, [pins, selected]);

  // ---- camera: fit all pins when the set changes (sorted: re-ordering must not move it) ----
  const pinKeys = pins.map((p) => p.key).sort().join("|");
  useEffect(() => {
    const fit = () => {
      const m = map.current;
      const leaflet = L.current;
      if (!m || !leaflet) return;
      if (pins.length === 0) m.setView([BELGIUM_CENTER.lat, BELGIUM_CENTER.lng], 8);
      else if (pins.length === 1) m.setView([pins[0].lat, pins[0].lng], 15);
      else m.fitBounds(leaflet.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [60, 60], maxZoom: 15 });
    };
    fit();
    const node = el.current;
    node?.addEventListener("rr-ready", fit);
    return () => node?.removeEventListener("rr-ready", fit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinKeys]);

  // ---- camera: go to the selected club ----
  useEffect(() => {
    const m = map.current;
    const p = pins.find((x) => x.key === selected);
    if (!m || !p) return;
    m.flyTo([p.lat, p.lng], Math.max(m.getZoom(), 15), { duration: 0.9, easeLinearity: 0.2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  // ---- "Dichtbij mij": a dot for the visitor, and show the nearest clubs ----
  useEffect(() => {
    const show = () => {
      const m = map.current;
      const leaflet = L.current;
      if (!m || !leaflet) return;
      meMarker.current?.remove();
      meMarker.current = null;
      if (!me) return;
      meMarker.current = leaflet
        .marker([me.lat, me.lng], { icon: leaflet.divIcon({ className: "", iconSize: [0, 0], html: '<span class="rr-me" aria-label="Jouw locatie"></span>' }), zIndexOffset: 2000 })
        .addTo(m);
      const near = [...pins].sort((a, b) => Math.hypot(a.lat - me.lat, a.lng - me.lng) - Math.hypot(b.lat - me.lat, b.lng - me.lng)).slice(0, 3);
      m.fitBounds(leaflet.latLngBounds([[me.lat, me.lng], ...near.map((p) => [p.lat, p.lng] as [number, number])]), { padding: [70, 70], maxZoom: 15 });
    };
    show();
    const node = el.current;
    node?.addEventListener("rr-ready", show);
    return () => node?.removeEventListener("rr-ready", show);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  return <div ref={el} className="rr-map h-full w-full" role="region" aria-label="Kaart met clubs en events" />;
}
