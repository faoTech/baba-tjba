import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@baba-tjba/shared"],
  images: {
    // No deploy com Vercel Services, /_next/image responde 404.
    // Os arquivos em /public continuam disponíveis direto.
    unoptimized: true,
  },
  env: {
    NEXT_PUBLIC_API_URL:
      process.env.NEXT_PUBLIC_API_URL ||
      (process.env.VERCEL ? "/api" : "http://localhost:3001/api"),
  },
  redirects() {
    return [
      {
        source: "/melhores",
        destination: "/rankings?aba=melhores",
        permanent: false,
      },
    ];
  },
  headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Service-Worker-Allowed",
            value: "/",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
