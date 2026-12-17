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
export function eventPoint(e: Pick<EventSummary, "lat" | "lng" | "venue" | "city">): EventPoint | null {
  if (e.lat !== undefined && e.lng !== undefined) return { lat: e.lat, lng: e.lng, approximate: false, exact: true };
  const venue = KNOWN_VENUES[norm(e.venue)];
  if (venue) return { ...venue, approximate: false, exact: false };
  const city = CITY_CENTERS[norm(e.city)];
  return city ? { ...city, approximate: true, exact: false } : null;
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
