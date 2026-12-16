import type { Metadata } from "next";
import { ComingSoon } from "@/components/sections/coming-soon";

export const metadata: Metadata = { title: "Organisatoren" };

export default function OrganizersPage() {
  return (
    <ComingSoon
      title="Organisatoren"
      description="Organisatorprofielen en het indienen van events komen eraan. Organisatoren kunnen dan een account aanvragen en hun events hier toevoegen."
    />
  );
}
