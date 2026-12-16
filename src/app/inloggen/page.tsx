import type { Metadata } from "next";
import { ComingSoon } from "@/components/sections/coming-soon";

export const metadata: Metadata = { title: "Inloggen", robots: { index: false } };

export default function LoginPage() {
  return (
    <ComingSoon
      title="Accounts komen eraan"
      description="Binnenkort maak je een account aan om je bewaarde events op al je toestellen te zien. Wat je nu bewaart, blijft op dit toestel staan."
    />
  );
}
