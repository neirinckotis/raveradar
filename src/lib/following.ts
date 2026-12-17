"use client";

import { createIdStore } from "./id-store";

/** DJ's the visitor follows (artist slugs): on this device, or in the account when logged in. */
const following = createIdStore("ravesbe:following", { table: "artist_follows", fk: "artist_id", target: "artists" });
export const toggleFollow = following.toggle;
export const useFollowedIds = following.useIds;
export const useIsFollowing = following.useHas;
export const connectFollowing = following.connect;
