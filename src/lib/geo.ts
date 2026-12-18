import type { EventSummary } from "./events/types";

export type LatLng = { lat: number; lng: number };

/**
 * Rough positions of venues the importer knows, used until the nightly
 * geocoder has stored exact coordinates in the database (those always win).
 */
const KNOWN_VENUES: Record<string, LatLng> = {
  fuse: { lat: 50.8366, lng: 4.346 },
  "club vaag": { lat: 51.2289, lng: 4.4023 },
  vaag: { lat: 51.2289, lng: 4.4023 },
  "kompass klub": { lat: 51.0228, lng: 3.7085 },
  kompass: { lat: 51.0228, lng: 3.7085 },
  carre: { lat: 51.0583, lng: 4.3594 },
  "club carre": { lat: 51.0583, lng: 4.3594 },
  "central station antwerp": { lat: 51.2172, lng: 4.421 },
  recyclart: { lat: 50.8547, lng: 4.3289 },
  ampere: { lat: 51.2148, lng: 4.419 },
  c12: { lat: 50.846, lng: 4.3556 },
  mirano: { lat: 50.8505, lng: 4.3713 },
  "garage klub": { lat: 51.2386, lng: 4.4168 },
  chinastraat: { lat: 51.0712, lng: 3.7331 },
  umi: { lat: 50.8476, lng: 4.353 },
  decadance: { lat: 51.0406, lng: 3.7256 },
  "club wintercircus": { lat: 51.0478, lng: 3.7266 },
  wintercircus: { lat: 51.0478, lng: 3.7266 },
  "ancienne belgique": { lat: 50.847, lng: 4.3493 },
  "afas dome": { lat: 51.2311, lng: 4.4413 },
  sportpaleis: { lat: 51.2311, lng: 4.4413 },
  "lotto arena": { lat: 51.2301, lng: 4.4419 },
  traum: { lat: 51.2262, lng: 4.404 },
  "gare maritime - tour & taxis": { lat: 50.8652, lng: 4.3455 },
  "tour & taxis": { lat: 50.8652, lng: 4.3455 },
};

/** City centres, for venues without known coordinates. */
const CITY_CENTERS: Record<string, LatLng> = {
  antwerpen: { lat: 51.2194, lng: 4.4025 },
  gent: { lat: 51.0543, lng: 3.7174 },
  brussel: { lat: 50.8467, lng: 4.3525 },
  bruxelles: { lat: 50.8467, lng: 4.3525 },
  brussels: { lat: 50.8467, lng: 4.3525 },
  mechelen: { lat: 51.0259, lng: 4.4776 },
  willebroek: { lat: 51.0606, lng: 4.3606 },
  aalst: { lat: 50.9378, lng: 4.0403 },
  brugge: { lat: 51.2093, lng: 3.2247 },
  kortrijk: { lat: 50.8279, lng: 3.2649 },
  oostende: { lat: 51.2154, lng: 2.9287 },
  leuven: { lat: 50.8798, lng: 4.7005 },
  hasselt: { lat: 50.9307, lng: 5.3325 },
  genk: { lat: 50.9653, lng: 5.5001 },
  waver: { lat: 50.7172, lng: 4.6113 },
  charleroi: { lat: 50.4108, lng: 4.4446 },
  bergen: { lat: 50.4542, lng: 3.9567 },
  luik: { lat: 50.6326, lng: 5.5797 },
  namen: { lat: 50.4674, lng: 4.872 },
  aarlen: { lat: 49.6833, lng: 5.8167 },
  "houthalen-helchteren": { lat: 51.0327, lng: 5.3753 },
  "sint-niklaas": { lat: 51.1652, lng: 4.1437 },
  lokeren: { lat: 51.1036, lng: 3.9934 },
  dendermonde: { lat: 51.0284, lng: 4.1012 },
  turnhout: { lat: 51.3227, lng: 4.9447 },
  lier: { lat: 51.1313, lng: 4.5704 },
  boom: { lat: 51.0885, lng: 4.3664 },
  roeselare: { lat: 50.9465, lng: 3.1227 },
  ieper: { lat: 50.8503, lng: 2.8854 },
  "sint-truiden": { lat: 50.8162, lng: 5.1862 },
  tongeren: { lat: 50.7806, lng: 5.4646 },
  "la louviere": { lat: 50.4795, lng: 4.1867 },
  doornik: { lat: 50.6056, lng: 3.3878 },
  tournai: { lat: 50.6056, lng: 3.3878 },
  liege: { lat: 50.6326, lng: 5.5797 },
  namur: { lat: 50.4674, lng: 4.872 },
  mons: { lat: 50.4542, lng: 3.9567 },
  wavre: { lat: 50.7172, lng: 4.6113 },
  "louvain-la-neuve": { lat: 50.6681, lng: 4.6118 },
  antwerp: { lat: 51.2194, lng: 4.4025 },
  ghent: { lat: 51.0543, lng: 3.7174 },
};

/** Last resort: the provincial capital, so an event in a city we don't know yet still gets a pin. */
const PROVINCE_CENTERS: Record<string, LatLng> = {
  antwerpen: { lat: 51.2194, lng: 4.4025 },
  limburg: { lat: 50.9307, lng: 5.3325 },
  "oost-vlaanderen": { lat: 51.0543, lng: 3.7174 },
  "west-vlaanderen": { lat: 51.2093, lng: 3.2247 },
  "vlaams-brabant": { lat: 50.8798, lng: 4.7005 },
  brussel: { lat: 50.8467, lng: 4.3525 },
  "waals-brabant": { lat: 50.7172, lng: 4.6113 },
  henegouwen: { lat: 50.4542, lng: 3.9567 },
  luik: { lat: 50.6326, lng: 5.5797 },
  namen: { lat: 50.4674, lng: 4.872 },
  luxemburg: { lat: 49.6833, lng: 5.8167 },
};

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export type EventPoint = LatLng & {
  /** Only the city is known, not the venue. */
  approximate: boolean;
  /** Geocoded coordinates from the database: precise enough to light up the club's building. */
  exact: boolean;
};

/** Where to put an event on the map, or null when even the city is unknown. */
export function eventPoint(e: Pick<EventSummary, "lat" | "lng" | "venue" | "city"> & { province?: string }): EventPoint | null {
  if (e.lat !== undefined && e.lng !== undefined) return { lat: e.lat, lng: e.lng, approximate: false, exact: true };
  const venue = KNOWN_VENUES[norm(e.venue)];
  if (venue) return { ...venue, approximate: false, exact: false };
  const city = CITY_CENTERS[norm(e.city)];
  if (city) return { ...city, approximate: true, exact: false };
  const province = e.province ? PROVINCE_CENTERS[norm(e.province)] : undefined;
  return province ? { ...province, approximate: true, exact: false } : null;
}

/** Straight-line distance in km. */
export function distanceKm(a: LatLng, b: LatLng) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Directions to a place in Google Maps and Apple Maps (coordinates when known, else the address). */
export function routeLinks(place: { name: string; address: string; lat?: number; lng?: number; exact?: boolean }) {
  const exact = place.exact && place.lat !== undefined && place.lng !== undefined;
  const dest = exact ? `${place.lat},${place.lng}` : `${place.name}, ${place.address}`;
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`,
    apple: exact
      ? `https://maps.apple.com/?daddr=${place.lat},${place.lng}&q=${encodeURIComponent(place.name)}`
      : `https://maps.apple.com/?daddr=${encodeURIComponent(dest)}`,
  };
}

/** The middle of Belgium, for an empty map. */
export const BELGIUM_CENTER: LatLng = { lat: 50.64, lng: 4.67 };
