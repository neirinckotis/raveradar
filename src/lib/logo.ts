/** Logos placed in the circle by an admin (file name ends in "-rond") fill it; others get some room. */
export const isRoundLogo = (url?: string) => Boolean(url && /-rond\.\w+$/.test(url));
