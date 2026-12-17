import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  images: {
    // Images uploaded to Supabase Storage (public "media" bucket).
    remotePatterns: [{ protocol: "https", hostname: "xnhpuxfkuzzedrbayqnj.supabase.co", pathname: "/storage/v1/object/public/**" }],
  },
  partialPrefetching: true,
  // The Ontdekken page was merged into the feed; old links keep their filters.
  async redirects() {
    return [{ source: "/ontdekken", destination: "/", permanent: false }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
