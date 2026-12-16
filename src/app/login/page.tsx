import type { Metadata } from "next";
import { ComingSoon } from "@/components/sections/coming-soon";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default function LoginPage() {
  return (
    <ComingSoon
      title="Accounts are coming soon"
      description="Soon you can create an account to save favorite events across devices. Favorites you save now are kept on this device."
    />
  );
}
