import type { Metadata, Viewport } from "next";
import { Space_Grotesk } from "next/font/google";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileTabBar, MobileTopBar } from "@/components/layout/mobile-nav";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ViewAsUserBar } from "@/components/auth/view-as-user";
import { SITE_URL } from "@/lib/supabase/config";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Raves.be · Find your next rave.",
    template: "%s · Raves.be",
  },
  description: "Alle raves, techno- en housefeesten in België op één plek. Ontdek events in Antwerpen, Gent, Brussel en daarbuiten.",
  applicationName: "Raves.be",
  metadataBase: new URL(SITE_URL),
  keywords: ["raves", "techno", "house", "feesten", "clubs", "België", "Antwerpen", "Gent", "Brussel", "events", "DJ"],
  openGraph: {
    type: "website",
    siteName: "Raves.be",
    locale: "nl_BE",
    title: "Raves.be · Find your next rave.",
    description: "Alle raves, techno- en housefeesten in België op één plek.",
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
  // iPhone/iPad: "Zet op beginscherm" opens Raves.be full screen, like an app.
  appleWebApp: { capable: true, title: "Raves.be", statusBarStyle: "black-translucent" },
};

/** schema.org WebSite + Organization, so search engines know the brand and the search box. */
const siteJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "Raves.be",
      inLanguage: "nl-BE",
      potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/?q={search_term_string}`, "query-input": "required name=search_term_string" },
    },
    { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "Raves.be", url: SITE_URL, logo: `${SITE_URL}/brand/png/raves-app-icon-512.png` },
  ],
};

export const viewport: Viewport = {
  themeColor: "#0B0B0F",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nl-BE" className={`${spaceGrotesk.variable} h-full antialiased`}>
      <body className="min-h-full">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd).replace(/</g, "\\u003c") }} />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-lime focus:px-4 focus:py-2 focus:font-medium focus:text-midnight"
        >
          Naar de inhoud
        </a>
        <AuthProvider>
        <ViewAsUserBar />
        <div className="flex min-h-dvh">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <MobileTopBar />
            <main id="main" className="flex-1 pb-24 lg:pb-12">
              {children}
            </main>
          </div>
        </div>
        <MobileTabBar />
        </AuthProvider>
      </body>
    </html>
  );
}
