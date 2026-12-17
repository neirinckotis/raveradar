import { PageLoader } from "@/components/ui/logo-loader";

/** Shown while a page is loading (first visit and navigation). */
export default function Loading() {
  return <PageLoader minHeight="70vh" />;
}
