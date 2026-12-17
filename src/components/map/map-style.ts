import type { StyleSpecification } from "maplibre-gl";

/**
 * Dark Raves.be map style on OpenFreeMap's free vector tiles (OpenMapTiles
 * schema, no API key, no usage limits). Buildings are extruded in 3D; the
 * buildings that house a club are drawn on top in lime by the map component.
 */
export const OPENFREEMAP = "https://tiles.openfreemap.org/planet";

const C = {
  bg: "#0b0b0f",
  land: "#0e0e13",
  park: "#10150f",
  water: "#0f1420",
  waterLine: "#1a2233",
  road: "#262631",
  roadMajor: "#33333f",
  roadMotorway: "#3d3d4a",
  rail: "#22222b",
  building: "#1c1c25",
  buildingTop: "#24242f",
  label: "#a1a1aa",
  labelDim: "#6e6e7a",
  halo: "#0b0b0f",
};

const nameNl = ["coalesce", ["get", "name:nl"], ["get", "name"]] as unknown as string;

export const MAP_STYLE: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    openmaptiles: { type: "vector", url: OPENFREEMAP, attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>' },
  },
  layers: [
    { id: "background", type: "background", paint: { "background-color": C.bg } },
    {
      id: "landcover-green",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landcover",
      filter: ["in", ["get", "class"], ["literal", ["grass", "wood", "farmland"]]],
      paint: { "fill-color": C.park, "fill-opacity": 0.6 },
    },
    {
      id: "park",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "park",
      paint: { "fill-color": C.park },
    },
    {
      id: "landuse-city",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "landuse",
      filter: ["in", ["get", "class"], ["literal", ["residential", "commercial", "industrial", "retail"]]],
      paint: { "fill-color": C.land, "fill-opacity": 0.8 },
    },
    { id: "water", type: "fill", source: "openmaptiles", "source-layer": "water", paint: { "fill-color": C.water } },
    {
      id: "waterway",
      type: "line",
      source: "openmaptiles",
      "source-layer": "waterway",
      paint: { "line-color": C.waterLine, "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.5, 15, 3] },
    },
    {
      id: "boundary-country",
      type: "line",
      source: "openmaptiles",
      "source-layer": "boundary",
      filter: ["==", ["get", "admin_level"], 2],
      paint: { "line-color": "#3a3a47", "line-width": 1.2, "line-dasharray": [3, 2] },
    },
    {
      id: "rail",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 12,
      filter: ["==", ["get", "class"], "rail"],
      paint: { "line-color": C.rail, "line-width": 1.5, "line-dasharray": [2, 2] },
    },
    {
      id: "road-minor",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 12,
      filter: ["in", ["get", "class"], ["literal", ["minor", "service", "track", "path", "pedestrian"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": C.road, "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 12, 0.5, 18, 10] },
    },
    {
      id: "road-major",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 8,
      filter: ["in", ["get", "class"], ["literal", ["primary", "secondary", "tertiary", "trunk"]]],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": C.roadMajor, "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 8, 0.5, 18, 16] },
    },
    {
      id: "road-motorway",
      type: "line",
      source: "openmaptiles",
      "source-layer": "transportation",
      minzoom: 6,
      filter: ["==", ["get", "class"], "motorway"],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": C.roadMotorway, "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 6, 0.6, 18, 18] },
    },
    // Flat, invisible footprints: used to find the building under a club.
    {
      id: "building-footprint",
      type: "fill",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 13,
      paint: { "fill-color": C.building, "fill-opacity": 0 },
    },
    {
      id: "building-3d",
      type: "fill-extrusion",
      source: "openmaptiles",
      "source-layer": "building",
      minzoom: 13,
      paint: {
        "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 6], 0, C.building, 40, C.buildingTop],
        "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 13, 0, 14.5, ["coalesce", ["get", "render_height"], 6]],
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
        "fill-extrusion-opacity": 0.92,
      },
    },
    {
      id: "road-label",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "transportation_name",
      minzoom: 14,
      layout: {
        "symbol-placement": "line",
        "text-field": nameNl,
        "text-font": ["Noto Sans Regular"],
        "text-size": 11,
      },
      paint: { "text-color": C.labelDim, "text-halo-color": C.halo, "text-halo-width": 1.2 },
    },
    {
      id: "place-label",
      type: "symbol",
      source: "openmaptiles",
      "source-layer": "place",
      filter: ["in", ["get", "class"], ["literal", ["city", "town", "suburb", "neighbourhood"]]],
      layout: {
        "text-field": nameNl,
        "text-font": ["Noto Sans Bold"],
        "text-size": ["match", ["get", "class"], "city", 15, "town", 12, 11],
        "text-transform": "uppercase",
        "text-letter-spacing": 0.12,
      },
      paint: { "text-color": C.label, "text-halo-color": C.halo, "text-halo-width": 1.5 },
    },
  ],
};
