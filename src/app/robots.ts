import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/supabase/config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Personal and admin pages have nothing for search engines.
      disallow: ["/admin", "/account", "/mijn-events", "/favorieten", "/event-toevoegen", "/auth/", "/inloggen", "/registreren", "/wachtwoord-"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
