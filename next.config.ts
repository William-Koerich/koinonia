import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      // Fotos de pastores e projetos no bucket público do Supabase Storage
      ...(supabaseUrl ? [new URL(`${supabaseUrl}/storage/v1/object/public/koinonia-site/**`)] : []),
      // Capas do acervo (fotos públicas do Google Drive)
      new URL("https://lh3.googleusercontent.com/d/**"),
    ],
  },
  // o service worker nunca fica em cache, para as atualizações chegarem logo
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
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
