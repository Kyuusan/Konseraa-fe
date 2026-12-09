import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    serverActions: {
      // KTP, NIB and event permits go through Server Actions; the backend accepts up to 5 MiB each.
      bodySizeLimit: "12mb",
    },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "flagcdn.com" },
      // konsera-backend uploads posters, banners, avatars and review photos to ImgBB.
      { protocol: "https", hostname: "i.ibb.co" },
      // Profile photos of accounts created with "Continue with Google".
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
};

export default nextConfig;
