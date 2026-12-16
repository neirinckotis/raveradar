import type { Metadata } from "next";
import { ComingSoon } from "@/components/sections/coming-soon";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default function AccountPage() {
  return (
    <ComingSoon
      title="Your account"
      description="Profiles and your personal event list arrive with accounts. Favorites you save now are kept on this device."
    />
  );
}
