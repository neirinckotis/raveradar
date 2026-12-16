"use client";

import { createIdStore } from "./id-store";

/** DJs the visitor follows (artist slugs). */
const following = createIdStore("ravesbe:following");
export const toggleFollow = following.toggle;
export const useFollowedIds = following.useIds;
export const useIsFollowing = following.useHas;
