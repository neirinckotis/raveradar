"use client";

import { ClubMap, type ClubPin } from "./club-map";

/** The club page's 3D map: one pin, its building in lime. */
export function ClubMiniMap({ pin }: { pin: ClubPin }) {
  return (
    <div className="relative isolate h-80 overflow-hidden rounded-lg border border-line bg-midnight sm:h-96">
      <ClubMap pins={[pin]} selected={null} onSelect={() => {}} interactiveList={false} />
    </div>
  );
}
