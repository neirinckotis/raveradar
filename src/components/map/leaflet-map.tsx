"use client";

import { useEffect, useRef } from "react";
import type { Map as LMap, LayerGroup } from "leaflet";
import "leaflet/dist/leaflet.css";
import { BELGIUM_CENTER } from "@/lib/geo";

export type MapPin = {
  key: string;
  lat: number;
  lng: number;
  count: number;
  label: string;
  approximate: boolean;
};

/**
 * Leaflet with free OpenStreetMap tiles (no API key). Leaflet needs `window`,
 * so it is loaded in the browser only. One pin per venue; the number on the
 * pin is how many events take place there.
 */
export function LeafletMap({
  pins,
  selected,
  onSelect,
}: {
  pins: MapPin[];
  selected: string | null;
  onSelect: (key: string | null) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const L = useRef<typeof import("leaflet") | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((mod) => {
      if (cancelled || !el.current || map.current) return;
      const leaflet = mod.default ?? mod;
      L.current = leaflet;
      const m = leaflet.map(el.current, {
        center: [BELGIUM_CENTER.lat, BELGIUM_CENTER.lng],
        zoom: 8,
        minZoom: 7,
        maxZoom: 18,
        zoomControl: false,
        attributionControl: true,
        maxBounds: [
          [48.9, 1.8],
          [52.2, 7.0],
        ],
      });
      leaflet.control.zoom({ position: "topright" }).addTo(m);
      leaflet
        .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          className: "rr-tiles",
        })
        .addTo(m);
      m.on("click", () => onSelectRef.current(null));
      layer.current = leaflet.layerGroup().addTo(m);
      map.current = m;
      // Draw the pins that arrived before Leaflet was loaded.
      el.current.dispatchEvent(new Event("rr-ready"));
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Redraw pins when the filters change.
  useEffect(() => {
    const draw = () => {
      const leaflet = L.current;
      const m = map.current;
      if (!leaflet || !m || !layer.current) return;
      layer.current.clearLayers();
      for (const p of pins) {
        const size = p.count > 9 ? 44 : 38;
        const icon = leaflet.divIcon({
          className: "",
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          html: `<span class="rr-pin${p.key === selected ? " rr-pin--active" : ""}${p.approximate ? " rr-pin--approx" : ""}" style="width:${size}px;height:${size}px">${p.count}</span>`,
        });
        leaflet
          .marker([p.lat, p.lng], { icon, title: p.label, alt: p.label, keyboard: true, riseOnHover: true, zIndexOffset: p.count * 10 })
          .on("click", (ev) => {
            leaflet.DomEvent.stopPropagation(ev);
            onSelectRef.current(p.key);
          })
          .on("keypress", (ev) => {
            const key = (ev.originalEvent as KeyboardEvent).key;
            if (key === "Enter" || key === " ") onSelectRef.current(p.key);
          })
          .addTo(layer.current);
      }
    };
    draw();
    const node = el.current;
    node?.addEventListener("rr-ready", draw);
    return () => node?.removeEventListener("rr-ready", draw);
  }, [pins, selected]);

  // Zoom to the pins whenever the set of venues changes (not on selection).
  const pinKeys = pins.map((p) => p.key).join("|");
  useEffect(() => {
    const fit = () => {
      const m = map.current;
      if (!m || !L.current) return;
      if (pins.length === 0) m.setView([BELGIUM_CENTER.lat, BELGIUM_CENTER.lng], 8);
      else if (pins.length === 1) m.setView([pins[0].lat, pins[0].lng], 14);
      else m.fitBounds(L.current.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [48, 48], maxZoom: 14 });
    };
    fit();
    const node = el.current;
    node?.addEventListener("rr-ready", fit);
    return () => node?.removeEventListener("rr-ready", fit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinKeys]);

  return <div ref={el} className="rr-map absolute inset-0" role="region" aria-label="Kaart met events" />;
}
