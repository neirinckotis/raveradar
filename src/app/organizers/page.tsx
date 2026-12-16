import type { Metadata } from "next";
import { ComingSoon } from "@/components/sections/coming-soon";

export const metadata: Metadata = { title: "Organizers" };

export default function OrganizersPage() {
  return (
    <ComingSoon
      title="Organizers"
      description="Organizer profiles and event submissions are coming soon. Organizers will be able to request an account and add their events here."
    />
  );
}
