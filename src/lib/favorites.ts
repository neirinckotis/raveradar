"use client";

import { createIdStore } from "./id-store";

/** Saved events (event slugs): on this device, or in the account when logged in. */
const favorites = createIdStore("ravesbe:saved", { table: "favorites", fk: "event_id", target: "events" });
export const toggleFavorite = favorites.toggle;
export const useFavoriteIds = favorites.useIds;
export const useIsFavorite = favorites.useHas;
export const connectFavorites = favorites.connect;
