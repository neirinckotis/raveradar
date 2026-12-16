"use client";

import { createIdStore } from "./id-store";

const favorites = createIdStore("ravesbe:favorites");
export const toggleFavorite = favorites.toggle;
export const useFavoriteIds = favorites.useIds;
export const useIsFavorite = favorites.useHas;
