import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";

/**
 * Raves.be night map: a hand-made, deliberately small MapLibre style on the free
 * OpenFreeMap vector tiles (OpenStreetMap data, no key). Charcoal land, near-black
 * water, understated roads, quiet labels; lime is kept for the clubs.
 *
 * Few layers, no buildings below zoom 14, no icons/sprite: every frame is cheap,
 * so zooming and panning stay fluid on phones too.
 */
const C = {
  land: "#121216",
  water: "#08080b",
  park: "#14171a",
  urban: "#16161b",
  building: "#1b1b21",
  minor: "#202027",
  major: "#2c2c35",
  motorway: "#3a3a45",
  rail: "#24242b",
  border: "#4a4a55",
  label: "#8a8a96",
  labelStrong: "#d4d4dc",
  halo: "#0b0b0f",
};

const name: ExpressionSpecification = ["coalesce", ["get", "name:nl"], ["get", "name:latin"], ["get", "name"]];
const line = (min: number, max: number): ExpressionSpecification => ["interpolate", ["exponential", 1.5], ["zoom"], 6, min, 18, max];

export const MAP_STYLE: StyleSpecification = {
  version: 8,
  name: "Raves.be nacht",
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    omt: { type: "vector", url: "https://tiles.openfreemap.org/planet", attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' },
  },
  layers: [
    { id: "land", type: "background", paint: { "background-color": C.land } },
    { id: "urban", type: "fill", source: "omt", "source-layer": "landuse", filter: ["match", ["get", "class"], ["residential", "commercial", "industrial", "retail"], true, false], paint: { "fill-color": C.urban } },
    { id: "park", type: "fill", source: "omt", "source-layer": "landcover", minzoom: 9, filter: ["match", ["get", "class"], ["wood", "grass"], true, false], paint: { "fill-color": C.park, "fill-opacity": 0.8 } },
    { id: "water", type: "fill", source: "omt", "source-layer": "water", filter: ["!=", ["get", "brunnel"], "tunnel"], paint: { "fill-color": C.water } },
    { id: "waterway", type: "line", source: "omt", "source-layer": "waterway", minzoom: 9, paint: { "line-color": C.water, "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.6, 16, 3] } },
    { id: "building", type: "fill", source: "omt", "source-layer": "building", minzoom: 14, paint: { "fill-color": C.building, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 14, 0, 15, 1] } },
    {
      id: "road-minor",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      minzoom: 12,
      filter: ["match", ["get", "class"], ["minor", "service", "tertiary"], true, false],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": C.minor, "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 12, 0.5, 18, 10] },
    },
    { id: "rail", type: "line", source: "omt", "source-layer": "transportation", minzoom: 10, filter: ["==", ["get", "class"], "rail"], paint: { "line-color": C.rail, "line-width": 1, "line-dasharray": [3, 3] } },
    {
      id: "road-major",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      minzoom: 8,
      filter: ["match", ["get", "class"], ["primary", "secondary", "trunk"], true, false],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": C.major, "line-width": line(0.4, 14) },
    },
    {
      id: "road-motorway",
      type: "line",
      source: "omt",
      "source-layer": "transportation",
      minzoom: 6,
      filter: ["==", ["get", "class"], "motorway"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": C.motorway, "line-width": line(0.6, 16) },
    },
    { id: "border", type: "line", source: "omt", "source-layer": "boundary", filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], paint: { "line-color": C.border, "line-width": 1, "line-dasharray": [4, 3] } },
    {
      id: "street-name",
      type: "symbol",
      source: "omt",
      "source-layer": "transportation_name",
      minzoom: 15,
      layout: { "symbol-placement": "line", "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": 11, "symbol-spacing": 400 },
      paint: { "text-color": C.label, "text-halo-color": C.halo, "text-halo-width": 1.2 },
    },
    {
      id: "place-small",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      minzoom: 12,
      filter: ["match", ["get", "class"], ["suburb", "quarter", "neighbourhood"], true, false],
      layout: { "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": 11, "text-letter-spacing": 0.08, "text-transform": "uppercase", "text-max-width": 8 },
      paint: { "text-color": C.label, "text-halo-color": C.halo, "text-halo-width": 1.2 },
    },
    {
      id: "place-town",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      minzoom: 9,
      maxzoom: 15,
      filter: ["match", ["get", "class"], ["town", "village"], true, false],
      layout: { "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": ["interpolate", ["linear"], ["zoom"], 9, 10, 13, 13] },
      paint: { "text-color": C.label, "text-halo-color": C.halo, "text-halo-width": 1.2 },
    },
    {
      id: "place-city",
      type: "symbol",
      source: "omt",
      "source-layer": "place",
      maxzoom: 14,
      filter: ["==", ["get", "class"], "city"],
      layout: {
        "text-field": name,
        "text-font": ["Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 6, 11, 12, 17],
        "text-letter-spacing": 0.12,
        "text-transform": "uppercase",
      },
      paint: { "text-color": C.labelStrong, "text-halo-color": C.halo, "text-halo-width": 1.5 },
    },
  ],
};
