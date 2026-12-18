import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { PageLoader } from "@/components/ui/logo-loader";
import { PublicProfile } from "@/components/profile/public-profile";

// Profiles are read live in the browser (so switching to private works immediately); the build
// only needs one placeholder to validate the route.
export function generateStaticParams() {
  return [{ naam: "raver" }];
}

export const metadata: Metadata = { title: "Profiel", robots: { index: false, follow: false } };

export default function ProfilePage({ params }: PageProps<"/profiel/[naam]">) {
  return (
    <Container className="max-w-3xl py-10 sm:py-14">
      <Suspense fallback={<PageLoader minHeight="40vh" />}>
        <PublicProfile params={params} />
      </Suspense>
    </Container>
  );
}
