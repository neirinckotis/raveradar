import type { Metadata } from "next";
import { ComingSoon } from "@/components/sections/coming-soon";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default function AccountPage() {
  return (
    <ComingSoon
      title="Je account"
      description="Je profiel en persoonlijke eventlijst komen er samen met accounts. Wat je nu bewaart, blijft op dit toestel staan."
    />
  );
}
