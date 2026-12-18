/**
 * "Bekijk als gebruiker": a beheerder can browse the site as a normal signed-in raver.
 * Only the view changes (menus, buttons, role checks in the app). The account keeps its
 * real rights in the database, so turning it off always brings everything back.
 */
export const VIEW_AS_COOKIE = "raves_bekijk_als";
export const VIEW_AS_USER = "gebruiker";

export function readViewAsCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").some((c) => c === `${VIEW_AS_COOKIE}=${VIEW_AS_USER}`);
}

export function setViewAsCookie(on: boolean) {
  document.cookie = on
    ? `${VIEW_AS_COOKIE}=${VIEW_AS_USER}; path=/; max-age=${60 * 60 * 12}; samesite=lax`
    : `${VIEW_AS_COOKIE}=; path=/; max-age=0; samesite=lax`;
}
