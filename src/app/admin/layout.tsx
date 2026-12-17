import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/container";
import { AdminNav } from "@/components/admin/admin-nav";

export const metadata: Metadata = { title: { default: "Beheer", template: "%s · Beheer · Raves.be" }, robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Container className="py-8 sm:py-12">
      <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">Beheer</p>
      <div className="mt-4">
        <AdminNav />
      </div>
      <div className="mt-8">{children}</div>
    </Container>
  );
}
