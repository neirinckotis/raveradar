import type { Metadata, Viewport } from "next";
import { Space_Grotesk } from "next/font/google";
import { Sidebar } from "@/components/layout/sidebar";
import { MobileTabBar, MobileTopBar } from "@/components/layout/mobile-nav";
import { AuthProvider } from "@/components/auth/auth-provider";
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
  description: "Ontdek de beste elektronische muziekevenementen in België.",
  applicationName: "Raves.be",
};

export const viewport: Viewport = {
  themeColor: "#0B0B0F",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nl-BE" className={`${spaceGrotesk.variable} h-full antialiased`}>
      <body className="min-h-full">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-lime focus:px-4 focus:py-2 focus:font-medium focus:text-midnight"
        >
          Naar de inhoud
        </a>
        <AuthProvider>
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
