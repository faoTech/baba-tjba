import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@baba-tjba/shared"],
  redirects() {
    return [
      {
        source: "/melhores",
        destination: "/rankings?aba=melhores",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
